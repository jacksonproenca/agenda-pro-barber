import { useEffect, useRef, useState } from 'react'

import './BotaoVoz.css'

// Reconhecimento de voz do próprio navegador (Chrome, Edge, Safari).
// No Firefox não existe: nesse caso o botão não aparece.
const Reconhecimento =
  typeof window !== 'undefined'
    ? window.SpeechRecognition || window.webkitSpeechRecognition
    : null

const MENSAGENS_DE_ERRO = {
  'not-allowed': 'Permita o uso do microfone para agendar por voz.',
  'service-not-allowed': 'Permita o uso do microfone para agendar por voz.',
  'audio-capture': 'Nenhum microfone encontrado.',
  'no-speech': 'Não ouvi nada. Toque e fale de novo.',
  network: 'O reconhecimento de voz precisa de internet.'
}

// Botão "Agendar por voz": ouve uma frase e entrega o texto para quem
// chamou. "aoReconhecer" devolve a lista do que não foi entendido,
// que aparece embaixo do botão para o barbeiro completar à mão.
function BotaoVoz({ aoReconhecer, desativado }) {
  const [ouvindo, setOuvindo] = useState(false)
  const [textoParcial, setTextoParcial] = useState('')
  const [resultado, setResultado] = useState(null)
  const [erro, setErro] = useState('')
  const reconhecimentoRef = useRef(null)

  // Ao sair da tela, para de ouvir.
  useEffect(() => () => reconhecimentoRef.current?.abort(), [])

  if (!Reconhecimento) return null

  function parar() {
    reconhecimentoRef.current?.stop()
  }

  function ouvir() {
    setErro('')
    setResultado(null)
    setTextoParcial('')

    const reconhecimento = new Reconhecimento()
    reconhecimento.lang = 'pt-BR'
    reconhecimento.interimResults = true
    reconhecimento.continuous = false
    reconhecimento.maxAlternatives = 1

    let textoFinal = ''

    reconhecimento.onresult = (evento) => {
      let parcial = ''
      textoFinal = ''

      for (const resultadoFala of evento.results) {
        if (resultadoFala.isFinal) textoFinal += resultadoFala[0].transcript
        else parcial += resultadoFala[0].transcript
      }

      setTextoParcial(textoFinal + parcial)
    }

    reconhecimento.onerror = (evento) => {
      if (evento.error === 'aborted') return
      setErro(MENSAGENS_DE_ERRO[evento.error] || 'Não foi possível ouvir. Tente de novo.')
    }

    reconhecimento.onend = () => {
      setOuvindo(false)
      reconhecimentoRef.current = null

      const texto = textoFinal.trim()
      if (!texto) return

      setTextoParcial('')
      const faltando = aoReconhecer(texto) || []
      setResultado({ texto, faltando })
    }

    reconhecimentoRef.current = reconhecimento

    try {
      reconhecimento.start()
      setOuvindo(true)
    } catch (error) {
      console.error('Erro ao iniciar o reconhecimento de voz:', error)
      setErro('Não foi possível ligar o microfone.')
    }
  }

  return (
    <div className="voz">
      <button
        type="button"
        className={`botao-voz ${ouvindo ? 'botao-voz-ouvindo' : ''}`}
        onClick={ouvindo ? parar : ouvir}
        disabled={desativado}
        aria-pressed={ouvindo}
      >
        <span className="botao-voz-icone" aria-hidden="true">🎤</span>
        {ouvindo ? 'Ouvindo… toque para parar' : 'Agendar por voz'}
      </button>

      {ouvindo && (
        <p className="voz-dica" aria-live="polite">
          {textoParcial || 'Fale o nome, o dia, o horário e o serviço. Ex.: "João, amanhã às 3 da tarde, corte e barba".'}
        </p>
      )}

      {!ouvindo && !resultado && !erro && (
        <p className="voz-dica">
          Ex.: "João, amanhã às 3 da tarde, corte e barba"
        </p>
      )}

      {resultado && (
        <div className="voz-resultado" aria-live="polite">
          <p>Você disse: “{resultado.texto}”</p>
          {resultado.faltando.length > 0 ? (
            <p className="voz-faltando">
              Não entendi: {resultado.faltando.join(', ')}. Complete abaixo e salve.
            </p>
          ) : (
            <p className="voz-ok">Confira os dados abaixo e toque em Salvar.</p>
          )}
        </div>
      )}

      {erro && <p className="voz-erro" role="alert">{erro}</p>}
    </div>
  )
}

export default BotaoVoz
