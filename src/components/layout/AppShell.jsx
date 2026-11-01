import { Navigate, Outlet } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import TopNav from './TopNav'
import MobileNav from './MobileNav'
import './app-shell.css'

export default function AppShell() {
  const { estaAutenticado, deveAlterarSenha, carregando } = useAuth()

  // Ainda conferindo se existe sessão salva (token no localStorage) — evita
  // mandar pro /login por um instante antes da sessão ser restaurada.
  if (carregando) return null

  // Qualquer rota interna sem sessão ativa volta para o login
  if (!estaAutenticado) return <Navigate to="/login" replace />

  // Usuário criado por um admin com senha inicial não acessa o resto do
  // sistema até trocar a senha.
  if (deveAlterarSenha) return <Navigate to="/trocar-senha" replace />

  return (
    <div className="app-shell">
      <TopNav />
      <MobileNav />
      <main className="app-content">
        <Outlet />
      </main>
    </div>
  )
}
