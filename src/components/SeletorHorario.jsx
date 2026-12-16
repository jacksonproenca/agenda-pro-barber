// O horário é escolhido em duas listas, hora e minuto, com qualquer minuto.
// Listas funcionam igual em qualquer navegador; o campo de hora do Safari
// no Mac não abre seletor e parecia travado.
const OPCOES_HORA = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0'))
const OPCOES_MINUTO = Array.from({ length: 60 }, (_, i) => String(i).padStart(2, '0'))

// "valor" é um texto "HH:MM", ou vazio quando nada foi escolhido.
function SeletorHorario({ valor, aoMudar }) {
  function mudarHora(hora) {
    aoMudar(hora ? `${hora}:${valor.slice(3, 5) || '00'}` : '')
  }

  return (
    <div className="campo-horario">
      <select
        id="horario"
        aria-label="Hora"
        value={valor.slice(0, 2)}
        onChange={(e) => mudarHora(e.target.value)}
        required
      >
        <option value="">Hora</option>
        {OPCOES_HORA.map((h) => (
          <option key={h} value={h}>
            {h}h
          </option>
        ))}
      </select>
      <select
        aria-label="Minuto"
        value={valor.slice(3, 5)}
        onChange={(e) => aoMudar(`${valor.slice(0, 2)}:${e.target.value}`)}
        disabled={!valor}
      >
        {!valor && <option value="">Min</option>}
        {OPCOES_MINUTO.map((m) => (
          <option key={m} value={m}>
            {m} min
          </option>
        ))}
      </select>
    </div>
  )
}

export default SeletorHorario
