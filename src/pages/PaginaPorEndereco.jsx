import { useEffect, useState } from 'react'

import { buscarUidDoEndereco } from '../services/agendaOnlineBanco'
import AgendamentoOnline from './AgendamentoOnline'

// Link curto (/rg-barber): descobre de qual barbearia é e abre a página dela.
function PaginaPorEndereco({ endereco }) {
  const [uid, setUid] = useState('')
  const [falha, setFalha] = useState('')

  useEffect(() => {
    buscarUidDoEndereco(endereco)
      .then((encontrado) => {
        if (encontrado) setUid(encontrado)
        else setFalha('Não existe barbearia neste endereço. Confira se o link está completo.')
      })
      .catch((error) => {
        console.error('Erro ao abrir o link:', error)
        setFalha('Não foi possível abrir a página. Confira a internet e recarregue.')
      })
  }, [endereco])

  if (uid) return <AgendamentoOnline uid={uid} />

  return (
    <main className="online">
      {falha && <h1>Página não encontrada</h1>}
      <p className="online-aviso">{falha || 'Carregando...'}</p>
    </main>
  )
}

export default PaginaPorEndereco
