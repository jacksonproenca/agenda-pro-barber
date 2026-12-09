import { useState } from 'react'

import {
  collection,
  addDoc,
  doc,
  updateDoc,
  writeBatch,
  serverTimestamp
} from 'firebase/firestore'

import { db } from '../services/firebase'
import { SERVICOS_PADRAO, formatarPreco } from '../services/catalogo'

// Uma seção de cadastro reaproveitada para "Serviços" e para "Produtos".
// A única diferença entre as duas é que serviço tem duração em minutos.
function SecaoCatalogo({ usuario, colecao, titulo, descricao, itens, temDuracao, children }) {
  const [nome, setNome] = useState('')
  const [preco, setPreco] = useState('')
  const [duracao, setDuracao] = useState('30')
  const [editandoId, setEditandoId] = useState(null)
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState('')

  function limpar() {
    setNome('')
    setPreco('')
    setDuracao('30')
    setEditandoId(null)
    setErro('')
  }

  function editar(item) {
    setEditandoId(item.id)
    setNome(item.nome || '')
    setPreco(String(item.preco ?? ''))
    setDuracao(String(item.duracao ?? '30'))
    setErro('')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  async function salvar(e) {
    e.preventDefault()
    setErro('')

    const nomeLimpo = nome.trim()
    const precoNumero = Number(String(preco).replace(',', '.'))
    const duracaoNumero = Number(duracao)

    if (!nomeLimpo) {
      setErro('Informe o nome.')
      return
    }

    if (!Number.isFinite(precoNumero) || precoNumero < 0 || preco === '') {
      setErro('Informe um preço válido (pode ser 0).')
      return
    }

    if (temDuracao && (!Number.isInteger(duracaoNumero) || duracaoNumero < 5 || duracaoNumero > 600)) {
      setErro('A duração deve ser um número inteiro entre 5 e 600 minutos.')
      return
    }

    const nomeRepetido = itens.some(
      (item) =>
        item.id !== editandoId &&
        (item.nome || '').toLowerCase() === nomeLimpo.toLowerCase()
    )

    if (nomeRepetido) {
      setErro('Já existe um item com esse nome.')
      return
    }

    // Arredonda para 2 casas para não guardar valores como 39.900000000000006
    const dados = {
      nome: nomeLimpo,
      preco: Math.round(precoNumero * 100) / 100
    }

    if (temDuracao) dados.duracao = duracaoNumero

    setSalvando(true)

    try {
      const referencia = collection(db, 'usuarios', usuario.uid, colecao)

      if (editandoId) {
        await updateDoc(doc(referencia, editandoId), dados)
      } else {
        await addDoc(referencia, {
          ...dados,
          ativo: true,
          criadoEm: serverTimestamp()
        })
      }

      limpar()
    } catch (error) {
      console.error(`Erro ao salvar em ${colecao}:`, error)
      setErro('Não foi possível salvar. Tente novamente.')
    } finally {
      setSalvando(false)
    }
  }

  // Em vez de apagar, o item é desativado. Os atendimentos antigos
  // continuam guardando o nome e o valor da época, e o item pode voltar.
  async function alternarAtivo(item) {
    try {
      await updateDoc(doc(db, 'usuarios', usuario.uid, colecao, item.id), {
        ativo: item.ativo === false
      })
    } catch (error) {
      console.error('Erro ao alterar situação:', error)
      alert('Não foi possível alterar. Tente novamente.')
    }
  }

  return (
    <>
      <section className="configuracoes-card">
        <h2>{editandoId ? `Editar ${titulo.toLowerCase()}` : `Novo item em ${titulo.toLowerCase()}`}</h2>
        <p>{descricao}</p>

        <form onSubmit={salvar}>
          <label htmlFor={`${colecao}-nome`}>Nome</label>
          <input
            id={`${colecao}-nome`}
            type="text"
            value={nome}
            onChange={(e) => setNome(e.target.value)}
            maxLength={60}
            placeholder={temDuracao ? 'Ex.: Corte degradê' : 'Ex.: Pomada modeladora'}
            required
          />

          <label htmlFor={`${colecao}-preco`}>Preço (R$)</label>
          <input
            id={`${colecao}-preco`}
            type="number"
            inputMode="decimal"
            min="0"
            step="0.01"
            value={preco}
            onChange={(e) => setPreco(e.target.value)}
            placeholder="0,00"
            required
          />

          {temDuracao && (
            <>
              <label htmlFor={`${colecao}-duracao`}>Duração (minutos)</label>
              <input
                id={`${colecao}-duracao`}
                type="number"
                inputMode="numeric"
                min="5"
                max="600"
                step="5"
                value={duracao}
                onChange={(e) => setDuracao(e.target.value)}
                required
              />
            </>
          )}

          {erro && <div className="configuracoes-erro">{erro}</div>}

          <button type="submit" className="botao" disabled={salvando}>
            {salvando ? 'Salvando...' : editandoId ? 'Salvar alterações' : '+ Adicionar'}
          </button>

          {editandoId && (
            <button
              type="button"
              className="botao-cancelar-edicao"
              onClick={limpar}
              disabled={salvando}
            >
              Cancelar edição
            </button>
          )}
        </form>
      </section>

      <section className="agenda">
        <h2>{titulo} cadastrados</h2>

        {children}

        {itens.length === 0 ? (
          <p className="agenda-vazia">Nada cadastrado ainda.</p>
        ) : (
          <div className="lista">
            {itens.map((item) => (
              <article
                className="agendamento-card"
                key={item.id}
                style={item.ativo === false ? { opacity: 0.5 } : undefined}
              >
                <div className="agendamento-info">
                  <h3>{item.nome}</h3>
                  <p className="servico-card">
                    {formatarPreco(item.preco)}
                    {temDuracao && ` · ${item.duracao} min`}
                    {item.ativo === false && ' · desativado'}
                  </p>
                </div>

                <div className="agenda-acoes-simples">
                  <button
                    type="button"
                    className="botao-editar"
                    onClick={() => editar(item)}
                  >
                    Editar
                  </button>
                  <button
                    type="button"
                    className="botao-cancelar-agendamento"
                    onClick={() => alternarAtivo(item)}
                  >
                    {item.ativo === false ? 'Reativar' : 'Desativar'}
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </>
  )
}

function Catalogo({ usuario, servicos, produtos }) {
  const [criandoPadrao, setCriandoPadrao] = useState(false)

  // Para quem ainda não cadastrou nada: cria os 3 serviços que o sistema
  // já usava (Corte, Barba, Corte + Barba), tudo numa gravação só.
  async function criarServicosPadrao() {
    setCriandoPadrao(true)

    try {
      const lote = writeBatch(db)
      const referencia = collection(db, 'usuarios', usuario.uid, 'servicos')

      SERVICOS_PADRAO.forEach((servico) => {
        lote.set(doc(referencia), {
          nome: servico.nome,
          preco: servico.preco,
          duracao: servico.duracao,
          ativo: true,
          criadoEm: serverTimestamp()
        })
      })

      await lote.commit()
    } catch (error) {
      console.error('Erro ao criar serviços padrão:', error)
      alert('Não foi possível criar os serviços padrão.')
    } finally {
      setCriandoPadrao(false)
    }
  }

  return (
    <div className="configuracoes-container">
      <header>
        <div>
          <h1>Serviços e produtos</h1>
          <p>Defina o que você oferece, com preço e duração.</p>
        </div>
      </header>

      <SecaoCatalogo
        usuario={usuario}
        colecao="servicos"
        titulo="Serviços"
        descricao="Aparecem na hora de agendar. A duração define o tempo que o horário fica ocupado."
        itens={servicos}
        temDuracao
      >
        {servicos.length === 0 && (
          <button
            type="button"
            className="botao"
            onClick={criarServicosPadrao}
            disabled={criandoPadrao}
          >
            {criandoPadrao ? 'Criando...' : 'Usar serviços padrão (Corte, Barba, Corte + Barba)'}
          </button>
        )}
      </SecaoCatalogo>

      <SecaoCatalogo
        usuario={usuario}
        colecao="produtos"
        titulo="Produtos"
        descricao="Itens vendidos no atendimento (pomada, shampoo...). Serão somados ao fechar o atendimento."
        itens={produtos}
        temDuracao={false}
      />
    </div>
  )
}

export default Catalogo
