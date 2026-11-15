import { useEffect, useMemo, useState } from 'react'
import { MapPin, Clock3, Search } from 'lucide-react'
import Topbar from '../components/layout/Topbar'
import ConfirmDialog from '../components/ui/ConfirmDialog'
import { ApiError, reservasApi } from '../lib/api'
import { useToast } from '../context/ToastContext'
import './minhas-reservas.css'

const filtros = [
  { id: 'todas', label: 'Todas' },
  { id: 'confirmada', label: 'Confirmadas' },
  { id: 'pendente', label: 'Pendentes' },
  { id: 'concluida', label: 'Concluídas' },
  { id: 'cancelada', label: 'Canceladas' },
  { id: 'recusada', label: 'Recusadas' },
]

const statusLabel = { confirmada: 'Confirmada', pendente: 'Pendente', concluida: 'Concluída', cancelada: 'Cancelada', recusada: 'Recusada' }
const diaLabel = { seg: 'Segunda', ter: 'Terça', qua: 'Quarta', qui: 'Quinta', sex: 'Sexta', sab: 'Sábado' }

export default function MinhasReservas() {
  const [reservas, setReservas] = useState([])
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState('')
  const [filtro, setFiltro] = useState('todas')
  const [busca, setBusca] = useState('')
  const [dataDe, setDataDe] = useState('')
  const [dataAte, setDataAte] = useState('')
  const mostrarToast = useToast()

  useEffect(() => {
    let cancelado = false
    async function carregar() {
      setCarregando(true)
      setErro('')
      try {
        const lista = await reservasApi.listar({ minhas: true })
        if (!cancelado) setReservas(lista)
      } catch (e) {
        if (!cancelado) setErro(e instanceof ApiError ? e.message : 'Não foi possível carregar suas reservas.')
      } finally {
        if (!cancelado) setCarregando(false)
      }
    }
    carregar()
    return () => { cancelado = true }
  }, [])

  const listaFiltrada = useMemo(() => {
    return reservas.filter((r) => {
      const matchStatus = filtro === 'todas' || r.status === filtro
      const termo = busca.trim().toLowerCase()
      const titulo = r.tipo === 'fixa' ? r.nome_materia : r.motivo
      const matchBusca = !termo || r.sala_numero?.toLowerCase().includes(termo) || titulo?.toLowerCase().includes(termo)
      // Aula fixa é recorrente (sem data específica) — o filtro de período só vale pra avulsas.
      const matchDe = r.tipo === 'fixa' || !dataDe || r.data >= dataDe
      const matchAte = r.tipo === 'fixa' || !dataAte || r.data <= dataAte
      return matchStatus && matchBusca && matchDe && matchAte
    })
  }, [reservas, filtro, busca, dataDe, dataAte])

  // Cancelar exige justificativa, que segue para a auditoria junto com a reserva
  const [reservaParaCancelar, setReservaParaCancelar] = useState(null)
  const [cancelando, setCancelando] = useState(false)

  async function confirmarCancelamento(motivoCancelamento) {
    const r = reservaParaCancelar
    setCancelando(true)
    try {
      await reservasApi.cancelar(r.id, motivoCancelamento)
      setReservas((prev) => prev.map((item) => item.id === r.id ? { ...item, status: 'cancelada' } : item))
      mostrarToast('Reserva cancelada. A sala foi liberada automaticamente.', 'info')
      setReservaParaCancelar(null)
    } catch (e) {
      mostrarToast(e instanceof ApiError ? e.message : 'Não foi possível cancelar a reserva.', 'aviso')
    } finally {
      setCancelando(false)
    }
  }

  return (
    <>
      <Topbar title="Minhas solicitações" subtitle={carregando ? 'Carregando…' : `${reservas.length} reservas no total`} />
      <div className="page-body">
        {erro && <p className="login-erro" role="alert">{erro}</p>}
        <div className="mr-filtros">
          {filtros.map((f) => (
            <button key={f.id} className={`mr-filtro-chip ${filtro === f.id ? 'is-active' : ''}`} onClick={() => setFiltro(f.id)}>
              {f.label}
            </button>
          ))}
        </div>

        <div className="mr-busca-row">
          <div className="salas-busca mr-busca">
            <Search size={16} />
            <input
              type="text"
              placeholder="Buscar por sala, matéria ou motivo"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
            />
          </div>
          <div className="mr-data-field">
            <label htmlFor="dataDe">De</label>
            <input id="dataDe" type="date" value={dataDe} onChange={(e) => setDataDe(e.target.value)} />
          </div>
          <div className="mr-data-field">
            <label htmlFor="dataAte">Até</label>
            <input id="dataAte" type="date" value={dataAte} onChange={(e) => setDataAte(e.target.value)} />
          </div>
        </div>

        <div className="mr-lista">
          {listaFiltrada.map((r) => (
            <div key={r.id} className="card mr-item">
              <div className="mr-item-main">
                <div className="mr-item-titulo">
                  <p className="mr-finalidade">{r.tipo === 'fixa' ? r.nome_materia : r.motivo}</p>
                  <span className={`mr-tipo-tag ${r.tipo === 'fixa' ? 'is-fixa' : 'is-avulsa'}`}>
                    {r.tipo === 'fixa' ? 'Aula fixa' : 'Avulsa'}
                  </span>
                </div>
                {r.tipo === 'fixa' && (
                  <p className="mr-materia-info">{r.codigo_materia} · Prof. {r.professor_responsavel}</p>
                )}
                <div className="mr-meta">
                  <span><MapPin size={13} /> {r.sala_numero} · {r.bloco_nome}</span>
                  <span>
                    <Clock3 size={13} />{' '}
                    {r.tipo === 'fixa'
                      ? `${diaLabel[r.dia_semana] ?? r.dia_semana} (toda semana)`
                      : new Date(`${r.data}T00:00:00`).toLocaleDateString('pt-BR', { day: '2-digit', month: 'long' })
                    } · {r.horario_label}
                  </span>
                </div>
              </div>
              <div className="mr-item-actions">
                {(r.status === 'confirmada' || r.status === 'pendente') ? (
                  <button className="mr-btn-cancelar" onClick={() => setReservaParaCancelar(r)}>Cancelar</button>
                ) : (
                  <span className={`badge badge-${r.status}`}><span className="badge-dot" />{statusLabel[r.status]}</span>
                )}
              </div>
            </div>
          ))}
          {!carregando && listaFiltrada.length === 0 && (
            <div className="card empty-state">
              <p>Nenhuma reserva encontrada com esse filtro.</p>
            </div>
          )}
        </div>
      </div>
      {reservaParaCancelar && (
        <ConfirmDialog
          titulo="Cancelar reserva"
          mensagem={`${reservaParaCancelar.tipo === 'fixa' ? reservaParaCancelar.nome_materia : reservaParaCancelar.motivo} · Sala ${reservaParaCancelar.sala_numero}. A sala será liberada para outras solicitações.`}
          textoConfirmar={cancelando ? 'Cancelando…' : 'Cancelar reserva'}
          exigirMotivo
          rotuloMotivo="Por que você está cancelando?"
          placeholderMotivo="Ex: A atividade foi remarcada."
          onConfirmar={confirmarCancelamento}
          onCancelar={() => setReservaParaCancelar(null)}
        />
      )}
    </>
  )
}
