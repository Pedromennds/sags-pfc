import { useEffect, useState } from 'react'
import { Plus, Pencil, Trash2, X, ShieldCheck } from 'lucide-react'
import AdminLayout from '../components/admin/AdminLayout'
import ConfirmDialog from '../components/ui/ConfirmDialog'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { ApiError, permissoesApi, usuariosApi } from '../lib/api'
import './gestao-usuarios.css'

const vazio = { nome: '', email: '', papel: '', permissoes: [], senhaInicial: '' }

export default function GestaoUsuarios() {
  const [usuarios, setUsuarios] = useState([])
  const [permissoesDisponiveis, setPermissoesDisponiveis] = useState([])
  const [carregando, setCarregando] = useState(true)
  const [erroLista, setErroLista] = useState('')

  const [modalAberto, setModalAberto] = useState(false)
  const [editando, setEditando] = useState(null)
  const [form, setForm] = useState(vazio)
  const [erroForm, setErroForm] = useState('')
  const [salvando, setSalvando] = useState(false)

  const mostrarToast = useToast()

  useEffect(() => {
    let cancelado = false
    async function carregar() {
      setCarregando(true)
      setErroLista('')
      try {
        const [listaUsuarios, listaPermissoes] = await Promise.all([
          usuariosApi.listar(),
          permissoesApi.listar(),
        ])
        if (cancelado) return
        setUsuarios(listaUsuarios)
        // mantém o shape {id, label} que o resto da tela já usa, com id = codigo
        setPermissoesDisponiveis(listaPermissoes.map((p) => ({ id: p.codigo, label: p.nome })))
      } catch (e) {
        if (!cancelado) setErroLista(e instanceof ApiError ? e.message : 'Não foi possível carregar os usuários.')
      } finally {
        if (!cancelado) setCarregando(false)
      }
    }
    carregar()
    return () => {
      cancelado = true
    }
  }, [])

  function abrirNovo() {
    setEditando(null)
    setForm(vazio)
    setErroForm('')
    setModalAberto(true)
  }

  function abrirEdicao(usuario) {
    setEditando(usuario.id)
    setForm({ nome: usuario.nome, email: usuario.email, papel: usuario.papel, permissoes: usuario.permissoes, senhaInicial: '' })
    setErroForm('')
    setModalAberto(true)
  }

  function alternarPermissao(id) {
    setForm((prev) => ({
      ...prev,
      permissoes: prev.permissoes.includes(id) ? prev.permissoes.filter((p) => p !== id) : [...prev.permissoes, id],
    }))
  }

  // Exclusão: somente administradores (permissão gerenciar_usuarios), exige justificativa
  // e fica registrada na auditoria pelo próprio backend. Ninguém pode excluir a própria conta
  // — "excluir" aqui na verdade desativa o acesso, as reservas/histórico do usuário permanecem.
  const { usuarioAtual, possuiPermissao } = useAuth()
  const [usuarioParaExcluir, setUsuarioParaExcluir] = useState(null)
  const [excluindo, setExcluindo] = useState(false)
  const podeExcluir = possuiPermissao('gerenciar_usuarios')

  async function confirmarExclusao(motivo) {
    setExcluindo(true)
    try {
      await usuariosApi.desativar(usuarioParaExcluir.id, motivo)
      setUsuarios((prev) => prev.filter((u) => u.id !== usuarioParaExcluir.id))
      mostrarToast(`Usuário ${usuarioParaExcluir.nome} excluído.`, 'info')
      setUsuarioParaExcluir(null)
    } catch (e) {
      mostrarToast(e instanceof ApiError ? e.message : 'Não foi possível excluir o usuário.', 'aviso')
    } finally {
      setExcluindo(false)
    }
  }

  async function salvar(e) {
    e.preventDefault()
    setErroForm('')
    setSalvando(true)
    try {
      if (editando) {
        const atualizado = await usuariosApi.atualizar(editando, {
          nome: form.nome,
          papel: form.papel,
          permissoes: form.permissoes,
        })
        setUsuarios((prev) => prev.map((u) => (u.id === editando ? atualizado : u)))
        mostrarToast(`Usuário ${atualizado.nome} atualizado.`, 'sucesso')
      } else {
        const criado = await usuariosApi.criar({
          nome: form.nome,
          email: form.email,
          papel: form.papel,
          permissoes: form.permissoes,
          senhaInicial: form.senhaInicial,
        })
        setUsuarios((prev) => [criado, ...prev])
        mostrarToast(`Usuário ${criado.nome} criado. Avise a senha inicial a ele(a) — será exigida a troca no primeiro acesso.`, 'sucesso')
      }
      setModalAberto(false)
    } catch (e) {
      setErroForm(e instanceof ApiError ? e.message : 'Não foi possível salvar o usuário.')
    } finally {
      setSalvando(false)
    }
  }

  return (
    <AdminLayout secaoAtivaId="usuarios">
      <div className="as-toolbar">
        <button className="btn btn-primary" onClick={abrirNovo}>
          <Plus size={16} /> Novo usuário
        </button>
      </div>

        {erroLista && <p className="login-erro" role="alert">{erroLista}</p>}
        {carregando ? (
          <p className="sala-sem-recurso">Carregando usuários…</p>
        ) : (
        <div className="gu-lista">
          {usuarios.map((usuario) => (
            <div key={usuario.id} className="card gu-item">
              <div className="gu-avatar">{usuario.nome.split(' ').map(n => n[0]).slice(0, 2).join('')}</div>
              <div className="gu-info">
                <p className="gu-nome">{usuario.nome}</p>
                <p className="gu-email">{usuario.email}</p>
              </div>
              <span className="gu-papel">{usuario.papel}</span>
              <div className="gu-permissoes">
                {usuario.permissoes.length > 0 ? (
                  usuario.permissoes.map((pid) => {
                    const perm = permissoesDisponiveis.find((p) => p.id === pid)
                    return <span key={pid} className="gu-permissao-tag">{perm?.label ?? pid}</span>
                  })
                ) : (
                  <span className="sala-sem-recurso">Sem permissões atribuídas</span>
                )}
              </div>
              <div className="gu-acoes">
                <button className="btn-ghost as-icon-btn" onClick={() => abrirEdicao(usuario)} aria-label="Editar usuário"><Pencil size={15} /></button>
                {podeExcluir && usuario.id !== usuarioAtual.id && (
                  <button className="btn-danger-ghost as-icon-btn" onClick={() => setUsuarioParaExcluir(usuario)} aria-label="Excluir usuário"><Trash2 size={15} /></button>
                )}
              </div>
            </div>
          ))}
        </div>
        )}

      {modalAberto && (
        <div className="reserva-modal-backdrop" onClick={() => setModalAberto(false)}>
          <div className="card reserva-modal gu-modal" onClick={(e) => e.stopPropagation()}>
            <div className="reserva-modal-head">
              <h3>{editando ? 'Editar usuário' : 'Novo usuário'}</h3>
              <button className="btn-ghost reserva-modal-close" onClick={() => setModalAberto(false)}><X size={16} /></button>
            </div>
            <form onSubmit={salvar}>
              <div className="field">
                <label htmlFor="nome">Nome</label>
                <input id="nome" required placeholder="Nome completo" value={form.nome} onChange={(e) => setForm({ ...form, nome: e.target.value })} />
              </div>
              <div className="field">
                <label htmlFor="email">E-mail institucional</label>
                <input
                  id="email"
                  type="email"
                  required
                  disabled={Boolean(editando)}
                  placeholder="nome@ufcat.edu.br"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                />
                {editando && <p className="login-aviso">O e-mail não pode ser alterado depois de criado.</p>}
              </div>
              {!editando && (
                <div className="field">
                  <label htmlFor="senhaInicial">Senha inicial</label>
                  <input
                    id="senhaInicial"
                    type="password"
                    required
                    minLength={8}
                    placeholder="Mínimo de 8 caracteres"
                    value={form.senhaInicial}
                    onChange={(e) => setForm({ ...form, senhaInicial: e.target.value })}
                    autoComplete="new-password"
                  />
                  <p className="login-aviso">Repasse essa senha ao usuário — ele(a) será obrigado(a) a trocá-la no primeiro acesso.</p>
                </div>
              )}
              <div className="field">
                <label htmlFor="papel">Papel</label>
                <input id="papel" required placeholder="Ex: Docente, Secretaria de curso, Setor PROGRAD" value={form.papel} onChange={(e) => setForm({ ...form, papel: e.target.value })} />
              </div>
              <div className="field">
                <label><ShieldCheck size={14} style={{ verticalAlign: '-2px', marginRight: 4 }} />Permissões</label>
                <div className="checkbox-group">
                  {permissoesDisponiveis.map((perm) => (
                    <label key={perm.id} className="checkbox-row">
                      <input type="checkbox" checked={form.permissoes.includes(perm.id)} onChange={() => alternarPermissao(perm.id)} />
                      <span>{perm.label}</span>
                    </label>
                  ))}
                </div>
              </div>
              {erroForm && <p className="login-erro" role="alert">{erroForm}</p>}
              <div className="reserva-modal-actions">
                <button type="button" className="btn btn-secondary" onClick={() => setModalAberto(false)}>Cancelar</button>
                <button type="submit" className="btn btn-primary" disabled={salvando}>
                  {salvando ? 'Salvando…' : 'Salvar usuário'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {usuarioParaExcluir && (
        <ConfirmDialog
          titulo="Excluir usuário"
          mensagem={`${usuarioParaExcluir.nome} perderá o acesso ao SAGS. Essa ação fica registrada na auditoria.`}
          textoConfirmar="Excluir usuário"
          exigirMotivo
          rotuloMotivo="Justificativa da exclusão"
          placeholderMotivo="Ex: Servidor desligado da instituição."
          onConfirmar={confirmarExclusao}
          onCancelar={() => setUsuarioParaExcluir(null)}
        />
      )}
    </AdminLayout>
  )
}
