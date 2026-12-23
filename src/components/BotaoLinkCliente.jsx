import { useState } from 'react'

import { linkDoCliente } from '../services/agendaOnline'
import './AgendaOnline.css'

// Compartilha o link de agendamento. No celular abre o menu do aparelho
// (WhatsApp, Instagram...); sem esse recurso, copia o link.
function BotaoLinkCliente({ uid, endereco, className = 'botao' }) {
  const [copiado, setCopiado] = useState(false)

  async function compartilhar() {
    const link = linkDoCliente(uid, endereco)

    if (navigator.share) {
      try {
        await navigator.share({
          title: 'Agende seu horário',
          text: 'Escolha o melhor horário e agende por aqui:',
          url: link
        })
        return
      } catch (error) {
        if (error.name === 'AbortError') return
      }
    }

    try {
      await navigator.clipboard.writeText(link)
      setCopiado(true)
      setTimeout(() => setCopiado(false), 2500)
    } catch {
      window.prompt('Copie o link:', link)
    }
  }

  return (
    <button type="button" className={className} onClick={compartilhar}>
      {copiado ? 'Link copiado!' : 'Enviar link ao cliente'}
    </button>
  )
}

export default BotaoLinkCliente
