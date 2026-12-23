
import { useState } from 'react'

import {
  updateProfile,
  updatePassword,
  reauthenticateWithCredential,
  EmailAuthProvider
} from 'firebase/auth'

import ConfiguracaoOnline from '../components/ConfiguracaoOnline'

function Configuracoes({ usuario, aoAtualizar, aoSair, agendaOnline }) {
  const [nome, setNome] = useState(usuario.displayName || '')

  const [senhaAtual, setSenhaAtual] = useState('')
  const [novaSenha, setNovaSenha] = useState('')
  const [confirmarSenha, setConfirmarSenha] = useState('')

  const [carregando, setCarregando] = useState(false)
  const [carregandoSenha, setCarregandoSenha] = useState(false)

  const [mensagem, setMensagem] = useState('')
  const [erro, setErro] = useState('')

  const [mensagemSenha, setMensagemSenha] = useState('')
  const [erroSenha, setErroSenha] = useState('')

  // ATUALIZAR NOME

  async function salvarNome(e) {
    e.preventDefault()

    setErro('')
    setMensagem('')

    if (!nome.trim()) {
      setErro('Informe seu nome.')
      return
    }

    setCarregando(true)

    try {
      await updateProfile(usuario, {
        displayName: nome.trim()
      })

      await aoAtualizar()

      setMensagem('Nome atualizado com sucesso!')
    } catch (error) {
      console.error('Erro ao atualizar nome:', error)
      setErro('Não foi possível atualizar seu nome.')
    } finally {
      setCarregando(false)
    }
  }

  // ALTERAR SENHA

  async function alterarSenha(e) {
    e.preventDefault()

    setErroSenha('')
    setMensagemSenha('')

    if (novaSenha.length < 6) {
      setErroSenha('A nova senha precisa ter pelo menos 6 caracteres.')
      return
    }

    if (novaSenha !== confirmarSenha) {
      setErroSenha('As senhas não são iguais.')
      return
    }

    if (senhaAtual === novaSenha) {
      setErroSenha('A nova senha deve ser diferente da atual.')
      return
    }

    if (!usuario.email) {
      setErroSenha('Não foi possível identificar o e-mail da conta.')
      return
    }

    setCarregandoSenha(true)

    try {
      const credencial = EmailAuthProvider.credential(
        usuario.email,
        senhaAtual
      )

      await reauthenticateWithCredential(usuario, credencial)

      await updatePassword(usuario, novaSenha)

      setSenhaAtual('')
      setNovaSenha('')
      setConfirmarSenha('')

      setMensagemSenha('Senha alterada com sucesso!')
    } catch (error) {
      console.error('Erro ao alterar senha:', error)

      if (
        error.code === 'auth/wrong-password' ||
        error.code === 'auth/invalid-credential'
      ) {
        setErroSenha('A senha atual está incorreta.')
      } else if (error.code === 'auth/weak-password') {
        setErroSenha('A nova senha é muito fraca.')
      } else if (error.code === 'auth/requires-recent-login') {
        setErroSenha('Sua sessão expirou. Entre novamente e tente alterar a senha.')
      } else {
        setErroSenha('Não foi possível alterar a senha. Tente novamente.')
      }
    } finally {
      setCarregandoSenha(false)
    }
  }

  return (
    <div className="configuracoes-container">

      <header>
        <div>
          <h1>Configurações</h1>
          <p>Agendamento online, perfil e senha.</p>
        </div>
      </header>

      {/* AGENDAMENTO ONLINE */}

      {agendaOnline.carregada && (
        <ConfiguracaoOnline
          usuario={usuario}
          pagina={agendaOnline.pagina}
          aoSalvar={agendaOnline.salvarPagina}
        />
      )}

      {/* MEU PERFIL */}

      <section className="configuracoes-card">

        <h2>Meu perfil</h2>
        <p>Atualize seu nome de cabeleireiro.</p>

        <form onSubmit={salvarNome}>

          <label>Nome do cabeleireiro</label>

          <input
            type="text"
            value={nome}
            onChange={(e) => setNome(e.target.value)}
            placeholder="Digite seu nome"
            maxLength={80}
            required
          />

          <label>E-mail cadastrado</label>

          <input
            type="email"
            value={usuario.email || ''}
            disabled
          />

          {erro && (
            <div className="configuracoes-erro">
              {erro}
            </div>
          )}

          {mensagem && (
            <div className="configuracoes-sucesso">
              {mensagem}
            </div>
          )}

          <button
            type="submit"
            className="botao"
            disabled={carregando}
          >
            {carregando ? 'Salvando...' : 'Salvar alterações'}
          </button>

        </form>

      </section>

      {/* SEGURANÇA */}

      <section className="configuracoes-card">

        <h2>Segurança</h2>
        <p>Altere sua senha de acesso ao AgendaPro Barber.</p>

        <form onSubmit={alterarSenha}>

          <label>Senha atual</label>

          <input
            type="password"
            placeholder="Digite sua senha atual"
            value={senhaAtual}
            onChange={(e) => setSenhaAtual(e.target.value)}
            autoComplete="current-password"
            required
          />

          <label>Nova senha</label>

          <input
            type="password"
            placeholder="Mínimo de 6 caracteres"
            value={novaSenha}
            onChange={(e) => setNovaSenha(e.target.value)}
            minLength={6}
            autoComplete="new-password"
            required
          />

          <label>Confirmar nova senha</label>

          <input
            type="password"
            placeholder="Digite novamente a nova senha"
            value={confirmarSenha}
            onChange={(e) => setConfirmarSenha(e.target.value)}
            minLength={6}
            autoComplete="new-password"
            required
          />

          {erroSenha && (
            <div className="configuracoes-erro">
              {erroSenha}
            </div>
          )}

          {mensagemSenha && (
            <div className="configuracoes-sucesso">
              {mensagemSenha}
            </div>
          )}

          <button
            type="submit"
            className="botao"
            disabled={carregandoSenha}
          >
            {carregandoSenha ? 'Alterando senha...' : 'Alterar senha'}
          </button>

        </form>

      </section>

      {/* SESSÃO
          No celular o botão Sair não fica mais na barra inferior; ele aparece aqui. */}

      <section className="configuracoes-card configuracoes-sessao">

        <h2>Sessão</h2>
        <p>Conectado como {usuario.email}.</p>

        <button
          type="button"
          className="botao-sair"
          onClick={aoSair}
        >
          ↪ Sair do sistema
        </button>

      </section>

    </div>
  )
}

export default Configuracoes
