import { useEffect, useState } from 'react'
import BottomSheet from './BottomSheet'
import ImagenConFallback from './ImagenConFallback'
import { listarBloqueados, desbloquearUsuario } from '../lib/api'
import { iniciales } from '../lib/iniciales'
import { mensajeError } from '../lib/errors'

// Lista de personas bloqueadas, con botón para desbloquear. No enlaza a su
// perfil a propósito: mientras haya bloqueo, ese perfil no es visible.
export default function BloqueadosSheet({ abierto, onCerrar }) {
  const [bloqueados, setBloqueados] = useState([])
  const [cargando, setCargando] = useState(false)
  const [error, setError] = useState('')
  const [desbloqueandoId, setDesbloqueandoId] = useState(null)

  useEffect(() => {
    if (!abierto) return
    let activo = true
    async function cargar() {
      setCargando(true)
      setError('')
      const { data, error: errLista } = await listarBloqueados()
      if (!activo) return
      if (errLista) {
        setError(mensajeError(errLista, 'No se pudo cargar la lista. Inténtalo de nuevo.'))
      } else {
        setBloqueados(data)
      }
      setCargando(false)
    }
    cargar()
    return () => {
      activo = false
    }
  }, [abierto])

  async function handleDesbloquear(id) {
    if (desbloqueandoId) return
    setDesbloqueandoId(id)
    setError('')
    const { error: errDesbloqueo } = await desbloquearUsuario(id)
    setDesbloqueandoId(null)
    if (errDesbloqueo) {
      setError(mensajeError(errDesbloqueo, 'No se pudo desbloquear. Inténtalo de nuevo.'))
      return
    }
    setBloqueados((actuales) => actuales.filter((p) => p.id !== id))
  }

  return (
    <BottomSheet abierto={abierto} onCerrar={onCerrar} titulo="Usuarios bloqueados" ariaLabel="Usuarios bloqueados">
      {cargando ? (
        <p className="instalar-sheet-intro">Cargando...</p>
      ) : bloqueados.length === 0 && !error ? (
        <p className="instalar-sheet-intro">No has bloqueado a nadie.</p>
      ) : bloqueados.length > 0 ? (
        <>
          <p className="instalar-sheet-intro">
            Estas personas no pueden verte ni enviarte solicitudes, y tú tampoco a ellas. Al desbloquear no se
            recupera la amistad.
          </p>
          <ul className="bloqueado-lista">
            {bloqueados.map((persona) => {
              const etiqueta = persona.nombre || (persona.nombre_usuario ? `@${persona.nombre_usuario}` : 'Usuario')
              return (
                <li key={persona.id} className="bloqueado-fila">
                  <ImagenConFallback
                    src={persona.foto_url}
                    alt={etiqueta}
                    className="persona-chip-foto"
                    placeholderClassName="persona-chip-foto persona-chip-foto--vacia"
                    textoAlternativo={iniciales(persona)}
                  />
                  <span className="bloqueado-texto">
                    <span className="bloqueado-nombre">{etiqueta}</span>
                    {persona.nombre && persona.nombre_usuario && (
                      <span className="bloqueado-usuario">@{persona.nombre_usuario}</span>
                    )}
                  </span>
                  <button
                    type="button"
                    className="glass-btn bloqueado-btn"
                    onClick={() => handleDesbloquear(persona.id)}
                    disabled={Boolean(desbloqueandoId)}
                  >
                    {desbloqueandoId === persona.id ? '...' : 'Desbloquear'}
                  </button>
                </li>
              )
            })}
          </ul>
        </>
      ) : null}

      {error && <p className="auth-error">{error}</p>}
    </BottomSheet>
  )
}
