import { useState, useEffect } from 'react'

import {
  onAuthStateChanged,
  signOut
} from 'firebase/auth'

import {
  collection,
  onSnapshot
} from 'firebase/firestore'

import { auth, db } from './services/firebase'
import Login from './pages/Login'
import Agenda from './pages/Agenda'
import Configuracoes from './pages/Configuracoes'
import Catalogo from './pages/Catalogo'
import Caixa from './pages/Caixa'
import BotaoLembrete from './components/BotaoLembrete'
import BotaoLinkCliente from './components/BotaoLinkCliente'
import Indicacoes from './components/Indicacoes'
import { useColecaoUsuario } from './hooks/useColecaoUsuario'
import { useAgendaOnline } from './hooks/useAgendaOnline'
import { STATUS, STATUS_ENCERRADOS } from './services/atendimento'
import {
  IconeAgenda,
  IconeAgendar,
  IconeCaixa,
  IconeServicos,
  IconeConfiguracoes
} from './components/IconesMenu'
import './App.css'
import './mobile-app.css'

// Itens do menu. No celular aparece o nome curto (cabe na barra inferior).
const ITENS_MENU = [
  { pagina: 'Agenda', icone: <IconeAgenda />, longo: 'Agenda', curto: 'Agenda' },
  { pagina: 'Agendar horário', icone: <IconeAgendar />, longo: 'Agendar horário', curto: 'Agendar' },
  { pagina: 'Caixa', icone: <IconeCaixa />, longo: 'Caixa', curto: 'Caixa' },
  { pagina: 'Catalogo', icone: <IconeServicos />, longo: 'Serviços e produtos', curto: 'Serviços' },
  { pagina: 'Configuracoes', icone: <IconeConfiguracoes />, longo: 'Configurações', curto: 'Ajustes' }
]

