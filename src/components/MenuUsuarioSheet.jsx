import { useState } from 'react'
import BottomSheet from './BottomSheet'
import { bloquearUsuario, reportarUsuario } from '../lib/api'
import { mensajeError } from '../lib/errors'

const MOTIVOS = [
  { valor: 'spam', etiqueta: 'Spam o publicidad' },
  { valor: 'acoso', etiqueta: 'Acoso o trato ofensivo' },
  { valor: 'perfil_falso', etiqueta: 'Perfil falso o suplantación' },
  { valor: 'contenido_inapropiado', etiqueta: 'Contenido inapropiado' },
  { valor: 'otro', etiqueta: 'Otro motivo' },
]

const LIMITE_DETALLE = 500

const ESTILO_DESHABILITADO = { background: '#d8d7d4', color: '#55596a', cursor: 'not-allowed' }

// Ventana de acciones sobre otra persona (se abre desde su perfil público).
// Un único componente con cuatro pasos: menú -> reportar | bloquear, y una
// confirmación tras reportar. Reutiliza BottomSheet y los estilos del
// feedback; no añade lógica de navegación: tras bloquear avisa con
// onBloqueado y es la pantalla quien decide a dónde ir.
export default function MenuUsuarioSheet({ abierto, onCerrar, usuarioId, etiqueta, onBloqueado }) {
  const [paso, setPaso] = useState('menu')
  const [motivo, setMotivo] = useState(null)
  const [detalle, setDetalle] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState('')

  function resetYCerrar() {
    if (enviando) return
    onCerrar()
    // Se reinicia tras cerrar para que no se vea el salto al paso inicial
    // durante la animación de salida del sheet.
    setTimeout(() => {
      setPaso('menu')
      setMotivo(null)
      setDetalle('')
      setError('')
    }, 300)
  }

  function irA(nuevoPaso) {
    setError('')
    setPaso(nuevoPaso)
  }

  async function handleReportar() {
    if (!motivo || enviando) return
    setEnviando(true)
    setError('')
    const { error: errReporte } = await reportarUsuario({
      usuarioId,
      motivo,
      detalle: detalle.trim(),
    })
    setEnviando(false)
    if (errReporte) {
      setError(mensajeError(errReporte, 'No se pudo enviar el reporte. Inténtalo de nuevo.'))
      return
    }
    irA('reporte_enviado')
  }

  async function handleBloquear() {
    if (enviando) return
    setEnviando(true)
    setError('')
    const { error: errBloqueo } = await bloquearUsuario(usuarioId)
    setEnviando(false)
    if (errBloqueo) {
      setError(mensajeError(errBloqueo, 'No se pudo bloquear a esta persona. Inténtalo de nuevo.'))
      return
    }
    onBloqueado()
  }

  if (paso === 'reportar') {
    const puedeEnviar = Boolean(motivo) && !enviando
    return (
      <BottomSheet abierto={abierto} onCerrar={resetYCerrar} titulo="Reportar usuario" ariaLabel="Reportar usuario">
        <p className="instalar-sheet-intro">
          Cuéntanos qué ocurre con {etiqueta}. Tu reporte es privado: la otra persona no sabrá que has sido tú.
        </p>

        <div className="feedback-tipos">
          {MOTIVOS.map((m) => (
            <button
              key={m.valor}
              type="button"
              className={`feedback-tipo-btn ${motivo === m.valor ? 'feedback-tipo-btn--activo' : ''}`}
              onClick={() => setMotivo(m.valor)}
            >
              {m.etiqueta}
            </button>
          ))}
        </div>

        <label className="feedback-textarea-label">
          Cuéntanos más (opcional)
          <textarea
            className="feedback-textarea"
            value={detalle}
            onChange={(e) => setDetalle(e.target.value.slice(0, LIMITE_DETALLE))}
            rows={3}
            maxLength={LIMITE_DETALLE}
          />
        </label>
        <p className="feedback-contador">
          {detalle.length}/{LIMITE_DETALLE}
        </p>

        {error && <p className="auth-error">{error}</p>}

        <button
          type="button"
          className="instalar-sheet-btn-principal"
          onClick={handleReportar}
          disabled={!puedeEnviar}
          style={!puedeEnviar ? ESTILO_DESHABILITADO : undefined}
        >
          {enviando ? 'Enviando...' : 'Enviar reporte'}
        </button>
        <button type="button" className="instalar-sheet-btn-entendido" onClick={() => irA('menu')} disabled={enviando}>
          Volver
        </button>
      </BottomSheet>
    )
  }

  if (paso === 'reporte_enviado') {
    return (
      <BottomSheet abierto={abierto} onCerrar={resetYCerrar} titulo="Reporte enviado" ariaLabel="Reporte enviado">
        <p className="instalar-sheet-intro">
          Gracias. Revisaremos tu reporte. Si lo prefieres, también puedes bloquear a {etiqueta}.
        </p>
        <button type="button" className="instalar-sheet-btn-principal" onClick={() => irA('bloquear')}>
          Bloquear a {etiqueta}
        </button>
        <button type="button" className="instalar-sheet-btn-entendido" onClick={resetYCerrar}>
          Cerrar
        </button>
      </BottomSheet>
    )
  }

  if (paso === 'bloquear') {
    return (
      <BottomSheet abierto={abierto} onCerrar={resetYCerrar} titulo="Bloquear usuario" ariaLabel="Bloquear usuario">
        <p className="instalar-sheet-intro">
          Si bloqueas a {etiqueta}, dejaréis de veros en NoctUp: no aparecerá en las búsquedas, no podréis enviaros
          solicitudes de amistad y, si erais amigos, la amistad se eliminará. Puedes desbloquearla cuando quieras
          desde tu perfil.
        </p>

        {error && <p className="auth-error">{error}</p>}

        <button
          type="button"
          className="instalar-sheet-btn-principal sheet-btn-peligro"
          onClick={handleBloquear}
          disabled={enviando}
          style={enviando ? ESTILO_DESHABILITADO : undefined}
        >
          {enviando ? 'Bloqueando...' : 'Bloquear'}
        </button>
        <button type="button" className="instalar-sheet-btn-entendido" onClick={() => irA('menu')} disabled={enviando}>
          Cancelar
        </button>
      </BottomSheet>
    )
  }

  return (
    <BottomSheet abierto={abierto} onCerrar={resetYCerrar} titulo="Opciones" ariaLabel="Opciones del usuario">
      <div>
        <button type="button" className="perfil-v2-ayuda-enlace" onClick={() => irA('reportar')}>
          Reportar a {etiqueta}
        </button>
        <button
          type="button"
          className="perfil-v2-ayuda-enlace perfil-v2-ayuda-enlace--peligro"
          onClick={() => irA('bloquear')}
        >
          Bloquear a {etiqueta}
        </button>
      </div>
    </BottomSheet>
  )
}
