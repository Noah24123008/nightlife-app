import { useState } from 'react'
import { useEsFundador } from '../lib/fundadores'

// Estrella dorada junto al nombre de quien tiene la insignia "Fundador".
// - explicable: en los perfiles, al tocarla muestra qué significa.
//   (En listas va dentro de un enlace, donde no puede haber un botón,
//   así que ahí es solo un icono con su descripción para lectores.)
export default function InsigniaFundador({ usuarioId, explicable = false }) {
  const esFundador = useEsFundador(usuarioId)
  const [abierta, setAbierta] = useState(false)

  if (!esFundador) return null

  if (!explicable) {
    return (
      <span className="insignia-fundador" role="img" aria-label="Fundador" title="Fundador">
        ★
      </span>
    )
  }

  return (
    <>
      <button
        type="button"
        className="insignia-fundador insignia-fundador--boton"
        aria-label="Fundador: qué significa"
        aria-expanded={abierta}
        onClick={() => setAbierta((a) => !a)}
      >
        ★
      </button>
      {abierta && <span className="insignia-fundador-explicacion">Fundador · probó NoctUp desde el principio</span>}
    </>
  )
}
