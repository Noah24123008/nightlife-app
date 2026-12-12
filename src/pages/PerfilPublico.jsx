import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import {
  getPerfilPublico,
  getDestinoUsuario,
  getLocalPorId,
  getEventoPorId,
  getAmigos,
  consultarRelacionAmistad,
  enviarSolicitudAmistad,
  responderSolicitudAmistad,
  eliminarRelacionAmistad,
  adminCambiarFundador,
} from '../lib/api'
import { getFechaNocturnaActual } from '../lib/dates'
import ImagenConFallback from '../components/ImagenConFallback'
import { esErrorDeAutenticacion, mensajeError } from '../lib/errors'
import { iniciales } from '../lib/iniciales'
import { SkeletonPerfil } from '../components/Skeleton'
import MenuUsuarioSheet from '../components/MenuUsuarioSheet'
import InsigniaFundador from '../components/InsigniaFundador'
import { useEsFundador, refrescarFundadores } from '../lib/fundadores'

// Botón Atrás local de esta pantalla: mismo aspecto visual y misma lógica
// de base que BackButton global (window.history.state.idx, fallback a
// Inicio) — pero con una excepción deliberada. Un idx > 0 solo dice que
// existe una entrada anterior en el historial de esa pestaña, no que sea
// una pantalla válida de la app: si se llegó aquí a través de un login
// (enlace de invitación sin sesión -> /login -> de vuelta al perfil), esa
// entrada anterior puede seguir siendo /login pese al replace:true de
// Login.jsx (p. ej. por navegaciones previas en la misma pestaña). En ese
// caso concreto, Atrás va directo a Inicio en vez de fiarse del
// historial. No se toca BackButton.jsx: ninguna otra pantalla se ve
// afectada.
function BotonVolverPerfilPublico({ desdeLogin }) {
  const navigate = useNavigate()

  function handleClick() {
    if (desdeLogin) {
      navigate('/')
      return
    }
    const idx = window.history.state?.idx
    if (typeof idx === 'number' && idx > 0) {
      navigate(-1)
    } else {
      navigate('/')
    }
  }

  return (
    <button type="button" className="glass-btn back-btn" onClick={handleClick}>
      ← Atrás
    </button>
  )
}

