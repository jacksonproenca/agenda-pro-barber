import { useState } from 'react'

import { formatarPreco } from '../services/catalogo'
import {
  intervaloDoPeriodo,
  deslocarPeriodo,
  resumirCaixa
} from '../services/caixa'
import './Caixa.css'

const ABAS = [
  { tipo: 'dia', rotulo: 'Dia' },
  { tipo: 'semana', rotulo: 'Semana' },
  { tipo: 'mes', rotulo: 'Mês' }
]

function formatarDia(texto, opcoes) {
  return new Date(`${texto}T12:00:00`).toLocaleDateString('pt-BR', opcoes)
}

function descreverPeriodo(tipo, inicio, fim) {
  if (tipo === 'dia') {
    return formatarDia(inicio, {
      weekday: 'long',
      day: '2-digit',
      month: 'long',
      year: 'numeric'
    })
  }

  if (tipo === 'mes') {
    return formatarDia(inicio, { month: 'long', year: 'numeric' })
  }

  const curto = { day: '2-digit', month: '2-digit' }
  return `${formatarDia(inicio, curto)} a ${formatarDia(fim, { ...curto, year: 'numeric' })}`
}

// Tela do caixa. Não busca nada no Firestore: usa a lista de agendamentos que
// o App já mantém em tempo real, então os números se atualizam sozinhos.
function Caixa({ agendamentos = [], hoje }) {
  const [tipo, setTipo] = useState('dia')
  const [base, setBase] = useState(hoje)

  const { inicio, fim } = intervaloDoPeriodo(tipo, base)
  const resumo = resumirCaixa(agendamentos, inicio, fim)
  const periodoAtual =
    hoje >= inicio && hoje <= fim

  const maiorDia = Math.max(0, ...resumo.dias.map((dia) => dia.total))
  const semMovimento =
    resumo.concluidos === 0 && resumo.faltas === 0 && resumo.pendentes === 0

  return (
    <div className="caixa">
      <header>
        <div>
          <h1>Caixa</h1>
          <p>Acompanhe o faturamento dos atendimentos concluídos.</p>
        </div>
      </header>

      <section className="caixa-periodo">
        <div className="caixa-abas" role="tablist" aria-label="Período">
          {ABAS.map((aba) => (
            <button
              key={aba.tipo}
              type="button"
              role="tab"
              aria-selected={tipo === aba.tipo}
              className={tipo === aba.tipo ? 'caixa-aba-ativa' : ''}
              onClick={() => {
                setTipo(aba.tipo)
                setBase(hoje)
              }}
            >
              {aba.rotulo}
            </button>
          ))}
        </div>

        <div className="caixa-navegacao">
          <button
            type="button"
            aria-label="Período anterior"
            onClick={() => setBase(deslocarPeriodo(tipo, base, -1))}
          >
            ←
          </button>

          <div className="caixa-titulo">
            <strong>{descreverPeriodo(tipo, inicio, fim)}</strong>
            {!periodoAtual && (
              <button
                type="button"
                className="caixa-voltar-hoje"
                onClick={() => setBase(hoje)}
              >
                Ir para hoje
              </button>
            )}
          </div>

          <button
            type="button"
            aria-label="Próximo período"
            onClick={() => setBase(deslocarPeriodo(tipo, base, 1))}
          >
            →
          </button>
        </div>
      </section>

      <section className="caixa-cartoes">
        <article className="caixa-cartao caixa-destaque">
          <span>Faturamento</span>
          <strong>{formatarPreco(resumo.faturamento)}</strong>
          <small>
            Serviços {formatarPreco(resumo.faturamentoServicos)} · Produtos{' '}
            {formatarPreco(resumo.faturamentoProdutos)}
          </small>
        </article>

        <article className="caixa-cartao">
          <span>Atendimentos concluídos</span>
          <strong>{resumo.concluidos}</strong>
          <small>
            Ticket médio {formatarPreco(resumo.ticketMedio)}
          </small>
        </article>

        <article className="caixa-cartao">
          <span>Faltas</span>
          <strong>{resumo.faltas}</strong>
          <small>
            {resumo.taxaFaltas === null
              ? 'Sem atendimentos resolvidos'
              : `${Math.round(resumo.taxaFaltas)}% dos atendimentos resolvidos`}
          </small>
        </article>

        <article className="caixa-cartao">
          <span>Ainda a fechar</span>
          <strong>{resumo.pendentes}</strong>
          <small>
            {resumo.pendentes > 0
              ? `Previsto ${formatarPreco(resumo.previsto)}`
              : 'Nada pendente'}
          </small>
        </article>
      </section>

      {semMovimento && (
        <p className="caixa-vazio">
          Nenhum atendimento neste período. Conclua os atendimentos na Agenda
          para ver o faturamento aqui.
        </p>
      )}

      {resumo.dias.length > 0 && tipo !== 'dia' && (
        <section className="caixa-bloco">
          <h2>Por dia</h2>

          <ul className="caixa-dias">
            {resumo.dias.map((dia) => (
              <li key={dia.data}>
                <span className="caixa-dia-nome">
                  {formatarDia(dia.data, {
                    weekday: 'short',
                    day: '2-digit',
                    month: '2-digit'
                  })}
                </span>

                <div className="caixa-barra" aria-hidden="true">
                  <div
                    style={{
                      width: maiorDia > 0 ? `${(dia.total / maiorDia) * 100}%` : '0%'
                    }}
                  />
                </div>

                <span className="caixa-dia-valor">
                  {formatarPreco(dia.total)}
                  <small>{dia.quantidade} atend.</small>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {resumo.servicos.length > 0 && (
        <section className="caixa-bloco">
          <h2>Serviços realizados</h2>

          <ul className="caixa-lista">
            {resumo.servicos.map((servico) => (
              <li key={servico.nome}>
                <span>
                  {servico.nome}
                  <small>{servico.quantidade}×</small>
                </span>
                <strong>{formatarPreco(servico.total)}</strong>
              </li>
            ))}
          </ul>
        </section>
      )}

      {resumo.produtos.length > 0 && (
        <section className="caixa-bloco">
          <h2>Produtos vendidos</h2>

          <ul className="caixa-lista">
            {resumo.produtos.map((produto) => (
              <li key={produto.nome}>
                <span>
                  {produto.nome}
                  <small>{produto.quantidade} un.</small>
                </span>
                <strong>{formatarPreco(produto.total)}</strong>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}

export default Caixa
