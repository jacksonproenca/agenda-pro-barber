import { useEffect, useState } from 'react'
import { onSnapshot } from 'firebase/firestore'

import {
  DIAS_A_FRENTE,
  agoraNaBarbearia,
  agruparPorPeriodo,
  diaDaSemana,
  diasAbertos,
  horariosLivres,
  paraHorario
} from '../services/agendaOnline'
import {
  HorarioOcupado,
  referenciaDia,
  referenciaPagina,
  reservarHorario
} from '../services/agendaOnlineBanco'
import { linkDoMapa, linkDoWhatsApp } from '../services/barbearia'
import { formatarPreco } from '../services/catalogo'
import {
  descreverDia,
  formatarTelefone,
  normalizarTelefone,
  telefoneValido
} from '../services/whatsapp'
import './AgendamentoOnline.css'

const SEMANA = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb']

// Endereço (abre o mapa) e WhatsApp, quando a barbearia informou.
function Contatos({ local, whatsapp }) {
  if (!local && !whatsapp) return null

  return (
    <div className="online-contatos">
      {local && (
        <a href={linkDoMapa(local)} target="_blank" rel="noopener noreferrer">
          <strong>Ver no mapa</strong>
          <span>{local}</span>
        </a>
      )}
      {whatsapp && (
        <a href={whatsapp} target="_blank" rel="noopener noreferrer">
          <strong>Chamar no WhatsApp</strong>
        </a>
      )}
    </div>
  )
}

