import { describe, expect, it } from 'vitest'
import {
  descreverDia,
  formatarTelefone,
  montarLinkWhatsApp,
  normalizarTelefone,
  telefoneValido
} from './whatsapp'

describe('telefone', () => {
  it('tira a máscara e o código do país', () => {
    expect(normalizarTelefone('+55 (11) 91234-5678')).toBe('11912345678')
  })

  it('formata celular e fixo', () => {
    expect(formatarTelefone('11912345678')).toBe('(11) 91234-5678')
    expect(formatarTelefone('1112345678')).toBe('(11) 1234-5678')
  })

  it('exige DDD', () => {
    expect(telefoneValido('91234-5678')).toBe(false)
    expect(telefoneValido('(11) 91234-5678')).toBe(true)
  })
})

describe('lembrete', () => {
  const item = {
    clienteNome: 'João da Silva', clienteTelefone: '11912345678',
    data: '2026-12-17', horario: '15:00', servico: 'Corte'
  }

  it('descreve o dia em relação a hoje', () => {
    expect(descreverDia('2026-12-16', '2026-12-16')).toBe('hoje')
    expect(descreverDia('2026-12-17', '2026-12-16')).toBe('amanhã')
    expect(descreverDia('2026-12-18', '2026-12-16')).toBe('sexta-feira (18/12)')
  })

  it('monta o link com a mensagem', () => {
    const link = montarLinkWhatsApp({ item, hoje: '2026-12-16', nomeBarbeiro: 'Léo' })
    expect(link).toMatch(/^https:\/\/wa\.me\/5511912345678\?text=/)
    expect(decodeURIComponent(link)).toContain('Olá, João!')
    expect(decodeURIComponent(link)).toContain('amanhã às 15:00 (Corte)')
  })

  it('não cria link sem telefone', () => {
    expect(montarLinkWhatsApp({ item: { ...item, clienteTelefone: '' }, hoje: '2026-12-16' })).toBeNull()
  })
})
