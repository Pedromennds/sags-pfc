import { useEffect, useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight, Plus, Trash2, X } from 'lucide-react'
import AdminLayout from '../components/admin/AdminLayout'
import { ApiError, blocosApi, excecoesCalendarioApi } from '../lib/api'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import './calendario.css'

const DIAS_SEMANA = ['DOM', 'SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB']
const NOMES_MES = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
]

const vazio = { titulo: '', dataInicio: '', dataFim: '', bloco: '' }

function paraData(iso) {
  return new Date(`${iso}T00:00:00`)
}

function paraIsoLocal(data) {
  const ano = data.getFullYear()
  const mes = String(data.getMonth() + 1).padStart(2, '0')
  const dia = String(data.getDate()).padStart(2, '0')
  return `${ano}-${mes}-${dia}`
}

function formatarData(iso) {
  return paraData(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', year: 'numeric' })
}

// Monta as semanas do mês (grade de 7 colunas), incluindo dias do mês anterior/seguinte pra preencher a grade
function gerarSemanas(ano, mes) {
  const primeiroDia = new Date(ano, mes, 1)
  const ultimoDia = new Date(ano, mes + 1, 0)
  const inicioGrade = new Date(primeiroDia)
  inicioGrade.setDate(inicioGrade.getDate() - primeiroDia.getDay())

  const dias = []
  const cursor = new Date(inicioGrade)
  while (cursor <= ultimoDia || cursor.getDay() !== 0) {
    dias.push({ data: new Date(cursor), foraDoMes: cursor.getMonth() !== mes })
    cursor.setDate(cursor.getDate() + 1)
    if (dias.length > 42) break
  }

  const semanas = []
  for (let i = 0; i < dias.length; i += 7) semanas.push(dias.slice(i, i + 7))
  return semanas
}

function excecaoNoDia(excecoes, data) {
  const iso = paraIsoLocal(data)
  return excecoes.find((ex) => iso >= ex.data_inicio && iso <= ex.data_fim)
}

export default function Calendario() {
  const [excecoes, setExcecoes] = useState([])
  const [blocos, setBlocos] = useState([])
  const [carregando, setCarregando] = useState(true)
  const [erroLista, setErroLista] = useState('')

  const [modalAberto, setModalAberto] = useState(false)
  const [form, setForm] = useState(vazio)
  const [erroForm, setErroForm] = useState('')
  const [salvando, setSalvando] = useState(false)

  const hoje = new Date()
  const [mesAtual, setMesAtual] = useState(() => new Date(hoje.getFullYear(), hoje.getMonth(), 1))
  const { possuiPermissao } = useAuth()
  const podeEditar = possuiPermissao('gerenciar_calendario')
  const mostrarToast = useToast()

  useEffect(() => {
    let cancelado = false
    async function carregar() {
      setCarregando(true)
      setErroLista('')
      try {
        const [listaExcecoes, listaBlocos] = await Promise.all([
          excecoesCalendarioApi.listar(),
          blocosApi.listar(),
        ])
        if (cancelado) return
        setExcecoes(listaExcecoes)
        setBlocos(listaBlocos)
      } catch (e) {
        if (!cancelado) setErroLista(e instanceof ApiError ? e.message : 'Não foi possível carregar o calendário.')
      } finally {
        if (!cancelado) setCarregando(false)
      }
    }
    carregar()
    return () => { cancelado = true }
  }, [])

  const ano = mesAtual.getFullYear()
  const mes = mesAtual.getMonth()
  const semanas = useMemo(() => gerarSemanas(ano, mes), [ano, mes])

  const excecoesForaDoMes = excecoes.filter((ex) => {
    const inicio = paraData(ex.data_inicio)
    return inicio.getFullYear() !== ano || inicio.getMonth() !== mes
  })

  function mudarMes(delta) {
    setMesAtual(new Date(ano, mes + delta, 1))
  }

  async function salvar(e) {
    e.preventDefault()
    setErroForm('')
    setSalvando(true)
    try {
      const criada = await excecoesCalendarioApi.criar({
        titulo: form.titulo,
        tipo: form.tipo || 'feriado',
        dataInicio: form.dataInicio,
        dataFim: form.dataFim,
        bloco: form.bloco || null,
      })
      setExcecoes((prev) => [criada, ...prev].sort((a, b) => a.data_inicio.localeCompare(b.data_inicio)))
      setModalAberto(false)
      setForm(vazio)
    } catch (e2) {
      setErroForm(e2 instanceof ApiError ? e2.message : 'Não foi possível salvar a exceção.')
    } finally {
      setSalvando(false)
    }
  }

  async function remover(id) {
    try {
      await excecoesCalendarioApi.excluir(id)
      setExcecoes((prev) => prev.filter((e) => e.id !== id))
    } catch (e) {
      mostrarToast(e instanceof ApiError ? e.message : 'Não foi possível remover a exceção.', 'aviso')
    }
  }

  return (
    <AdminLayout secaoAtivaId="calendario">
      <div className="cal-nav-row">
        <div className="cal-nav">
          <button className="cal-nav-seta" onClick={() => mudarMes(-1)} aria-label="Mês anterior"><ChevronLeft size={18} /></button>
          <h2>{NOMES_MES[mes]} de {ano}</h2>
          <button className="cal-nav-seta" onClick={() => mudarMes(1)} aria-label="Próximo mês"><ChevronRight size={18} /></button>
        </div>
        {podeEditar && (
          <button className="btn btn-primary" onClick={() => { setForm(vazio); setErroForm(''); setModalAberto(true) }}>
            <Plus size={16} /> Nova exceção
          </button>
        )}
      </div>

      {erroLista && <p className="login-erro" role="alert">{erroLista}</p>}

      {!carregando && (
      <div className="card cal-grid-card">
        <div className="cal-grid-header">
          {DIAS_SEMANA.map((d) => <span key={d}>{d}</span>)}
        </div>
        {semanas.map((semana, i) => (
          <div className="cal-grid-row" key={i}>
            {semana.map((dia) => {
              const excecao = excecaoNoDia(excecoes, dia.data)
              const ehHoje = dia.data.toDateString() === hoje.toDateString()
              return (
                <div
                  key={paraIsoLocal(dia.data)}
                  className={`cal-dia ${dia.foraDoMes ? 'is-fora-do-mes' : ''} ${excecao ? 'tem-excecao' : ''}`}
                >
                  <span className={`cal-dia-numero ${ehHoje ? 'is-hoje' : ''}`}>{dia.data.getDate()}</span>
                  {excecao && <span className="cal-dia-rotulo" title={excecao.titulo}>{excecao.titulo}</span>}
                </div>
              )
            })}
          </div>
        ))}
      </div>
      )}

      {excecoesForaDoMes.length > 0 && (
        <>
          <h3 className="cal-secao-titulo">Próximas exceções em outros meses</h3>
          <div className="cal-lista">
            {excecoesForaDoMes.map((ex) => {
              return (
                <div key={ex.id} className="card cal-item">
                  <div className="cal-info">
                    <p className="cal-titulo">{ex.titulo}</p>
                    <p className="cal-meta">
                      {ex.data_inicio === ex.data_fim ? formatarData(ex.data_inicio) : `${formatarData(ex.data_inicio)} – ${formatarData(ex.data_fim)}`}
                      {' · '}{ex.escopo}
                    </p>
                  </div>
                  {podeEditar && (
                    <button className="btn-danger-ghost as-icon-btn" onClick={() => remover(ex.id)} aria-label="Remover"><Trash2 size={15} /></button>
                  )}
                </div>
              )
            })}
          </div>
        </>
      )}

      {podeEditar && modalAberto && (
        <div className="reserva-modal-backdrop" onClick={() => setModalAberto(false)}>
          <div className="card reserva-modal" onClick={(e) => e.stopPropagation()}>
            <div className="reserva-modal-head">
              <h3>Nova exceção de calendário</h3>
              <button className="btn-ghost reserva-modal-close" onClick={() => setModalAberto(false)}><X size={16} /></button>
            </div>
            <form onSubmit={salvar}>
              <div className="field">
                <label htmlFor="titulo">Título</label>
                <input id="titulo" required placeholder="Ex: Feriado de Corpus Christi" value={form.titulo} onChange={(e) => setForm({ ...form, titulo: e.target.value })} />
              </div>
              <div className="field">
                <label htmlFor="tipo">Tipo</label>
                <select id="tipo" value={form.tipo ?? 'feriado'} onChange={(e) => setForm({ ...form, tipo: e.target.value })}>
                  <option value="feriado">Feriado</option>
                  <option value="evento">Evento</option>
                  <option value="bloqueio">Bloqueio</option>
                </select>
              </div>
              <div className="cal-datas-row">
                <div className="field">
                  <label htmlFor="dataInicio">Data inicial</label>
                  <input id="dataInicio" type="date" required value={form.dataInicio} onChange={(e) => setForm({ ...form, dataInicio: e.target.value })} />
                </div>
                <div className="field">
                  <label htmlFor="dataFim">Data final</label>
                  <input id="dataFim" type="date" required value={form.dataFim} onChange={(e) => setForm({ ...form, dataFim: e.target.value })} />
                </div>
              </div>
              <div className="field">
                <label htmlFor="escopo">Escopo</label>
                <select id="escopo" value={form.bloco} onChange={(e) => setForm({ ...form, bloco: e.target.value })}>
                  <option value="">Todos os blocos</option>
                  {blocos.map((b) => <option key={b.id} value={b.id}>{b.nome}</option>)}
                </select>
              </div>
              {erroForm && <p className="login-erro" role="alert">{erroForm}</p>}
              <div className="reserva-modal-actions">
                <button type="button" className="btn btn-secondary" onClick={() => setModalAberto(false)}>Cancelar</button>
                <button type="submit" className="btn btn-primary" disabled={salvando}>
                  {salvando ? 'Salvando…' : 'Salvar exceção'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AdminLayout>
  )
}
