import { useState, useEffect, Fragment } from 'react'

import {
  collection,
  addDoc,
  getDocs,
  query,
  where,
  serverTimestamp,
  doc,
  updateDoc,
  deleteField
} from 'firebase/firestore'

import { db } from '../services/firebase'
import {
  SERVICOS_PADRAO,
  duracaoDoAgendamento,
  formatarPreco
} from '../services/catalogo'
import { STATUS, STATUS_ENCERRADOS } from '../services/atendimento'
import FechamentoAtendimento from '../components/FechamentoAtendimento'
import BotaoLembrete from '../components/BotaoLembrete'
import BotaoVoz from '../components/BotaoVoz'
import { interpretarAgendamentoPorVoz } from '../services/agendamentoPorVoz'
import {
  formatarTelefone,
  normalizarTelefone,
  telefoneValido
} from '../services/whatsapp'

function obterDataLocal() {
  const agora = new Date()
  const ano = agora.getFullYear()
  const mes = String(agora.getMonth() + 1).padStart(2, '0')
  const dia = String(agora.getDate()).padStart(2, '0')
  return `${ano}-${mes}-${dia}`
}

function formatarData(valor) {
  if (!valor) return ''
  return new Date(`${valor}T12:00:00`).toLocaleDateString('pt-BR', {
    weekday: 'long',
    day: '2-digit',
    month: 'long',
    year: 'numeric'
  })
}

function somarDias(valor, quantidade) {
  const data = new Date(`${valor}T12:00:00`)
  data.setDate(data.getDate() + quantidade)

  return [
    data.getFullYear(),
    String(data.getMonth() + 1).padStart(2, '0'),
    String(data.getDate()).padStart(2, '0')
  ].join('-')
}

function diferencaEmDias(dataBase, dataComparada) {
  const [anoBase, mesBase, diaBase] = dataBase.split('-').map(Number)
  const [anoComp, mesComp, diaComp] = dataComparada.split('-').map(Number)
  const base = Date.UTC(anoBase, mesBase - 1, diaBase)
  const comparada = Date.UTC(anoComp, mesComp - 1, diaComp)
  return Math.round((comparada - base) / 86400000)
}

// O horário é escolhido em duas listas, hora e minuto, com qualquer minuto.
// Listas funcionam igual em qualquer navegador; o campo de hora do Safari
// no Mac não abre seletor e parecia travado.
const OPCOES_HORA = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0'))
const OPCOES_MINUTO = Array.from({ length: 60 }, (_, i) => String(i).padStart(2, '0'))

