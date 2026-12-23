import { useState } from 'react'

import { PAGINA_PADRAO, linkDoCliente, paraHorario } from '../services/agendaOnline'
import BotaoLinkCliente from './BotaoLinkCliente'
import './AgendaOnline.css'

const DIAS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']

// De 00:00 a 24:00, de meia em meia hora
const HORAS = Array.from({ length: 49 }, (_, i) => i * 30)

function SeletorHora({ id, rotulo, valor, aoMudar }) {
  return (
    <div>
      <label htmlFor={id}>{rotulo}</label>
      <select id={id} value={valor} onChange={(e) => aoMudar(Number(e.target.value))}>
        {HORAS.map((minutos) => (
          <option key={minutos} value={minutos}>{paraHorario(minutos)}</option>
        ))}
      </select>
    </div>
  )
}

// Cartão "Agendamento online" das Configurações.
// Só é montado depois que a página carregou, por isso o estado inicial já é o salvo.
function ConfiguracaoOnline({ usuario, pagina, aoSalvar }) {
  const [form, setForm] = useState(() =>
    Object.fromEntries(
      Object.keys(PAGINA_PADRAO).map((campo) => [campo, pagina?.[campo] ?? PAGINA_PADRAO[campo]])
    )
  )
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState('')
  const [mensagem, setMensagem] = useState('')

  const aberto24h = form.abertura === 0 && form.fechamento === 24 * 60
  const temPausa = form.almocoFim > 0

  function mudar(campos) {
    setForm((atual) => ({ ...atual, ...campos }))
    setErro('')
    setMensagem('')
  }

  function alternarDia(dia) {
    mudar({
      diasSemana: form.diasSemana.includes(dia)
        ? form.diasSemana.filter((item) => item !== dia)
        : [...form.diasSemana, dia].sort()
    })
  }

  async function salvar(e) {
    e.preventDefault()
    setErro('')
    setMensagem('')

    if (form.ativo && form.diasSemana.length === 0) {
      setErro('Escolha pelo menos um dia de atendimento.')
      return
    }

    if (form.fechamento <= form.abertura) {
      setErro('O fechamento precisa ser depois da abertura.')
      return
    }

    if (temPausa && form.almocoFim <= form.almocoInicio) {
      setErro('O fim da pausa precisa ser depois do início.')
      return
    }

    setSalvando(true)

    try {
      await aoSalvar(form)
      setMensagem(
        form.ativo
          ? 'Agendamento online ligado! Agora é só enviar o link.'
          : 'Salvo. O link está desligado.'
      )
    } catch (error) {
      console.error('Erro ao salvar o agendamento online:', error)
      setErro(
        error.code === 'permission-denied'
          ? 'O banco recusou a gravação. Publique as regras novas (firestore.rules) no Firebase.'
          : 'Não foi possível salvar. Confira a internet e tente de novo.'
      )
    } finally {
      setSalvando(false)
    }
  }

  return (
    <section className="configuracoes-card config-online">
      <h2>Agendamento online</h2>
      <p>O cliente abre seu link e marca sozinho nos horários livres.</p>

      <form onSubmit={salvar}>
        <label className="chave-online">
          <span>Clientes podem agendar pelo link</span>
          <input
            type="checkbox"
            role="switch"
            checked={form.ativo}
            onChange={(e) => mudar({ ativo: e.target.checked })}
          />
        </label>

        {form.ativo && (
          <>
            <fieldset>
              <legend>Dias de atendimento</legend>
              <div className="dias-semana">
                {DIAS.map((nome, dia) => (
                  <button
                    key={nome}
                    type="button"
                    aria-pressed={form.diasSemana.includes(dia)}
                    onClick={() => alternarDia(dia)}
                  >
                    {nome}
                  </button>
                ))}
              </div>
            </fieldset>

            <label className="chave-online">
              <span>Aberto 24 horas</span>
              <input
                type="checkbox"
                role="switch"
                checked={aberto24h}
                onChange={(e) =>
                  mudar(
                    e.target.checked
                      ? { abertura: 0, fechamento: 24 * 60 }
                      : { abertura: 9 * 60, fechamento: 19 * 60 }
                  )
                }
              />
            </label>

            {!aberto24h && <div className="par-horas">
              <SeletorHora
                id="online-abertura"
                rotulo="Abre às"
                valor={form.abertura}
                aoMudar={(abertura) => mudar({ abertura })}
              />
              <SeletorHora
                id="online-fechamento"
                rotulo="Fecha às"
                valor={form.fechamento}
                aoMudar={(fechamento) => mudar({ fechamento })}
              />
            </div>}

            <label className="chave-online">
              <span>Pausa para almoço</span>
              <input
                type="checkbox"
                role="switch"
                checked={temPausa}
                onChange={(e) =>
                  mudar(
                    e.target.checked
                      ? { almocoInicio: 12 * 60, almocoFim: 13 * 60 }
                      : { almocoInicio: 0, almocoFim: 0 }
                  )
                }
              />
            </label>

            {temPausa && (
              <div className="par-horas">
                <SeletorHora
                  id="online-almoco-inicio"
                  rotulo="Das"
                  valor={form.almocoInicio}
                  aoMudar={(almocoInicio) => mudar({ almocoInicio })}
                />
                <SeletorHora
                  id="online-almoco-fim"
                  rotulo="Até"
                  valor={form.almocoFim}
                  aoMudar={(almocoFim) => mudar({ almocoFim: almocoFim || 30 })}
                />
              </div>
            )}

            <label htmlFor="online-intervalo">Oferecer horários a cada</label>
            <select
              id="online-intervalo"
              value={form.intervalo}
              onChange={(e) => mudar({ intervalo: Number(e.target.value) })}
            >
              <option value={15}>15 minutos</option>
              <option value={30}>30 minutos</option>
              <option value={60}>1 hora</option>
            </select>
          </>
        )}

        {erro && <div className="configuracoes-erro" role="alert">{erro}</div>}
        {mensagem && <div className="configuracoes-sucesso" role="status">{mensagem}</div>}

        <button type="submit" className="botao" disabled={salvando}>
          {salvando ? 'Salvando...' : 'Salvar agendamento online'}
        </button>
      </form>

      {pagina?.ativo && (
        <div className="link-online">
          <a href={linkDoCliente(usuario.uid)} target="_blank" rel="noopener noreferrer">
            Ver a página do cliente
          </a>
          <BotaoLinkCliente uid={usuario.uid} className="botao-contorno" />
        </div>
      )}
    </section>
  )
}

export default ConfiguracaoOnline
