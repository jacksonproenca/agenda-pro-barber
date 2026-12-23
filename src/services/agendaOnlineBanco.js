// Gravações do agendamento online no Firestore.
//
// paginas/{uid}              dados públicos da barbearia (serviços e expediente)
// paginas/{uid}/dias/{data}  células ocupadas:
//    ocupado: ['36', '37']      o que está na agenda do barbeiro
//    online:  { '40': id }      reservas feitas pelo link, ainda não processadas
//    ultimo:  id                última reserva (usado pelas regras de segurança)
// enderecos/{endereco}       { uid } de quem é o link curto

import {
  collection,
  doc,
  getDoc,
  runTransaction,
  serverTimestamp,
  Timestamp
} from 'firebase/firestore'

import { db } from './firebase'
import { STATUS } from './atendimento'
import {
  celulasDoHorario,
  celulasOcupadas,
  instanteDoHorario,
  ocupacaoPorDia,
  paraHorario
} from './agendaOnline'

export const referenciaPagina = (uid) => doc(db, 'paginas', uid)
export const referenciaDia = (uid, data) => doc(db, 'paginas', uid, 'dias', data)

const referenciaEndereco = (endereco) => doc(db, 'enderecos', endereco)

export async function buscarUidDoEndereco(endereco) {
  const documento = await getDoc(referenciaEndereco(endereco))
  return documento.data()?.uid || null
}

export class EnderecoEmUso extends Error {}

// Grava a página e o link curto juntos. Ao trocar de link, o anterior é
// liberado e para de funcionar.
export async function gravarPagina({ uid, dados }) {
  await runTransaction(db, async (transacao) => {
    const atual = await transacao.get(referenciaPagina(uid))
    const anterior = atual.data()?.endereco || ''
    const novo = dados.endereco

    if (novo !== anterior) {
      if (novo) {
        const dono = await transacao.get(referenciaEndereco(novo))
        if (dono.exists()) throw new EnderecoEmUso()
        transacao.set(referenciaEndereco(novo), { uid })
      }

      if (anterior) transacao.delete(referenciaEndereco(anterior))
    }

    transacao.set(referenciaPagina(uid), dados)
  })
}

// Copia a ocupação da agenda do barbeiro para os dias públicos que mudaram.
// "publicados" é o que já está no banco: { data: { ocupado, online } }.
export async function publicarDias({ uid, agendamentos, publicados, hoje }) {
  const ocupacao = ocupacaoPorDia(agendamentos, hoje)
  const conhecidos = new Set(agendamentos.map((item) => item.id))

  // Reserva que já chegou à agenda sai de "online": a partir daí quem manda
  // é o atendimento, que o barbeiro pode editar ou cancelar.
  const pendentes = (online = {}) =>
    Object.fromEntries(Object.entries(online).filter(([, id]) => !conhecidos.has(id)))

  const datas = new Set([...Object.keys(ocupacao), ...Object.keys(publicados)])

  const alteradas = [...datas].filter((data) => {
    const publicado = publicados[data] || {}
    const online = publicado.online || {}

    return (
      (ocupacao[data] || []).join() !== (publicado.ocupado || []).join() ||
      Object.keys(pendentes(online)).length !== Object.keys(online).length
    )
  })

  await Promise.all(
    alteradas.map((data) =>
      // Transação: não apaga uma reserva que um cliente fez neste instante.
      runTransaction(db, async (transacao) => {
        const referencia = referenciaDia(uid, data)
        const atual = await transacao.get(referencia)

        transacao.set(referencia, {
          ocupado: ocupacao[data] || [],
          online: pendentes(atual.data()?.online)
        })
      })
    )
  )
}

export class HorarioOcupado extends Error {}

// Reserva feita pelo cliente. O atendimento e as células do dia são gravados
// juntos; se duas pessoas tentarem o mesmo horário, só uma consegue.
export async function reservarHorario({
  uid, pagina, servicoId, data, inicio, clienteNome, clienteTelefone, indicadoPor
}) {
  const servico = pagina.servicos[servicoId]
  const celulas = celulasDoHorario(inicio, servico.duracao)
  const novoAgendamento = doc(collection(db, 'usuarios', uid, 'agendamentos'))
  const dia = referenciaDia(uid, data)

  await runTransaction(db, async (transacao) => {
    const atual = await transacao.get(dia)
    const ocupadas = celulasOcupadas(atual.data())

    if (celulas.some((celula) => ocupadas.has(celula))) throw new HorarioOcupado()

    transacao.set(novoAgendamento, {
      clienteNome,
      clienteTelefone,
      servico: servico.nome,
      servicoId,
      data,
      horario: paraHorario(inicio),
      duracao: servico.duracao,
      valor: servico.preco,
      status: STATUS.CONFIRMADO,
      origem: 'online',
      inicioEm: Timestamp.fromDate(instanteDoHorario(data, inicio, pagina.fuso)),
      criadoEm: serverTimestamp(),
      ...(indicadoPor ? { indicadoPor } : {})
    })

    transacao.set(
      dia,
      {
        online: Object.fromEntries(celulas.map((celula) => [celula, novoAgendamento.id])),
        ultimo: novoAgendamento.id
      },
      { merge: true }
    )
  })
}
