import { useEffect, useState } from 'react'
import { Plus, X, Building2 } from 'lucide-react'
import AdminLayout from '../components/admin/AdminLayout'
import ConfirmDialog from '../components/ui/ConfirmDialog'
import { ApiError, blocosApi, salasApi } from '../lib/api'
import { useToast } from '../context/ToastContext'
import './blocos-didaticos.css'

function textoSalasAssociadas(quantidade) {
  if (quantidade === 0) return 'Nenhuma sala associada a esse bloco'
  if (quantidade === 1) return '1 sala associada a esse bloco'
  return `${quantidade} salas associadas a esse bloco`
}

export default function BlocosDidaticos() {
  const [blocos, setBlocos] = useState([])
  const [salas, setSalas] = useState([])
  const [carregando, setCarregando] = useState(true)
  const [erroLista, setErroLista] = useState('')

  // null = modal fechado; { id: null } = criando; { id: 'x' } = editando
  const [blocoEmEdicao, setBlocoEmEdicao] = useState(null)
  const [nome, setNome] = useState('')
  const [andares, setAndares] = useState(3)
  const [erroForm, setErroForm] = useState('')
  const [salvando, setSalvando] = useState(false)
  const [blocoParaExcluir, setBlocoParaExcluir] = useState(null)
  const [excluindo, setExcluindo] = useState(false)
  const mostrarToast = useToast()

  const estaEditando = Boolean(blocoEmEdicao?.id)

  useEffect(() => {
    let cancelado = false
    async function carregar() {
      setCarregando(true)
      setErroLista('')
      try {
        const [listaBlocos, listaSalas] = await Promise.all([blocosApi.listar(), salasApi.listar()])
        if (cancelado) return
        setBlocos(listaBlocos)
        setSalas(listaSalas)
      } catch (e) {
        if (!cancelado) setErroLista(e instanceof ApiError ? e.message : 'Não foi possível carregar os blocos.')
      } finally {
        if (!cancelado) setCarregando(false)
      }
    }
    carregar()
    return () => { cancelado = true }
  }, [])

  function contarSalas(blocoId) {
    return salas.filter((s) => s.bloco === blocoId).length
  }

  function abrirCriacao() {
    setBlocoEmEdicao({ id: null })
    setNome('')
    setAndares(3)
    setErroForm('')
  }

  function abrirEdicao(bloco) {
    setBlocoEmEdicao(bloco)
    setNome(bloco.nome)
    setAndares(bloco.andares)
    setErroForm('')
  }

  function fecharModal() {
    setBlocoEmEdicao(null)
    setNome('')
  }

  async function salvar(evento) {
    evento.preventDefault()
    const nomeLimpo = nome.trim()
    if (!nomeLimpo) return

    setErroForm('')
    setSalvando(true)
    try {
      if (estaEditando) {
        const atualizado = await blocosApi.atualizar(blocoEmEdicao.id, { nome: nomeLimpo, andares: Number(andares) })
        setBlocos((prev) => prev.map((b) => (b.id === atualizado.id ? atualizado : b)))
        mostrarToast('Bloco atualizado.', 'sucesso')
      } else {
        const criado = await blocosApi.criar({ nome: nomeLimpo, andares: Number(andares) })
        setBlocos((prev) => [...prev, criado])
        mostrarToast('Bloco criado.', 'sucesso')
      }
      fecharModal()
    } catch (e) {
      setErroForm(e instanceof ApiError ? e.message : 'Não foi possível salvar o bloco.')
    } finally {
      setSalvando(false)
    }
  }

  async function confirmarExclusao() {
    setExcluindo(true)
    try {
      await blocosApi.excluir(blocoParaExcluir.id)
      setBlocos((prev) => prev.filter((b) => b.id !== blocoParaExcluir.id))
      mostrarToast(`${blocoParaExcluir.nome} excluído.`, 'info')
      setBlocoParaExcluir(null)
    } catch (e) {
      // Bloco é PROTECT em relação às salas — apagar um bloco com salas cadastradas falha no banco.
      mostrarToast(e instanceof ApiError ? e.message : 'Não foi possível excluir o bloco. Verifique se não há salas cadastradas nele.', 'aviso')
    } finally {
      setExcluindo(false)
    }
  }

  return (
    <AdminLayout secaoAtivaId="blocos">
      <div className="as-toolbar">
        <button className="btn btn-primary" onClick={abrirCriacao}>
          <Plus size={16} /> Novo bloco
        </button>
      </div>

      {erroLista && <p className="login-erro" role="alert">{erroLista}</p>}
      {carregando ? (
        <p className="sala-sem-recurso">Carregando blocos…</p>
      ) : (
        <div className="bd-lista">
          {blocos.map((bloco) => (
            <div key={bloco.id} className="card bd-item">
              <span className="bd-icon"><Building2 size={24} /></span>
              <div className="bd-info">
                <p className="bd-nome">{bloco.nome}</p>
                <p className="bd-detalhe">{textoSalasAssociadas(contarSalas(bloco.id))} · {bloco.andares} andares</p>
              </div>
              <div className="bd-acoes">
                <button className="btn btn-secondary btn-sm" onClick={() => abrirEdicao(bloco)}>Editar</button>
                <button className="btn btn-danger-ghost-outline btn-sm" onClick={() => setBlocoParaExcluir(bloco)}>Excluir</button>
              </div>
            </div>
          ))}
        </div>
      )}

      {blocoEmEdicao && (
        <div className="reserva-modal-backdrop" onClick={fecharModal}>
          <form className="card reserva-modal" onClick={(e) => e.stopPropagation()} onSubmit={salvar}>
            <div className="reserva-modal-head">
              <h3>{estaEditando ? 'Editar bloco didático' : 'Novo bloco didático'}</h3>
              <button type="button" className="btn-ghost reserva-modal-close" onClick={fecharModal} aria-label="Fechar"><X size={16} /></button>
            </div>
            {estaEditando && (
              <p className="reserva-modal-resumo">{textoSalasAssociadas(contarSalas(blocoEmEdicao.id))}</p>
            )}
            <div className="field">
              <label htmlFor="nome-bloco">Nome do bloco</label>
              <input id="nome-bloco" autoFocus required placeholder="Ex: Bloco Didático III" value={nome} onChange={(e) => setNome(e.target.value)} />
            </div>
            <div className="field">
              <label htmlFor="andares-bloco">Número de andares</label>
              <input id="andares-bloco" type="number" min="1" required value={andares} onChange={(e) => setAndares(e.target.value)} />
            </div>
            {erroForm && <p className="login-erro" role="alert">{erroForm}</p>}
            <div className="reserva-modal-actions">
              <button type="button" className="btn btn-secondary" onClick={fecharModal}>Cancelar</button>
              <button type="submit" className="btn btn-primary" disabled={!nome.trim() || salvando}>
                {salvando ? 'Salvando…' : estaEditando ? 'Salvar alterações' : 'Criar bloco'}
              </button>
            </div>
          </form>
        </div>
      )}

      {blocoParaExcluir && (
        <ConfirmDialog
          titulo="Excluir bloco didático"
          mensagem={
            contarSalas(blocoParaExcluir.id) > 0
              ? `O ${blocoParaExcluir.nome} possui ${textoSalasAssociadas(contarSalas(blocoParaExcluir.id)).toLowerCase()}. Remova ou realoque essas salas antes de excluir o bloco.`
              : `Tem certeza que deseja excluir o ${blocoParaExcluir.nome}?`
          }
          textoConfirmar={excluindo ? 'Excluindo…' : 'Excluir bloco'}
          onConfirmar={confirmarExclusao}
          onCancelar={() => setBlocoParaExcluir(null)}
        />
      )}
    </AdminLayout>
  )
}
