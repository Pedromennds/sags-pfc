import { useEffect, useMemo, useRef, useState, Fragment } from 'react'
import { useParams, Link } from 'react-router-dom'
import { ChevronLeft, Users, X, Projector, Snowflake, Wrench, FileDown, Plus } from 'lucide-react'
import Topbar from '../components/layout/Topbar'
import { ApiError, horariosApi, reservasApi, salasApi } from '../lib/api'
import { proximaDataParaDia, horasAteDataHora, hhmm, rotuloData, primeiraDataValida } from '../lib/tempoUtil'
import { useToast } from '../context/ToastContext'
import './sala-detalhe.css'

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
  // Aula fixa: um ou mais pares dia + horário cadastrados de uma vez
  const [slots, setSlots] = useState([])
  const proximoIdSlot = useRef(1)
  // Resultado da consulta ao servidor: a sala está livre na data escolhida (solicitação avulsa)?
  const [disp, setDisp] = useState({ estado: 'neutro' })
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
        setReservasFixas(listaReservas.filter((r) => r.tipo === 'fixa' && !['cancelada', 'recusada'].includes(r.status)))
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

  const emManutencao = sala?.status === 'manutencao'

  const horarioSelecionado = selecionado ? horarios.find((h) => h.id === selecionado.horarioId) : null

  const horasAntecedencia = (form.tipo === 'avulsa' && form.data && horarioSelecionado)
    ? horasAteDataHora(form.data, horarioSelecionado.inicio)
    : null
  const antecedenciaInsuficiente = horasAntecedencia !== null && horasAntecedencia < ANTECEDENCIA_MINIMA_HORAS

  // Pergunta ao servidor se a data escolhida está livre (aula fixa, outra solicitação, manutenção, bloqueio)
  useEffect(() => {
    if (!selecionado || form.tipo !== 'avulsa' || !form.data || !horarioSelecionado || antecedenciaInsuficiente) {
      setDisp({ estado: 'neutro' })
      return undefined
    }
    let cancelado = false
    setDisp({ estado: 'verificando' })
    reservasApi.disponibilidade({ sala: id, horario: horarioSelecionado.id, data: form.data })
      .then((r) => { if (!cancelado) setDisp(r.disponivel ? { estado: 'livre' } : { estado: 'indisponivel', motivo: r.motivo }) })
      .catch(() => { if (!cancelado) setDisp({ estado: 'neutro' }) })
    return () => { cancelado = true }
  }, [selecionado, form.tipo, form.data, horarioSelecionado, antecedenciaInsuficiente, id])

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
    try {
      if (form.tipo === 'fixa') {
        const criadas = await reservasApi.criarFixas({
          sala: sala.id,
          codigo_materia: form.codigoMateria,
          nome_materia: form.nomeMateria,
          professor_responsavel: form.professorResponsavel,
          horarios: slots.map((s) => ({ dia_semana: s.diaId, horario: s.horarioId })),
        })
        setReservasFixas((prev) => [...prev, ...criadas])
        mostrarToast(
          criadas.length === 1
            ? 'Aula fixa cadastrada na grade do semestre.'
            : `Aula fixa cadastrada em ${criadas.length} horários da grade do semestre.`,
          'sucesso',
        )
      } else {
        await reservasApi.criar({ sala: sala.id, horario: horarioSelecionado.id, tipo: 'avulsa', data: form.data, motivo: form.motivo })
        mostrarToast('Solicitação enviada. Você será avisado assim que houver uma decisão.', 'sucesso')
      }
      setSelecionado(null)
      setForm(formVazio)
      setSlots([])
    } catch (e) {
      setErroForm(e instanceof ApiError ? e.message : 'Não foi possível enviar a reserva.')
    } finally {
      setEnviando(false)
    }
  }

  function fechar() {
    setSelecionado(null)
    setForm(formVazio)
    setSlots([])
    setErroForm('')
  }

  function novoSlot(diaId, horarioId) {
    return { id: proximoIdSlot.current++, diaId, horarioId }
  }
  function adicionarSlot() {
    const ultimo = slots[slots.length - 1]
    setSlots((prev) => [...prev, novoSlot(ultimo.diaId, ultimo.horarioId)])
  }
  function alterarSlot(slotId, campo, valor) {
    setSlots((prev) => prev.map((s) => (s.id === slotId ? { ...s, [campo]: valor } : s)))
  }
  function removerSlot(slotId) {
    setSlots((prev) => (prev.length > 1 ? prev.filter((s) => s.id !== slotId) : prev))
  }

  function clicarSlot(d, h, ocupacao) {
    if (emManutencao) return
    if (ocupacao) {
      mostrarToast(`Horário já ocupado: ${ocupacao.nome_materia} — Prof. ${ocupacao.professor_responsavel} (${d.label}, ${hhmm(h.inicio)}–${hhmm(h.fim)}).`, 'aviso')
      return
    }
    setSelecionado({ diaId: d.id, horarioId: h.id })
    setSlots([novoSlot(d.id, h.id)])
    setErroForm('')
    setForm((f) => ({ ...formVazio, tipo: f.tipo, data: proximaDataParaDia(d.id) }))
  }

  // Aula fixa: cada par dia + horário não pode estar ocupado na grade nem repetido no formulário
  function problemaDoSlot(s, i) {
    const d = diasSemana.find((x) => x.id === s.diaId)
    const h = horarios.find((x) => x.id === s.horarioId)
    const rotulo = `${d.label} ${hhmm(h.inicio)}–${hhmm(h.fim)}`
    const ocupacao = ocupacoes[`${s.diaId}-${s.horarioId}`]
    if (ocupacao) return `${rotulo} já está ocupado por ${ocupacao.nome_materia}.`
    if (slots.findIndex((x) => x.diaId === s.diaId && x.horarioId === s.horarioId) !== i) return `${rotulo} foi adicionado mais de uma vez.`
    return ''
  }
  const problemasSlots = slots.map(problemaDoSlot)

  // O que ainda falta preencher (aparece acima do botão, que fica desabilitado enquanto houver pendência)
  const faltas = (form.tipo === 'fixa'
    ? [['código da matéria', form.codigoMateria], ['nome da matéria', form.nomeMateria], ['professor responsável', form.professorResponsavel]]
    : [['data', form.data], ['motivo', form.motivo]]
  ).filter(([, valor]) => !valor.trim()).map(([nome]) => nome)

  // Aviso da data escolhida (solicitação avulsa): menos de 48h, indisponível ou livre
  const quando = (form.tipo === 'avulsa' && form.data && horarioSelecionado)
    ? `${rotuloData(form.data)} às ${hhmm(horarioSelecionado.inicio)}`
    : ''
  let avisoData = null
  if (quando && antecedenciaInsuficiente) {
    avisoData = { livre: false, texto: `Faltam menos de 48h para ${quando}. Escolha uma data a partir de ${rotuloData(primeiraDataValida(horarioSelecionado.inicio))}.` }
  } else if (quando && disp.estado === 'indisponivel') {
    avisoData = { livre: false, texto: `Indisponível em ${quando}. ${disp.motivo}` }
  } else if (quando && disp.estado === 'livre') {
    avisoData = { livre: true, texto: `Sala livre em ${quando}.` }
  }

  const bloqueado = form.tipo === 'fixa'
    ? problemasSlots.some(Boolean)
    : antecedenciaInsuficiente || disp.estado === 'indisponivel' || disp.estado === 'verificando'
  const formValido = faltas.length === 0 && !bloqueado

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
            <p className="sala-info-nota">A grade mostra só as aulas fixas. Solicitações avulsas dependem da data: escolha a data no formulário para ver se o horário está livre.</p>
          </div>

          <div className={`card horario-grid-card ${emManutencao ? 'is-disabled' : ''}`}>
            <p className="horario-grid-dica">Arraste para o lado para ver todos os dias →</p>
            <div className="horario-grid-scroll">
              <div className="horario-grid" style={{ gridTemplateColumns: `84px repeat(${diasSemana.length}, 1fr)` }}>
                <div className="hg-cell hg-corner">Horário</div>
                {diasSemana.map((d) => (
                  <div key={d.id} className="hg-cell hg-dia-header">{d.label}</div>
                ))}

                {horarios.map((h) => (
                  <Fragment key={h.id}>
                    <div className="hg-cell hg-hora">
                      <strong>{hhmm(h.inicio)}</strong>
                      <span>{hhmm(h.fim)}</span>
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
                          title={ocupacao ? `${ocupacao.nome_materia} — ${ocupacao.usuario_nome}` : emManutencao ? 'Sala em manutenção' : `Reservar ${d.label}, ${hhmm(h.inicio)}–${hhmm(h.fim)}`}
                        />
                      )
                    })}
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
              {form.tipo === 'fixa'
                ? `Sala ${sala.numero}`
                : `Sala ${sala.numero} · ${diasSemana.find(d => d.id === selecionado.diaId)?.label} · ${hhmm(horarioSelecionado?.inicio)}–${hhmm(horarioSelecionado?.fim)}`}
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
                {avisoData && (
                  <p className={`reserva-modal-status ${avisoData.livre ? 'is-livre' : 'is-bloqueado'}`} role="status">{avisoData.texto}</p>
                )}
                <p className="reserva-modal-aviso">Solicitações avulsas precisam ser feitas com no mínimo 48h de antecedência e passam por aprovação da Pró-Reitoria de Graduação (PROGRAD).</p>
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
                <div className="reserva-slots">
                  <p className="reserva-slots-titulo">Dias e horários da aula</p>
                  <div>
                  {slots.map((s) => (
                    <div key={s.id} className="reserva-slot">
                      <select value={s.diaId} onChange={(e) => alterarSlot(s.id, 'diaId', e.target.value)} aria-label="Dia da semana">
                        {diasSemana.map((d) => <option key={d.id} value={d.id}>{d.label}</option>)}
                      </select>
                      <select value={s.horarioId} onChange={(e) => alterarSlot(s.id, 'horarioId', Number(e.target.value))} aria-label="Horário">
                        {horarios.map((h) => <option key={h.id} value={h.id}>{hhmm(h.inicio)}–{hhmm(h.fim)}</option>)}
                      </select>
                      <button type="button" className="btn-ghost reserva-slot-remover" onClick={() => removerSlot(s.id)} aria-label="Remover este dia e horário">
                        <X size={16} />
                      </button>
                    </div>
                  ))}
                  </div>
                  <button type="button" className="reserva-slot-add" onClick={adicionarSlot}><Plus size={14} /> Adicionar outro dia e horário</button>
                  {problemasSlots.some(Boolean) && (
                    <p className="reserva-modal-status is-bloqueado" role="status">{problemasSlots.filter(Boolean).join(' ')}</p>
                  )}
                </div>
              </>
            )}

            {erroForm && <p className="login-erro" role="alert">{erroForm}</p>}

            <p className="reserva-modal-falta" role="status">{faltas.length ? `Para enviar, preencha: ${faltas.join(', ')}.` : ''}</p>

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