function App() {
  const [usuario, setUsuario] = useState(null)
  const [verificando, setVerificando] = useState(true)
  const [pagina, setPagina] = useState('Agenda')
  const [agendamentoSelecionadoId, setAgendamentoSelecionadoId] = useState(null)
  const [agendamentoSelecionadoData, setAgendamentoSelecionadoData] = useState(null)
  const [agendamentos, setAgendamentos] = useState([])
  // De quem é a agenda que já chegou do servidor (null = ainda carregando)
  const [agendaCarregadaDe, setAgendaCarregadaDe] = useState(null)
  const [, setAtualizacaoPerfil] = useState(0)
  const [agora, setAgora] = useState(() => new Date())

  // CATÁLOGO: serviços e produtos do cabeleireiro (tempo real)
  const servicosCarregados = useColecaoUsuario(usuario, 'servicos')
  const servicos = servicosCarregados ?? []
  const produtos = useColecaoUsuario(usuario, 'produtos') ?? []

  // RELÓGIO
  // Atualiza a hora a cada minuto, para os horários que já passaram
  // saírem da lista de próximos atendimentos mesmo com o app parado.
  // No celular, o navegador pausa o relógio com o app em segundo plano;
  // por isso a hora também é atualizada quando o app volta para a tela.
  useEffect(() => {
    const atualizarHora = () => setAgora(new Date())
    const aoVoltarParaTela = () => {
      if (document.visibilityState === 'visible') atualizarHora()
    }

    const intervalo = setInterval(atualizarHora, 60 * 1000)
    document.addEventListener('visibilitychange', aoVoltarParaTela)

    return () => {
      clearInterval(intervalo)
      document.removeEventListener('visibilitychange', aoVoltarParaTela)
    }
  }, [])

  const hoje = [
    agora.getFullYear(),
    String(agora.getMonth() + 1).padStart(2, '0'),
    String(agora.getDate()).padStart(2, '0')
  ].join('-')

  const horarioAtual = [
    String(agora.getHours()).padStart(2, '0'),
    String(agora.getMinutes()).padStart(2, '0')
  ].join(':')

  // AGENDAMENTO ONLINE: página pública em que o cliente marca sozinho
  const agendaOnline = useAgendaOnline({
    usuario,
    agendamentos: usuario && agendaCarregadaDe === usuario.uid ? agendamentos : null,
    servicos: servicosCarregados,
    hoje
  })

  const indicacaoAtiva = agendaOnline.ativo && Boolean(agendaOnline.pagina.indicacaoAtiva)

  // NOME DO CABELEIREIRO
  const nomeUsuario = usuario?.displayName || 'Cabeleireiro'

  // PRÓXIMOS AGENDAMENTOS
  // Mostra todos os atendimentos futuros, sem limitar a quantidade.
  const proximosAgendamentos = agendamentos
    .filter((item) => {
      if (item.status === STATUS.CANCELADO) return false
      if (STATUS_ENCERRADOS.includes(item.status)) return false
      if (!item.data || !item.horario) return false
      if (item.data > hoje) return true
      return item.data === hoje && item.horario >= horarioAtual
    })
    .sort((a, b) =>
      `${a.data}T${a.horario}`.localeCompare(`${b.data}T${b.horario}`)
    )

  // AUTENTICAÇÃO
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (usuarioAtual) => {
      setUsuario(usuarioAtual)
      setAgendamentos([])
      setAgendaCarregadaDe(null)
      setAgendamentoSelecionadoId(null)
      setAgendamentoSelecionadoData(null)

      // Sempre abrir a tela Agenda ao entrar.
      setPagina('Agenda')
      setVerificando(false)
    })

    return () => unsubscribe()
  }, [])

  // BUSCAR AGENDAMENTOS EM TEMPO REAL
  useEffect(() => {
    if (!usuario) return

    const referencia = collection(
      db,
      'usuarios',
      usuario.uid,
      'agendamentos'
    )

    const cancelar = onSnapshot(
      referencia,
      (snapshot) => {
        const lista = snapshot.docs.map((documento) => ({
          id: documento.id,
          ...documento.data()
        }))

        setAgendamentos(lista)
        if (!snapshot.metadata.fromCache) setAgendaCarregadaDe(usuario.uid)
      },
      (error) => {
        console.error('Erro ao buscar agendamentos:', error)
        alert('Não foi possível carregar os agendamentos.')
      }
    )

    return () => cancelar()
  }, [usuario])

  // SAIR DO SISTEMA
  async function sair() {
    try {
      await signOut(auth)
    } catch (error) {
      alert('Erro ao sair da conta.')
      console.error(error)
    }
  }

  // ABRIR AGENDAMENTO SELECIONADO
  function abrirAgendamento(item) {
    setAgendamentoSelecionadoId(item.id)
    setAgendamentoSelecionadoData(item.data || null)
    setPagina('Agendar horário')
  }

  // ATUALIZAR PERFIL
  function atualizarPerfil() {
    setAtualizacaoPerfil((atual) => atual + 1)
  }

  if (verificando) {
    return <p>Verificando acesso...</p>
  }

  if (!usuario) {
    return <Login aoAtualizarPerfil={atualizarPerfil} />
  }

  return (
    <div className="sistema">

      <aside className="sidebar">

        <h2>✂ AgendaPro</h2>
        <p className="subtitulo">BARBER</p>

        <nav>
          {ITENS_MENU.map((item) => (
            <a
              key={item.pagina}
              href="#"
              className={pagina === item.pagina ? 'ativo' : ''}
              aria-current={pagina === item.pagina ? 'page' : undefined}
              onClick={(e) => {
                e.preventDefault()
                setPagina(item.pagina)
              }}
            >
              <span className="menu-icone">{item.icone}</span>

              {item.curto === item.longo ? (
                <span>{item.longo}</span>
              ) : (
                <>
                  <span className="rotulo-computador">{item.longo}</span>
                  <span className="rotulo-celular">{item.curto}</span>
                </>
              )}
            </a>
          ))}
        </nav>

        <div className="rodape-menu">

          <div className="perfil-cabeleireiro">
            <strong className="nome-cabeleireiro">
              {usuario.displayName || 'Cabeleireiro'}
            </strong>

            <small className="email-cabeleireiro">
              {usuario.email}
            </small>
          </div>

          <button className="botao-sair" onClick={sair}>
            ↪ Sair do sistema
          </button>

        </div>

      </aside>

      <main className="conteudo">

        {pagina === 'Agenda' && (
          <>
            <header>
              <div>
                <h1>Agenda</h1>
                <p>Bem-vindo, {nomeUsuario}!</p>
              </div>

              <button
                className="botao"
                onClick={() => {
                  setAgendamentoSelecionadoId(null)
                  setAgendamentoSelecionadoData(null)
                  setPagina('Agendar horário')
                  window.scrollTo({ top: 0, behavior: 'smooth' })
                }}
              >
                + Novo agendamento
              </button>
            </header>

            {agendaOnline.carregada && (
              <section className="convite-online">
                <div>
                  <strong>Agendamento online</strong>
                  <p>
                    {agendaOnline.ativo
                      ? 'Seus clientes já podem marcar pelo link.'
                      : 'Deixe o cliente marcar sozinho nos horários livres.'}
                  </p>
                </div>

                {agendaOnline.ativo ? (
                  <BotaoLinkCliente
                    uid={usuario.uid}
                    endereco={agendaOnline.pagina.endereco}
                    className="botao-contorno"
                  />
                ) : (
                  <button
                    type="button"
                    className="botao-contorno"
                    onClick={() => {
                      setPagina('Configuracoes')
                      window.scrollTo({ top: 0 })
                    }}
                  >
                    Ativar
                  </button>
                )}
              </section>
            )}

            <section className="agenda">
              <h2>Próximos atendimentos</h2>

              <div className="lista">

                {proximosAgendamentos.map((item) => (
                  <div
                    className="agendamento-card"
                    key={item.id}
                    onClick={() => abrirAgendamento(item)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault()
                        abrirAgendamento(item)
                      }
                    }}
                    role="button"
                    tabIndex={0}
                  >
                    <div className="agendamento-info">
                      <h3 className="nome-cliente-destaque">
                        {item.clienteNome}
                        {item.origem === 'online' && (
                          <span className="etiqueta-online">pelo link</span>
                        )}
                      </h3>

                      <p className="servico-card">
                        {item.servico}
                      </p>

                      <div className="data-horario">
                        <span className="data-destaque">
                          {item.data?.split('-').reverse().join('/')}
                        </span>

                        <span className="horario-destaque">às {item.horario}</span>
                      </div>
                    </div>

                    <BotaoLembrete usuario={usuario} item={item} hoje={hoje} />
                  </div>
                ))}

                {proximosAgendamentos.length === 0 && (
                  <p>Nenhum atendimento futuro agendado.</p>
                )}

              </div>
            </section>

            {indicacaoAtiva && (
              <Indicacoes
                usuario={usuario}
                agendamentos={agendamentos}
                meta={agendaOnline.pagina.indicacaoMeta}
              />
            )}
          </>
        )}

        {pagina === 'Agendar horário' && (
          <Agenda
            usuario={usuario}
            agendamentos={agendamentos}
            servicos={servicos}
            produtos={produtos}
            hoje={hoje}
            indicacaoAtiva={indicacaoAtiva}
            agendamentoSelecionadoId={agendamentoSelecionadoId}
            agendamentoSelecionadoData={agendamentoSelecionadoData}
          />
        )}

        {pagina === 'Caixa' && (
          <Caixa
            agendamentos={agendamentos}
            hoje={hoje}
          />
        )}

        {pagina === 'Catalogo' && (
          <Catalogo
            usuario={usuario}
            servicos={servicos}
            produtos={produtos}
          />
        )}

        {pagina === 'Configuracoes' && (
          <Configuracoes
            usuario={usuario}
            aoAtualizar={atualizarPerfil}
            aoSair={sair}
            agendaOnline={agendaOnline}
          />
        )}

      </main>
    </div>
  )
}

export default App
