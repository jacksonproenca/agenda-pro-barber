import { useState } from 'react'
import { doc, increment, setDoc } from 'firebase/firestore'

import { db } from '../services/firebase'
import { resumirIndicacoes } from '../services/indicacoes'
import { useColecaoUsuario } from '../hooks/useColecaoUsuario'
import './Indicacoes.css'

// Quem indicou amigos, quantos já vieram e quem tem corte grátis para usar.
function Indicacoes({ usuario, agendamentos, meta }) {
  const registros = useColecaoUsuario(usuario, 'indicacoes')
  const [salvando, setSalvando] = useState('')

  if (!registros) return null

  const pessoas = resumirIndicacoes({ agendamentos, registros, meta })

  async function registrarUso(pessoa, quantidade) {
    const pergunta = quantidade > 0
      ? `Registrar que ${pessoa.nome} usou um corte grátis?`
      : `Desfazer o último corte grátis usado por ${pessoa.nome}?`

    if (!window.confirm(pergunta)) return

    setSalvando(pessoa.chave)

    try {
      await setDoc(
        doc(db, 'usuarios', usuario.uid, 'indicacoes', pessoa.chave),
        { nome: pessoa.nome, usados: increment(quantidade) },
        { merge: true }
      )
    } catch (error) {
      console.error('Erro ao registrar o corte grátis:', error)
      alert('Não foi possível registrar o corte grátis.')
    } finally {
      setSalvando('')
    }
  }

  return (
    <section className="agenda indicacoes">
      <h2>Indicações</h2>
      <p className="indicacoes-regra">
        A cada {meta} amigos atendidos, quem indicou ganha um corte grátis.
      </p>

      {pessoas.length === 0 ? (
        <p>Ninguém pontuou ainda. O amigo conta quando o atendimento dele é concluído.</p>
      ) : (
        <ul>
          {pessoas.map((pessoa) => (
            <li key={pessoa.chave}>
              <div>
                <strong>{pessoa.nome}</strong>
                <p>
                  {pessoa.disponiveis > 0
                    ? `${pessoa.disponiveis} corte(s) grátis para usar`
                    : `Falta(m) ${pessoa.faltam} amigo(s) para o corte grátis`}
                </p>
                <small>Indicou: {pessoa.amigos.join(', ')}</small>
              </div>

              <div className="indicacoes-acoes">
                {pessoa.disponiveis > 0 && (
                  <button
                    type="button"
                    className="botao"
                    disabled={salvando === pessoa.chave}
                    onClick={() => registrarUso(pessoa, 1)}
                  >
                    Usar corte grátis
                  </button>
                )}
                {pessoa.usados > 0 && (
                  <button
                    type="button"
                    className="botao-contorno"
                    disabled={salvando === pessoa.chave}
                    onClick={() => registrarUso(pessoa, -1)}
                  >
                    Desfazer uso
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

export default Indicacoes
