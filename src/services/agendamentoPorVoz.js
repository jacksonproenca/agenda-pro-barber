// Interpreta uma frase falada e devolve os campos do agendamento.
// Funções puras (sem React nem Firebase), fáceis de testar.
//
// Exemplos de frases entendidas:
//   "João amanhã às 3 da tarde corte e barba"
//   "Agendar Pedro Souza sexta 14h30 barba telefone 11 91234 5678"
//   "Carlos dia 20 às 10 e meia corte"
//
// Cada parte reconhecida (telefone, dia, horário, serviço) é retirada da
// frase; o que sobra, sem palavras de ligação, vira o nome do cliente.

const UNIDADES = {
  um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5,
  seis: 6, sete: 7, oito: 8, nove: 9
}

const NUMEROS = {
  dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7,
  oito: 8, nove: 9, dez: 10, onze: 11, doze: 12, treze: 13, quatorze: 14,
  catorze: 14, quinze: 15, dezesseis: 16, dezessete: 17, dezoito: 18,
  dezenove: 19, vinte: 20, trinta: 30, quarenta: 40, cinquenta: 50
}

const DEZENAS = { vinte: 20, trinta: 30, quarenta: 40, cinquenta: 50 }

const MESES = {
  janeiro: 1, fevereiro: 2, marco: 3, abril: 4, maio: 5, junho: 6,
  julho: 7, agosto: 8, setembro: 9, outubro: 10, novembro: 11, dezembro: 12
}

const DIAS_SEMANA = {
  domingo: 0, segunda: 1, terca: 2, quarta: 3, quinta: 4, sexta: 5, sabado: 6
}

// Palavras que não fazem parte do nome do cliente quando sobram
// nas pontas do nome ("agendar o João para" → "João").
const PALAVRAS_DE_LIGACAO = new Set([
  'agendar', 'agenda', 'agende', 'marcar', 'marca', 'marque', 'novo', 'nova',
  'agendamento', 'atendimento', 'horario', 'cliente', 'servico', 'telefone',
  'fone', 'whatsapp', 'zap', 'celular', 'numero', 'hora', 'horas', 'quero',
  'por', 'favor', 'para', 'pra', 'pro', 'o', 'a', 'os', 'as', 'com', 'de',
  'do', 'da', 'dos', 'das', 'no', 'na', 'em', 'e', 'um', 'uma', 'ao', 'mais',
  'feira', 'proxima', 'proximo', 'que', 'vem', 'dia'
])

const CONECTIVOS_DO_NOME = new Set(['da', 'de', 'do', 'das', 'dos', 'e'])

