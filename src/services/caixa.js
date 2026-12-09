// Contas do caixa: períodos (dia, semana, mês) e resumo financeiro.
// São funções puras (não usam Firebase nem React), por isso são fáceis de testar.

import { STATUS, arredondar, somarProdutos } from './atendimento'

// As datas do sistema são textos "AAAA-MM-DD". Usamos meio-dia ao criar o
// Date para o fuso horário e o horário de verão nunca mudarem o dia.
function paraData(texto) {
  return new Date(`${texto}T12:00:00`)
}

function paraTexto(data) {
  return [
    data.getFullYear(),
    String(data.getMonth() + 1).padStart(2, '0'),
    String(data.getDate()).padStart(2, '0')
  ].join('-')
}

export function somarDias(texto, quantidade) {
  const data = paraData(texto)
  data.setDate(data.getDate() + quantidade)
  return paraTexto(data)
}

// Vai para o dia 1 antes de somar os meses, para 31/01 + 1 mês não virar março.
function somarMeses(texto, quantidade) {
  const data = paraData(texto)
  data.setDate(1)
  data.setMonth(data.getMonth() + quantidade)
  return paraTexto(data)
}

// Devolve o primeiro e o último dia do período (os dois entram na conta).
// A semana vai de segunda a domingo.
export function intervaloDoPeriodo(tipo, base) {
  if (tipo === 'semana') {
    const diasDesdeSegunda = (paraData(base).getDay() + 6) % 7
    const inicio = somarDias(base, -diasDesdeSegunda)
    return { inicio, fim: somarDias(inicio, 6) }
  }

  if (tipo === 'mes') {
    const data = paraData(base)
    const inicio = paraTexto(new Date(data.getFullYear(), data.getMonth(), 1, 12))
    const fim = paraTexto(new Date(data.getFullYear(), data.getMonth() + 1, 0, 12))
    return { inicio, fim }
  }

  return { inicio: base, fim: base }
}

// Anda para o período anterior (direcao = -1) ou seguinte (direcao = 1).
export function deslocarPeriodo(tipo, base, direcao) {
  if (tipo === 'semana') return somarDias(base, 7 * direcao)
  if (tipo === 'mes') return somarMeses(base, direcao)
  return somarDias(base, direcao)
}

function agruparPor(lista, chave) {
  const mapa = new Map()

  lista.forEach((item) => {
    const atual = mapa.get(item[chave]) || { nome: item[chave], quantidade: 0, total: 0 }
    atual.quantidade += item.quantidade
    atual.total += item.total
    mapa.set(item[chave], atual)
  })

  return [...mapa.values()].map((item) => ({ ...item, total: arredondar(item.total) }))
}

// Resume os atendimentos entre "inicio" e "fim" (inclusive).
// O atendimento conta no dia em que aconteceu (campo "data"), e não no dia
// em que foi concluído, assim fechar um atendimento atrasado não bagunça o caixa.
export function resumirCaixa(agendamentos, inicio, fim) {
  const doPeriodo = agendamentos.filter(
    (item) => item.data && item.data >= inicio && item.data <= fim
  )

  const concluidos = doPeriodo.filter((item) => item.status === STATUS.CONCLUIDO)
  const faltas = doPeriodo.filter((item) => item.status === STATUS.FALTOU)
  const pendentes = doPeriodo.filter((item) => item.status === STATUS.CONFIRMADO)
  const cancelados = doPeriodo.filter((item) => item.status === STATUS.CANCELADO)

  const valorTotal = (item) => Number(item.valorTotal) || 0

  const faturamento = arredondar(concluidos.reduce((soma, item) => soma + valorTotal(item), 0))
  const faturamentoServicos = arredondar(
    concluidos.reduce((soma, item) => soma + (Number(item.valorServico) || 0), 0)
  )
  const faturamentoProdutos = arredondar(
    concluidos.reduce((soma, item) => soma + somarProdutos(item.produtos || []), 0)
  )

  // Faltas contam sobre quem tinha hora marcada e já foi resolvido.
  const resolvidos = concluidos.length + faltas.length
  const taxaFaltas = resolvidos > 0 ? (faltas.length / resolvidos) * 100 : null

  const servicos = agruparPor(
    concluidos.map((item) => ({
      nome: item.servico || 'Sem nome',
      quantidade: 1,
      total: Number(item.valorServico) || 0
    })),
    'nome'
  ).sort((a, b) => b.total - a.total || a.nome.localeCompare(b.nome, 'pt-BR'))

  const produtos = agruparPor(
    concluidos.flatMap((item) =>
      (item.produtos || []).map((produto) => ({
        nome: produto.nome,
        quantidade: produto.quantidade,
        total: produto.preco * produto.quantidade
      }))
    ),
    'nome'
  ).sort((a, b) => b.quantidade - a.quantidade || a.nome.localeCompare(b.nome, 'pt-BR'))

  // Movimento por dia (só dias com atendimento concluído), em ordem de data.
  const porDia = new Map()
  concluidos.forEach((item) => {
    const dia = porDia.get(item.data) || { data: item.data, quantidade: 0, total: 0 }
    dia.quantidade += 1
    dia.total += valorTotal(item)
    porDia.set(item.data, dia)
  })

  const dias = [...porDia.values()]
    .map((dia) => ({ ...dia, total: arredondar(dia.total) }))
    .sort((a, b) => a.data.localeCompare(b.data))

  return {
    faturamento,
    faturamentoServicos,
    faturamentoProdutos,
    concluidos: concluidos.length,
    ticketMedio: concluidos.length > 0 ? arredondar(faturamento / concluidos.length) : 0,
    faltas: faltas.length,
    taxaFaltas,
    pendentes: pendentes.length,
    previsto: arredondar(pendentes.reduce((soma, item) => soma + (Number(item.valor) || 0), 0)),
    cancelados: cancelados.length,
    servicos,
    produtos,
    dias
  }
}
