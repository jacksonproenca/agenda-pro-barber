import { describe, expect, it } from 'vitest'
import { interpretarAgendamentoPorVoz } from './agendamentoPorVoz'
import { SERVICOS_PADRAO } from './catalogo'

// 16/12/2026 é uma quarta-feira
const entender = (frase) =>
  interpretarAgendamentoPorVoz(frase, { hoje: '2026-12-16', servicos: SERVICOS_PADRAO })

describe('interpretarAgendamentoPorVoz', () => {
  it('entende nome, dia, horário e serviço', () => {
    const resultado = entender('João amanhã às 3 da tarde corte e barba')
    expect(resultado).toMatchObject({ clienteNome: 'João', data: '2026-12-17', horario: '15:00' })
    expect(resultado.servico.nome).toBe('Corte + Barba')
  })

  it('entende dia da semana e telefone', () => {
    expect(entender('Agendar Pedro Souza sexta 14h30 barba telefone 11 91234 5678')).toMatchObject({
      clienteNome: 'Pedro Souza',
      clienteTelefone: '11912345678',
      data: '2026-12-18',
      horario: '14:30'
    })
  })

  it('entende "dez e meia" e dia do mês', () => {
    expect(entender('Carlos dia 20 às dez e meia corte')).toMatchObject({
      data: '2026-12-20',
      horario: '10:30'
    })
  })

  it('dia que já passou vai para o mês seguinte', () => {
    expect(entender('Ana dia 5 às 9 horas barba').data).toBe('2027-01-05')
  })

  it('devolve vazio o que não entendeu', () => {
    expect(entender('Marcos')).toMatchObject({ clienteNome: 'Marcos', data: null, horario: null, servico: null })
  })
})
