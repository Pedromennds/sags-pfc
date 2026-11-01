import { useEffect, useState } from 'react'
import { CheckCircle2, XCircle, Ban, UserPlus, UserCog, UserX, PlusCircle, Pencil, History as HistoryIcon } from 'lucide-react'
import AdminLayout from '../components/admin/AdminLayout'
import { ApiError, auditoriaApi } from '../lib/api'
import './auditoria.css'

const acaoConfig = {
  criacao: { label: 'Criou', verbo: 'criou', icon: PlusCircle, className: 'acao-aprovou' },
  atualizacao: { label: 'Atualizou', verbo: 'atualizou', icon: Pencil, className: '' },
  aprovacao: { label: 'Aprovou', verbo: 'aprovou', icon: CheckCircle2, className: 'acao-aprovou' },
  recusa: { label: 'Recusou', verbo: 'recusou', icon: XCircle, className: 'acao-recusou' },
  cancelamento: { label: 'Cancelou', verbo: 'cancelou', icon: Ban, className: 'acao-cancelou' },
  criacao_usuario: { label: 'Cadastrou usuário', verbo: 'cadastrou um usuário', icon: UserPlus, className: 'acao-aprovou' },
  atualizacao_usuario: { label: 'Atualizou usuário', verbo: 'atualizou um usuário', icon: UserCog, className: '' },
  desativacao_usuario: { label: 'Desativou usuário', verbo: 'desativou um usuário', icon: UserX, className: 'acao-recusou' },
}

const filtros = [
  { id: 'todas', label: 'Todas as ações' },
  { id: 'aprovacao', label: 'Aprovações' },
  { id: 'recusa', label: 'Recusas' },
  { id: 'cancelamento', label: 'Cancelamentos' },
  { id: 'usuarios', label: 'Usuários' },
]

export default function Auditoria() {
  const [registros, setRegistros] = useState([])
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState('')
  const [filtro, setFiltro] = useState('todas')

  useEffect(() => {
    let cancelado = false
    async function carregar() {
      setCarregando(true)
      setErro('')
      try {
        const lista = await auditoriaApi.listar()
        if (!cancelado) setRegistros(lista)
      } catch (e) {
        if (!cancelado) setErro(e instanceof ApiError ? e.message : 'Não foi possível carregar a auditoria.')
      } finally {
        if (!cancelado) setCarregando(false)
      }
    }
    carregar()
    return () => { cancelado = true }
  }, [])

  const registrosFiltrados = filtro === 'todas'
    ? registros
    : filtro === 'usuarios'
      ? registros.filter((r) => r.acao.endsWith('_usuario'))
      : registros.filter((r) => r.acao === filtro)

  return (
    <AdminLayout secaoAtivaId="auditoria">
      <div className="mr-filtros">
        {filtros.map((f) => (
          <button key={f.id} className={`mr-filtro-chip ${filtro === f.id ? 'is-active' : ''}`} onClick={() => setFiltro(f.id)}>
            {f.label}
          </button>
        ))}
      </div>

      {erro && <p className="login-erro" role="alert">{erro}</p>}

      {!carregando && registrosFiltrados.length === 0 ? (
        <div className="card empty-state">
          <HistoryIcon size={20} style={{ marginBottom: 8, opacity: .5 }} />
          <p>Nenhum registro encontrado com esse filtro.</p>
        </div>
      ) : (
        <div className="aud-lista">
          {registrosFiltrados.map((log) => {
            const config = acaoConfig[log.acao] ?? { verbo: log.acao, icon: HistoryIcon, className: '' }
            const Icone = config.icon
            return (
              <div key={log.id} className="card aud-item">
                <span className={`aud-icone ${config.className}`}><Icone size={16} /></span>
                <div className="aud-info">
                  <p><strong>{log.usuario_nome ?? 'Usuário removido'}</strong> {config.verbo}</p>
                  {log.detalhes && <span className="aud-detalhe">{log.detalhes}</span>}
                </div>
                <span className="aud-quando">
                  {new Date(log.criado_em).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                </span>
              </div>
            )
          })}
        </div>
      )}
    </AdminLayout>
  )
}
