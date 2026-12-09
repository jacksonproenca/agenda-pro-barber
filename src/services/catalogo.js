// Regras do catálogo (serviços e produtos) usadas em mais de um lugar.

// Serviços que o sistema já usava antes do cadastro existir.
// Servem como lista de reserva enquanto o barbeiro não cadastra os dele.
export const SERVICOS_PADRAO = [
  { id: 'padrao-corte', nome: 'Corte masculino', duracao: 60, preco: 0, padrao: true },
  { id: 'padrao-barba', nome: 'Barba', duracao: 30, preco: 0, padrao: true },
  { id: 'padrao-corte-barba', nome: 'Corte + Barba', duracao: 90, preco: 0, padrao: true }
]

// Atendimentos antigos podem não ter o campo "duracao" salvo.
// Nesse caso a duração é descoberta pelo nome do serviço.
export const DURACAO_PELO_NOME = Object.fromEntries(
  SERVICOS_PADRAO.map((servico) => [servico.nome, servico.duracao])
)

export function duracaoDoAgendamento(item) {
  return item.duracao || DURACAO_PELO_NOME[item.servico] || 60
}

export function formatarPreco(valor) {
  return Number(valor || 0).toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL'
  })
}
