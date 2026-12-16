import { describe, expect, it } from 'vitest'
import { STATUS } from './atendimento'
import { deslocarPeriodo, intervaloDoPeriodo, resumirCaixa } from './caixa'

describe('intervaloDoPeriodo', () => {
  it('a semana vai de segunda a domingo', () => {
    // 16/12/2026 é uma quarta-feira
    expect(intervaloDoPeriodo('semana', '2026-12-16')).toEqual({
      inicio: '2026-12-14',
      fim: '2026-12-20'
    })
  })

  it('domingo pertence à semana que começou na segunda anterior', () => {
    expect(intervaloDoPeriodo('semana', '2026-12-20').inicio).toBe('2026-12-14')
  })

  it('o mês termina no último dia, inclusive em fevereiro bissexto', () => {
    expect(intervaloDoPeriodo('mes', '2028-02-10')).toEqual({
      inicio: '2028-02-01',
      fim: '2028-02-29'
    })
  })
})

describe('deslocarPeriodo', () => {
  it('avançar um mês a partir do dia 31 não pula fevereiro', () => {
    expect(deslocarPeriodo('mes', '2026-01-31', 1)).toBe('2026-02-01')
  })

  it('voltar um dia atravessa a virada do ano', () => {
    expect(deslocarPeriodo('dia', '2026-01-01', -1)).toBe('2025-12-31')
  })
})

describe('resumirCaixa', () => {
  const agendamentos = [
    {
      data: '2026-12-14', status: STATUS.CONCLUIDO, servico: 'Corte',
      valorServico: 40, valorTotal: 59.9,
      produtos: [{ nome: 'Pomada', preco: 19.9, quantidade: 1 }]
    },
    { data: '2026-12-15', status: STATUS.CONCLUIDO, servico: 'Barba', valorServico: 30, valorTotal: 30 },
    { data: '2026-12-15', status: STATUS.FALTOU, servico: 'Corte', valor: 40, valorTotal: 0 },
    { data: '2026-12-16', status: STATUS.CONFIRMADO, servico: 'Corte', valor: 40 },
    { data: '2026-12-16', status: STATUS.CANCELADO, servico: 'Corte', valor: 40 },
    { data: '2026-12-21', status: STATUS.CONCLUIDO, servico: 'Corte', valorServico: 500, valorTotal: 500 }
  ]

  const resumo = resumirCaixa(agendamentos, '2026-12-14', '2026-12-20')

  it('soma só os concluídos dentro do período', () => {
    expect(resumo.concluidos).toBe(2)
    expect(resumo.faturamento).toBe(89.9)
    expect(resumo.faturamentoServicos).toBe(70)
    expect(resumo.faturamentoProdutos).toBe(19.9)
    expect(resumo.ticketMedio).toBe(44.95)
  })

  it('separa faltas, cancelados e o valor previsto', () => {
    expect(resumo.faltas).toBe(1)
    expect(resumo.taxaFaltas).toBeCloseTo(33.33, 1)
    expect(resumo.cancelados).toBe(1)
    expect(resumo.previsto).toBe(40)
  })

  it('sem atendimentos, não divide por zero', () => {
    const vazio = resumirCaixa([], '2026-12-14', '2026-12-20')
    expect(vazio.ticketMedio).toBe(0)
    expect(vazio.taxaFaltas).toBeNull()
  })
})
