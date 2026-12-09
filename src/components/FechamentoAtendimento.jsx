import { useState } from 'react'

import { doc, updateDoc, serverTimestamp } from 'firebase/firestore'

import { db } from '../services/firebase'
import { formatarPreco } from '../services/catalogo'
import { STATUS, arredondar, somarProdutos } from '../services/atendimento'
import './Fechamento.css'

// Painel que abre embaixo do atendimento para concluí-lo:
// confere o valor do serviço, soma os produtos vendidos e grava o total.
function FechamentoAtendimento({ usuario, item, produtos, aoFechar }) {
  const [valorServico, setValorServico] = useState(String(item.valor ?? 0))
  const [quantidades, setQuantidades] = useState({})
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState('')

  const produtosAtivos = produtos.filter((produto) => produto.ativo !== false)

  // Só entram no fechamento os produtos com quantidade maior que zero.
  // Nome e preço são copiados para o atendimento (como já fazemos com o serviço),
  // assim o histórico não muda se o preço do produto mudar depois.
  const produtosVendidos = produtosAtivos
    .filter((produto) => (quantidades[produto.id] || 0) > 0)
    .map((produto) => ({
      produtoId: produto.id,
      nome: produto.nome,
      preco: produto.preco,
      quantidade: quantidades[produto.id]
    }))

  const valorServicoNumero = Number(String(valorServico).replace(',', '.'))
  const valorServicoValido =
    valorServico !== '' && Number.isFinite(valorServicoNumero) && valorServicoNumero >= 0

  const total = valorServicoValido
    ? arredondar(valorServicoNumero + somarProdutos(produtosVendidos))
    : 0

  function mudarQuantidade(produtoId, variacao) {
    setQuantidades((atuais) => {
      const nova = Math.min(99, Math.max(0, (atuais[produtoId] || 0) + variacao))
      return { ...atuais, [produtoId]: nova }
    })
  }

  async function concluir() {
    setErro('')

    if (!valorServicoValido) {
      setErro('Informe um valor válido para o serviço (pode ser 0).')
      return
    }

    setSalvando(true)

    try {
      await updateDoc(
        doc(db, 'usuarios', usuario.uid, 'agendamentos', item.id),
        {
          status: STATUS.CONCLUIDO,
          valorServico: arredondar(valorServicoNumero),
          produtos: produtosVendidos,
          valorTotal: total,
          concluidoEm: serverTimestamp()
        }
      )

      aoFechar()
    } catch (error) {
      console.error('Erro ao concluir atendimento:', error)
      setErro('Não foi possível concluir. Tente novamente.')
      setSalvando(false)
    }
  }

  return (
    <section className="fechamento">
      <h3>Concluir atendimento de {item.clienteNome}</h3>

      <label htmlFor={`valor-${item.id}`}>
        Valor do serviço — {item.servico} (R$)
      </label>
      <input
        id={`valor-${item.id}`}
        type="number"
        inputMode="decimal"
        min="0"
        step="0.01"
        value={valorServico}
        onChange={(e) => setValorServico(e.target.value)}
      />

      <p className="fechamento-titulo">Produtos vendidos</p>

      {produtosAtivos.length === 0 ? (
        <p className="fechamento-aviso">
          Nenhum produto cadastrado. Cadastre em "Serviços e produtos".
        </p>
      ) : (
        <ul className="fechamento-produtos">
          {produtosAtivos.map((produto) => (
            <li key={produto.id}>
              <span>
                {produto.nome}
                <small>{formatarPreco(produto.preco)}</small>
              </span>

              <div className="fechamento-quantidade">
                <button
                  type="button"
                  onClick={() => mudarQuantidade(produto.id, -1)}
                  disabled={!quantidades[produto.id]}
                  aria-label={`Diminuir ${produto.nome}`}
                >
                  −
                </button>
                <strong>{quantidades[produto.id] || 0}</strong>
                <button
                  type="button"
                  onClick={() => mudarQuantidade(produto.id, 1)}
                  aria-label={`Aumentar ${produto.nome}`}
                >
                  +
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <p className="fechamento-total">
        Total: <strong>{formatarPreco(total)}</strong>
      </p>

      {erro && <div className="configuracoes-erro">{erro}</div>}

      <div className="fechamento-acoes">
        <button
          type="button"
          className="botao"
          onClick={concluir}
          disabled={salvando}
        >
          {salvando ? 'Salvando...' : 'Confirmar conclusão'}
        </button>

        <button
          type="button"
          className="botao-cancelar-edicao"
          onClick={aoFechar}
          disabled={salvando}
        >
          Voltar
        </button>
      </div>
    </section>
  )
}

export default FechamentoAtendimento
