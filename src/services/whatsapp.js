// Funções puras do lembrete por WhatsApp (sem Firebase, fáceis de testar).
// O telefone é guardado só com dígitos, no formato nacional: DDD + número
// (10 ou 11 dígitos). O código do país (55) é acrescentado só no link.

const DIAS_SEMANA = [
  'domingo',
  'segunda-feira',
  'terça-feira',
  'quarta-feira',
  'quinta-feira',
  'sexta-feira',
  'sábado'
]

// Deixa só dígitos e tira o 55 do início quando vier com código do país
// (ex.: colado de um contato). Limita a 11 dígitos.
export function normalizarTelefone(valor) {
  let digitos = String(valor ?? '').replace(/\D/g, '')

  if (digitos.length > 11 && digitos.startsWith('55')) {
    digitos = digitos.slice(2)
  }

  return digitos.slice(0, 11)
}

// Máscara enquanto digita: (11) 91234-5678 ou (11) 1234-5678
export function formatarTelefone(valor) {
  const d = normalizarTelefone(valor)

  if (d.length === 0) return ''
  if (d.length <= 2) return `(${d}`
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`
}

export function telefoneValido(valor) {
  const d = normalizarTelefone(valor)
  return d.length === 10 || d.length === 11
}

function diferencaEmDias(dataBase, dataComparada) {
  const [a1, m1, d1] = dataBase.split('-').map(Number)
  const [a2, m2, d2] = dataComparada.split('-').map(Number)
  return Math.round((Date.UTC(a2, m2 - 1, d2) - Date.UTC(a1, m1 - 1, d1)) / 86400000)
}

// "hoje", "amanhã" ou "sexta-feira (12/12)"
export function descreverDia(data, hoje) {
  const diferenca = diferencaEmDias(hoje, data)

  if (diferenca === 0) return 'hoje'
  if (diferenca === 1) return 'amanhã'

  const [ano, mes, dia] = data.split('-').map(Number)
  const semana = DIAS_SEMANA[new Date(Date.UTC(ano, mes - 1, dia)).getUTCDay()]
  return `${semana} (${String(dia).padStart(2, '0')}/${String(mes).padStart(2, '0')})`
}

export function montarMensagemLembrete({ item, hoje, nomeBarbeiro }) {
  const primeiroNome = (item.clienteNome || '').trim().split(/\s+/)[0]
  const quem = nomeBarbeiro ? ` Aqui é o ${nomeBarbeiro}.` : ''

  return (
    `Olá${primeiroNome ? `, ${primeiroNome}` : ''}! 👋${quem} ` +
    `Passando para lembrar do seu horário: ${descreverDia(item.data, hoje)} ` +
    `às ${item.horario} (${item.servico}). ` +
    'Pode confirmar sua presença? Se precisar remarcar, é só avisar por aqui.'
  )
}

// Devolve null se o atendimento não tem telefone válido.
export function montarLinkWhatsApp({ item, hoje, nomeBarbeiro }) {
  const telefone = normalizarTelefone(item.clienteTelefone)

  if (!telefoneValido(telefone)) return null

  const texto = montarMensagemLembrete({ item, hoje, nomeBarbeiro })
  return `https://wa.me/55${telefone}?text=${encodeURIComponent(texto)}`
}
