import { useEffect, useMemo, useState, Fragment } from 'react'
import { useParams, Link } from 'react-router-dom'
import { ChevronLeft, Users, X, Projector, Snowflake, Wrench, FileDown, AlertTriangle } from 'lucide-react'
import Topbar from '../components/layout/Topbar'
import { ApiError, horariosApi, reservasApi, salasApi } from '../lib/api'
import { proximaDataParaDia, horasAteDataHora } from '../lib/tempoUtil'
import { useToast } from '../context/ToastContext'
import './sala-detalhe.css'

const turnoLabel = { manha: 'Manhã', tarde: 'Tarde', noite: 'Noite' }
const ANTECEDENCIA_MINIMA_HORAS = 48

const diasSemana = [
  { id: 'seg', label: 'Segunda' },
  { id: 'ter', label: 'Terça' },
  { id: 'qua', label: 'Quarta' },
  { id: 'qui', label: 'Quinta' },
  { id: 'sex', label: 'Sexta' },
  { id: 'sab', label: 'Sábado' },
]

const formVazio = { tipo: 'avulsa', motivo: '', codigoMateria: '', nomeMateria: '', professorResponsavel: '', data: '' }

export default function SalaDetalhe() {
  const { id } = useParams()
  const [sala, setSala] = useState(null)
  const [horarios, setHorarios] = useState([])
  const [reservasFixas, setReservasFixas] = useState([])
  const [carregando, setCarregando] = useState(true)
  const [erroCarga, setErroCarga] = useState('')

  const [selecionado, setSelecionado] = useState(null)
  const [form, setForm] = useState(formVazio)
  const [enviando, setEnviando] = useState(false)
  const [erroForm, setErroForm] = useState('')
  const [exportando, setExportando] = useState(false)
  const mostrarToast = useToast()

  useEffect(() => {
    let cancelado = false
    async function carregar() {
      setCarregando(true)
      setErroCarga('')
      try {
        const [salaCarregada, listaHorarios, listaReservas] = await Promise.all([
          salasApi.obter(id),
          horariosApi.listar(),
          reservasApi.listar({ sala: id }),
        ])
        if (cancelado) return
        setSala(salaCarregada)
        setHorarios(listaHorarios)
        // A grade semanal é só para a grade fixa (recorrente) — solicitações
        // avulsas são pontuais, de uma data específica, e não ocupam a grade.
        setReservasFixas(listaReservas.filter((r) => r.tipo === 'fixa' && r.status !== 'cancelada'))
      } catch (e) {
        if (!cancelado) setErroCarga(e instanceof ApiError ? e.message : 'Não foi possível carregar a sala.')
      } finally {
        if (!cancelado) setCarregando(false)
      }
    }
    carregar()
    return () => { cancelado = true }
  }, [id])

  const ocupacoes = useMemo(() => {
    const mapa = {}
    reservasFixas.forEach((r) => { mapa[`${r.dia_semana}-${r.horario}`] = r })
    return mapa
  }, [reservasFixas])

  const turnos = ['manha', 'tarde', 'noite']
  const emManutencao = sala?.status === 'manutencao'

  const horarioSelecionado = selecionado ? horarios.find((h) => h.id === selecionado.horarioId) : null

  const horasAntecedencia = (form.tipo === 'avulsa' && form.data && horarioSelecionado)
    ? horasAteDataHora(form.data, horarioSelecionado.inicio)
    : null
  const antecedenciaInsuficiente = horasAntecedencia !== null && horasAntecedencia < ANTECEDENCIA_MINIMA_HORAS

  if (carregando) {
    return (
      <>
        <Topbar title="Carregando sala…" />
        <div className="page-body" />
      </>
    )
  }

  if (erroCarga || !sala) {
    return (
      <>
        <Topbar title="Sala não encontrada" />
        <div className="page-body">
          {erroCarga && <p className="login-erro" role="alert">{erroCarga}</p>}
          <Link to="/salas" className="btn btn-secondary">Voltar para salas</Link>
        </div>
      </>
    )
  }

  async function handleConfirmar() {
    setErroForm('')
    setEnviando(true)
    const base = { sala: sala.id, horario: horarioSelecionado.id }
    const payload = form.tipo === 'fixa'
      ? { ...base, tipo: 'fixa', dia_semana: selecionado.diaId, codigo_materia: form.codigoMateria, nome_materia: form.nomeMateria, professor_responsavel: form.professorResponsavel }
      : { ...base, tipo: 'avulsa', data: form.data, motivo: form.motivo }

    try {
      const criada = await reservasApi.criar(payload)
      if (form.tipo === 'fixa') {
        setReservasFixas((prev) => [...prev, criada])
        mostrarToast('Aula fixa cadastrada na grade do semestre.', 'sucesso')
      } else {
        mostrarToast('Solicitação enviada. Você será avisado assim que houver uma decisão.', 'sucesso')
      }
      setSelecionado(null)
      setForm(formVazio)
    } catch (e) {
      setErroForm(e instanceof ApiError ? e.message : 'Não foi possível enviar a reserva.')
    } finally {
      setEnviando(false)
    }
  }

  function fechar() {
    setSelecionado(null)
    setForm(formVazio)
    setErroForm('')
  }

  function clicarSlot(d, h, ocupacao) {
    if (emManutencao) return
    if (ocupacao) {
      mostrarToast(`Horário já ocupado: ${ocupacao.nome_materia} — Prof. ${ocupacao.professor_responsavel} (${d.label}, ${h.inicio}–${h.fim}).`, 'aviso')
      return
    }
    setSelecionado({ diaId: d.id, horarioId: h.id })
    setErroForm('')
    setForm((f) => ({ ...formVazio, tipo: f.tipo, data: proximaDataParaDia(d.id) }))
  }

  const formValido = form.tipo === 'fixa'
    ? form.codigoMateria.trim() && form.nomeMateria.trim() && form.professorResponsavel.trim()
    : form.motivo.trim() && form.data && !antecedenciaInsuficiente

  function handleExportar() {
    setExportando(true)
    const ocupacoesParaPdf = reservasFixas.map((r) => ({
      tipo: 'fixa',
      diaId: r.dia_semana,
      horarioId: r.horario,
      codigoMateria: r.codigo_materia,
      nomeMateria: r.nome_materia,
      professorResponsavel: r.professor_responsavel,
    }))
    import('../lib/exportGradePdf')
      .then(({ exportarGradeFixaPdf }) => exportarGradeFixaPdf({ sala, bloco: { nome: sala.bloco_nome }, ocupacoesSala: ocupacoesParaPdf, horarios, diasSemana }))
      .finally(() => setExportando(false))
  }

  return (
    <>
      <Topbar title={`Sala ${sala.numero}`} subtitle={sala.bloco_nome} />
      <div className="page-body sala-detalhe">
        <div className="sala-detalhe-topo">
          <Link to="/salas" className="voltar-link"><ChevronLeft size={16} /> Todas as salas</Link>
          <button className="btn btn-secondary btn-sm" onClick={handleExportar} disabled={exportando}>
            <FileDown size={14} /> {exportando ? 'Gerando PDF…' : 'Exportar grade fixa em PDF'}
          </button>
        </div>

        {emManutencao && (
          <div className="aviso-manutencao">
            <Wrench size={16} />
            <p>Esta sala está marcada como <strong>em manutenção</strong> pela PROGRAD e não pode ser reservada no momento.</p>
          </div>
        )}

        <div className="sala-detalhe-grid">
          <div className="card sala-info-card">
            <div className="sala-info-row">
              <span>Status</span>
              <span className={`badge badge-${emManutencao ? 'manutencao' : 'disponivel'} sala-status-badge`}>
                <span className="badge-dot" />
                {emManutencao ? 'Em manutenção' : 'Disponível'}
              </span>
            </div>
            <div className="sala-info-row">
              <span>Capacidade</span>
              <strong><Users size={14} /> {sala.capacidade} pessoas</strong>
            </div>
            <div className="sala-info-row">
              <span>Andar</span>
              <strong>{sala.andar}º andar</strong>
            </div>
            <div className="sala-info-row">
              <span>Recursos</span>
              <div className="sala-info-tags">
                {sala.projetor && <span className="sala-info-tag"><Projector size={12} /> Projetor</span>}
                {sala.ar_condicionado && <span className="sala-info-tag"><Snowflake size={12} /> Ar-condicionado</span>}
                {!sala.projetor && !sala.ar_condicionado && <span className="sala-sem-recurso">Sem recursos</span>}
              </div>
            </div>
            <div className="sala-info-legenda">
              <p><span className="legenda-dot legenda-livre" /> Livre</p>
              <p><span className="legenda-dot legenda-ocupado" /> Ocupada (grade fixa)</p>
              <p><span className="legenda-dot legenda-selecionado" /> Selecionado</p>
            </div>
          </div>

          <div className={`card horario-grid-card ${emManutencao ? 'is-disabled' : ''}`}>
            <p className="horario-grid-dica">Arraste para o lado para ver todos os dias →</p>
            <div className="horario-grid-scroll">
              <div className="horario-grid" style={{ gridTemplateColumns: `84px repeat(${diasSemana.length}, 1fr)` }}>
                <div className="hg-cell hg-corner">Horário</div>
                {diasSemana.map((d) => (
                  <div key={d.id} className="hg-cell hg-dia-header">{d.label}</div>
                ))}

                {turnos.map((turno) => (
                  <Fragment key={`turno-${turno}`}>
                    <div className="hg-turno-label" style={{ gridColumn: `1 / span ${diasSemana.length + 1}` }}>
                      {turnoLabel[turno]}
                    </div>
                    {horarios.filter(h => h.turno === turno).map((h) => (
                      <Fragment key={h.id}>
                        <div className="hg-cell hg-hora">
                          <strong>{h.inicio}</strong>
                          <span>{h.fim}</span>
                        </div>
                        {diasSemana.map((d) => {
                          const chave = `${d.id}-${h.id}`
                          const ocupacao = ocupacoes[chave]
                          const isSelecionado = selecionado?.diaId === d.id && selecionado?.horarioId === h.id
                          return (
                            <button
                              key={chave}
                              className={`hg-slot ${ocupacao ? 'is-ocupado' : 'is-livre'} ${isSelecionado ? 'is-selecionado' : ''}`}
                              disabled={emManutencao}
                              onClick={() => clicarSlot(d, h, ocupacao)}
                              title={ocupacao ? `${ocupacao.nome_materia} — ${ocupacao.usuario_nome}` : emManutencao ? 'Sala em manutenção' : `Reservar ${d.label}, ${h.inicio}–${h.fim}`}
                            />
                          )
                        })}
                      </Fragment>
                    ))}
                  </Fragment>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {selecionado && (
        <div className="reserva-modal-backdrop" onClick={fechar}>
          <div className="card reserva-modal" onClick={(e) => e.stopPropagation()}>
            <div className="reserva-modal-head">
              <h3>Reservar horário</h3>
              <button className="btn-ghost reserva-modal-close" onClick={fechar}><X size={16} /></button>
            </div>
            <p className="reserva-modal-resumo">
              Sala {sala.numero} · {diasSemana.find(d => d.id === selecionado.diaId)?.label} · {horarioSelecionado?.inicio}–{horarioSelecionado?.fim}
            </p>

            <div className="reserva-tipo-toggle">
              <button
                type="button"
                className={form.tipo === 'avulsa' ? 'is-ativo' : ''}
                onClick={() => setForm((f) => ({ ...formVazio, tipo: 'avulsa', data: f.data }))}
              >
                Solicitação avulsa
              </button>
              <button
                type="button"
                className={form.tipo === 'fixa' ? 'is-ativo' : ''}
                onClick={() => setForm((f) => ({ ...formVazio, tipo: 'fixa', data: f.data }))}
              >
                Aula fixa (semestral)
              </button>
            </div>

            {form.tipo === 'avulsa' ? (
              <>
                <div className="field">
                  <label htmlFor="data">Data da reserva</label>
                  <input
                    id="data"
                    type="date"
                    value={form.data}
                    min={new Date().toISOString().slice(0, 10)}
                    onChange={(e) => setForm({ ...form, data: e.target.value })}
                  />
                </div>
                {antecedenciaInsuficiente ? (
                  <p className="reserva-modal-aviso is-erro"><AlertTriangle size={13} /> Essa data não atende à antecedência mínima de 48h — escolha uma data mais distante ou peça apoio direto à PROGRAD.</p>
                ) : (
                  <p className="reserva-modal-aviso">Solicitações avulsas precisam ser feitas com no mínimo 48h de antecedência e passam por aprovação da PROGRAD.</p>
                )}
                <div className="field">
                  <label htmlFor="motivo">Motivo da solicitação</label>
                  <textarea
                    id="motivo"
                    rows={3}
                    placeholder="Ex: Apresentação de projeto final, monitoria, reunião de colegiado…"
                    value={form.motivo}
                    onChange={(e) => setForm({ ...form, motivo: e.target.value })}
                  />
                </div>
              </>
            ) : (
              <>
                <p className="reserva-modal-aviso">A grade fixa vale para todo o semestre e tem prioridade máxima sobre solicitações avulsas.</p>
                <div className="field">
                  <label htmlFor="codigoMateria">Código da matéria</label>
                  <input
                    id="codigoMateria"
                    placeholder="Ex: ESW202"
                    value={form.codigoMateria}
                    onChange={(e) => setForm({ ...form, codigoMateria: e.target.value })}
                  />
                </div>
                <div className="field">
                  <label htmlFor="nomeMateria">Nome da matéria</label>
                  <input
                    id="nomeMateria"
                    placeholder="Ex: Engenharia de Software II"
                    value={form.nomeMateria}
                    onChange={(e) => setForm({ ...form, nomeMateria: e.target.value })}
                  />
                </div>
                <div className="field">
                  <label htmlFor="professorResponsavel">Professor responsável</label>
                  <input
                    id="professorResponsavel"
                    placeholder="Nome do professor"
                    value={form.professorResponsavel}
                    onChange={(e) => setForm({ ...form, professorResponsavel: e.target.value })}
                  />
                </div>
              </>
            )}

            {erroForm && <p className="login-erro" role="alert">{erroForm}</p>}

            <div className="reserva-modal-actions">
              <button className="btn btn-secondary" onClick={fechar}>Cancelar</button>
              <button className="btn btn-primary" onClick={handleConfirmar} disabled={!formValido || enviando}>
                {enviando ? 'Enviando…' : form.tipo === 'fixa' ? 'Cadastrar aula fixa' : 'Enviar solicitação'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
