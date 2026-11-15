import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Check, X, MapPin, AlertTriangle, Search } from 'lucide-react'
import Topbar from '../components/layout/Topbar'
import { ApiError, reservasApi } from '../lib/api'
import { horasUteisDesde, formatarEspera } from '../lib/tempoUtil'
import { useToast } from '../context/ToastContext'
import './aprovacoes.css'

const filtros = [
  { id: 'pendente', label: 'Pendentes', subtitulo: 'aguardando decisão', vazio: 'pendente', consulta: { status: 'pendente' } },
  { id: 'aprovada', label: 'Aprovadas', subtitulo: 'aprovadas', vazio: 'aprovada', consulta: { status: 'confirmada,concluida', tipo: 'avulsa' } },
  { id: 'recusada', label: 'Recusadas', subtitulo: 'recusadas', vazio: 'recusada', consulta: { status: 'recusada' } },
]

const diaLabel = { seg: 'Segunda', ter: 'Terça', qua: 'Quarta', qui: 'Quinta', sex: 'Sexta', sab: 'Sábado' }

function formatarDataCurta(iso) {
  return new Date(`${iso}T00:00:00`).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' })
}

export default function Aprovacoes() {
  const [reservas, setReservas] = useState([])
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState('')
  const [searchParams] = useSearchParams()
  const destacarId = searchParams.get('id')
  const refsItens = useRef({})
  const mostrarToast = useToast()

  const [busca, setBusca] = useState('')
  const [filtroId, setFiltroId] = useState('pendente')
  const filtro = filtros.find((f) => f.id === filtroId)
  const [recusandoId, setRecusandoId] = useState(null)
  const [motivoRecusa, setMotivoRecusa] = useState('')
  const [processandoId, setProcessandoId] = useState(null)

  useEffect(() => {
    let cancelado = false
    async function carregar() {
      setCarregando(true)
      setErro('')
      try {
        const lista = await reservasApi.listar(filtro.consulta)
        if (!cancelado) setReservas(lista)
      } catch (e) {
        if (!cancelado) setErro(e instanceof ApiError ? e.message : 'Não foi possível carregar as solicitações.')
      } finally {
        if (!cancelado) setCarregando(false)
      }
    }
    carregar()
    return () => { cancelado = true }
  }, [filtro])

  const pendentes = [...reservas]
    .filter((r) => {
      const termo = busca.trim().toLowerCase()
      if (!termo) return true
      const titulo = r.tipo === 'fixa' ? r.nome_materia : r.motivo
      return (
        r.sala_numero?.toLowerCase().includes(termo) ||
        r.usuario_nome?.toLowerCase().includes(termo) ||
        titulo?.toLowerCase().includes(termo)
      )
    })
    .sort((a, b) => (
      filtroId === 'pendente'
        ? horasUteisDesde(b.solicitado_em ?? 0) - horasUteisDesde(a.solicitado_em ?? 0)
        : new Date(b.atualizado_em) - new Date(a.atualizado_em)
    ))

  useEffect(() => {
    if (destacarId && refsItens.current[String(destacarId)]) {
      refsItens.current[String(destacarId)].scrollIntoView({ behavior: 'smooth', block: 'center' })
    }
  }, [destacarId, pendentes.length])

  async function aprovar(r) {
    setProcessandoId(r.id)
    try {
      await reservasApi.aprovar(r.id)
      setReservas((prev) => prev.filter((item) => item.id !== r.id))
      mostrarToast('Solicitação aprovada e o solicitante será avisado.', 'sucesso')
    } catch (e) {
      mostrarToast(e instanceof ApiError ? e.message : 'Não foi possível aprovar a solicitação.', 'aviso')
    } finally {
      setProcessandoId(null)
    }
  }

  function abrirRecusa(id) {
    setRecusandoId(id)
    setMotivoRecusa('')
  }

  async function confirmarRecusa() {
    const r = pendentes.find((item) => item.id === recusandoId)
    if (!r || !motivoRecusa.trim()) return
    setProcessandoId(r.id)
    try {
      await reservasApi.recusar(r.id, motivoRecusa.trim())
      setReservas((prev) => prev.filter((item) => item.id !== r.id))
      mostrarToast('Solicitação recusada. O solicitante será avisado.', 'info')
      setRecusandoId(null)
      setMotivoRecusa('')
    } catch (e) {
      mostrarToast(e instanceof ApiError ? e.message : 'Não foi possível recusar a solicitação.', 'aviso')
    } finally {
      setProcessandoId(null)
    }
  }

  const recusando = pendentes.find((item) => item.id === recusandoId)

  return (
    <>
      <Topbar title="Solicitações de aprovação" subtitle={carregando ? 'Carregando…' : `${pendentes.length} solicitações ${filtro.subtitulo}`} />
      <div className="page-body">
        {erro && <p className="login-erro" role="alert">{erro}</p>}
        <div className="ap-filtros">
          {filtros.map((f) => (
            <button key={f.id} className={`ap-filtro-chip ${filtroId === f.id ? 'is-active' : ''}`} onClick={() => setFiltroId(f.id)}>
              {f.label}
            </button>
          ))}
        </div>
        <div className="salas-busca ap-busca card">
          <Search size={16} />
          <input
            type="text"
            placeholder="Buscar por sala, solicitante ou motivo"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
          />
        </div>

        {!carregando && pendentes.length === 0 ? (
          <div className="card empty-state">
            <p>Nenhuma solicitação {filtro.vazio} encontrada.</p>
          </div>
        ) : (
          <div className="ap-lista">
            {pendentes.map((r) => {
              const horasEspera = r.solicitado_em ? horasUteisDesde(r.solicitado_em) : 0
              const atrasada = horasEspera >= 24
              const ehFixa = r.tipo === 'fixa'
              const titulo = ehFixa ? `${r.codigo_materia} · ${r.nome_materia}` : r.motivo
              const processando = processandoId === r.id

              return (
                <div
                  key={r.id}
                  ref={(el) => { refsItens.current[String(r.id)] = el }}
                  className={`card ap-item ${String(destacarId) === String(r.id) ? 'is-destacado' : ''}`}
                >
                  <div className="ap-linha">
                    <div className="ap-info">
                      <div className="ap-titulo-row">
                        <p className="ap-motivo">{titulo}</p>
                        <span className={`ap-tipo-tag ${ehFixa ? 'is-fixa' : 'is-avulsa'}`}>{ehFixa ? 'Aula fixa' : 'Avulsa'}</span>
                      </div>
                      <p className="ap-solicitante">{ehFixa ? `Professor responsável: ${r.professor_responsavel}` : `Solicitado por ${r.usuario_nome}`}</p>
                      <div className="ap-meta">
                        <span><MapPin size={13} /> Sala {r.sala_numero} · {r.bloco_nome}</span>
                        <span>
                          {ehFixa ? diaLabel[r.dia_semana] ?? r.dia_semana : `${formatarDataCurta(r.data)}`} · {r.horario_label}
                        </span>
                      </div>
                      {r.conflito && (
                        <p className="ap-conflito"><AlertTriangle size={13} /> {r.conflito}</p>
                      )}
                    </div>
                    {filtroId === 'pendente' ? (
                      <>
                        {r.solicitado_em && (
                          <span className={`ap-espera ${atrasada ? 'is-atrasada' : ''}`}>
                            {atrasada && <AlertTriangle size={13} />}
                            Aguardando há {formatarEspera(horasEspera)}
                          </span>
                        )}
                        <div className="ap-actions">
                          <button className="btn btn-secondary btn-sm" onClick={() => abrirRecusa(r.id)} disabled={processando}>
                            <X size={14} /> Recusar
                          </button>
                          <button className="btn btn-primary btn-sm" onClick={() => aprovar(r)} disabled={processando || Boolean(r.conflito)} title={r.conflito ? 'Há conflito neste horário' : undefined}>
                            <Check size={14} /> {processando ? 'Aguarde…' : 'Aprovar'}
                          </button>
                        </div>
                      </>
                    ) : (
                      <span className={`ap-decisao ${filtroId === 'recusada' ? 'is-recusada' : 'is-aprovada'}`}>
                        {filtroId === 'recusada' ? 'Recusada' : 'Aprovada'} em {new Date(r.atualizado_em).toLocaleDateString('pt-BR')}
                      </span>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>

      {recusando && (
        <div className="reserva-modal-backdrop" onClick={() => setRecusandoId(null)}>
          <div className="card reserva-modal" onClick={(e) => e.stopPropagation()}>
            <div className="reserva-modal-head">
              <h3>Recusar solicitação</h3>
              <button className="btn-ghost reserva-modal-close" onClick={() => setRecusandoId(null)}><X size={16} /></button>
            </div>
            <p className="reserva-modal-resumo">
              {recusando.tipo === 'fixa' ? recusando.nome_materia : recusando.motivo} · {recusando.usuario_nome}
            </p>
            <div className="field">
              <label htmlFor="motivoRecusa">Motivo da recusa (enviado ao solicitante)</label>
              <textarea
                id="motivoRecusa"
                rows={3}
                placeholder="Ex: Sala já reservada para manutenção nesse período."
                value={motivoRecusa}
                onChange={(e) => setMotivoRecusa(e.target.value)}
              />
            </div>
            <div className="reserva-modal-actions">
              <button className="btn btn-secondary" onClick={() => setRecusandoId(null)}>Cancelar</button>
              <button className="btn mr-btn-cancelar" onClick={confirmarRecusa} disabled={!motivoRecusa.trim() || processandoId === recusando.id}>Confirmar recusa</button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
