import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import AgendamentoOnline from './pages/AgendamentoOnline.jsx'
import PaginaPorEndereco from './pages/PaginaPorEndereco.jsx'
import { enderecoDoCaminho } from './services/barbearia'

// Links do cliente: /?agendar={uid do barbeiro} ou o link curto /{endereco}
const barbeiro = new URLSearchParams(window.location.search).get('agendar')
const endereco = enderecoDoCaminho(window.location.pathname)

function telaInicial() {
  if (barbeiro) return <AgendamentoOnline uid={barbeiro} />
  if (endereco) return <PaginaPorEndereco endereco={endereco} />
  return <App />
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    {telaInicial()}
  </StrictMode>,
)
