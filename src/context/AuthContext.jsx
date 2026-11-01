import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { auth, getToken } from '../lib/api'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [usuarioAtual, setUsuarioAtual] = useState(null)
  // Enquanto confere se existe uma sessão salva (token no localStorage),
  // ninguém pode ser redirecionado pra /login por engano.
  const [carregando, setCarregando] = useState(true)

  useEffect(() => {
    let cancelado = false
    async function restaurarSessao() {
      if (!getToken()) {
        setCarregando(false)
        return
      }
      try {
        const usuario = await auth.me()
        if (!cancelado) setUsuarioAtual(usuario)
      } catch {
        // token inválido/expirado — segue sem sessão, Login cuida do resto
      } finally {
        if (!cancelado) setCarregando(false)
      }
    }
    restaurarSessao()
    return () => {
      cancelado = true
    }
  }, [])

  const entrar = useCallback(async (email, senha) => {
    const usuario = await auth.login(email, senha)
    setUsuarioAtual(usuario)
    return usuario
  }, [])

  const sair = useCallback(() => {
    setUsuarioAtual(null)
    auth.logout().catch(() => {
      // mesmo se a chamada de logout falhar, a sessão local já foi encerrada
    })
  }, [])

  const trocarSenha = useCallback(async (senhaAtual, senhaNova) => {
    const usuario = await auth.trocarSenha(senhaAtual, senhaNova)
    setUsuarioAtual(usuario)
    return usuario
  }, [])

  const possuiPermissao = useCallback(
    (permissaoId) => Boolean(usuarioAtual?.permissoes.includes(permissaoId)),
    [usuarioAtual],
  )

  const estaAutenticado = usuarioAtual !== null
  const deveAlterarSenha = Boolean(usuarioAtual?.deve_alterar_senha)

  const value = useMemo(
    () => ({
      usuarioAtual,
      estaAutenticado,
      deveAlterarSenha,
      carregando,
      entrar,
      sair,
      trocarSenha,
      possuiPermissao,
    }),
    [usuarioAtual, estaAutenticado, deveAlterarSenha, carregando, entrar, sair, trocarSenha, possuiPermissao],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth precisa estar dentro de um AuthProvider')
  return ctx
}
