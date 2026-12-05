import { useState } from 'react'
import '../App.css'

function Dashboard() {
  const [pagina, setPagina] = useState('Dashboard')

  return (
    <div className="sistema">
      <aside className="sidebar">
        <h2>✂ AgendaPro</h2>
        <p className="subtitulo">BARBER</p>

        <nav>
          <a
            className={pagina === 'Dashboard' ? 'ativo' : ''}
            onClick={() => setPagina('Dashboard')}
          >
            ▦ Dashboard
          </a>

          <a onClick={() => setPagina('Agenda')}>▣ Agenda</a>
          <a onClick={() => setPagina('Clientes')}>♙ Clientes</a>
          <a onClick={() => setPagina('Serviços')}>✂ Serviços</a>
          <a onClick={() => setPagina('Relatórios')}>▤ Relatórios</a>
        </nav>

        <div className="rodape-menu">
          <span>⚙ Configurações</span>
          <span>Administrador</span>
        </div>
      </aside>

      <main className="conteudo">
        {pagina === 'Dashboard' && (
          <>
            <header>
              <div>
                <h1>Dashboard</h1>
                <p>Bem-vindo ao seu painel de controle.</p>
              </div>
            </header>

            <section className="resumos">
              <div className="card">
                <p>Agendamentos hoje</p>
                <h2>12</h2>
                <span>Horários do dia</span>
              </div>

            </section>
          </>
        )}

        {pagina !== 'Dashboard' && (
          <section className="agenda">
            <h1>{pagina}</h1>
            <p>Funcionalidade em desenvolvimento.</p>
          </section>
        )}
      </main>
    </div>
  )
}

export default Dashboard