import { useState, useEffect } from 'react'
import { collection, onSnapshot } from 'firebase/firestore'

import { db } from '../services/firebase'

// Escuta em tempo real uma coleção que fica dentro do usuário:
// usuarios/{uid}/{nomeColecao}. Devolve a lista já ordenada por nome,
// ou null enquanto ela não carregou.
//
// O estado guarda também o uid de quem são os dados. Assim, se outra pessoa
// entrar no mesmo aparelho, a lista da conta anterior nunca aparece.
export function useColecaoUsuario(usuario, nomeColecao) {
  const [dados, setDados] = useState({ uid: null, itens: [] })
  const uid = usuario?.uid

  useEffect(() => {
    if (!uid) return

    const referencia = collection(db, 'usuarios', uid, nomeColecao)

    const cancelar = onSnapshot(
      referencia,
      (snapshot) => {
        // Sem internet o Firestore devolve uma lista vazia que não é real.
        if (snapshot.empty && snapshot.metadata.fromCache) return

        const itens = snapshot.docs
          .map((documento) => ({ id: documento.id, ...documento.data() }))
          .sort((a, b) => (a.nome || '').localeCompare(b.nome || '', 'pt-BR'))

        setDados({ uid, itens })
      },
      (error) => {
        console.error(`Erro ao buscar ${nomeColecao}:`, error)
      }
    )

    return () => cancelar()
  }, [uid, nomeColecao])

  return dados.uid === uid ? dados.itens : null
}
