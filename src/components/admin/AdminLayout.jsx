import Topbar from '../layout/Topbar'
import AdminSectionSelect from './AdminSectionSelect'

export default function AdminLayout({ secaoAtivaId, acao, children }) {
  return (
    <>
      <Topbar
        title="Painel administrativo"
        subtitle="Gerencie salas, calendário, usuários e a grade fixa do semestre"
      />
      <div className="page-body">
        <div className="admin-cabecalho">
          <AdminSectionSelect secaoAtivaId={secaoAtivaId} />
          {acao && <div className="admin-acao">{acao}</div>}
        </div>
        {children}
      </div>
    </>
  )
}
