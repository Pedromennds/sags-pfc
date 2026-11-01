import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { ApiError } from '../lib/api'
import logoUfcat from '../assets/ufcat-logo.png'
import './login.css'

export default function Login() {
  const navigate = useNavigate()
  const { entrar } = useAuth()
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [erro, setErro] = useState('')
  const [enviando, setEnviando] = useState(false)

  async function aoEnviar(evento) {
    evento.preventDefault()
    setErro('')
    setEnviando(true)
    try {
      await entrar(email, senha)
      navigate('/painel', { replace: true })
    } catch (e) {
      setErro(e instanceof ApiError ? e.message : 'Não foi possível entrar. Tente novamente.')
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

          <h1>Entre na sua conta</h1>

          <form onSubmit={aoEnviar} className="login-form">
            <div className="field">
              <label htmlFor="email">E-mail institucional</label>
              <input
                id="email"
                type="email"
                placeholder="seunome@ufcat.edu.br"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="username"
              />
            </div>
            <div className="field">
              <label htmlFor="senha">Senha</label>
              <input
                id="senha"
                type="password"
                placeholder="••••••••••"
                required
                value={senha}
                onChange={(e) => setSenha(e.target.value)}
                autoComplete="current-password"
              />
            </div>
            {erro && (
              <p className="login-erro" role="alert">
                {erro}
              </p>
            )}
            <button type="submit" className="btn btn-primary login-entrar" disabled={enviando}>
              {enviando ? 'Entrando…' : 'Entrar'}
            </button>
          </form>

          <a href="#" className="login-recuperar">Esqueci minha senha</a>
          <p className="login-aviso">Seu acesso é criado por um representante da PROGRAD. Não há cadastro aberto neste sistema.</p>
        </div>
      </section>

      <section className="login-destaque" aria-hidden="true">
        <p>
          <strong>Reserve uma sala em poucos cliques.</strong>
          Encontre o espaço ideal, consulte a disponibilidade e faça sua reserva de forma simples e rápida.
        </p>
      </section>
    </div>
  )
}