export default function PerfilPublico() {
  const { id } = useParams()
  const { user, signOut, esAdmin } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const desdeLogin = Boolean(location.state?.entradaPorLogin)
  const hoyISO = useMemo(() => getFechaNocturnaActual(), [])

  const [menuAbierto, setMenuAbierto] = useState(false)
  const [perfil, setPerfil] = useState(null)
  const [destino, setDestino] = useState(null)
  const [numAmigos, setNumAmigos] = useState(0)
  const [relacion, setRelacion] = useState(null)
  const [cargandoAccion, setCargandoAccion] = useState(false)
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')
  const [noEncontrado, setNoEncontrado] = useState(false)

  const esMiPropioPerfil = user?.id === id

  // Insignia "Fundador": solo un admin puede darla o quitarla (0036).
  const esFundador = useEsFundador(id)
  const [cambiandoInsignia, setCambiandoInsignia] = useState(false)
  const [errorInsignia, setErrorInsignia] = useState('')

  async function handleCambiarInsignia() {
    setCambiandoInsignia(true)
    setErrorInsignia('')
    const { error: err } = await adminCambiarFundador(id, !esFundador)
    if (err) {
      setErrorInsignia(mensajeError(err, 'No se pudo cambiar la insignia.'))
    } else {
      await refrescarFundadores()
    }
    setCambiandoInsignia(false)
  }

  async function refrescarAmistad() {
    const { data: amigosData } = await getAmigos(id)
    setNumAmigos((amigosData ?? []).length)
    if (user) {
      const { data: relacionData } = await consultarRelacionAmistad(user.id, id)
      setRelacion(relacionData ?? null)
    }
  }

  useEffect(() => {
    let activo = true
    async function cargar() {
      setCargando(true)
      setError('')
      setNoEncontrado(false)
      setDestino(null)

      const { data: perfilData, error: errPerfil } = await getPerfilPublico(id)
      if (!activo) return
      if (errPerfil) {
        setError(mensajeError(errPerfil, 'No se pudo cargar este perfil.'))
        setCargando(false)
        if (esErrorDeAutenticacion(errPerfil)) setTimeout(() => signOut(), 2000)
        return
      }
      if (!perfilData) {
        setNoEncontrado(true)
        setCargando(false)
        return
      }
      setPerfil(perfilData)

      const { data: amigosData } = await getAmigos(id)
      if (!activo) return
      setNumAmigos((amigosData ?? []).length)

      if (user && user.id !== id) {
        const { data: relacionData } = await consultarRelacionAmistad(user.id, id)
        if (!activo) return
        setRelacion(relacionData ?? null)
      }

      // Solo se recibe si sois amigos (o es tu propio perfil): migración 0038.
      const { data: destinoData, error: errDestino } = await getDestinoUsuario(id, hoyISO)
      if (!activo) return
      const votoDeEsteUsuario = errDestino ? null : destinoData

      if (votoDeEsteUsuario?.evento_id) {
        const { data: eventoData } = await getEventoPorId(votoDeEsteUsuario.evento_id)
        if (!activo) return
        if (eventoData) {
          setDestino({
            enlace: `/eventos/${eventoData.id}`,
            texto: eventoData.locales?.nombre
              ? `${eventoData.nombre} (${eventoData.locales.nombre})`
              : eventoData.nombre,
          })
        }
      } else if (votoDeEsteUsuario?.local_id) {
        const { data: localData } = await getLocalPorId(votoDeEsteUsuario.local_id)
        if (!activo) return
        if (localData) {
          setDestino({ enlace: `/locales/${localData.id}`, texto: localData.nombre })
        }
      }

      setCargando(false)
    }
    cargar()
    return () => {
      activo = false
    }
  }, [id, hoyISO, user?.id])

  async function ejecutarAccionAmistad(accion, mensajeErrorFallback) {
    setCargandoAccion(true)
    setError('')
    const { error: err } = await accion()
    if (err) {
      setError(mensajeError(err, mensajeErrorFallback))
      if (esErrorDeAutenticacion(err)) setTimeout(() => signOut(), 2000)
    } else {
      await refrescarAmistad()
    }
    setCargandoAccion(false)
  }

  const handleAgregarAmigo = () =>
    ejecutarAccionAmistad(() => enviarSolicitudAmistad(id), 'No se pudo enviar la solicitud. Inténtalo de nuevo.')

  const handleCancelar = () =>
    ejecutarAccionAmistad(
      () => eliminarRelacionAmistad(relacion.id),
      'No se pudo cancelar la solicitud. Inténtalo de nuevo.'
    )

  const handleAceptar = () =>
    ejecutarAccionAmistad(
      () => responderSolicitudAmistad(relacion.id, true),
      'No se pudo aceptar la solicitud. Inténtalo de nuevo.'
    )

  const handleRechazar = () =>
    ejecutarAccionAmistad(
      () => responderSolicitudAmistad(relacion.id, false),
      'No se pudo rechazar la solicitud. Inténtalo de nuevo.'
    )

  const handleEliminarAmigo = () =>
    ejecutarAccionAmistad(
      () => eliminarRelacionAmistad(relacion.id),
      'No se pudo eliminar la amistad. Inténtalo de nuevo.'
    )

  if (cargando) {
    return (
      <div className="app-screen perfil-publico-v2">
        <div className="perfil-publico-v2-contenido">
          <BotonVolverPerfilPublico desdeLogin={desdeLogin} />
          <SkeletonPerfil />
        </div>
      </div>
    )
  }

  if (noEncontrado) {
    return (
      <div className="app-screen perfil-publico-v2">
        <div className="perfil-publico-v2-contenido">
          <BotonVolverPerfilPublico desdeLogin={desdeLogin} />
          <p className="inicio-vacio">Usuario no encontrado.</p>
        </div>
      </div>
    )
  }

  // Protección explícita: si hubo un error de red/auth (o cualquier otra
  // vía por la que perfil quedara sin asignar) sin llegar a marcar
  // noEncontrado, nunca se debe intentar leer perfil.foto_url/nombre/etc.
  // más abajo — eso es lo que producía la pantalla en blanco.
  if (!perfil) {
    return (
      <div className="app-screen perfil-publico-v2">
        <div className="perfil-publico-v2-contenido">
          <BotonVolverPerfilPublico desdeLogin={desdeLogin} />
          <p className="auth-error">{error || 'No se pudo cargar este perfil.'}</p>
        </div>
      </div>
    )
  }

  return (
    <div className="app-screen perfil-publico-v2">
      <div className="perfil-publico-v2-contenido">
        <BotonVolverPerfilPublico desdeLogin={desdeLogin} />

        {error && <p className="auth-error">{error}</p>}

        <div className="perfil-foto-preview">
          <ImagenConFallback
            src={perfil.foto_url}
            alt={perfil.nombre || 'Foto de perfil'}
            className="perfil-foto"
            placeholderClassName="perfil-foto perfil-foto--vacia"
            textoAlternativo={iniciales(perfil)}
          />
        </div>

        <div className="perfil-publico-datos">
          <h1 className="venue-name">
            {perfil.nombre || 'Sin nombre'}
            <InsigniaFundador usuarioId={id} explicable />
          </h1>
          {perfil.nombre_usuario && <p className="local-categoria">@{perfil.nombre_usuario}</p>}
          <p className="perfil-nota">Gijón</p>
        </div>

        <div className="ficha-voto">
          {destino ? (
            <p className="ficha-votos-hoy">
              Hoy va a: <Link to={destino.enlace}>{destino.texto}</Link>
            </p>
          ) : esMiPropioPerfil || relacion?.estado === 'aceptada' ? (
            <p className="ficha-votos-hoy">Todavía no ha indicado dónde va hoy</p>
          ) : (
            <p className="ficha-votos-hoy">Su plan de hoy solo lo ven sus amigos</p>
          )}
        </div>

        <div className="seguimiento-contadores">
          <Link to={`/usuarios/${id}/amigos`} className="seguimiento-contador">
            <span className="seguimiento-numero">{numAmigos}</span>
            <span className="seguimiento-etiqueta">Amigos</span>
          </Link>
        </div>

        {!esMiPropioPerfil && user && (
          <div className="amistad-acciones">
            {!relacion || relacion.estado === 'rechazada' ? (
              <button type="button" className="glass-btn perfil-publico-v2-btn-principal" onClick={handleAgregarAmigo} disabled={cargandoAccion}>
                {cargandoAccion ? '...' : 'Añadir amigo'}
              </button>
            ) : relacion.estado === 'pendiente' && relacion.usuario_solicitante_id === user.id ? (
              <>
                <button type="button" className="glass-btn glass-btn--active perfil-publico-v2-btn-principal" disabled>
                  Solicitud enviada
                </button>
                <button type="button" className="amistad-eliminar" onClick={handleCancelar} disabled={cargandoAccion}>
                  {cargandoAccion ? '...' : 'Cancelar solicitud'}
                </button>
              </>
            ) : relacion.estado === 'pendiente' ? (
              <div className="amistad-respuesta">
                <button type="button" className="glass-btn glass-btn--active" onClick={handleAceptar} disabled={cargandoAccion}>
                  Aceptar
                </button>
                <button type="button" className="glass-btn" onClick={handleRechazar} disabled={cargandoAccion}>
                  Rechazar
                </button>
              </div>
            ) : (
              <>
                <button type="button" className="glass-btn glass-btn--active perfil-publico-v2-btn-principal" disabled>
                  Amigos ✓
                </button>
                <button
                  type="button"
                  className="amistad-eliminar"
                  onClick={handleEliminarAmigo}
                  disabled={cargandoAccion}
                >
                  {cargandoAccion ? '...' : 'Eliminar amigo'}
                </button>
              </>
            )}
            <button type="button" className="amistad-eliminar" onClick={() => setMenuAbierto(true)}>
              Reportar o bloquear
            </button>
          </div>
        )}

        {esAdmin && (
          <div className="insignia-admin">
            <button type="button" className="amistad-eliminar" onClick={handleCambiarInsignia} disabled={cambiandoInsignia}>
              {cambiandoInsignia ? '...' : esFundador ? 'Quitar insignia Fundador' : 'Dar insignia Fundador ★'}
            </button>
            {errorInsignia && <p className="auth-error">{errorInsignia}</p>}
          </div>
        )}

        {!esMiPropioPerfil && user && (
          <MenuUsuarioSheet
            abierto={menuAbierto}
            onCerrar={() => setMenuAbierto(false)}
            usuarioId={id}
            etiqueta={perfil.nombre || (perfil.nombre_usuario ? `@${perfil.nombre_usuario}` : 'esta persona')}
            onBloqueado={() => navigate('/', { replace: true })}
          />
        )}
      </div>
    </div>
  )
}
