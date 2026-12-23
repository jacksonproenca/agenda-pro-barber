// Regras do agendamento online (funções puras: sem Firebase e sem React).
//
// O dia é dividido em 96 "células" de 15 minutos ('00' = 00:00, '36' = 09:00).
// A página do cliente só recebe a lista de células ocupadas, nunca o nome ou
// o telefone de quem marcou.

import { SERVICOS_PADRAO, duracaoDoAgendamento } from './catalogo'
import { STATUS } from './atendimento'
import { somarDias } from './caixa'

export const MINUTOS_CELULA = 15
export const DIAS_A_FRENTE = 30

const CELULAS_POR_DIA = 96

export const PAGINA_PADRAO = {
  ativo: false,
  diasSemana: [1, 2, 3, 4, 5, 6], // 0 = domingo ... 6 = sábado
  abertura: 0, // aberto 24 horas
  fechamento: 24 * 60,
  almocoInicio: 0, // início e fim iguais a 0 = sem pausa
  almocoFim: 0,
  intervalo: 30,

  // Divulgação
  barbearia: '',
  endereco: '', // link curto: /{endereco}
  local: '', // rua, número e cidade
  whatsapp: '',
  logo: '',

  // Promoção: a cada X amigos atendidos, um corte grátis
  indicacaoAtiva: false,
  indicacaoMeta: 3
}

export function paraMinutos(horario) {
  return Number(horario.slice(0, 2)) * 60 + Number(horario.slice(3, 5))
}

export function paraHorario(minutos) {
  return [Math.floor(minutos / 60), minutos % 60]
    .map((parte) => String(parte).padStart(2, '0'))
    .join(':')
}

// Células tocadas por um atendimento. Pode passar de 95 quando ele
// atravessa a meia-noite; quem chama decide o que fazer com a sobra.
function numerosDasCelulas(inicio, duracao) {
  const primeira = Math.floor(inicio / MINUTOS_CELULA)
  const ultima = Math.ceil((inicio + duracao) / MINUTOS_CELULA)
  return Array.from({ length: ultima - primeira }, (_, i) => primeira + i)
}

const nomeDaCelula = (numero) => String(numero).padStart(2, '0')

export function celulasDoHorario(inicio, duracao) {
  return numerosDasCelulas(inicio, duracao).map(nomeDaCelula)
}

// Células ocupadas por dia, a partir dos atendimentos do barbeiro:
// { '2026-12-22': ['36', '37'], ... }
export function ocupacaoPorDia(agendamentos, hoje) {
  const dias = {}

  agendamentos.forEach((item) => {
    if (!item.data || !item.horario || item.status === STATUS.CANCELADO) return

    numerosDasCelulas(paraMinutos(item.horario), duracaoDoAgendamento(item)).forEach((numero) => {
      const dia = somarDias(item.data, Math.floor(numero / CELULAS_POR_DIA))
      if (dia < hoje) return

      dias[dia] ??= new Set()
      dias[dia].add(nomeDaCelula(numero % CELULAS_POR_DIA))
    })
  })

  return Object.fromEntries(
    Object.entries(dias).map(([dia, celulas]) => [dia, [...celulas].sort()])
  )
}

// Serviços ativos no formato da página pública: { id: { nome, duracao, preco } }
export function servicosPublicos(servicos) {
  const lista = servicos.length > 0
    ? servicos.filter((item) => item.ativo !== false)
    : SERVICOS_PADRAO

  return Object.fromEntries(
    lista.map((item) => [
      item.id,
      { nome: item.nome, duracao: item.duracao, preco: item.preco || 0 }
    ])
  )
}

// Data e minuto atuais no fuso da barbearia, e não no do celular do cliente.
export function agoraNaBarbearia(fuso, instante = Date.now()) {
  const local = new Date(instante - fuso * 60000)
  return {
    hoje: local.toISOString().slice(0, 10),
    minutos: local.getUTCHours() * 60 + local.getUTCMinutes()
  }
}

export function instanteDoHorario(data, minutos, fuso) {
  const [ano, mes, dia] = data.split('-').map(Number)
  return new Date(Date.UTC(ano, mes - 1, dia, 0, minutos + fuso))
}

export function diaDaSemana(data) {
  return new Date(`${data}T12:00:00Z`).getUTCDay()
}

// Dias em que a barbearia abre, de hoje até o limite.
export function diasAbertos(pagina, hoje) {
  return Array.from({ length: DIAS_A_FRENTE }, (_, i) => somarDias(hoje, i))
    .filter((data) => pagina.diasSemana.includes(diaDaSemana(data)))
}

// Células ocupadas de um dia publicado: atendimentos do barbeiro + reservas
// online que o aplicativo do barbeiro ainda não processou.
export function celulasOcupadas(dia) {
  return new Set([...(dia?.ocupado || []), ...Object.keys(dia?.online || {})])
}

// Horários (em minutos) que o cliente pode escolher.
export function horariosLivres({ pagina, duracao, data, dia, agora }) {
  const ocupadas = celulasOcupadas(dia)
  const livres = []

  for (
    let inicio = pagina.abertura;
    inicio + duracao <= pagina.fechamento;
    inicio += pagina.intervalo
  ) {
    const fim = inicio + duracao
    const jaPassou = data === agora.hoje && inicio <= agora.minutos
    const naPausa = inicio < pagina.almocoFim && fim > pagina.almocoInicio
    const ocupado = celulasDoHorario(inicio, duracao).some((celula) => ocupadas.has(celula))

    if (!jaPassou && !naPausa && !ocupado) livres.push(inicio)
  }

  return livres
}

const PERIODOS = [
  { nome: 'Madrugada', ate: 6 * 60 },
  { nome: 'Manhã', ate: 12 * 60 },
  { nome: 'Tarde', ate: 18 * 60 },
  { nome: 'Noite', ate: 24 * 60 }
]

// Separa os horários livres por período, sem os períodos vazios.
export function agruparPorPeriodo(horarios) {
  return PERIODOS
    .map(({ nome, ate }, i) => ({
      nome,
      horarios: horarios.filter((h) => h < ate && h >= (PERIODOS[i - 1]?.ate ?? 0))
    }))
    .filter((periodo) => periodo.horarios.length > 0)
}

export function linkDoCliente(uid, endereco) {
  if (endereco) return `${window.location.origin}/${endereco}`
  return `${window.location.origin}/?agendar=${encodeURIComponent(uid)}`
}
