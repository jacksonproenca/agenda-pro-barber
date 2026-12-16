import { describe, expect, it } from 'vitest'
import { temConflito } from './conflitos'

const existente = {
  id: 'a', data: '2026-12-16', horario: '10:00', duracao: 60, status: 'Confirmado'
}

const novo = (horario, duracao = 30, data = '2026-12-16') => ({ data, horario, duracao })

describe('temConflito', () => {
  it('bloqueia horários que se sobrepõem', () => {
    expect(temConflito(novo('10:30'), [existente])).toBe(true)
    expect(temConflito(novo('09:45'), [existente])).toBe(true)
  })

  it('permite atendimentos encostados um no outro', () => {
    expect(temConflito(novo('11:00'), [existente])).toBe(false)
    expect(temConflito(novo('09:30'), [existente])).toBe(false)
  })

  it('enxerga o atendimento que atravessa a meia-noite', () => {
    const noturno = { ...existente, data: '2026-12-15', horario: '23:30', duracao: 60 }
    expect(temConflito(novo('00:15'), [noturno])).toBe(true)
    expect(temConflito(novo('00:30'), [noturno])).toBe(false)
  })

  it('ignora os cancelados e o próprio atendimento em edição', () => {
    expect(temConflito(novo('10:00'), [{ ...existente, status: 'Cancelado' }])).toBe(false)
    expect(temConflito(novo('10:00'), [existente], 'a')).toBe(false)
  })

  it('descobre a duração de registros antigos pelo nome do serviço', () => {
    const antigo = { ...existente, duracao: undefined, servico: 'Corte + Barba' }
    expect(temConflito(novo('11:15'), [antigo])).toBe(true)
  })
})
