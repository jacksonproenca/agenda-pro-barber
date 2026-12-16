import { STATUS, STATUS_ENCERRADOS } from '../services/atendimento'
import { duracaoDoAgendamento, formatarPreco } from '../services/catalogo'
import { formatarTelefone } from '../services/whatsapp'
import BotaoLembrete from './BotaoLembrete'

// Um atendimento na lista do dia. Só mostra os dados e avisa a tela
// quando um botão é tocado; quem grava no banco é a Agenda.
function CartaoAgendamento({
  usuario,
  item,
  hoje,
  selecionado,
  aoConcluir,
  aoFaltar,
  aoEditar,
  aoCancelar,
  aoReabrir
}) {
  const encerrado = STATUS_ENCERRADOS.includes(item.status)

  return (
    <article
      className={`agendamento-card ${
        selecionado ? 'agendamento-selecionado' : ''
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

        <h3>{item.clienteNome}</h3>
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
            onClick={aoReabrir}
          >
            Reabrir
          </button>
        ) : (
          <>
            <BotaoLembrete usuario={usuario} item={item} hoje={hoje} />
            <button
              type="button"
              className="botao-concluir"
              onClick={aoConcluir}
            >
              Concluir
            </button>
            <button
              type="button"
              className="botao-faltou"
              onClick={aoFaltar}
            >
              Faltou
            </button>
            <button
              type="button"
              className="botao-editar"
              onClick={aoEditar}
            >
              Editar
            </button>
            <button
              type="button"
              className="botao-cancelar-agendamento"
              onClick={aoCancelar}
            >
              Cancelar
            </button>
          </>
        )}
      </div>
    </article>
  )
}

export default CartaoAgendamento
