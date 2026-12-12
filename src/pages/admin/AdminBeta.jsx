import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  adminListarInvitaciones,
  adminListarReferidos,
  adminCrearInvitacion,
  adminCambiarInvitacionActiva,
} from '../../lib/api'
import { mensajeError } from '../../lib/errors'

// Formato recomendado del enlace de invitación: la RAÍZ de la web con ?ref=
// (el registro lo recoge desde ahí).
function enlaceDe(codigo) {
  return `${window.location.origin}/?ref=${codigo}`
}

function fecha(valor) {
  return valor ? new Date(valor).toLocaleString('es-ES', { dateStyle: 'short', timeStyle: 'short' }) : '—'
}

export default function AdminBeta() {
  const [invitaciones, setInvitaciones] = useState([])
  const [referidos, setReferidos] = useState([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')
  const [procesandoId, setProcesandoId] = useState(null)
  const [copiado, setCopiado] = useState(null)

  const [etiqueta, setEtiqueta] = useState('')
  const [maxUsos, setMaxUsos] = useState('')
  const [creando, setCreando] = useState(false)
  const [errorForm, setErrorForm] = useState('')
  const [nuevoCodigo, setNuevoCodigo] = useState(null)

  async function cargar() {
    setError('')
    const [inv, ref] = await Promise.all([adminListarInvitaciones(), adminListarReferidos()])
    if (inv.error || ref.error) {
      setError('No se pudieron cargar los datos de la beta.')
    } else {
      setInvitaciones(inv.data)
      setReferidos(ref.data)
    }
    setCargando(false)
  }

  useEffect(() => {
    cargar()
  }, [])

  async function handleCrear(e) {
    e.preventDefault()
    setErrorForm('')
    setNuevoCodigo(null)
    const texto = maxUsos.trim()
    let limite = null
    if (texto) {
      limite = Number(texto)
      if (!Number.isInteger(limite) || limite < 1 || limite > 10000) {
        setErrorForm('El límite de usos debe ser un número entre 1 y 10000, o dejarse vacío.')
        return
      }
    }
    setCreando(true)
    const { data, error: err } = await adminCrearInvitacion({ etiqueta: etiqueta.trim(), maxUsos: limite })
    setCreando(false)
    if (err) {
      setErrorForm(mensajeError(err, 'No se pudo crear el código.'))
      return
    }
    setEtiqueta('')
    setMaxUsos('')
    setNuevoCodigo(data)
    await cargar()
  }

  async function handleActiva(inv) {
    setProcesandoId(inv.id)
    setError('')
    const { error: err } = await adminCambiarInvitacionActiva(inv.id, !inv.activa)
    if (err) setError(mensajeError(err, 'No se pudo cambiar el estado del código.'))
    else await cargar()
    setProcesandoId(null)
  }

  async function handleCopiar(codigo) {
    try {
      await navigator.clipboard.writeText(enlaceDe(codigo))
      setCopiado(codigo)
      setTimeout(() => setCopiado((c) => (c === codigo ? null : c)), 2000)
    } catch {
      setError(`No se pudo copiar. El enlace es: ${enlaceDe(codigo)}`)
    }
  }

  return (
    <div className="admin-v1-seccion">
      <div className="admin-v1-seccion-header">
        <h2 className="admin-v1-seccion-titulo">Beta</h2>
      </div>

      {error && <p className="auth-error">{error}</p>}

      <form className="admin-v1-form auth-form admin-beta-form" onSubmit={handleCrear}>
        <h3 className="admin-v1-form-titulo">Nuevo código de invitación</h3>
        <label>
          Etiqueta (para ti, p. ej. "Grupo de clase")
          <input value={etiqueta} onChange={(e) => setEtiqueta(e.target.value)} maxLength={60} required />
        </label>
        <label>
          Límite de usos (opcional)
          <input
            value={maxUsos}
            onChange={(e) => setMaxUsos(e.target.value)}
            inputMode="numeric"
            placeholder="Sin límite"
            maxLength={5}
          />
        </label>
        {errorForm && <p className="auth-error">{errorForm}</p>}
        {nuevoCodigo && (
          <p className="admin-beta-nuevo">
            Creado: <strong>{nuevoCodigo}</strong> · {enlaceDe(nuevoCodigo)}
          </p>
        )}
        <button type="submit" disabled={creando}>
          {creando ? 'Creando...' : 'Crear código'}
        </button>
      </form>

      {cargando ? (
        <p className="app-loading">Cargando...</p>
      ) : (
        <>
          <h3 className="admin-beta-subtitulo">Códigos ({invitaciones.length})</h3>
          {invitaciones.length === 0 ? (
            <p className="inicio-vacio">Todavía no hay códigos.</p>
          ) : (
            <div className="admin-v1-lista">
              {invitaciones.map((inv) => (
                <div key={inv.id} className="admin-v1-fila admin-v1-fila--feedback">
                  <div className="admin-v1-fila-info">
                    <p className="admin-v1-fila-nombre">{inv.codigo}</p>
                    <p className="admin-v1-fila-mensaje">{inv.etiqueta}</p>
                    <p className="admin-v1-fila-detalle">
                      {inv.usos} {Number(inv.usos) === 1 ? 'registro' : 'registros'}
                      {inv.max_usos ? ` de ${inv.max_usos} máximo` : ''}
                    </p>
                  </div>
                  <span className={`admin-v1-estado ${inv.activa ? 'admin-v1-estado--activo' : 'admin-v1-estado--inactivo'}`}>
                    {inv.activa ? 'Activo' : 'Inactivo'}
                  </span>
                  <div className="admin-v1-fila-acciones">
                    <button type="button" onClick={() => handleCopiar(inv.codigo)}>
                      {copiado === inv.codigo ? 'Copiado ✓' : 'Copiar enlace'}
                    </button>
                    <button type="button" onClick={() => handleActiva(inv)} disabled={procesandoId === inv.id}>
                      {procesandoId === inv.id ? '...' : inv.activa ? 'Desactivar' : 'Activar'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          <h3 className="admin-beta-subtitulo">Registros con enlace ({referidos.length})</h3>
          {referidos.length === 0 ? (
            <p className="inicio-vacio">Todavía nadie se ha registrado con un enlace.</p>
          ) : (
            <div className="admin-v1-lista">
              {referidos.map((r) => (
                <Link key={r.usuario_id} to={`/usuarios/${r.usuario_id}`} className="admin-v1-fila admin-v1-fila--enlace">
                  <div className="admin-v1-fila-info">
                    <p className="admin-v1-fila-nombre">
                      {r.nombre || 'Sin nombre'}
                      {r.nombre_usuario ? ` · @${r.nombre_usuario}` : ''}
                    </p>
                    <p className="admin-v1-fila-detalle">
                      {r.email} · {r.codigo} ({r.etiqueta})
                    </p>
                    <p className="admin-v1-fila-detalle">Registro: {fecha(r.registrado_en)}</p>
                    <p className="admin-v1-fila-detalle">Último acceso: {fecha(r.ultimo_acceso)}</p>
                  </div>
                  <span className={`admin-v1-estado ${r.correo_confirmado ? 'admin-v1-estado--activo' : 'admin-v1-estado--inactivo'}`}>
                    {r.correo_confirmado ? 'Confirmado' : 'Sin confirmar'}
                  </span>
                </Link>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  )
}
