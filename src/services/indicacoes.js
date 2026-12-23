// Contas da promoção "indique amigos e ganhe um corte" (funções puras).

import { STATUS } from './atendimento'
import { semAcentos } from './barbearia'
import { normalizarTelefone } from './whatsapp'

// "João  da Silva" e "joao da silva" são a mesma pessoa.
// Também é o id do documento em usuarios/{uid}/indicacoes.
export function chaveDoNome(nome) {
  return semAcentos(nome).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
}

// Uma linha por pessoa que indicou, a partir dos atendimentos CONCLUÍDOS.
// Cada amigo conta uma vez só, para quem o indicou primeiro.
// "registros" guarda quantos cortes grátis cada pessoa já usou.
export function resumirIndicacoes({ agendamentos, registros, meta }) {
  const pessoas = {}
  const amigosContados = new Set()

  agendamentos
    .filter((item) => item.status === STATUS.CONCLUIDO && item.indicadoPor)
    .sort((a, b) => `${a.data}T${a.horario}`.localeCompare(`${b.data}T${b.horario}`))
    .forEach((item) => {
      const chave = chaveDoNome(item.indicadoPor)
      const chaveDoAmigo = chaveDoNome(item.clienteNome)
      const amigo = normalizarTelefone(item.clienteTelefone) || chaveDoAmigo

      if (!chave || chave === chaveDoAmigo || amigosContados.has(amigo)) return

      amigosContados.add(amigo)
      pessoas[chave] ??= { chave, nome: item.indicadoPor, amigos: [] }
      pessoas[chave].amigos.push(item.clienteNome)
    })

  return Object.values(pessoas)
    .map((pessoa) => {
      const usados = registros.find((item) => item.id === pessoa.chave)?.usados || 0
      const ganhos = Math.floor(pessoa.amigos.length / meta)

      return {
        ...pessoa,
        usados,
        disponiveis: Math.max(0, ganhos - usados),
        faltam: meta - (pessoa.amigos.length % meta)
      }
    })
    .sort((a, b) =>
      b.disponiveis - a.disponiveis ||
      a.faltam - b.faltam ||
      a.nome.localeCompare(b.nome, 'pt-BR')
    )
}