// Página pública, aberta pelo link /?agendar={uid} ou pelo link curto. Não pede login.
function AgendamentoOnline({ uid }) {
  const [pagina, setPagina] = useState(null)
  const [situacao, setSituacao] = useState('carregando')
  const [instante, setInstante] = useState(() => Date.now())

  const [servicoEscolhido, setServicoEscolhido] = useState('')
  const [dataEscolhida, setDataEscolhida] = useState('')
  const [inicioEscolhido, setInicioEscolhido] = useState(null)
  const [nome, setNome] = useState('')
  const [telefone, setTelefone] = useState('')
  const [indicadoPor, setIndicadoPor] = useState('')

  const [ocupacao, setOcupacao] = useState({ data: null, dia: null })
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState('')
  const [confirmado, setConfirmado] = useState(null)

  useEffect(
    () =>
      onSnapshot(
        referenciaPagina(uid),
        (documento) => {
          const dados = documento.data()
          setPagina(dados || null)
          setSituacao(dados?.ativo ? 'pronta' : 'indisponivel')
        },
        // As regras recusam a leitura de links desligados ou inexistentes.
        () => setSituacao('indisponivel')
      ),
    [uid]
  )

  useEffect(() => {
    const intervalo = setInterval(() => setInstante(Date.now()), 30 * 1000)
    return () => clearInterval(intervalo)
  }, [])

  const nomeDaPagina = pagina?.nome

  useEffect(() => {
    if (nomeDaPagina) document.title = `${nomeDaPagina} | Agende seu horário`
  }, [nomeDaPagina])

  const agora = agoraNaBarbearia(pagina?.fuso ?? 180, instante)
  const dias = pagina ? diasAbertos(pagina, agora.hoje) : []
  const data = dias.includes(dataEscolhida) ? dataEscolhida : dias[0]

  // Horários do dia em tempo real: o que outro cliente marcar some na hora.
  useEffect(() => {
    if (!data) return

    return onSnapshot(
      referenciaDia(uid, data),
      (documento) => setOcupacao({ data, dia: documento.data() || {} }),
      () => setErro('Não foi possível carregar os horários. Recarregue a página.')
    )
  }, [uid, data])

  if (situacao === 'carregando') {
    return <main className="online"><p className="online-aviso">Carregando horários...</p></main>
  }

  if (situacao === 'indisponivel') {
    return (
      <main className="online">
        <h1>Agendamento indisponível</h1>
        <p className="online-aviso">
          Este link não está recebendo agendamentos agora. Fale direto com a barbearia.
        </p>
      </main>
    )
  }

  const whatsapp = linkDoWhatsApp(pagina.whatsapp, 'Olá! Vim pela página de agendamento.')

  if (confirmado) {
    return (
      <main className="online">
        <p className="online-marca">✂ {pagina.nome}</p>
        <section className="online-confirmado" role="status">
          <h1>Horário marcado!</h1>
          <p className="online-quando">
            {descreverDia(confirmado.data, agora.hoje)} às {confirmado.horario}
          </p>
          <p>{confirmado.servico}, em nome de {confirmado.nome}.</p>
        </section>
        <p className="online-aviso">
          Se precisar remarcar ou cancelar, fale direto com a barbearia.
        </p>
        <Contatos local={pagina.local} whatsapp={whatsapp} />
      </main>
    )
  }

  const servicos = Object.entries(pagina.servicos || {})
    .map(([id, servico]) => ({ id, ...servico }))
    .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))

  const servico = servicos.find((item) => item.id === servicoEscolhido) || servicos[0]

  const horariosProntos = Boolean(data) && ocupacao.data === data
  const livres = horariosProntos && servico
    ? horariosLivres({ pagina, duracao: servico.duracao, data, dia: ocupacao.dia, agora })
    : []

  // Se o horário escolhido deixou de estar livre, a escolha perde o efeito.
  const inicio = livres.includes(inicioEscolhido) ? inicioEscolhido : null

  async function confirmar(e) {
    e.preventDefault()
    setErro('')

    if (nome.trim().length < 2) {
      setErro('Informe seu nome.')
      return
    }

    if (!telefoneValido(telefone)) {
      setErro('Informe seu WhatsApp com DDD, ex.: (11) 91234-5678.')
      return
    }

    if (pagina.indicacaoAtiva && indicadoPor.trim().length === 1) {
      setErro('Informe o nome completo de quem indicou você, ou deixe em branco.')
      return
    }

    setEnviando(true)

    try {
      await reservarHorario({
        uid,
        pagina,
        servicoId: servico.id,
        data,
        inicio,
        clienteNome: nome.trim(),
        clienteTelefone: normalizarTelefone(telefone),
        indicadoPor: pagina.indicacaoAtiva ? indicadoPor.trim() : ''
      })

      setConfirmado({
        data,
        horario: paraHorario(inicio),
        servico: servico.nome,
        nome: nome.trim()
      })
      window.scrollTo({ top: 0 })
    } catch (error) {
      if (error instanceof HorarioOcupado) {
        setInicioEscolhido(null)
        setErro('Esse horário acabou de ser ocupado. Escolha outro.')
      } else {
        console.error('Erro ao agendar:', error)
        setErro('Não foi possível agendar. Confira a internet e tente de novo.')
      }
    } finally {
      setEnviando(false)
    }
  }

  return (
    <main className="online">
      <header>
        {pagina.logo && <img className="online-logo" src={pagina.logo} alt="" />}
        <p className="online-marca">✂ {pagina.nome}</p>
        <h1>Agende seu horário</h1>
        <Contatos local={pagina.local} whatsapp={whatsapp} />
        {pagina.indicacaoAtiva && (
          <p className="online-promocao">
            {pagina.indicacaoMeta === 1
              ? 'Indique um amigo e ganhe um corte grátis!'
              : `Indique ${pagina.indicacaoMeta} amigos e ganhe um corte grátis!`}
            <small>Vale depois que eles forem atendidos e disserem que foi você quem indicou.</small>
          </p>
        )}
      </header>

      {!servico ? (
        <p className="online-aviso">Nenhum serviço disponível no momento.</p>
      ) : (
        <form onSubmit={confirmar}>
          <fieldset>
            <legend>Serviço</legend>
            <div className="online-servicos">
              {servicos.map((item) => (
                <label key={item.id}>
                  <input
                    type="radio"
                    name="servico"
                    checked={item.id === servico.id}
                    onChange={() => setServicoEscolhido(item.id)}
                  />
                  <span>
                    <strong>{item.nome}</strong>
                    <small>{item.duracao} min</small>
                  </span>
                  {item.preco > 0 && <b>{formatarPreco(item.preco)}</b>}
                </label>
              ))}
            </div>
          </fieldset>

          <fieldset>
            <legend>Dia</legend>
            <div className="online-dias">
              {dias.map((item) => (
                <button
                  key={item}
                  type="button"
                  aria-pressed={item === data}
                  onClick={() => {
                    setDataEscolhida(item)
                    setInicioEscolhido(null)
                    setErro('')
                  }}
                >
                  <small>{item === agora.hoje ? 'hoje' : SEMANA[diaDaSemana(item)]}</small>
                  <strong>{item.slice(8)}/{item.slice(5, 7)}</strong>
                </button>
              ))}
            </div>
          </fieldset>

          <fieldset>
            <legend>Horário</legend>
            {!horariosProntos ? (
              <p className="online-aviso">
                {data ? 'Carregando horários...' : `Sem dias abertos nos próximos ${DIAS_A_FRENTE} dias.`}
              </p>
            ) : livres.length === 0 ? (
              <p className="online-aviso">Sem horário livre neste dia. Tente outro.</p>
            ) : (
              agruparPorPeriodo(livres).map((periodo) => (
                <div key={periodo.nome} className="online-periodo">
                  <h2>{periodo.nome}</h2>
                  <div className="online-horarios">
                    {periodo.horarios.map((minutos) => (
                      <button
                        key={minutos}
                        type="button"
                        aria-pressed={minutos === inicio}
                        onClick={() => {
                          setInicioEscolhido(minutos)
                          setErro('')
                        }}
                      >
                        {paraHorario(minutos)}
                      </button>
                    ))}
                  </div>
                </div>
              ))
            )}
          </fieldset>

          <fieldset className="online-dados">
            <legend>Seus dados</legend>
            <label htmlFor="online-nome">Nome</label>
            <input
              id="online-nome"
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              maxLength={80}
              autoComplete="name"
              required
            />
            <label htmlFor="online-telefone">WhatsApp</label>
            <input
              id="online-telefone"
              type="tel"
              placeholder="(11) 91234-5678"
              value={telefone}
              onChange={(e) => setTelefone(formatarTelefone(e.target.value))}
              autoComplete="tel-national"
              required
            />
            {pagina.indicacaoAtiva && (
              <>
                <label htmlFor="online-indicado">Quem indicou você? (opcional)</label>
                <input
                  id="online-indicado"
                  value={indicadoPor}
                  onChange={(e) => setIndicadoPor(e.target.value)}
                  placeholder="Nome e sobrenome"
                  maxLength={80}
                  autoComplete="off"
                />
              </>
            )}
            <small>A barbearia usa seu número só para falar deste horário.</small>
          </fieldset>

          {erro && <p className="online-erro" role="alert">{erro}</p>}

          <button type="submit" className="online-confirmar" disabled={enviando || inicio === null}>
            {enviando
              ? 'Agendando...'
              : inicio === null
                ? 'Escolha um horário'
                : `Agendar ${descreverDia(data, agora.hoje)} às ${paraHorario(inicio)}`}
          </button>
        </form>
      )}
    </main>
  )
}

export default AgendamentoOnline
