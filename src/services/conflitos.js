// Regra que impede dois atendimentos no mesmo horário (função pura).

import { STATUS } from './atendimento'
import { duracaoDoAgendamento } from './catalogo'
import { diferencaEmDias } from './datas'

function emMinutos(horario) {
  return Number(horario.slice(0, 2)) * 60 + Number(horario.slice(3, 5))
}

// "novo" tem data, horario e duracao. "existentes" deve incluir o dia anterior
// e o seguinte, porque um atendimento pode atravessar a meia-noite.
// Ao editar, "ignorarId" evita que o atendimento conflite com ele mesmo.
export function temConflito(novo, existentes, ignorarId = null) {
  const inicioNovo = emMinutos(novo.horario)
  const fimNovo = inicioNovo + novo.duracao

  return existentes.some((existente) => {
    if (existente.id === ignorarId) return false
    if (existente.status === STATUS.CANCELADO || !existente.horario || !existente.data) return false

    const inicio =
      diferencaEmDias(novo.data, existente.data) * 1440 + emMinutos(existente.horario)
    const fim = inicio + duracaoDoAgendamento(existente)

    return inicioNovo < fim && fimNovo > inicio
  })
}
