import { useState, useEffect, Fragment } from 'react'

import {
  atualizarAgendamento,
  buscarAgendamentosProximos,
  cancelarAgendamento,
  criarAgendamento,
  reabrirAgendamento,
  registrarFalta
} from '../services/agendamentos'
import { STATUS_ENCERRADOS } from '../services/atendimento'
import {
  SERVICOS_PADRAO,
  duracaoDoAgendamento,
  formatarPreco
} from '../services/catalogo'
import { temConflito } from '../services/conflitos'
import { formatarData, obterDataLocal, somarDias } from '../services/datas'
import { interpretarAgendamentoPorVoz } from '../services/agendamentoPorVoz'
import {
  formatarTelefone,
  normalizarTelefone,
  telefoneValido
} from '../services/whatsapp'
import BotaoVoz from '../components/BotaoVoz'
import CartaoAgendamento from '../components/CartaoAgendamento'
import FechamentoAtendimento from '../components/FechamentoAtendimento'
import SeletorHorario from '../components/SeletorHorario'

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
  hoje = obterDataLocal()
}) {
  const dataInicial = agendamentoSelecionadoData || hoje

  const [clienteNome, setClienteNome] = useState('')
  // Telefone digitado (com máscara). Opcional: só serve para o lembrete.
  const [clienteTelefone, setClienteTelefone] = useState('')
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
    setServicoId('')
    setServicoExtra(null)
    setHorario('')
  }

  function limparFormulario() {
    setClienteNome('')
    setClienteTelefone('')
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
      await registrarFalta(usuario.uid, item.id)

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
      await reabrirAgendamento(usuario.uid, item.id)
    } catch (error) {
      console.error('Erro ao reabrir:', error)
      alert('Não foi possível reabrir o atendimento.')
    }
  }

  async function cancelarAtendimento(id) {
    if (!window.confirm('Deseja cancelar este agendamento?')) return

    try {
      await cancelarAgendamento(usuario.uid, id)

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

    setSalvando(true)

    try {
      const proximos = await buscarAgendamentosProximos(usuario.uid, data)

      if (temConflito({ data, horario, duracao }, proximos, editandoId)) {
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
        valor
      }

      const estavaEditando = Boolean(editandoId)

      if (editandoId) {
        const mudouHorario =
          Boolean(original) &&
          (original.data !== data || original.horario !== horario)

        await atualizarAgendamento(usuario.uid, editandoId, dadosAgendamento, {
          apagarLembrete: mudouHorario
        })
      } else {
        await criarAgendamento(usuario.uid, dadosAgendamento)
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
          <SeletorHorario valor={horario} aoMudar={setHorario} />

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
                  <CartaoAgendamento
                    usuario={usuario}
                    item={item}
                    hoje={hoje}
                    selecionado={item.id === agendamentoSelecionadoId}
                    aoConcluir={() => abrirFechamento(item)}
                    aoFaltar={() => marcarFaltou(item)}
                    aoEditar={() => editarAgendamento(item)}
                    aoCancelar={() => cancelarAtendimento(item.id)}
                    aoReabrir={() => reabrirAtendimento(item)}
                  />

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
