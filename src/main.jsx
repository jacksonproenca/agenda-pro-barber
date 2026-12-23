import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import AgendamentoOnline from './pages/AgendamentoOnline.jsx'

// Link enviado ao cliente: /?agendar={uid do barbeiro}
const barbeiro = new URLSearchParams(window.location.search).get('agendar')

createRoot(document.getElementById('root')).render(
  <StrictMode>
    {barbeiro ? <AgendamentoOnline uid={barbeiro} /> : <App />}
  </StrictMode>,
)
