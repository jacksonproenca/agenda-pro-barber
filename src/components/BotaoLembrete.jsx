import { doc, updateDoc, serverTimestamp } from 'firebase/firestore'

import { db } from '../services/firebase'
import { montarLinkWhatsApp } from '../services/whatsapp'
import './Lembrete.css'

function formatarQuando(timestamp) {
  const data = timestamp?.toDate?.()
  if (!data) return ''

  const dia = data.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })
  const hora = data.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
  return `${dia} às ${hora}`
}

// Botão "Lembrar": abre o WhatsApp com a mensagem pronta e anota no
// atendimento que o lembrete foi aberto. Não aparece sem telefone.
function BotaoLembrete({ usuario, item, hoje }) {
  const link = montarLinkWhatsApp({
    item,
    hoje,
    nomeBarbeiro: usuario.displayName
  })

  if (!link) return null

  const jaAberto = Boolean(item.lembreteEm)

  // O link abre normalmente (é um <a>); em paralelo anota a data no Firestore.
  // Se a anotação falhar, o WhatsApp abre do mesmo jeito.
  function anotarLembrete(e) {
    e.stopPropagation()

    updateDoc(doc(db, 'usuarios', usuario.uid, 'agendamentos', item.id), {
      lembreteEm: serverTimestamp()
    }).catch((error) => {
      console.error('Erro ao anotar lembrete:', error)
    })
  }

  return (
    <div className="lembrete" onClick={(e) => e.stopPropagation()}>
      <a
        className="botao-lembrar"
        href={link}
        target="_blank"
        rel="noopener noreferrer"
        onClick={anotarLembrete}
      >
        {jaAberto ? 'Lembrar de novo' : 'Lembrar'}
      </a>

      {jaAberto && formatarQuando(item.lembreteEm) && (
        <small className="lembrete-info">
          Lembrete aberto em {formatarQuando(item.lembreteEm)}
        </small>
      )}
    </div>
  )
}

export default BotaoLembrete
