// Leitura e gravação dos agendamentos no Firestore.
// Ficam em usuarios/{uid}/agendamentos/{id}.

import {
  addDoc,
  collection,
  deleteField,
  doc,
  getDocs,
  query,
  serverTimestamp,
  updateDoc,
  where
} from 'firebase/firestore'

import { STATUS } from './atendimento'
import { somarDias } from './datas'
import { db } from './firebase'

function colecao(uid) {
  return collection(db, 'usuarios', uid, 'agendamentos')
}

function documento(uid, id) {
  return doc(db, 'usuarios', uid, 'agendamentos', id)
}

// Busca o dia anterior, o escolhido e o seguinte, para achar conflitos
// mesmo quando um atendimento atravessa a meia-noite.
export async function buscarAgendamentosProximos(uid, data) {
  const dias = [somarDias(data, -1), data, somarDias(data, 1)]

  const resultados = await Promise.all(
    dias.map((dia) => getDocs(query(colecao(uid), where('data', '==', dia))))
  )

  return resultados.flatMap((resultado) =>
    resultado.docs.map((item) => ({ ...item.data(), id: item.id }))
  )
}

export function criarAgendamento(uid, dados) {
  return addDoc(colecao(uid), {
    ...dados,
    status: STATUS.CONFIRMADO,
    criadoEm: serverTimestamp()
  })
}

// Mudou o dia ou o horário? O lembrete anterior não vale mais.
export function atualizarAgendamento(uid, id, dados, { apagarLembrete = false } = {}) {
  return updateDoc(documento(uid, id), {
    ...dados,
    ...(apagarLembrete ? { lembreteEm: deleteField() } : {})
  })
}

export function registrarFalta(uid, id) {
  return updateDoc(documento(uid, id), {
    status: STATUS.FALTOU,
    valorTotal: 0,
    faltouEm: serverTimestamp()
  })
}

// Desfaz Concluído/Faltou e apaga os dados do fechamento.
export function reabrirAgendamento(uid, id) {
  return updateDoc(documento(uid, id), {
    status: STATUS.CONFIRMADO,
    valorServico: deleteField(),
    produtos: deleteField(),
    valorTotal: deleteField(),
    concluidoEm: deleteField(),
    faltouEm: deleteField()
  })
}

export function cancelarAgendamento(uid, id) {
  return updateDoc(documento(uid, id), { status: STATUS.CANCELADO })
}
