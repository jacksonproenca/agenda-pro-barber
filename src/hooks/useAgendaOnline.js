import { useEffect, useState } from 'react'
import {
  collection,
  documentId,
  onSnapshot,
  query,
  updateDoc,
  where
} from 'firebase/firestore'

import { db } from '../services/firebase'
import { servicosPublicos } from '../services/agendaOnline'
import { gravarPagina, publicarDias, referenciaPagina } from '../services/agendaOnlineBanco'

// Compara sem depender da ordem em que o Firestore devolve os campos.
const assinatura = (servicos = {}) =>
  JSON.stringify(
    Object.keys(servicos).sort().map((id) => {
      const { nome, duracao, preco } = servicos[id]
      return [id, nome, duracao, preco]
    })
  )

// Lado do barbeiro: lê a página pública dele e a mantém igual à agenda.
// "agendamentos" e "servicos" devem ser null enquanto não carregaram, para
// nunca publicar uma agenda vazia por engano.
export function useAgendaOnline({ usuario, agendamentos, servicos, hoje }) {
  const uid = usuario?.uid

  const [lida, setLida] = useState({ uid: null, pagina: null })
  const [lidos, setLidos] = useState({ chave: null, dias: null })

  const carregada = Boolean(uid) && lida.uid === uid
  const pagina = carregada ? lida.pagina : null
  const ativo = Boolean(pagina?.ativo)

  // Sem o nome da barbearia, a página mostra o nome do barbeiro.
  const nomePublico = (barbearia) => barbearia || usuario?.displayName || 'Barbearia'
  const nome = nomePublico(pagina?.barbearia)

  const chave = `${uid}/${hoje}`
  const publicados = lidos.chave === chave ? lidos.dias : null

  useEffect(() => {
    if (!uid) return

    return onSnapshot(
      referenciaPagina(uid),
      (documento) => setLida({ uid, pagina: documento.data() || null }),
      (error) => {
        console.error('Erro ao carregar o agendamento online:', error)
        setLida({ uid, pagina: null })
      }
    )
  }, [uid])

  useEffect(() => {
    if (!uid) return

    return onSnapshot(
      query(collection(db, 'paginas', uid, 'dias'), where(documentId(), '>=', hoje)),
      (snapshot) =>
        setLidos({
          chave: `${uid}/${hoje}`,
          dias: Object.fromEntries(snapshot.docs.map((item) => [item.id, item.data()]))
        }),
      (error) => console.error('Erro ao carregar os dias publicados:', error)
    )
  }, [uid, hoje])

  // HORÁRIOS OCUPADOS
  useEffect(() => {
    if (!ativo || !agendamentos || !publicados) return

    publicarDias({ uid, agendamentos, publicados, hoje }).catch((error) =>
      console.error('Erro ao publicar os horários ocupados:', error)
    )
  }, [ativo, uid, agendamentos, publicados, hoje])

  // NOME E SERVIÇOS
  useEffect(() => {
    if (!ativo || !servicos) return

    const atuais = servicosPublicos(servicos)
    if (pagina.nome === nome && assinatura(pagina.servicos) === assinatura(atuais)) return

    updateDoc(referenciaPagina(uid), { nome, servicos: atuais }).catch((error) =>
      console.error('Erro ao publicar os serviços:', error)
    )
  }, [ativo, pagina, servicos, nome, uid])

  async function salvarPagina(configuracao) {
    if (!agendamentos || !servicos) {
      throw new Error('A agenda ainda não carregou.')
    }

    // Publica os ocupados antes de ligar o link, para nenhum cliente ver
    // como livre um horário que já está marcado.
    if (configuracao.ativo) {
      await publicarDias({ uid, agendamentos, publicados: publicados || {}, hoje })
    }

    await gravarPagina({
      uid,
      dados: {
        ...configuracao,
        nome: nomePublico(configuracao.barbearia),
        servicos: servicosPublicos(servicos),
        fuso: new Date().getTimezoneOffset()
      }
    })
  }

  return { pagina, carregada, ativo, salvarPagina }
}
