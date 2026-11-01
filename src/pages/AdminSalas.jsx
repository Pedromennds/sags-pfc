import { useEffect, useState } from 'react'
import { Plus, Pencil, Trash2, X, Wrench } from 'lucide-react'
import AdminLayout from '../components/admin/AdminLayout'
import ConfirmDialog from '../components/ui/ConfirmDialog'
import { useToast } from '../context/ToastContext'
import { ApiError, blocosApi, salasApi } from '../lib/api'
import './admin-salas.css'

const vazio = { numero: '', bloco: '', andar: 1, capacidade: 40, projetor: false, arCondicionado: false, status: 'disponivel' }

export default function AdminSalas() {
  const [salas, setSalas] = useState([])
  const [blocos, setBlocos] = useState([])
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
        const [listaSalas, listaBlocos] = await Promise.all([salasApi.listar(), blocosApi.listar()])
        if (cancelado) return
        setSalas(listaSalas)
        setBlocos(listaBlocos)
        if (listaBlocos.length > 0) {
          setForm((f) => (f.bloco ? f : { ...f, bloco: listaBlocos[0].id }))
        }
      } catch (e) {
        if (!cancelado) setErroLista(e instanceof ApiError ? e.message : 'Não foi possível carregar as salas.')
      } finally {
        if (!cancelado) setCarregando(false)
      }
    }
    carregar()
    return () => { cancelado = true }
  }, [])

  function abrirNovo() {
    setEditando(null)
    setForm({ ...vazio, bloco: blocos[0]?.id ?? '' })
    setErroForm('')
    setModalAberto(true)
  }

  function abrirEdicao(sala) {
    setEditando(sala.id)
    setForm({
      numero: sala.numero,
      bloco: sala.bloco,
      andar: sala.andar,
      capacidade: sala.capacidade,
      projetor: sala.projetor,
      arCondicionado: sala.ar_condicionado,
      status: sala.status,
    })
    setErroForm('')
    setModalAberto(true)
  }

  async function salvar(e) {
    e.preventDefault()
    setErroForm('')
    setSalvando(true)
    const dados = {
      numero: form.numero,
      bloco: Number(form.bloco),
      andar: Number(form.andar),
      capacidade: Number(form.capacidade),
      projetor: form.projetor,
      arCondicionado: form.arCondicionado,
      status: form.status,
    }
    try {
      if (editando) {
        const atualizada = await salasApi.atualizar(editando, dados)
        setSalas((prev) => prev.map((s) => (s.id === editando ? atualizada : s)))
      } else {
        const criada = await salasApi.criar(dados)
        setSalas((prev) => [criada, ...prev])
      }
      setModalAberto(false)
    } catch (e2) {
      setErroForm(e2 instanceof ApiError ? e2.message : 'Não foi possível salvar a sala.')
    } finally {
      setSalvando(false)
    }
  }

  // Exclusão passa por confirmação: a sala só sai da lista depois que o admin confirma
  const [salaParaExcluir, setSalaParaExcluir] = useState(null)
  const [excluindo, setExcluindo] = useState(false)

  async function confirmarExclusao() {
    setExcluindo(true)
    try {
      await salasApi.excluir(salaParaExcluir.id)
      setSalas((prev) => prev.filter((s) => s.id !== salaParaExcluir.id))
      mostrarToast(`Sala ${salaParaExcluir.numero} excluída.`, 'info')
      setSalaParaExcluir(null)
    } catch (e) {
      mostrarToast(e instanceof ApiError ? e.message : 'Não foi possível excluir a sala.', 'aviso')
    } finally {
      setExcluindo(false)
    }
  }

  return (
    <AdminLayout secaoAtivaId="salas">
      <div className="as-toolbar">
          <button className="btn btn-primary" onClick={abrirNovo} disabled={blocos.length === 0}>
            <Plus size={16} /> Nova sala
          </button>
        </div>

      {erroLista && <p className="login-erro" role="alert">{erroLista}</p>}
      {carregando ? (
        <p className="sala-sem-recurso">Carregando salas…</p>
      ) : (
        <div className="card as-table-card">
          <p className="scroll-hint">Arraste para o lado para ver todas as colunas →</p>
          <table className="as-table">
            <thead>
              <tr>
                <th>Sala</th>
                <th>Bloco</th>
                <th>Capacidade</th>
                <th>Recursos</th>
                <th>Status</th>
                <th aria-label="Ações"></th>
              </tr>
            </thead>
            <tbody>
              {salas.map((sala) => {
                const emManutencao = sala.status === 'manutencao'
                return (
                  <tr key={sala.id}>
                    <td className="as-numero">{sala.numero}</td>
                    <td>{sala.bloco_nome}</td>
                    <td>{sala.capacidade} pessoas</td>
                    <td className="as-recursos-col">
                      {[sala.projetor && 'Projetor', sala.ar_condicionado && 'Ar-condicionado'].filter(Boolean).join(', ') || <span className="sala-sem-recurso">—</span>}
                    </td>
                    <td>
                      <span className={`badge badge-${emManutencao ? 'manutencao' : 'disponivel'}`}>
                        <span className="badge-dot" />
                        {emManutencao ? 'Manutenção' : 'Disponível'}
                      </span>
                    </td>
                    <td className="as-acoes">
                      <button className="btn-ghost as-icon-btn" onClick={() => abrirEdicao(sala)} aria-label="Editar"><Pencil size={15} /></button>
                      <button className="btn-danger-ghost as-icon-btn" onClick={() => setSalaParaExcluir(sala)} aria-label="Remover"><Trash2 size={15} /></button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      {modalAberto && (
        <div className="reserva-modal-backdrop" onClick={() => setModalAberto(false)}>
          <div className="card reserva-modal" onClick={(e) => e.stopPropagation()}>
            <div className="reserva-modal-head">
              <h3>{editando ? 'Editar sala' : 'Nova sala'}</h3>
              <button className="btn-ghost reserva-modal-close" onClick={() => setModalAberto(false)}><X size={16} /></button>
            </div>
            <form onSubmit={salvar}>
              <div className="field">
                <label htmlFor="numero">Número da sala</label>
                <input id="numero" required placeholder="Ex: 205" value={form.numero} onChange={(e) => setForm({ ...form, numero: e.target.value })} />
              </div>
              <div className="field">
                <label htmlFor="bloco">Bloco didático</label>
                <select id="bloco" value={form.bloco} onChange={(e) => setForm({ ...form, bloco: e.target.value })}>
                  {blocos.map((b) => <option key={b.id} value={b.id}>{b.nome}</option>)}
                </select>
              </div>
              <div className="field">
                <label htmlFor="andar">Andar</label>
                <input id="andar" type="number" min="1" required value={form.andar} onChange={(e) => setForm({ ...form, andar: e.target.value })} />
              </div>
              <div className="field">
                <label htmlFor="capacidade">Capacidade máxima</label>
                <input id="capacidade" type="number" min="1" required value={form.capacidade} onChange={(e) => setForm({ ...form, capacidade: e.target.value })} />
              </div>
              <div className="field">
                <label>Recursos</label>
                <div className="checkbox-group">
                  <label className="checkbox-row">
                    <input type="checkbox" checked={form.projetor} onChange={(e) => setForm({ ...form, projetor: e.target.checked })} />
                    <span>Projetor</span>
                  </label>
                  <label className="checkbox-row">
                    <input type="checkbox" checked={form.arCondicionado} onChange={(e) => setForm({ ...form, arCondicionado: e.target.checked })} />
                    <span>Ar-condicionado</span>
                  </label>
                </div>
              </div>
              <div className="field">
                <label htmlFor="status">Status</label>
                <select id="status" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                  <option value="disponivel">Disponível</option>
                  <option value="manutencao">Em manutenção</option>
                </select>
                {form.status === 'manutencao' && (
                  <p className="as-aviso-manutencao"><Wrench size={12} /> A sala ficará bloqueada para reservas enquanto estiver em manutenção.</p>
                )}
              </div>
              {erroForm && <p className="login-erro" role="alert">{erroForm}</p>}
              <div className="reserva-modal-actions">
                <button type="button" className="btn btn-secondary" onClick={() => setModalAberto(false)}>Cancelar</button>
                <button type="submit" className="btn btn-primary" disabled={salvando}>
                  {salvando ? 'Salvando…' : 'Salvar sala'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {salaParaExcluir && (
        <ConfirmDialog
          titulo="Excluir sala"
          mensagem={`Tem certeza que deseja excluir a sala ${salaParaExcluir.numero}? Essa ação também remove o histórico de reservas dessa sala e não pode ser desfeita.`}
          textoConfirmar={excluindo ? 'Excluindo…' : 'Excluir sala'}
          onConfirmar={confirmarExclusao}
          onCancelar={() => setSalaParaExcluir(null)}
        />
      )}
    </AdminLayout>
  )
}
