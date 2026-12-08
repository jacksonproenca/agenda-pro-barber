
import { useState } from 'react'
import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  updateProfile
} from 'firebase/auth'

import { auth } from '../services/firebase'
import { entrarComGoogle, mensagemErroGoogle } from '../services/loginGoogle'
import GoogleButton from '../components/GoogleButton'
import './Login.css'

function Login({ aoAtualizarPerfil }) {
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [nome, setNome] = useState('')
  const [erro, setErro] = useState('')
  const [mensagem, setMensagem] = useState('')
  const [carregando, setCarregando] = useState(false)
  const [modo, setModo] = useState('login')

  async function fazerLogin(e) {
    e.preventDefault()
    setErro('')
    setMensagem('')
    setCarregando(true)

    try {
      await signInWithEmailAndPassword(auth, email, senha)
    } catch {
      setErro('E-mail ou senha incorretos.')
    } finally {
      setCarregando(false)
    }
  }

  async function criarConta(e) {
    e.preventDefault()
    setErro('')
    setMensagem('')
    setCarregando(true)

    try {
      const resultado = await createUserWithEmailAndPassword(
        auth,
        email,
        senha
      )

      await updateProfile(resultado.user, {
        displayName: nome.trim()
      })

      // O login acontece antes de o nome ser salvo; avisa o App para
      // mostrar o nome do cabeleireiro logo depois do cadastro.
      aoAtualizarPerfil?.()

      setMensagem('Conta criada com sucesso!')
    } catch (error) {
      if (error.code === 'auth/email-already-in-use') {
        setErro('Este e-mail já está cadastrado.')
      } else if (error.code === 'auth/weak-password') {
        setErro('A senha precisa ter pelo menos 6 caracteres.')
      } else if (error.code === 'auth/invalid-email') {
        setErro('Digite um e-mail válido.')
      } else {
        setErro('Não foi possível criar a conta. Tente novamente.')
      }
    } finally {
      setCarregando(false)
    }
  }

  async function entrarGoogle() {
    setErro('')
    setMensagem('')
    setCarregando(true)

    try {
      await entrarComGoogle()
    } catch (error) {
      setErro(mensagemErroGoogle(error))
    } finally {
      setCarregando(false)
    }
  }

  async function recuperarSenha() {
    setErro('')
    setMensagem('')

    if (!email) {
      setErro('Digite seu e-mail para recuperar a senha.')
      return
    }

    setCarregando(true)

    try {
      await sendPasswordResetEmail(auth, email)
      setMensagem('Enviamos um link de recuperação para seu e-mail.')
    } catch (error) {
      if (error.code === 'auth/invalid-email') {
        setErro('Digite um e-mail válido.')
      } else if (error.code === 'auth/user-not-found') {
        setErro('Não existe uma conta com esse e-mail.')
      } else {
        setErro('Não foi possível enviar o e-mail. Tente novamente.')
      }
    } finally {
      setCarregando(false)
    }
  }

  return (
    <div className="login-container">
      <div className="login-card">

        <h1>✂ AgendaPro</h1>
        <span className="login-subtitulo">BARBER</span>

        {modo === 'login' && (
          <>
            <h2>Acessar sistema</h2>
            <p>Entre com sua conta.</p>

            <form onSubmit={fazerLogin}>
              <label>E-mail</label>

              <input
                type="email"
                placeholder="Seu e-mail"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />

              <label>Senha</label>

              <input
                type="password"
                placeholder="Sua senha"
                value={senha}
                onChange={(e) => setSenha(e.target.value)}
                required
              />

              {erro && <div className="login-erro">{erro}</div>}
              {mensagem && <div className="login-sucesso">{mensagem}</div>}

              <button type="submit" disabled={carregando}>
                {carregando ? 'Entrando...' : 'Entrar'}
              </button>
            </form>

            <div className="login-divisor">
              <span>ou</span>
            </div>

            <GoogleButton
              onClick={entrarGoogle}
              disabled={carregando}
            >
              Entrar com Google
            </GoogleButton>

            <button
              type="button"
              className="login-link"
              onClick={recuperarSenha}
              disabled={carregando}
            >
              Esqueceu sua senha?
            </button>

            <button
              type="button"
              className="login-link"
              onClick={() => {
                setModo('cadastro')
                setErro('')
                setMensagem('')
              }}
            >
              Criar nova conta
            </button>
          </>
        )}

        {modo === 'cadastro' && (
          <>
            <h2>Criar conta</h2>
            <p>Cadastre-se para acessar sua agenda.</p>

            <form onSubmit={criarConta}>
              <label>Nome do cabeleireiro</label>

              <input
                type="text"
                placeholder="Seu nome"
                value={nome}
                onChange={(e) => setNome(e.target.value)}
                required
              />

              <label>E-mail</label>

              <input
                type="email"
                placeholder="Seu e-mail"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />

              <label>Senha</label>

              <input
                type="password"
                placeholder="Mínimo de 6 caracteres"
                value={senha}
                onChange={(e) => setSenha(e.target.value)}
                minLength={6}
                required
              />

              {erro && <div className="login-erro">{erro}</div>}
              {mensagem && <div className="login-sucesso">{mensagem}</div>}

              <button type="submit" disabled={carregando}>
                {carregando ? 'Criando conta...' : 'Cadastrar'}
              </button>
            </form>

            <div className="login-divisor">
              <span>ou</span>
            </div>

            <GoogleButton
              onClick={entrarGoogle}
              disabled={carregando}
            >
              Cadastrar com Google
            </GoogleButton>

            <button
              type="button"
              className="login-link"
              onClick={() => {
                setModo('login')
                setErro('')
                setMensagem('')
              }}
            >
              Voltar para o login
            </button>
          </>
        )}

      </div>
    </div>
  )
}

export default Login
