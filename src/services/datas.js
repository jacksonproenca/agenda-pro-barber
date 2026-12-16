// Datas da agenda. São textos "AAAA-MM-DD", sempre no horário local.
// Funções puras, sem React nem Firebase.

function paraTexto(data) {
  return [
    data.getFullYear(),
    String(data.getMonth() + 1).padStart(2, '0'),
    String(data.getDate()).padStart(2, '0')
  ].join('-')
}

export function obterDataLocal(agora = new Date()) {
  return paraTexto(agora)
}

export function formatarData(valor) {
  if (!valor) return ''
  return new Date(`${valor}T12:00:00`).toLocaleDateString('pt-BR', {
    weekday: 'long',
    day: '2-digit',
    month: 'long',
    year: 'numeric'
  })
}

// Meio-dia evita que fuso ou horário de verão mudem o dia.
export function somarDias(valor, quantidade) {
  const data = new Date(`${valor}T12:00:00`)
  data.setDate(data.getDate() + quantidade)
  return paraTexto(data)
}

export function diferencaEmDias(dataBase, dataComparada) {
  const [anoBase, mesBase, diaBase] = dataBase.split('-').map(Number)
  const [anoComp, mesComp, diaComp] = dataComparada.split('-').map(Number)
  const base = Date.UTC(anoBase, mesBase - 1, diaBase)
  const comparada = Date.UTC(anoComp, mesComp - 1, diaComp)
  return Math.round((comparada - base) / 86400000)
}
