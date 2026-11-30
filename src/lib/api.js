// Cliente da API do sags-backend. Sem axios de propósito — é um dos
// pontos que entram na comparação de bundle size do TCC, e fetch nativo
// já resolve tudo que o projeto precisa aqui.

const BASE_URL = import.meta.env.VITE_API_URL ?? 'http://127.0.0.1:8000/api'
const CHAVE_TOKEN = 'sags:token'

export function getToken() {
  try {
    return localStorage.getItem(CHAVE_TOKEN)
  } catch {
    return null
  }
}

function salvarToken(token) {
  try {
    localStorage.setItem(CHAVE_TOKEN, token)
  } catch {
    // localStorage indisponível — sessão some ao recarregar a página
  }
}

function limparToken() {
  try {
    localStorage.removeItem(CHAVE_TOKEN)
  } catch {
    // nada a limpar
  }
}

export class ApiError extends Error {
  constructor(status, dados) {
    super(ApiError.mensagemDe(dados))
    this.status = status
    this.dados = dados
  }

  static mensagemDe(dados) {
    if (!dados) return 'Erro inesperado ao falar com o servidor.'
    if (typeof dados === 'string') return dados
    // DRF costuma devolver {campo: ["erro"]} ou {detail: "erro"} ou {non_field_errors: [...]}
    const primeiraChave = Object.keys(dados)[0]
    const valor = dados[primeiraChave]
    if (Array.isArray(valor)) return valor[0]
    if (typeof valor === 'string') return valor
    return 'Erro inesperado ao falar com o servidor.'
  }
}

async function request(path, { method = 'GET', body, autenticado = true } = {}) {
  const headers = { 'Content-Type': 'application/json' }
  if (autenticado) {
    const token = getToken()
    if (token) headers.Authorization = `Token ${token}`
  }

  const resposta = await fetch(`${BASE_URL}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  })

  if (resposta.status === 204) return null

  const dados = await resposta.json().catch(() => null)

  if (!resposta.ok) {
    throw new ApiError(resposta.status, dados)
  }
  return dados
}

export const auth = {
  async login(email, password) {
    const dados = await request('/auth/login/', {
      method: 'POST',
      body: { email, password },
      autenticado: false,
    })
    salvarToken(dados.token)
    return dados.usuario
  },

  async logout() {
    try {
      await request('/auth/logout/', { method: 'POST' })
    } finally {
      limparToken()
    }
  },

  async me() {
    return request('/auth/me/')
  },

  async trocarSenha(senhaAtual, senhaNova) {
    return request('/auth/trocar-senha/', {
      method: 'POST',
      body: { senha_atual: senhaAtual, senha_nova: senhaNova },
    })
  },
}

export const usuariosApi = {
  async listar() {
    return request('/usuarios/')
  },

  async criar({ nome, email, papel, permissoes, senhaInicial }) {
    return request('/usuarios/', {
      method: 'POST',
      body: { nome, email, papel, permissoes, senha_inicial: senhaInicial },
    })
  },

  async atualizar(id, { nome, papel, permissoes, isActive }) {
    const body = { nome, papel, permissoes }
    if (isActive !== undefined) body.is_active = isActive
    return request(`/usuarios/${id}/`, { method: 'PATCH', body })
  },

  async desativar(id, motivo) {
    return request(`/usuarios/${id}/`, { method: 'DELETE', body: { motivo } })
  },
}

export const permissoesApi = {
  async listar() {
    return request('/permissoes/')
  },
}

export const blocosApi = {
  async listar() {
    return request('/blocos/')
  },
  async criar({ nome, andares }) {
    return request('/blocos/', { method: 'POST', body: { nome, andares } })
  },
  async atualizar(id, { nome, andares }) {
    const body = { nome }
    if (andares !== undefined) body.andares = andares
    return request(`/blocos/${id}/`, { method: 'PATCH', body })
  },
  async excluir(id) {
    return request(`/blocos/${id}/`, { method: 'DELETE' })
  },
}

export const salasApi = {
  async listar({ bloco, status } = {}) {
    const params = new URLSearchParams()
    if (bloco) params.set('bloco', bloco)
    if (status) params.set('status', status)
    const query = params.toString()
    return request(`/salas/${query ? `?${query}` : ''}`)
  },
  async obter(id) {
    return request(`/salas/${id}/`)
  },
  async criar({ numero, bloco, andar, capacidade, projetor, arCondicionado, status }) {
    return request('/salas/', {
      method: 'POST',
      body: { numero, bloco, andar, capacidade, projetor, ar_condicionado: arCondicionado, status },
    })
  },
  async atualizar(id, { numero, bloco, andar, capacidade, projetor, arCondicionado, status }) {
    return request(`/salas/${id}/`, {
      method: 'PATCH',
      body: { numero, bloco, andar, capacidade, projetor, ar_condicionado: arCondicionado, status },
    })
  },
  async excluir(id) {
    return request(`/salas/${id}/`, { method: 'DELETE' })
  },
}

export const horariosApi = {
  async listar() {
    return request('/horarios/')
  },
}

export const excecoesCalendarioApi = {
  async listar() {
    return request('/excecoes-calendario/')
  },
  async criar({ titulo, tipo, dataInicio, dataFim, bloco }) {
    return request('/excecoes-calendario/', {
      method: 'POST',
      body: { titulo, tipo, data_inicio: dataInicio, data_fim: dataFim, bloco: bloco ?? null },
    })
  },
  async excluir(id) {
    return request(`/excecoes-calendario/${id}/`, { method: 'DELETE' })
  },
}

export const reservasApi = {
  async listar({ minhas, status, sala, tipo } = {}) {
    const params = new URLSearchParams()
    if (minhas) params.set('minhas', '1')
    if (status) params.set('status', status)
    if (sala) params.set('sala', sala)
    if (tipo) params.set('tipo', tipo)
    const query = params.toString()
    return request(`/reservas/${query ? `?${query}` : ''}`)
  },
  async criar(dados) {
    return request('/reservas/', { method: 'POST', body: dados })
  },
  // Mesma aula fixa em vários dias/horários, tudo ou nada
  async criarFixas(dados) {
    return request('/reservas/fixas/', { method: 'POST', body: dados })
  },
  // A sala está livre para uma solicitação avulsa nessa data e horário?
  async disponibilidade({ sala, horario, data }) {
    const params = new URLSearchParams({ sala, horario, data })
    return request(`/reservas/disponibilidade/?${params}`)
  },
  async aprovar(id) {
    return request(`/reservas/${id}/aprovar/`, { method: 'POST' })
  },
  async recusar(id, motivo) {
    return request(`/reservas/${id}/recusar/`, { method: 'POST', body: { motivo } })
  },
  async cancelar(id, motivo) {
    return request(`/reservas/${id}/cancelar/`, { method: 'POST', body: { motivo } })
  },
}

export const auditoriaApi = {
  async listar() {
    return request('/auditoria/')
  },
}
