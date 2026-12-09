// Ícones simples (traço) do menu. Usam "currentColor", então herdam a cor do
// texto do link: cinza quando inativo e dourado quando a página está aberta.

function Icone({ children }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {children}
    </svg>
  )
}

export function IconeAgenda() {
  return (
    <Icone>
      <rect x="3" y="5" width="18" height="16" rx="2" />
      <path d="M8 3v4M16 3v4M3 10h18" />
    </Icone>
  )
}

export function IconeAgendar() {
  return (
    <Icone>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 8v8M8 12h8" />
    </Icone>
  )
}

export function IconeCaixa() {
  return (
    <Icone>
      <circle cx="12" cy="12" r="9" />
      <path d="M14.6 9.4c-.5-.9-1.4-1.4-2.6-1.4-1.4 0-2.5.7-2.5 1.8 0 2.4 5 1.2 5 3.6 0 1.1-1.1 1.8-2.5 1.8-1.2 0-2.2-.5-2.7-1.5" />
      <path d="M12 6v2M12 16v2" />
    </Icone>
  )
}

export function IconeServicos() {
  return (
    <Icone>
      <circle cx="6" cy="6" r="3" />
      <circle cx="6" cy="18" r="3" />
      <path d="M20 4 8.1 15.9M14.5 14.5 20 20M8.1 8.1 12 12" />
    </Icone>
  )
}

export function IconeConfiguracoes() {
  return (
    <Icone>
      <path d="M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1" />
      <circle cx="15" cy="6" r="2" />
      <circle cx="9" cy="12" r="2" />
      <circle cx="17" cy="18" r="2" />
    </Icone>
  )
}
