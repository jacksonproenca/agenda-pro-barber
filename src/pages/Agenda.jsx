import { useState, useEffect } from 'react'

import {
  collection,
  addDoc,
  getDocs,
  query,
  where,
  onSnapshot,
  serverTimestamp,
  doc,
  updateDoc
} from 'firebase/firestore'

import { db } from '../services/firebase'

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

function ehDiaDeFuncionamento(valor) {
  const diaSemana = new Date(`${valor}T12:00:00`).getDay()
  return diaSemana >= 1 && diaSemana <= 6
}

function Agenda({ usuario, agendamentoSelecionadoId }) {
  const [clienteNome, setClienteNome] = useState('')
  const [servico, setServico] = useState('Corte masculino')
  const [data, setData] = useState(obterDataLocal())
  const [horario, setHorario] = useState('')
  const [dataVisualizada, setDataVisualizada] = useState(obterDataLocal())
  const [agendamentos, setAgendamentos] = useState([])
  const [salvando, setSalvando] = useState(false)
  const [editandoId, setEditandoId] = useState(null)

  const servicos = {
    'Corte masculino': 60,
    'Barba': 30,
    'Corte + Barba': 90
  }

  useEffect(() => {
    if (!agendamentoSelecionadoId || agendamentos.length === 0) return

    const item = agendamentos.find(
      (agendamento) => agendamento.id === agendamentoSelecionadoId
    )

    if (item?.data) {
      setDataVisualizada(item.data)
      setData(item.data)
    }
  }, [agendamentoSelecionadoId, agendamentos])

  useEffect(() => {
    if (!usuario) {
      setAgendamentos([])
      return
    }

    const referencia = collection(
      db,
      'usuarios',
      usuario.uid,
      'agendamentos'
    )

    const cancelar = onSnapshot(
      referencia,
      (snapshot) => {
        const lista = snapshot.docs.map((documento) => ({
          id: documento.id,
          ...documento.data()
        }))

        lista.sort((a, b) =>
          `${a.data || ''}${a.horario || ''}`.localeCompare(
            `${b.data || ''}${b.horario || ''}`
          )
        )

        setAgendamentos(lista)
      },
      (error) => {
        console.error('Erro ao buscar agendamentos:', error)
        alert('Não foi possível carregar os agendamentos.')
      }
    )

    return () => cancelar()
  }, [usuario])

  const agendamentosDoDia = agendamentos
    .filter(
      (item) => item.data === dataVisualizada && item.status !== 'Cancelado'
    )
    .sort((a, b) => (a.horario || '').localeCompare(b.horario || ''))

  // Ao abrir um atendimento vindo da lista principal, rola até o cartão.
  // Durante a edição, não executa essa rolagem para não tirar o foco do horário.
  useEffect(() => {
    if (!agendamentoSelecionadoId || editandoId) return

    const atendimentoVisivel = agendamentosDoDia.some(
      (item) => item.id === agendamentoSelecionadoId
    )

    if (!atendimentoVisivel) return

    const elemento = document.getElementById(
      `agendamento-${agendamentoSelecionadoId}`
    )

    elemento?.scrollIntoView({
      behavior: 'smooth',
      block: 'center'
    })
  }, [agendamentoSelecionadoId, agendamentosDoDia, editandoId])

  function mudarDia(dias) {
    let novaData = somarDias(dataVisualizada, dias)

    // Pula domingos, mantendo o funcionamento de segunda a sábado.
    while (!ehDiaDeFuncionamento(novaData)) {
      novaData = somarDias(novaData, dias >= 0 ? 1 : -1)
    }

    setDataVisualizada(novaData)
    setData(novaData)
    setEditandoId(null)
    setClienteNome('')
    setServico('Corte masculino')
    setHorario('')
  }

  function irParaHoje() {
    const hoje = obterDataLocal()
    setDataVisualizada(hoje)
    setData(hoje)
    setEditandoId(null)
    setClienteNome('')
    setServico('Corte masculino')
    setHorario('')
  }

  function limparFormulario() {
    setClienteNome('')
    setServico('Corte masculino')
    setData(dataVisualizada)
    setHorario('')
    setEditandoId(null)
  }

  function editarAgendamento(item) {
    setEditandoId(item.id)
    setClienteNome(item.clienteNome || '')
    setServico(item.servico || 'Corte masculino')
    setData(item.data || dataVisualizada)
    setDataVisualizada(item.data || dataVisualizada)
    setHorario(item.horario || '')

    // Depois de preencher os campos, rola até o campo de horário
    // para facilitar a alteração do horário do atendimento.
    requestAnimationFrame(() => {
      document.getElementById('horario')?.scrollIntoView({
        behavior: 'smooth',
        block: 'center'
      })
    })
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

    if (!ehDiaDeFuncionamento(data)) {
      alert('A barbearia funciona de segunda a sábado. Domingo não há atendimento.')
      return
    }

    const agora = new Date()
    const hoje = obterDataLocal()
    const horaAtual = `${String(agora.getHours()).padStart(2, '0')}:${String(agora.getMinutes()).padStart(2, '0')}`

    if (data < hoje || (data === hoje && horario <= horaAtual)) {
      alert('Não é possível agendar em uma data ou horário que já passou!')
      return
    }

    const duracao = servicos[servico]
    const inicioNovo = Number(horario.slice(0, 2)) * 60 + Number(horario.slice(3, 5))
    const fimNovo = inicioNovo + duracao
    const abertura = 8 * 60
    const fechamento = 20 * 60

    if (inicioNovo < abertura || fimNovo > fechamento) {
      alert('Os atendimentos devem começar a partir das 08:00 e terminar até as 20:00.')
      return
    }

    setSalvando(true)

    try {
      const referencia = collection(
        db,
        'usuarios',
        usuario.uid,
        'agendamentos'
      )

      const consulta = query(referencia, where('data', '==', data))
      const resultado = await getDocs(consulta)

      const conflito = resultado.docs.some((documento) => {
        const existente = documento.data()

        if (documento.id === editandoId) return false
        if (existente.status === 'Cancelado' || !existente.horario) return false

        const inicioExistente =
          Number(existente.horario.slice(0, 2)) * 60 +
          Number(existente.horario.slice(3, 5))

        const duracaoExistente =
          servicos[existente.servico] || existente.duracao || 60

        const fimExistente = inicioExistente + duracaoExistente

        return inicioNovo < fimExistente && fimNovo > inicioExistente
      })

      if (conflito) {
        alert('Este horário já está ocupado!')
        return
      }

      const dadosAgendamento = {
        clienteNome: clienteNome.trim(),
        servico,
        data,
        horario,
        duracao,
        status: 'Confirmado'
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

        await updateDoc(referenciaAgendamento, dadosAgendamento)
      } else {
        await addDoc(referencia, {
          ...dadosAgendamento,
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
          <p>Registre e consulte os atendimentos rapidamente.</p>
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

      <section id="formulario-agendamento" className="cadastro cadastro-simples">
        <h2>{editandoId ? 'Editar atendimento' : 'Novo atendimento'}</h2>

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

          <label htmlFor="servico">Serviço</label>
          <select
            id="servico"
            value={servico}
            onChange={(e) => setServico(e.target.value)}
          >
            {Object.keys(servicos).map((nome) => (
              <option key={nome} value={nome}>
                {nome} — {servicos[nome]} min
              </option>
            ))}
          </select>

          <label htmlFor="data">Dia do atendimento</label>
          <input
            id="data"
            type="date"
            value={data}
            min={obterDataLocal()}
            onChange={(e) => {
              setData(e.target.value)
              setDataVisualizada(e.target.value)
            }}
            required
          />

          <label htmlFor="horario">Horário</label>
          <input
            id="horario"
            type="time"
            value={horario}
            onChange={(e) => setHorario(e.target.value)}
            required
          />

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
            {agendamentosDoDia.map((item) => (
              <article
                className={`agendamento-card ${
                  item.id === agendamentoSelecionadoId ? 'agendamento-selecionado' : ''
                }`}
                key={item.id}
                id={`agendamento-${item.id}`}
              >
                <div className="agendamento-info">
                  <strong className="agenda-horario-destaque">
                    {item.horario}
                  </strong>
                  <h3>{item.clienteNome}</h3>
                  <p className="servico-card">{item.servico}</p>
                  <span className="agenda-duracao">
                    {item.duracao || servicos[item.servico] || 60} minutos
                  </span>
                </div>

                <div className="agenda-acoes-simples">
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
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}

export default Agenda