// A lista de agendamentos vem do App (um único listener do Firestore).
// O componente é montado de novo a cada vez que a tela é aberta, então a
// data inicial já vem certa: a do atendimento escolhido ou a de hoje.
function Agenda({
  usuario,
  agendamentos = [],
  servicos: servicosCadastrados = [],
  produtos = [],
  agendamentoSelecionadoId,
  agendamentoSelecionadoData,
  indicacaoAtiva = false,
  hoje = obterDataLocal()
}) {
  const dataInicial = agendamentoSelecionadoData || hoje

  const [clienteNome, setClienteNome] = useState('')
  // Telefone digitado (com máscara). Opcional: só serve para o lembrete.
  const [clienteTelefone, setClienteTelefone] = useState('')
  // Quem indicou o cliente (promoção de indicação)
  const [indicadoPor, setIndicadoPor] = useState('')
  // Guarda o id do serviço escolhido. Vazio = primeiro da lista.
  const [servicoId, setServicoId] = useState('')
  // Serviço do atendimento em edição, caso ele não esteja mais na lista
  // (desativado ou criado antes do cadastro de serviços existir).
  const [servicoExtra, setServicoExtra] = useState(null)
  const [data, setData] = useState(dataInicial)
  const [horario, setHorario] = useState('')
  const [dataVisualizada, setDataVisualizada] = useState(dataInicial)
  const [salvando, setSalvando] = useState(false)
  const [editandoId, setEditandoId] = useState(null)
  // Atendimento que está com o painel de conclusão aberto
  const [fechandoId, setFechandoId] = useState(null)
  const [hojeAnterior, setHojeAnterior] = useState(hoje)

  // VIRADA DO DIA
  // Se o app ficou aberto de um dia para o outro e a agenda estava mostrando
  // o dia de "hoje", passa sozinha para o dia novo depois da meia-noite.
  // Não mexe se o cabeleireiro estiver olhando outro dia ou editando.
  if (hoje !== hojeAnterior) {
    setHojeAnterior(hoje)

    if (dataVisualizada === hojeAnterior && !editandoId) {
      setDataVisualizada(hoje)
      setData(hoje)
    }
  }

  // SERVIÇOS DISPONÍVEIS NO FORMULÁRIO
  // Sem nenhum serviço cadastrado, usa os 3 padrões de antes.
  const servicosBase = servicosCadastrados.length > 0
    ? servicosCadastrados.filter((item) => item.ativo !== false)
    : SERVICOS_PADRAO

  const opcoesServico = servicoExtra && !servicosBase.some((item) => item.id === servicoExtra.id)
    ? [servicoExtra, ...servicosBase]
    : servicosBase

  const servicoSelecionado =
    opcoesServico.find((item) => item.id === servicoId) || opcoesServico[0]

  const agendamentosDoDia = agendamentos
    .filter(
      (item) => item.data === dataVisualizada && item.status !== 'Cancelado'
    )
    .sort((a, b) => (a.horario || '').localeCompare(b.horario || ''))

  const atendimentoSelecionadoVisivel = Boolean(agendamentoSelecionadoId) &&
    agendamentosDoDia.some((item) => item.id === agendamentoSelecionadoId)

  // Ao abrir um atendimento vindo da lista principal, rola até o cartão dele.
  // Depende só de "está visível?", e não da lista inteira, para rolar uma vez
  // quando o cartão aparece, e não a cada tecla digitada no formulário.
  useEffect(() => {
    if (!atendimentoSelecionadoVisivel) return

    const elemento = document.getElementById(
      `agendamento-${agendamentoSelecionadoId}`
    )

    elemento?.scrollIntoView({
      behavior: 'smooth',
      block: 'center'
    })
  }, [agendamentoSelecionadoId, atendimentoSelecionadoVisivel])

  function mudarDia(dias) {
    const novaData = somarDias(dataVisualizada, dias)

    setDataVisualizada(novaData)
    setData(novaData)
    setEditandoId(null)
    setClienteNome('')
    setClienteTelefone('')
    setIndicadoPor('')
    setServicoId('')
    setServicoExtra(null)
    setHorario('')
  }

  function irParaHoje() {
    const hoje = obterDataLocal()
    setDataVisualizada(hoje)
    setData(hoje)
    setEditandoId(null)
    setClienteNome('')
    setClienteTelefone('')
    setIndicadoPor('')
    setServicoId('')
    setServicoExtra(null)
    setHorario('')
  }

  function limparFormulario() {
    setClienteNome('')
    setClienteTelefone('')
    setIndicadoPor('')
    setServicoId('')
    setServicoExtra(null)
    setData(dataVisualizada)
    setHorario('')
    setEditandoId(null)
  }

  function editarAgendamento(item) {
    setEditandoId(item.id)
    setClienteNome(item.clienteNome || '')
    setClienteTelefone(formatarTelefone(item.clienteTelefone))
    setIndicadoPor(item.indicadoPor || '')
    const todos = servicosCadastrados.length > 0 ? servicosCadastrados : SERVICOS_PADRAO
    const encontrado =
      todos.find((servico) => servico.id === item.servicoId) ||
      todos.find((servico) => servico.nome === item.servico) ||
      {
        id: 'legado',
        legado: true,
        nome: item.servico || 'Serviço',
        duracao: duracaoDoAgendamento(item),
        preco: item.valor ?? 0
      }

    setServicoExtra(encontrado)
    setServicoId(encontrado.id)
    setData(item.data || dataVisualizada)
    setDataVisualizada(item.data || dataVisualizada)
    setHorario(item.horario || '')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  // AGENDAR POR VOZ: preenche o formulário com o que foi entendido da fala.
  // Não salva sozinho: o barbeiro confere e toca em Salvar.
  // Devolve o que não foi entendido, para o botão avisar.
  function preencherPorVoz(texto) {
    const entendido = interpretarAgendamentoPorVoz(texto, {
      hoje: obterDataLocal(),
      servicos: servicosBase
    })

    const faltando = []

    if (entendido.clienteNome) setClienteNome(entendido.clienteNome)
    else faltando.push('nome do cliente')

    if (entendido.clienteTelefone) {
      setClienteTelefone(formatarTelefone(entendido.clienteTelefone))
    }

    if (entendido.servico) setServicoId(entendido.servico.id)
    else faltando.push('serviço')

    if (entendido.data) {
      setData(entendido.data)
      setDataVisualizada(entendido.data)
    }

    if (entendido.horario) setHorario(entendido.horario)
    else faltando.push('horário')

    return faltando
  }

  // CONCLUIR: abre o painel de fechamento embaixo do atendimento.
  // Se esse atendimento estava aberto para edição, fecha o formulário,
  // senão salvar depois poderia sobrescrever o fechamento.
  function abrirFechamento(item) {
    if (editandoId) limparFormulario()
    setFechandoId(item.id)
  }

  async function marcarFaltou(item) {
    if (!window.confirm(`Marcar que ${item.clienteNome} faltou?`)) return

    try {
      await updateDoc(doc(db, 'usuarios', usuario.uid, 'agendamentos', item.id), {
        status: STATUS.FALTOU,
        valorTotal: 0,
        faltouEm: serverTimestamp()
      })

      if (editandoId === item.id) limparFormulario()
    } catch (error) {
      console.error('Erro ao marcar falta:', error)
      alert('Não foi possível marcar a falta.')
    }
  }

  // REABRIR: desfaz Concluído/Faltou e apaga os dados do fechamento.
  async function reabrirAtendimento(item) {
    if (!window.confirm('Reabrir este atendimento? O fechamento será apagado.')) return

    try {
      await updateDoc(doc(db, 'usuarios', usuario.uid, 'agendamentos', item.id), {
        status: STATUS.CONFIRMADO,
        valorServico: deleteField(),
        produtos: deleteField(),
        valorTotal: deleteField(),
        concluidoEm: deleteField(),
        faltouEm: deleteField()
      })
    } catch (error) {
      console.error('Erro ao reabrir:', error)
      alert('Não foi possível reabrir o atendimento.')
    }
  }

  async function cancelarAgendamento(id) {
    if (!window.confirm('Deseja cancelar este agendamento?')) return

    try {
      const referencia = doc(
        db,
        'usuarios',
        usuario.uid,
        'agendamentos',
        id
      )

      await updateDoc(referencia, { status: 'Cancelado' })

      // Se este atendimento estava aberto para edição, fecha o formulário,
      // senão salvar depois o deixaria "Confirmado" de novo.
      if (editandoId === id) {
        limparFormulario()
      }
    } catch (error) {
      console.error('Erro ao cancelar:', error)
      alert('Não foi possível cancelar o agendamento.')
    }
  }

  async function salvarAgendamento(e) {
    e.preventDefault()

    if (!clienteNome.trim() || !data || !horario) {
      alert('Preencha o nome do cliente, a data e o horário!')
      return
    }

    if (clienteTelefone.trim() && !telefoneValido(clienteTelefone)) {
      alert('Telefone inválido. Use DDD + número, ex.: (11) 91234-5678.')
      return
    }

    const agora = new Date()
    const hoje = obterDataLocal()
    const horaAtual = `${String(agora.getHours()).padStart(2, '0')}:${String(agora.getMinutes()).padStart(2, '0')}`

    if (data < hoje || (data === hoje && horario <= horaAtual)) {
      alert('Não é possível agendar em uma data ou horário que já passou!')
      return
    }

    if (!servicoSelecionado) {
      alert('Cadastre ao menos um serviço em "Serviços e produtos".')
      return
    }

    // Ao editar sem trocar de serviço, mantém a duração e o valor que o
    // atendimento já tinha, mesmo que o preço do serviço tenha mudado depois.
    const original = editandoId
      ? agendamentos.find((item) => item.id === editandoId)
      : null

    const mesmoServico = Boolean(original) && (
      original.servicoId
        ? original.servicoId === servicoSelecionado.id
        : original.servico === servicoSelecionado.nome
    )

    const duracao = mesmoServico
      ? duracaoDoAgendamento(original)
      : servicoSelecionado.duracao

    const valor = mesmoServico && typeof original.valor === 'number'
      ? original.valor
      : servicoSelecionado.preco

    const inicioNovo = Number(horario.slice(0, 2)) * 60 + Number(horario.slice(3, 5))
    const fimNovo = inicioNovo + duracao
    setSalvando(true)

    try {
      const referencia = collection(
        db,
        'usuarios',
        usuario.uid,
        'agendamentos'
      )

      // Consulta o dia anterior, o dia escolhido e o dia seguinte para
      // impedir conflitos mesmo quando um atendimento atravessa a meia-noite.
      const datasVerificadas = [
        somarDias(data, -1),
        data,
        somarDias(data, 1)
      ]

      const resultados = await Promise.all(
        datasVerificadas.map((dia) =>
          getDocs(query(referencia, where('data', '==', dia)))
        )
      )

      const agendamentosVerificados = resultados.flatMap(
        (resultado) => resultado.docs
      )

      const conflito = agendamentosVerificados.some((documento) => {
        const existente = documento.data()

        if (documento.id === editandoId) return false
        if (existente.status === 'Cancelado' || !existente.horario || !existente.data) return false

        const deslocamentoDia = diferencaEmDias(data, existente.data)
        const inicioExistente =
          deslocamentoDia * 1440 +
          Number(existente.horario.slice(0, 2)) * 60 +
          Number(existente.horario.slice(3, 5))

        const duracaoExistente = duracaoDoAgendamento(existente)

        const fimExistente = inicioExistente + duracaoExistente

        return inicioNovo < fimExistente && fimNovo > inicioExistente
      })

      if (conflito) {
        alert('Este horário já está ocupado!')
        return
      }

      const dadosAgendamento = {
        clienteNome: clienteNome.trim(),
        clienteTelefone: normalizarTelefone(clienteTelefone) || null,
        servico: servicoSelecionado.nome,
        servicoId:
          servicoSelecionado.padrao || servicoSelecionado.legado
            ? null
            : servicoSelecionado.id,
        data,
        horario,
        duracao,
        valor,
        ...(indicacaoAtiva ? { indicadoPor: indicadoPor.trim() || null } : {})
      }

      const estavaEditando = Boolean(editandoId)

      if (editandoId) {
        const referenciaAgendamento = doc(
          db,
          'usuarios',
          usuario.uid,
          'agendamentos',
          editandoId
        )

        // Mudou o dia ou o horário? O lembrete anterior não vale mais.
        const mudouHorario =
          Boolean(original) &&
          (original.data !== data || original.horario !== horario)

        await updateDoc(referenciaAgendamento, {
          ...dadosAgendamento,
          ...(mudouHorario ? { lembreteEm: deleteField() } : {})
        })
      } else {
        await addDoc(referencia, {
          ...dadosAgendamento,
          status: STATUS.CONFIRMADO,
          criadoEm: serverTimestamp()
        })
      }

      setDataVisualizada(data)
      limparFormulario()

      alert(
        estavaEditando
          ? 'Agendamento atualizado com sucesso!'
          : 'Agendamento salvo com sucesso!'
      )
    } catch (error) {
      console.error('Erro ao salvar agendamento:', error)
      alert('Não foi possível salvar o agendamento.')
    } finally {
      setSalvando(false)
    }
  }

  return (
    <div className="agenda-simples">
      <header>
        <div>
          <h1>Agenda do dia</h1>
          <p>Registre e consulte os atendimentos a qualquer hora, todos os dias.</p>
        </div>
      </header>

      <section className="agenda-dia-simples">
        <div className="agenda-dia-topo">
          <button type="button" className="botao-dia" onClick={() => mudarDia(-1)}>
            ← Anterior
          </button>

          <div className="agenda-dia-titulo">
            <h2>{formatarData(dataVisualizada)}</h2>
            <button type="button" className="botao-hoje" onClick={irParaHoje}>
              Ir para hoje
            </button>
          </div>

          <button type="button" className="botao-dia" onClick={() => mudarDia(1)}>
            Próximo →
          </button>
        </div>

        <p className="agenda-total-dia">
          {agendamentosDoDia.length} atendimento(s) neste dia
        </p>
      </section>

      <section className="cadastro cadastro-simples">
        <h2>{editandoId ? 'Editar atendimento' : 'Novo atendimento'}</h2>

        {!editandoId && (
          <BotaoVoz aoReconhecer={preencherPorVoz} desativado={salvando} />
        )}

        <form onSubmit={salvarAgendamento}>
          <label htmlFor="clienteNome">Nome do cliente</label>
          <input
            id="clienteNome"
            type="text"
            placeholder="Ex.: João da Silva"
            value={clienteNome}
            onChange={(e) => setClienteNome(e.target.value)}
            maxLength={80}
            autoComplete="name"
            required
          />

          <label htmlFor="clienteTelefone">WhatsApp do cliente (opcional)</label>
          <input
            id="clienteTelefone"
            type="tel"
            inputMode="tel"
            placeholder="(11) 91234-5678"
            value={clienteTelefone}
            onChange={(e) => setClienteTelefone(formatarTelefone(e.target.value))}
            autoComplete="tel"
          />

          {indicacaoAtiva && (
            <>
              <label htmlFor="indicadoPor">Quem indicou (opcional)</label>
              <input
                id="indicadoPor"
                type="text"
                placeholder="Nome e sobrenome de quem indicou"
                value={indicadoPor}
                onChange={(e) => setIndicadoPor(e.target.value)}
                maxLength={80}
                autoComplete="off"
              />
            </>
          )}

          <label htmlFor="servico">Serviço</label>
          <select
            id="servico"
            value={servicoSelecionado?.id || ''}
            onChange={(e) => setServicoId(e.target.value)}
          >
            {opcoesServico.map((item) => (
              <option key={item.id} value={item.id}>
                {item.nome} — {item.duracao} min
                {item.preco > 0 ? ` — ${formatarPreco(item.preco)}` : ''}
              </option>
            ))}
          </select>

          <label htmlFor="data">Dia do atendimento</label>
          <input
            id="data"
            type="date"
            value={data}
            min={hoje}
            onChange={(e) => {
              setData(e.target.value)
              setDataVisualizada(e.target.value)
            }}
            required
          />

          <label htmlFor="horario">Horário</label>
          <div className="campo-horario">
            <select
              id="horario"
              aria-label="Hora"
              value={horario.slice(0, 2)}
              onChange={(e) => {
                const hora = e.target.value
                setHorario(hora ? `${hora}:${horario.slice(3, 5) || '00'}` : '')
              }}
              required
            >
              <option value="">Hora</option>
              {OPCOES_HORA.map((h) => (
                <option key={h} value={h}>
                  {h}h
                </option>
              ))}
            </select>
            <select
              aria-label="Minuto"
              value={horario.slice(3, 5)}
              onChange={(e) => setHorario(`${horario.slice(0, 2)}:${e.target.value}`)}
              disabled={!horario}
            >
              {!horario && <option value="">Min</option>}
              {OPCOES_MINUTO.map((m) => (
                <option key={m} value={m}>
                  {m} min
                </option>
              ))}
            </select>
          </div>

          <button type="submit" className="botao botao-salvar-simples" disabled={salvando}>
            {salvando
              ? 'Salvando...'
              : editandoId
                ? 'Salvar alterações'
                : '+ Salvar atendimento'}
          </button>

          {editandoId && (
            <button
              type="button"
              className="botao-cancelar-edicao"
              onClick={limparFormulario}
              disabled={salvando}
            >
              Cancelar edição
            </button>
          )}
        </form>
      </section>

      <section className="agenda lista-dia-simples">
        <h2>Atendimentos do dia</h2>

        {agendamentosDoDia.length === 0 ? (
          <p className="agenda-vazia">
            Nenhum atendimento marcado para este dia.
          </p>
        ) : (
          <div className="lista">
            {agendamentosDoDia.map((item) => {
              const encerrado = STATUS_ENCERRADOS.includes(item.status)

              return (
                <Fragment key={item.id}>
                  <article
                    className={`agendamento-card ${
                      item.id === agendamentoSelecionadoId ? 'agendamento-selecionado' : ''
                    }`}
                    id={`agendamento-${item.id}`}
                  >
                    <div className="agendamento-info">
                      <strong className="agenda-horario-destaque">
                        {item.horario}
                      </strong>

                      {encerrado && (
                        <div>
                          <span
                            className={`status-card status-no-cartao ${
                              item.status === STATUS.FALTOU ? 'status-faltou' : ''
                            }`}
                          >
                            {item.status}
                          </span>
                        </div>
                      )}

                      <h3>
                        {item.clienteNome}
                        {item.origem === 'online' && (
                          <span className="etiqueta-online">pelo link</span>
                        )}
                      </h3>
                      <p className="servico-card">{item.servico}</p>
                      <span className="agenda-duracao">
                        {duracaoDoAgendamento(item)} minutos
                        {item.valor > 0 && ` · ${formatarPreco(item.valor)}`}
                      </span>

                      {item.clienteTelefone && (
                        <span className="agenda-duracao">
                          {formatarTelefone(item.clienteTelefone)}
                        </span>
                      )}

                      {item.indicadoPor && (
                        <span className="agenda-duracao">Indicado por {item.indicadoPor}</span>
                      )}

                      {item.status === STATUS.CONCLUIDO && (
                        <p className="fechamento-resumo">
                          Total recebido: {formatarPreco(item.valorTotal)}
                          {item.produtos?.length > 0 && (
                            <small>
                              {item.produtos
                                .map((produto) => `${produto.quantidade}× ${produto.nome}`)
                                .join(', ')}
                            </small>
                          )}
                        </p>
                      )}
                    </div>

                    <div className="agenda-acoes-simples">
                      {encerrado ? (
                        <button
                          type="button"
                          className="botao-reabrir"
                          onClick={() => reabrirAtendimento(item)}
                        >
                          Reabrir
                        </button>
                      ) : (
                        <>
                          <BotaoLembrete usuario={usuario} item={item} hoje={hoje} />
                          <button
                            type="button"
                            className="botao-concluir"
                            onClick={() => abrirFechamento(item)}
                          >
                            Concluir
                          </button>
                          <button
                            type="button"
                            className="botao-faltou"
                            onClick={() => marcarFaltou(item)}
                          >
                            Faltou
                          </button>
                          <button
                            type="button"
                            className="botao-editar"
                            onClick={() => editarAgendamento(item)}
                          >
                            Editar
                          </button>
                          <button
                            type="button"
                            className="botao-cancelar-agendamento"
                            onClick={() => cancelarAgendamento(item.id)}
                          >
                            Cancelar
                          </button>
                        </>
                      )}
                    </div>
                  </article>

                  {fechandoId === item.id && !encerrado && (
                    <FechamentoAtendimento
                      usuario={usuario}
                      item={item}
                      produtos={produtos}
                      aoFechar={() => setFechandoId(null)}
                    />
                  )}
                </Fragment>
              )
            })}
          </div>
        )}
      </section>
    </div>
  )
}

export default Agenda