// Tira acentos e deixa minúsculo, letra por letra
// (o texto continua com o mesmo tamanho).
function normalizar(texto) {
  return String(texto ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
}

function formatarDataISO(data) {
  return [
    data.getFullYear(),
    String(data.getMonth() + 1).padStart(2, '0'),
    String(data.getDate()).padStart(2, '0')
  ].join('-')
}

function dataDe(valor) {
  return new Date(`${valor}T12:00:00`)
}

function somarDias(valor, quantidade) {
  const data = dataDe(valor)
  data.setDate(data.getDate() + quantidade)
  return formatarDataISO(data)
}

// Monta a data e confere se ela existe (31/02 não existe).
function montarData(ano, mes, dia) {
  const data = new Date(ano, mes - 1, dia, 12)
  if (data.getMonth() !== mes - 1 || data.getDate() !== dia) return null
  return formatarDataISO(data)
}

// Separa a frase em palavras. Cada palavra guarda o texto original
// (para o nome) e o normalizado (para as regras).
function separarPalavras(texto) {
  return String(texto ?? '')
    .split(/\s+/)
    .map((original) => original.replace(/^[,.;!?"“”]+|[,.;!?"“”]+$/g, ''))
    .filter(Boolean)
    .map((original) => ({
      original,
      norma: normalizar(original),
      usada: false
    }))
}

// Troca números falados por extenso por algarismos:
// "três e meia" → "3 e 30", "vinte e um" → "21", "meio-dia" → "12h00".
function converterNumerosPorExtenso(palavras) {
  const resultado = []

  for (let i = 0; i < palavras.length; i++) {
    const atual = palavras[i]
    const anterior = resultado[resultado.length - 1]?.norma
    const seguinte = palavras[i + 1]?.norma

    if (atual.norma === 'meio-dia' || (atual.norma === 'meio' && seguinte === 'dia')) {
      resultado.push({ ...atual, norma: '12h00' })
      if (atual.norma === 'meio') i++
      continue
    }

    if (atual.norma === 'meia-noite' || (atual.norma === 'meia' && seguinte === 'noite')) {
      resultado.push({ ...atual, norma: '00h00' })
      if (atual.norma === 'meia') i++
      continue
    }

    // "vinte e um", "trinta e cinco"...
    if (
      DEZENAS[atual.norma] &&
      seguinte === 'e' &&
      UNIDADES[palavras[i + 2]?.norma]
    ) {
      const valor = DEZENAS[atual.norma] + UNIDADES[palavras[i + 2].norma]
      resultado.push({ ...atual, norma: String(valor) })
      i += 2
      continue
    }

    if (NUMEROS[atual.norma]) {
      resultado.push({ ...atual, norma: String(NUMEROS[atual.norma]) })
      continue
    }

    // "um"/"uma" só viram número depois de "às", "a" ou "dia",
    // senão "um corte" viraria "1 corte".
    if ((atual.norma === 'um' || atual.norma === 'uma') && ['as', 'a', 'dia'].includes(anterior)) {
      resultado.push({ ...atual, norma: '1' })
      continue
    }

    if (atual.norma === 'primeiro' && anterior === 'dia') {
      resultado.push({ ...atual, norma: '1' })
      continue
    }

    // "dez e meia" → "10 e 30"
    if (
      atual.norma === 'meia' &&
      anterior === 'e' &&
      /^\d+$/.test(resultado[resultado.length - 2]?.norma || '')
    ) {
      resultado.push({ ...atual, norma: '30' })
      continue
    }

    resultado.push(atual)
  }

  return resultado
}

// Procura a regra no texto das palavras ainda não usadas. Quando a função
// "aceitar" devolve true, marca as palavras do trecho encontrado como usadas.
function extrair(palavras, regra, aceitar) {
  let texto = ''
  const posicoes = []

  palavras.forEach((palavra, indice) => {
    if (texto) texto += ' '
    const inicio = texto.length
    // Palavras já usadas viram "#" para uma regra não emendar duas partes.
    texto += palavra.usada ? '#' : palavra.norma
    posicoes.push({ indice, inicio, fim: texto.length })
  })

  const expressao = new RegExp(regra.source, regra.flags.replace('g', '') + 'g')

  for (const encontrado of texto.matchAll(expressao)) {
    if (!aceitar(encontrado)) continue

    const inicio = encontrado.index
    const fim = inicio + encontrado[0].length

    posicoes.forEach((posicao) => {
      if (posicao.inicio < fim && posicao.fim > inicio) {
        palavras[posicao.indice].usada = true
      }
    })

    return true
  }

  return false
}

function extrairTelefone(palavras) {
  let telefone = null

  extrair(
    palavras,
    /(?:\+?55[\s-]?)?\(?\b\d{2}\)?(?:[\s.-]?\d){8,9}\b/,
    (encontrado) => {
      let digitos = encontrado[0].replace(/\D/g, '')
      if (digitos.length > 11 && digitos.startsWith('55')) digitos = digitos.slice(2)
      if (digitos.length !== 10 && digitos.length !== 11) return false
      telefone = digitos
      return true
    }
  )

  return telefone
}

function extrairData(palavras, hoje) {
  const [anoHoje, mesHoje, diaHoje] = hoje.split('-').map(Number)
  let data = null
  const nomesMeses = Object.keys(MESES).join('|')

  const regras = [
    [/\bdepois de amanha\b/, () => somarDias(hoje, 2)],
    [/\bamanha\b/, () => somarDias(hoje, 1)],
    [/\bhoje\b/, () => hoje],

    // "20/12" ou "20/12/2026"
    [/\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/, (m) => {
      const mes = Number(m[2])
      let ano = m[3] ? Number(m[3]) : anoHoje
      if (ano < 100) ano += 2000
      let resultado = montarData(ano, mes, Number(m[1]))
      if (resultado && !m[3] && resultado < hoje) {
        resultado = montarData(ano + 1, mes, Number(m[1]))
      }
      return resultado
    }],

    // "dia 20", "dia 20 de dezembro", "20 de dezembro"
    [new RegExp(`\\b(?:dia\\s+(\\d{1,2})(?:\\s+de\\s+(${nomesMeses}))?|(\\d{1,2})\\s+de\\s+(${nomesMeses}))\\b`), (m) => {
      const dia = Number(m[1] || m[3])
      const nomeMes = m[2] || m[4]

      if (nomeMes) {
        const mes = MESES[nomeMes]
        const resultado = montarData(anoHoje, mes, dia)
        return resultado && resultado < hoje
          ? montarData(anoHoje + 1, mes, dia)
          : resultado
      }

      // Só o dia: neste mês, ou no próximo se o dia já passou.
      if (dia >= diaHoje) return montarData(anoHoje, mesHoje, dia)
      return mesHoje === 12
        ? montarData(anoHoje + 1, 1, dia)
        : montarData(anoHoje, mesHoje + 1, dia)
    }],

    // "sexta", "sexta-feira", "próxima segunda", "sábado que vem"
    [/\b(?:(?:na|no)\s+)?(?:proxim[oa]\s+)?(domingo|segunda|terca|quarta|quinta|sexta|sabado)(?:-feira|\s+feira)?(?:\s+que\s+vem)?\b/, (m) => {
      const diaSemana = DIAS_SEMANA[m[1]]
      const hojeSemana = dataDe(hoje).getDay()
      // No mesmo dia da semana, entende como a semana que vem.
      const distancia = ((diaSemana - hojeSemana + 7) % 7) || 7
      return somarDias(hoje, distancia)
    }]
  ]

  for (const [regra, calcular] of regras) {
    const achou = extrair(palavras, regra, (encontrado) => {
      data = calcular(encontrado)
      return Boolean(data)
    })
    if (achou) break
  }

  return data
}

function extrairHorario(palavras) {
  let horario = null
  const periodo = '(?:\\s+(?:da|de|a)\\s+(manha|tarde|noite|madrugada))?'

  const regras = [
    // "15h30", "15:30", "15 horas", "às 3 horas e 30 da tarde"
    new RegExp(`(?:\\b(?:as|a)\\s+)?\\b(\\d{1,2})\\s*(?:h(?![a-z])|:|horas?\\b)(?:\\s*(?:e\\s+)?(\\d{1,2})\\b(?:\\s*min(?:utos?)?\\b)?)?${periodo}`),
    // "às 3", "às 10 e 30", "às 3 da tarde"
    new RegExp(`\\b(?:as|a)\\s+(\\d{1,2})(?:\\s+e\\s+(\\d{1,2}))?\\b${periodo}`),
    // "10 e 30"
    new RegExp(`\\b(\\d{1,2})\\s+e\\s+(\\d{1,2})\\b${periodo}`),
    // "3 da tarde"
    /\b(\d{1,2})()\s+(?:da|de)\s+(manha|tarde|noite|madrugada)\b/
  ]

  for (const regra of regras) {
    const achou = extrair(palavras, regra, (m) => {
      let hora = Number(m[1])
      const minuto = m[2] ? Number(m[2]) : 0
      const turno = m[3]

      if (hora > 23 || minuto > 59) return false

      if ((turno === 'tarde' || turno === 'noite') && hora < 12) hora += 12
      // Sem dizer o turno, "às 3" na barbearia quer dizer 15h.
      if (!turno && hora >= 1 && hora <= 7) hora += 12

      horario = `${String(hora).padStart(2, '0')}:${String(minuto).padStart(2, '0')}`
      return true
    })
    if (achou) break
  }

  return horario
}

// Tira o "s" do fim para "sobrancelhas" achar "Sobrancelha".
function raiz(palavra) {
  return palavra.length > 3 ? palavra.replace(/s$/, '') : palavra
}

function palavrasDoServico(nome) {
  return normalizar(nome)
    .split(/[^a-z0-9]+/)
    .filter((palavra) => palavra.length > 2 && palavra !== 'com' && palavra !== 'sem')
    .map(raiz)
}

// Escolhe o serviço cujas palavras mais aparecem na frase.
// Serviço com todas as palavras ditas ganha; entre eles, o mais completo
// ("corte e barba" escolhe "Corte + Barba", e não só "Barba").
function extrairServico(palavras, servicos) {
  const livres = palavras.filter((palavra) => !palavra.usada)
  const raizesDitas = new Set(livres.map((palavra) => raiz(palavra.norma)))

  const candidatos = servicos
    .map((servico, ordem) => {
      const termos = palavrasDoServico(servico.nome)
      const achados = termos.filter((termo) => raizesDitas.has(termo))
      return { servico, ordem, termos, achados }
    })
    .filter((item) => item.achados.length > 0)
    .sort((a, b) => {
      const completoA = a.achados.length === a.termos.length
      const completoB = b.achados.length === b.termos.length
      if (completoA !== completoB) return completoA ? -1 : 1
      if (completoA) return b.termos.length - a.termos.length || a.ordem - b.ordem
      return b.achados.length - a.achados.length ||
        a.termos.length - b.termos.length ||
        a.ordem - b.ordem
    })

  const escolhido = candidatos[0]
  if (!escolhido) return null

  livres.forEach((palavra) => {
    if (escolhido.achados.includes(raiz(palavra.norma))) palavra.usada = true
  })

  return escolhido.servico
}

function capitalizar(palavra, primeira) {
  const minuscula = palavra.toLocaleLowerCase('pt-BR')
  if (!primeira && CONECTIVOS_DO_NOME.has(normalizar(minuscula))) return minuscula
  return minuscula.charAt(0).toLocaleUpperCase('pt-BR') + minuscula.slice(1)
}

// O nome é o maior trecho seguido de palavras que sobraram,
// sem palavras de ligação nas pontas.
function extrairNome(palavras) {
  const trechos = []
  let atual = []

  palavras.forEach((palavra) => {
    if (palavra.usada || /\d/.test(palavra.norma)) {
      if (atual.length) trechos.push(atual)
      atual = []
    } else {
      atual.push(palavra)
    }
  })
  if (atual.length) trechos.push(atual)

  const limpos = trechos
    .map((trecho) => {
      let inicio = 0
      let fim = trecho.length
      while (inicio < fim && PALAVRAS_DE_LIGACAO.has(trecho[inicio].norma)) inicio++
      while (fim > inicio && PALAVRAS_DE_LIGACAO.has(trecho[fim - 1].norma)) fim--
      return trecho.slice(inicio, fim)
    })
    .filter((trecho) => trecho.length > 0)

  if (limpos.length === 0) return ''

  // O nome costuma vir primeiro; entre trechos, fica com o mais longo.
  const escolhido = limpos.reduce((maior, trecho) =>
    trecho.length > maior.length ? trecho : maior
  )

  return escolhido
    .slice(0, 5)
    .map((palavra, indice) => capitalizar(palavra.original, indice === 0))
    .join(' ')
}

// Devolve { clienteNome, clienteTelefone, data, horario, servico }.
// O que não foi entendido vem vazio (null ou '').
export function interpretarAgendamentoPorVoz(texto, { hoje, servicos = [] }) {
  const palavras = converterNumerosPorExtenso(separarPalavras(texto))

  const clienteTelefone = extrairTelefone(palavras)
  const data = extrairData(palavras, hoje)
  const horario = extrairHorario(palavras)
  const servico = extrairServico(palavras, servicos)
  const clienteNome = extrairNome(palavras)

  return { clienteNome, clienteTelefone, data, horario, servico }
}
