import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { ApiError } from '../lib/api'
import logoUfcat from '../assets/ufcat-logo.png'
import './login.css'

export default function TrocarSenha() {
  const navigate = useNavigate()
  const { estaAutenticado, deveAlterarSenha, trocarSenha, carregando } = useAuth()
  const [senhaAtual, setSenhaAtual] = useState('')
  const [senhaNova, setSenhaNova] = useState('')
  const [confirmacao, setConfirmacao] = useState('')
  const [erro, setErro] = useState('')
  const [enviando, setEnviando] = useState(false)

  if (carregando) return null
  if (!estaAutenticado) return <Navigate to="/login" replace />
  // Quem já trocou a senha não tem o que fazer aqui.
  if (!deveAlterarSenha) return <Navigate to="/painel" replace />

  async function aoEnviar(evento) {
    evento.preventDefault()
    setErro('')

    if (senhaNova.length < 8) {
      setErro('A nova senha precisa ter pelo menos 8 caracteres.')
      return
    }
    if (senhaNova !== confirmacao) {
      setErro('A confirmação não bate com a nova senha.')
      return
    }

    setEnviando(true)
    try {
      await trocarSenha(senhaAtual, senhaNova)
      navigate('/painel', { replace: true })
    } catch (e) {
      setErro(e instanceof ApiError ? e.message : 'Não foi possível trocar a senha. Tente novamente.')
    } finally {
      setEnviando(false)
    }
  }

  return (
    <div className="login-page">
      <section className="login-painel">
        <div className="login-conteudo">
          <div className="login-marca">
            <img src={logoUfcat} alt="UFCAT" className="login-marca-logo" />
            <p className="login-marca-nome">SAGS - Sistema de Alocação e Gerenciamento de Salas</p>
          </div>

          <h1>Troque sua senha inicial</h1>
          <p className="login-aviso">
            Este é o seu primeiro acesso. Por segurança, defina uma senha só sua antes de continuar.
          </p>

          <form onSubmit={aoEnviar} className="login-form">
            <div className="field">
              <label htmlFor="senhaAtual">Senha inicial (recebida da PROGRAD)</label>
              <input
                id="senhaAtual"
                type="password"
                required
                value={senhaAtual}
                onChange={(e) => setSenhaAtual(e.target.value)}
                autoComplete="current-password"
              />
            </div>
            <div className="field">
              <label htmlFor="senhaNova">Nova senha</label>
              <input
                id="senhaNova"
                type="password"
                required
                minLength={8}
                value={senhaNova}
                onChange={(e) => setSenhaNova(e.target.value)}
                autoComplete="new-password"
              />
            </div>
            <div className="field">
              <label htmlFor="confirmacao">Confirmar nova senha</label>
              <input
                id="confirmacao"
                type="password"
                required
                minLength={8}
                value={confirmacao}
                onChange={(e) => setConfirmacao(e.target.value)}
                autoComplete="new-password"
              />
            </div>
            {erro && (
              <p className="login-erro" role="alert">
                {erro}
              </p>
            )}
            <button type="submit" className="btn btn-primary login-entrar" disabled={enviando}>
              {enviando ? 'Salvando…' : 'Trocar senha e continuar'}
            </button>
          </form>
        </div>
      </section>

      <section className="login-destaque" aria-hidden="true">
        <p>
          <strong>Quase lá.</strong>
          Depois de trocar a senha você já tem acesso completo ao sistema.
        </p>
      </section>
    </div>
  )
}
