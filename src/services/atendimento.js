// Situações possíveis de um atendimento e contas do fechamento.

export const STATUS = {
  CONFIRMADO: 'Confirmado',
  CANCELADO: 'Cancelado',
  CONCLUIDO: 'Concluído',
  FALTOU: 'Faltou'
}

// Atendimentos que já foram resolvidos: não aparecem em "próximos
// atendimentos" e não podem mais ser editados (só reabertos).
export const STATUS_ENCERRADOS = [STATUS.CONCLUIDO, STATUS.FALTOU]

// Arredonda para 2 casas, evitando resultados como 39.900000000000006.
export function arredondar(valor) {
  return Math.round(valor * 100) / 100
}

// Soma preço x quantidade de uma lista de produtos vendidos.
export function somarProdutos(produtos = []) {
  return arredondar(
    produtos.reduce((total, produto) => total + produto.preco * produto.quantidade, 0)
  )
}
