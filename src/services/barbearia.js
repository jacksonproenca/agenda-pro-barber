// Dados de divulgação da barbearia: link curto, mapa, WhatsApp e logo.

import { normalizarTelefone, telefoneValido } from './whatsapp'

const TAMANHO_MAXIMO_ENDERECO = 40

// Não podem virar link curto: são pastas ou páginas do próprio sistema.
// A mesma lista está em firestore.rules.
const RESERVADOS = ['assets', 'api', 'admin', 'app', 'login', 'agendapro', 'index']

export function semAcentos(texto) {
  return String(texto ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
}

// Enquanto digita: "R&G Barber" vira "rg-barber"
export function limparEndereco(texto) {
  return semAcentos(texto)
    .replace(/&/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-/, '')
    .slice(0, TAMANHO_MAXIMO_ENDERECO)
}

export function enderecoValido(endereco) {
  return /^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$/.test(endereco) && !RESERVADOS.includes(endereco)
}

// Link curto aberto no navegador: "/rg-barber" devolve "rg-barber"
export function enderecoDoCaminho(caminho) {
  const endereco = caminho.replace(/^\/+|\/+$/g, '').toLowerCase()
  return enderecoValido(endereco) ? endereco : ''
}

export function linkDoMapa(local) {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(local)}`
}

// Devolve null se a barbearia não informou um WhatsApp válido.
export function linkDoWhatsApp(telefone, texto) {
  if (!telefoneValido(telefone)) return null
  return `https://wa.me/55${normalizarTelefone(telefone)}?text=${encodeURIComponent(texto)}`
}

const LADO_MAXIMO_LOGO = 320
const TAMANHO_MAXIMO_LOGO = 200 * 1024

// Reduz a imagem escolhida e devolve um texto (data URL) que cabe no
// documento da página, sem precisar de um serviço de arquivos.
export async function prepararLogo(arquivo) {
  const url = URL.createObjectURL(arquivo)

  try {
    const imagem = new Image()
    imagem.src = url
    await imagem.decode()

    const escala = Math.min(1, LADO_MAXIMO_LOGO / Math.max(imagem.width, imagem.height))
    const tela = document.createElement('canvas')
    tela.width = Math.max(1, Math.round(imagem.width * escala))
    tela.height = Math.max(1, Math.round(imagem.height * escala))

    // Fundo branco: o logo com transparência aparece igual em qualquer tela.
    const pincel = tela.getContext('2d')
    pincel.fillStyle = '#fff'
    pincel.fillRect(0, 0, tela.width, tela.height)
    pincel.drawImage(imagem, 0, 0, tela.width, tela.height)

    const logo = tela.toDataURL('image/jpeg', 0.88)
    if (logo.length > TAMANHO_MAXIMO_LOGO) throw new Error('Logo muito grande.')
    return logo
  } finally {
    URL.revokeObjectURL(url)
  }
}
