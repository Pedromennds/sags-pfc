// Cálculo de horas úteis (dias de semana) decorridas — usado para o SLA de
// resposta de 24h definido com a PROGRAD (fins de semana não contam).
export function horasUteisDesde(dataISO) {
  const inicio = new Date(dataISO)
  const fim = new Date()
  if (Number.isNaN(inicio.getTime()) || inicio >= fim) return 0

  let horas = 0
  const cursor = new Date(inicio)
  while (cursor < fim) {
    const diaSemana = cursor.getDay() // 0 = domingo, 6 = sábado
    if (diaSemana !== 0 && diaSemana !== 6) horas += 1
    cursor.setHours(cursor.getHours() + 1)
  }
  return horas
}

// A API devolve horários com segundos ("07:10:00"); a tela mostra só hora e minuto ("07:10").
export function hhmm(horario) {
  return horario ? horario.slice(0, 5) : ''
}

export function formatarEspera(horas) {
  if (horas < 1) return 'menos de 1h'
  if (horas < 24) return `${horas}h úteis`
  const dias = Math.floor(horas / 24)
  const resto = horas % 24
  return resto === 0 ? `${dias}d úteis` : `${dias}d ${resto}h úteis`
}

const diaSemanaIndice = { dom: 0, seg: 1, ter: 2, qua: 3, qui: 4, sex: 5, sab: 6 }

// Próxima ocorrência de um dia da semana (ex: 'seg') a partir de amanhã, no formato YYYY-MM-DD.
export function proximaDataParaDia(diaId) {
  const alvo = diaSemanaIndice[diaId]
  const data = new Date()
  data.setHours(0, 0, 0, 0)
  data.setDate(data.getDate() + 1)
  while (data.getDay() !== alvo) {
    data.setDate(data.getDate() + 1)
  }
  return data.toISOString().slice(0, 10)
}

const nomesDia = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado']

// "04/12 (quinta-feira)" — data curta com o dia da semana
export function rotuloData(dataISO) {
  const d = new Date(`${dataISO}T00:00:00`)
  const dia = String(d.getDate()).padStart(2, '0')
  const mes = String(d.getMonth() + 1).padStart(2, '0')
  return `${dia}/${mes} (${nomesDia[d.getDay()]})`
}

// Primeira data (YYYY-MM-DD) cujo horário ainda respeita a antecedência mínima de 48h
export function primeiraDataValida(horaHHMM) {
  const d = new Date(Date.now() + 48 * 60 * 60 * 1000)
  const iso = (x) => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`
  if (horasAteDataHora(iso(d), horaHHMM) < 48) d.setDate(d.getDate() + 1)
  return iso(d)
}

// Horas corridas entre agora e uma data+hora específica (pode ser negativo se já passou).
export function horasAteDataHora(dataISO, horaHHMM) {
  const [h, m] = horaHHMM.split(':').map(Number)
  const alvo = new Date(`${dataISO}T00:00:00`)
  alvo.setHours(h, m, 0, 0)
  return Math.round((alvo.getTime() - Date.now()) / (60 * 60 * 1000))
}

// "Quinta-feira, 24 de setembro" — data atual por extenso, com inicial maiúscula
export function dataDeHojePorExtenso() {
  const texto = new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long' })
  return texto.charAt(0).toUpperCase() + texto.slice(1)
}
