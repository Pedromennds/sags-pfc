import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { CalendarCheck, Clock3, XCircle, DoorOpen, Wrench, ArrowRight, MapPin } from 'lucide-react'
import Topbar from '../components/layout/Topbar'
import { blocosApi, reservasApi, salasApi } from '../lib/api'
import { useAuth } from '../context/AuthContext'
import { dataDeHojePorExtenso } from '../lib/tempoUtil'
import './dashboard.css'

const PERMISSOES_ADMIN = ['gerenciar_salas', 'gerenciar_usuarios', 'gerenciar_calendario', 'gerenciar_grade_fixa', 'ver_auditoria']

export default function Dashboard() {
  const { usuarioAtual, possuiPermissao } = useAuth()
  const ehAdministrador = PERMISSOES_ADMIN.some(possuiPermissao)

  const [salas, setSalas] = useState([])
  const [blocos, setBlocos] = useState([])
  const [reservas, setReservas] = useState([])
  const [carregando, setCarregando] = useState(true)

  useEffect(() => {
    let cancelado = false
    async function carregar() {
      setCarregando(true)
      try {
        const [listaSalas, listaBlocos, listaReservas] = await Promise.all([
          salasApi.listar(),
          blocosApi.listar(),
          ehAdministrador ? reservasApi.listar() : reservasApi.listar({ minhas: true }),
        ])
        if (cancelado) return
        setSalas(listaSalas)
        setBlocos(listaBlocos)
        setReservas(listaReservas)
      } catch {
        // painel inicial: uma falha aqui não deve travar a navegação do resto do app
      } finally {
        if (!cancelado) setCarregando(false)
      }
    }
    carregar()
    return () => { cancelado = true }
  }, [ehAdministrador])

  const primeiroNome = usuarioAtual.nome.split(' ')[0]

  return (
    <>
      <Topbar title={`Bem-vindo, ${primeiroNome}`} subtitle={dataDeHojePorExtenso()} />
      <div className="page-body dashboard">
        {ehAdministrador
          ? <CardsAdministrador salas={salas} reservas={reservas} />
          : <CardsUsuarioComum reservas={reservas} />}

        <section className="dash-grid">
          {ehAdministrador
            ? <PainelSolicitacoesPendentes reservas={reservas} />
            : <PainelMinhasReservas reservas={reservas} />}
          <PainelBlocosDidaticos blocos={blocos} salas={salas} />
        </section>
        {carregando && <p className="sala-sem-recurso">Carregando…</p>}
      </div>
    </>
  )
}

function CardsUsuarioComum({ reservas }) {
  const confirmadas = reservas.filter((r) => r.status === 'confirmada').length
  const pendentes = reservas.filter((r) => r.status === 'pendente').length
  const canceladas = reservas.filter((r) => r.status === 'cancelada' || r.status === 'recusada').length

  return (
    <section className="dash-stats">
      <StatCard icon={CalendarCheck} numero={confirmadas} label="Reservas confirmadas" cor="laranja" />
      <StatCard icon={Clock3} numero={pendentes} label="Aguardando aprovação" cor="neutro" />
      <StatCard icon={XCircle} numero={canceladas} label="Canceladas ou recusadas" cor="vermelho" />
    </section>
  )
}

function CardsAdministrador({ salas, reservas }) {
  const disponiveis = salas.filter((s) => s.status === 'disponivel').length
  const manutencao = salas.filter((s) => s.status === 'manutencao').length
  // Salas (não reservas) com ao menos uma reserva confirmada hoje: aula fixa do dia da semana ou avulsa na data
  const agora = new Date()
  const diaHoje = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sab'][agora.getDay()]
  const dataHoje = `${agora.getFullYear()}-${String(agora.getMonth() + 1).padStart(2, '0')}-${String(agora.getDate()).padStart(2, '0')}`
  const comReservaHoje = new Set(
    reservas
      .filter((r) => ['confirmada', 'concluida'].includes(r.status))
      .filter((r) => (r.tipo === 'fixa' ? r.dia_semana === diaHoje : r.data === dataHoje))
      .map((r) => r.sala),
  ).size

  return (
    <section className="dash-stats">
      <StatCard icon={DoorOpen} numero={disponiveis} label={`Salas disponíveis (de ${salas.length})`} cor="laranja" />
      <StatCard icon={Wrench} numero={manutencao} label="Em manutenção" cor="neutro" />
      <StatCard icon={CalendarCheck} numero={comReservaHoje} label="Com reserva hoje" cor="neutro" />
    </section>
  )
}

function StatCard({ icon: Icon, numero, label, cor }) {
  return (
    <div className={`dash-stat dash-stat-${cor}`}>
      <span className="dash-stat-icon"><Icon size={22} /></span>
      <div>
        <strong>{numero}</strong>
        <p>{label}</p>
      </div>
    </div>
  )
}

function PainelMinhasReservas({ reservas }) {
  const proximas = reservas.filter((r) => !['cancelada', 'recusada', 'concluida'].includes(r.status))

  return (
    <div className="card dash-panel">
      <div className="dash-panel-head">
        <h2>Minhas próximas reservas</h2>
        <Link to="/minhas-reservas" className="dash-see-all">Ver todas <ArrowRight size={14} /></Link>
      </div>
      <ul className="dash-lista">
        {proximas.slice(0, 2).map((r) => (
          <li key={r.id}>
            <div>
              <p>{r.tipo === 'fixa' ? r.nome_materia : r.motivo}</p>
              <span><MapPin size={12} /> {r.sala_numero} · {r.bloco_nome}</span>
            </div>
            <span className={`badge badge-${r.status}`}>
              <span className="badge-dot" />
              {r.status === 'confirmada' ? 'Confirmada' : 'Pendente'}
            </span>
          </li>
        ))}
        {proximas.length === 0 && <li><div><p>Nenhuma reserva ativa no momento.</p></div></li>}
      </ul>
    </div>
  )
}

function PainelSolicitacoesPendentes({ reservas }) {
  const pendentes = reservas.filter((r) => r.status === 'pendente')

  return (
    <div className="card dash-panel">
      <div className="dash-panel-head">
        <h2>Solicitações pendentes</h2>
        <Link to="/solicitacoes" className="dash-see-all">Ver todas <ArrowRight size={14} /></Link>
      </div>
      <ul className="dash-lista">
        {pendentes.slice(0, 2).map((r) => (
          <li key={r.id}>
            <div>
              <p>{r.tipo === 'fixa' ? r.nome_materia : r.motivo}</p>
              <span><MapPin size={12} /> Sala {r.sala_numero} · {r.usuario_nome}</span>
            </div>
          </li>
        ))}
        {pendentes.length === 0 && <li><div><p>Nenhuma solicitação pendente.</p></div></li>}
      </ul>
    </div>
  )
}

function PainelBlocosDidaticos({ blocos, salas }) {
  return (
    <div className="card dash-panel">
      <div className="dash-panel-head">
        <h2>Blocos didáticos</h2>
      </div>
      <ul className="dash-lista dash-lista-blocos">
        {blocos.map((b) => {
          const totalSalas = salas.filter((s) => s.bloco === b.id).length
          return (
            <li key={b.id}>
              <div>
                <strong>{b.nome}</strong>
                <span>{totalSalas} salas · {b.andares} andares</span>
              </div>
              <Link to={`/salas?bloco=${b.id}`} className="btn btn-secondary btn-sm">Ver salas</Link>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
