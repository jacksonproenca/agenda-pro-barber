// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import * as banco from '../services/agendamentos'
import Agenda from './Agenda'

// Nenhum teste fala com o Firebase de verdade.
vi.mock('../services/firebase', () => ({ db: {}, auth: {} }))
vi.mock('../services/agendamentos')

const HOJE = '2026-12-16'
const marcado = {
  id: 'a1', clienteNome: 'João', clienteTelefone: '11912345678', servico: 'Barba',
  data: HOJE, horario: '15:00', duracao: 30, valor: 30, status: 'Confirmado',
  lembreteEm: null
}

function abrir(agendamentos = []) {
  return render(<Agenda usuario={{ uid: 'u1' }} agendamentos={agendamentos} hoje={HOJE} />)
}

async function preencher(usuario, { nome, hora }) {
  await usuario.type(screen.getByLabelText('Nome do cliente'), nome)
  await usuario.selectOptions(screen.getByLabelText('Hora'), hora)
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(`${HOJE}T08:00:00`) })
  vi.stubGlobal('alert', vi.fn())
  vi.stubGlobal('confirm', vi.fn(() => true))
  vi.stubGlobal('scrollTo', vi.fn())
  banco.buscarAgendamentosProximos.mockResolvedValue([])
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.resetAllMocks()
})

describe('Agenda', () => {
  it('salva um atendimento novo', async () => {
    const usuario = userEvent.setup()
    abrir()
    await preencher(usuario, { nome: 'Pedro', hora: '10' })
    await usuario.click(screen.getByRole('button', { name: /salvar atendimento/i }))

    expect(banco.criarAgendamento).toHaveBeenCalledWith('u1', {
      clienteNome: 'Pedro', clienteTelefone: null, servico: 'Corte masculino',
      servicoId: null, data: HOJE, horario: '10:00', duracao: 60, valor: 0
    })
  })

  it('não salva quando o horário está ocupado', async () => {
    banco.buscarAgendamentosProximos.mockResolvedValue([{ ...marcado, horario: '10:30' }])
    const usuario = userEvent.setup()
    abrir()
    await preencher(usuario, { nome: 'Pedro', hora: '10' })
    await usuario.click(screen.getByRole('button', { name: /salvar atendimento/i }))

    expect(alert).toHaveBeenCalledWith('Este horário já está ocupado!')
    expect(banco.criarAgendamento).not.toHaveBeenCalled()
  })

  it('não agenda em horário que já passou', async () => {
    const usuario = userEvent.setup()
    abrir()
    await preencher(usuario, { nome: 'Pedro', hora: '07' })
    await usuario.click(screen.getByRole('button', { name: /salvar atendimento/i }))

    expect(banco.criarAgendamento).not.toHaveBeenCalled()
  })

  it('ao editar e mudar o horário, apaga o lembrete antigo e mantém o valor', async () => {
    banco.buscarAgendamentosProximos.mockResolvedValue([marcado])
    const usuario = userEvent.setup()
    abrir([marcado])
    await usuario.click(screen.getByRole('button', { name: 'Editar' }))
    await usuario.selectOptions(screen.getByLabelText('Hora'), '16')
    await usuario.click(screen.getByRole('button', { name: 'Salvar alterações' }))

    expect(banco.atualizarAgendamento).toHaveBeenCalledWith(
      'u1', 'a1',
      expect.objectContaining({ horario: '16:00', valor: 30, duracao: 30 }),
      { apagarLembrete: true }
    )
  })

  it('marca falta e cancela depois da confirmação', async () => {
    const usuario = userEvent.setup()
    abrir([marcado])
    await usuario.click(screen.getByRole('button', { name: 'Faltou' }))
    expect(banco.registrarFalta).toHaveBeenCalledWith('u1', 'a1')

    await usuario.click(screen.getByRole('button', { name: 'Cancelar' }))
    expect(banco.cancelarAgendamento).toHaveBeenCalledWith('u1', 'a1')
  })

  it('atendimento concluído só pode ser reaberto', async () => {
    const usuario = userEvent.setup()
    abrir([{ ...marcado, status: 'Concluído', valorTotal: 30 }])
    const cartao = within(document.getElementById('agendamento-a1'))

    expect(cartao.queryByRole('button', { name: 'Editar' })).toBeNull()
    await usuario.click(cartao.getByRole('button', { name: 'Reabrir' }))
    expect(banco.reabrirAgendamento).toHaveBeenCalledWith('u1', 'a1')
  })
})
