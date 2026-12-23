import { useState } from 'react'

import { PAGINA_PADRAO, linkDoCliente, paraHorario } from '../services/agendaOnline'
import { EnderecoEmUso } from '../services/agendaOnlineBanco'
import { enderecoValido, limparEndereco, prepararLogo } from '../services/barbearia'
import { formatarTelefone, normalizarTelefone, telefoneValido } from '../services/whatsapp'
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

  async function escolherLogo(e) {
    const arquivo = e.target.files[0]
    e.target.value = ''
    if (!arquivo) return

    try {
      mudar({ logo: await prepararLogo(arquivo) })
    } catch (error) {
      console.error('Erro ao ler o logo:', error)
      setErro('Não foi possível usar essa imagem. Tente outra, em PNG ou JPG.')
    }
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

    const dados = {
      ...form,
      barbearia: form.barbearia.trim(),
      endereco: form.endereco.replace(/-+$/, ''),
      local: form.local.trim(),
      whatsapp: normalizarTelefone(form.whatsapp)
    }

    if (dados.endereco && !enderecoValido(dados.endereco)) {
      setErro('Este link curto não pode ser usado. Escolha outro, com pelo menos 3 letras ou números.')
      return
    }

    if (dados.whatsapp && !telefoneValido(dados.whatsapp)) {
      setErro('Informe o WhatsApp da barbearia com DDD, ex.: (11) 91234-5678.')
      return
    }

    if (
      pagina?.endereco &&
      dados.endereco !== pagina.endereco &&
      !window.confirm(`O link /${pagina.endereco} vai parar de funcionar. Continuar?`)
    ) return

    setSalvando(true)

    try {
      await aoSalvar(dados)
      setForm(dados)
      setMensagem(
        form.ativo
          ? 'Agendamento online ligado! Agora é só enviar o link.'
          : 'Salvo. O link está desligado.'
      )
    } catch (error) {
      console.error('Erro ao salvar o agendamento online:', error)
      setErro(
        error instanceof EnderecoEmUso
          ? 'Esse link curto já é de outra barbearia. Escolha outro.'
          : error.code === 'permission-denied'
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
            <h3>Página da barbearia</h3>

            <label htmlFor="online-barbearia">Nome da barbearia</label>
            <input
              id="online-barbearia"
              value={form.barbearia}
              onChange={(e) => mudar({ barbearia: e.target.value })}
              placeholder={usuario.displayName || 'Ex.: Barbearia Central'}
              maxLength={80}
            />

            <label htmlFor="online-endereco">Link curto</label>
            <div className="campo-endereco">
              <span>{window.location.host}/</span>
              <input
                id="online-endereco"
                value={form.endereco}
                onChange={(e) => mudar({ endereco: limparEndereco(e.target.value) })}
                placeholder={limparEndereco(form.barbearia) || 'barbearia-central'}
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
              />
            </div>

            <label htmlFor="online-local">Endereço da barbearia</label>
            <input
              id="online-local"
              value={form.local}
              onChange={(e) => mudar({ local: e.target.value })}
              placeholder="Rua, número, cidade e estado"
              maxLength={160}
            />

            <label htmlFor="online-whatsapp">WhatsApp da barbearia</label>
            <input
              id="online-whatsapp"
              type="tel"
              value={formatarTelefone(form.whatsapp)}
              onChange={(e) => mudar({ whatsapp: formatarTelefone(e.target.value) })}
              placeholder="(11) 91234-5678"
            />
            <small>Endereço e WhatsApp ficam visíveis para quem abrir o link.</small>

            <label htmlFor="online-logo">Logo</label>
            {form.logo && (
              <div className="logo-escolhido">
                <img src={form.logo} alt="Logo escolhido" />
                <button type="button" className="botao-contorno" onClick={() => mudar({ logo: '' })}>
                  Remover logo
                </button>
              </div>
            )}
            <input
              id="online-logo"
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={escolherLogo}
            />

            <h3>Indicação de amigos</h3>

            <label className="chave-online">
              <span>Dar corte grátis a quem indicar</span>
              <input
                type="checkbox"
                role="switch"
                checked={form.indicacaoAtiva}
                onChange={(e) => mudar({ indicacaoAtiva: e.target.checked })}
              />
            </label>

            {form.indicacaoAtiva && (
              <>
                <label htmlFor="online-meta">Amigos atendidos para ganhar um corte</label>
                <select
                  id="online-meta"
                  value={form.indicacaoMeta}
                  onChange={(e) => mudar({ indicacaoMeta: Number(e.target.value) })}
                >
                  {[1, 2, 3, 4, 5, 10].map((meta) => (
                    <option key={meta} value={meta}>{meta}</option>
                  ))}
                </select>
              </>
            )}

            <h3>Dias e horários</h3>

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
          <a href={linkDoCliente(usuario.uid, pagina.endereco)} target="_blank" rel="noopener noreferrer">
            Ver a página do cliente
          </a>
          <BotaoLinkCliente uid={usuario.uid} endereco={pagina.endereco} className="botao-contorno" />
        </div>
      )}
    </section>
  )
}

export default ConfiguracaoOnline
