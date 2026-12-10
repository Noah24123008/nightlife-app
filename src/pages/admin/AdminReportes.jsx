import { useEffect, useState } from 'react'
import { adminListarReportes, adminCambiarEstadoReporte } from '../../lib/api'

const ETIQUETAS_MOTIVO = {
  spam: 'Spam o publicidad',
  acoso: 'Acoso o trato ofensivo',
  perfil_falso: 'Perfil falso o suplantación',
  contenido_inapropiado: 'Contenido inapropiado',
  otro: 'Otro motivo',
}

const ESTADOS = ['nuevo', 'revisado', 'resuelto']

function nombrePersona(nombre, usuario) {
  if (nombre && usuario) return `${nombre} (@${usuario})`
  return nombre || (usuario ? `@${usuario}` : 'Sin nombre')
}

export default function AdminReportes() {
  const [items, setItems] = useState([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')
  const [procesandoId, setProcesandoId] = useState(null)

  async function cargar() {
    setCargando(true)
    setError('')
    const { data, error: err } = await adminListarReportes()
    if (err) {
      setError('No se pudieron cargar los reportes.')
    } else {
      setItems(data ?? [])
    }
    setCargando(false)
  }

  useEffect(() => {
    cargar()
  }, [])

  async function handleCambiarEstado(id, estado) {
    setProcesandoId(id)
    setError('')
    const { error: err } = await adminCambiarEstadoReporte(id, estado)
    if (err) {
      setError('No se pudo cambiar el estado. Si ya hay otro reporte nuevo de la misma persona contra la misma, resuélvelo antes.')
    } else {
      await cargar()
    }
    setProcesandoId(null)
  }

  return (
    <div className="admin-v1-seccion">
      <div className="admin-v1-seccion-header">
        <h2 className="admin-v1-seccion-titulo">Reportes</h2>
      </div>

      {error && <p className="auth-error">{error}</p>}

      {cargando ? (
        <p className="app-loading">Cargando reportes...</p>
      ) : items.length === 0 ? (
        <p className="inicio-vacio">Todavía no hay reportes.</p>
      ) : (
        <div className="admin-v1-lista">
          {items.map((item) => (
            <div key={item.id} className="admin-v1-fila admin-v1-fila--feedback">
              <div className="admin-v1-fila-info">
                <p className="admin-v1-fila-nombre">
                  {ETIQUETAS_MOTIVO[item.motivo] || item.motivo}
                </p>
                <p className="admin-v1-fila-mensaje">
                  Reportado: {nombrePersona(item.reportado_nombre, item.reportado_usuario)}
                </p>
                {item.detalle && <p className="admin-v1-fila-mensaje">“{item.detalle}”</p>}
                <p className="admin-v1-fila-detalle">
                  Por {nombrePersona(item.reportante_nombre, item.reportante_usuario)} ·{' '}
                  {new Date(item.creado_en).toLocaleString('es-ES')}
                </p>
              </div>
              <span
                className={`admin-v1-estado ${item.estado === 'resuelto' ? 'admin-v1-estado--activo' : 'admin-v1-estado--inactivo'}`}
              >
                {item.estado}
              </span>
              <div className="admin-v1-fila-acciones">
                {ESTADOS.filter((e) => e !== item.estado).map((e) => (
                  <button
                    key={e}
                    type="button"
                    onClick={() => handleCambiarEstado(item.id, e)}
                    disabled={procesandoId === item.id}
                  >
                    {procesandoId === item.id ? '...' : `→ ${e}`}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
