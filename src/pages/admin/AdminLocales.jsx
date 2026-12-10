import { useEffect, useRef, useState } from 'react'
import {
  getTodosLosLocalesAdmin,
  adminGuardarLocal,
  adminGuardarFichaLocal,
  adminGuardarPreciosLocal,
  getPreciosLocal,
  adminToggleLocalActivo,
  getCiudadPorNombre,
} from '../../lib/api'
import { MUSICAS, DIAS_SEMANA, parsearPrecio } from '../../lib/ficha'

const CATEGORIAS_SUGERIDAS = ['Discoteca', 'Bar', 'Pub', 'Terraza', 'Sala de conciertos', 'Coctelería']

export default function AdminLocales() {
  const [locales, setLocales] = useState([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')
  const [ciudadGijonId, setCiudadGijonId] = useState(null)

  const [editando, setEditando] = useState(null) // null | 'nuevo' | objeto local
  const [guardando, setGuardando] = useState(false)
  const [errorForm, setErrorForm] = useState('')
  const [procesandoId, setProcesandoId] = useState(null)

  // Líneas de precios del formulario (migración 0035). "clave" es solo para
  // que React distinga las filas mientras se añaden y quitan.
  const [precios, setPrecios] = useState([])
  const contadorClaves = useRef(0)
  const nuevaFila = (nombre = '', precio = '') => ({ clave: ++contadorClaves.current, nombre, precio })

  async function cargarLocales() {
    setCargando(true)
    setError('')
    const { data, error: err } = await getTodosLosLocalesAdmin()
    if (err) {
      setError('No se pudieron cargar los locales.')
    } else {
      setLocales(data ?? [])
    }
    setCargando(false)
  }

  useEffect(() => {
    cargarLocales()
    getCiudadPorNombre('Gijón').then(({ data }) => setCiudadGijonId(data?.id ?? null))
  }, [])

  // Al abrir el formulario, cargar los precios del local que se edita.
  useEffect(() => {
    if (!editando || editando === 'nuevo') {
      setPrecios([])
      return undefined
    }
    let activo = true
    getPreciosLocal(editando.id).then(({ data }) => {
      if (!activo) return
      setPrecios(data.map((p) => nuevaFila(p.nombre, String(p.precio).replace('.', ','))))
    })
    return () => {
      activo = false
    }
  }, [editando])

  function cambiarFila(clave, campo, valor) {
    setPrecios((filas) => filas.map((f) => (f.clave === clave ? { ...f, [campo]: valor } : f)))
  }

  async function handleToggle(localId) {
    setProcesandoId(localId)
    const { error: err } = await adminToggleLocalActivo(localId)
    if (!err) await cargarLocales()
    setProcesandoId(null)
  }

  async function handleGuardar(e) {
    e.preventDefault()
    setGuardando(true)
    setErrorForm('')

    const formData = new FormData(e.target)
    const esNuevo = editando === 'nuevo'

    // Validar los precios ANTES de guardar nada.
    const preciosParaGuardar = []
    for (const fila of precios) {
      const nombre = fila.nombre.trim()
      const texto = fila.precio.trim()
      if (!nombre && !texto) continue
      const importe = parsearPrecio(texto)
      if (!nombre || importe === null) {
        setGuardando(false)
        setErrorForm('Cada precio necesita un nombre y un importe válido (p. ej. 2,50). Máximo 999,99.')
        return
      }
      preciosParaGuardar.push({ nombre, precio: importe })
    }
    const payload = {
      p_id: esNuevo ? null : editando.id,
      p_ciudad_id: ciudadGijonId,
      p_nombre: formData.get('nombre')?.trim() || null,
      p_descripcion: formData.get('descripcion')?.trim() || null,
      p_direccion: formData.get('direccion')?.trim() || null,
      p_categoria: formData.get('categoria')?.trim() || null,
      p_foto_url: formData.get('foto_url')?.trim() || null,
      p_horario: formData.get('horario')?.trim() || null,
      p_activo: esNuevo ? true : editando.activo,
    }

    const { data: localId, error: err } = await adminGuardarLocal(payload)

    if (err) {
      setGuardando(false)
      setErrorForm(err.message || 'No se pudo guardar el local.')
      return
    }

    // Música y horario por día: función aparte (migración 0034).
    const horarioSemana = {}
    for (const { clave } of DIAS_SEMANA) {
      const valor = formData.get(`h_${clave}`)?.trim()
      if (valor) horarioSemana[clave] = valor
    }
    const { error: errFicha } = await adminGuardarFichaLocal({
      localId: esNuevo ? localId : editando.id,
      musica: formData.getAll('musica'),
      horarioSemana: Object.keys(horarioSemana).length > 0 ? horarioSemana : null,
    })

    // Precios: lista completa, función aparte (migración 0035).
    const { error: errPrecios } = await adminGuardarPreciosLocal({
      localId: esNuevo ? localId : editando.id,
      precios: preciosParaGuardar,
    })
    setGuardando(false)

    if (errFicha || errPrecios) {
      await cargarLocales()
      const partes = []
      if (errFicha) partes.push(`la música y el horario por día (${errFicha.message || 'error desconocido'})`)
      if (errPrecios) partes.push(`los precios (${errPrecios.message || 'error desconocido'})`)
      setErrorForm(`El local se guardó, pero no ${partes.join(' ni ')}.`)
      return
    }

    setEditando(null)
    await cargarLocales()
  }

  return (
    <div className="admin-v1-seccion">
      <div className="admin-v1-seccion-header">
        <h2 className="admin-v1-seccion-titulo">Locales</h2>
        <button type="button" className="admin-v1-btn-nuevo" onClick={() => setEditando('nuevo')}>
          + Crear local
        </button>
      </div>

      {error && <p className="auth-error">{error}</p>}

      {editando && (
        <form className="admin-v1-form auth-form" onSubmit={handleGuardar}>
          <h3 className="admin-v1-form-titulo">
            {editando === 'nuevo' ? 'Nuevo local' : `Editar: ${editando.nombre}`}
          </h3>
          <label>
            Nombre
            <input name="nombre" defaultValue={editando === 'nuevo' ? '' : editando.nombre} required />
          </label>
          <label>
            Categoría
            <input
              name="categoria"
              defaultValue={editando === 'nuevo' ? '' : editando.categoria ?? ''}
              list="admin-v1-categorias"
            />
          </label>
          <datalist id="admin-v1-categorias">
            {CATEGORIAS_SUGERIDAS.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
          <label>
            Dirección
            <input name="direccion" defaultValue={editando === 'nuevo' ? '' : editando.direccion ?? ''} />
          </label>
          <label>
            Horario
            <input
              name="horario"
              placeholder="p. ej. 23:00 - 06:00"
              defaultValue={editando === 'nuevo' ? '' : editando.horario ?? ''}
            />
          </label>
          <fieldset className="admin-v1-grupo">
            <legend>Horario por día (déjalo vacío si no abre; escribe "Cerrado" si quieres que se vea)</legend>
            {DIAS_SEMANA.map(({ clave, etiqueta }) => (
              <label key={clave}>
                {etiqueta}
                <input
                  name={`h_${clave}`}
                  maxLength={40}
                  placeholder="p. ej. 23:00 - 06:00"
                  defaultValue={editando === 'nuevo' ? '' : editando.horario_semana?.[clave] ?? ''}
                />
              </label>
            ))}
          </fieldset>
          <fieldset className="admin-v1-grupo">
            <legend>Música</legend>
            <div className="admin-v1-checks">
              {MUSICAS.map((m) => (
                <label key={m} className="admin-v1-check">
                  <input
                    type="checkbox"
                    name="musica"
                    value={m}
                    defaultChecked={editando !== 'nuevo' && (editando.musica ?? []).includes(m)}
                  />
                  {m}
                </label>
              ))}
            </div>
          </fieldset>
          <fieldset className="admin-v1-grupo">
            <legend>Precios (incluye la entrada si quieres)</legend>
            {precios.map((fila) => (
              <div key={fila.clave} className="admin-v1-precio-fila">
                <input
                  aria-label="Nombre del producto"
                  placeholder="p. ej. Copa combinada"
                  maxLength={60}
                  value={fila.nombre}
                  onChange={(e) => cambiarFila(fila.clave, 'nombre', e.target.value)}
                />
                <input
                  aria-label="Precio en euros"
                  inputMode="decimal"
                  placeholder="8,00"
                  maxLength={6}
                  value={fila.precio}
                  onChange={(e) => cambiarFila(fila.clave, 'precio', e.target.value)}
                />
                <button
                  type="button"
                  className="admin-v1-precio-quitar"
                  aria-label="Quitar este precio"
                  onClick={() => setPrecios((filas) => filas.filter((f) => f.clave !== fila.clave))}
                >
                  ×
                </button>
              </div>
            ))}
            {precios.length < 30 && (
              <button type="button" className="admin-v1-precio-anadir" onClick={() => setPrecios((f) => [...f, nuevaFila()])}>
                + Añadir precio
              </button>
            )}
          </fieldset>
          <label>
            URL de la foto
            <input
              name="foto_url"
              type="url"
              placeholder="https://..."
              defaultValue={editando === 'nuevo' ? '' : editando.foto_url ?? ''}
            />
          </label>
          <label>
            Descripción
            <textarea name="descripcion" rows={3} defaultValue={editando === 'nuevo' ? '' : editando.descripcion ?? ''} />
          </label>
          {errorForm && <p className="auth-error">{errorForm}</p>}
          <div className="admin-v1-form-acciones">
            <button type="submit" disabled={guardando}>
              {guardando ? 'Guardando...' : 'Guardar'}
            </button>
            <button
              type="button"
              className="admin-v1-btn-cancelar"
              onClick={() => setEditando(null)}
              disabled={guardando}
            >
              Cancelar
            </button>
          </div>
        </form>
      )}

      {cargando ? (
        <p className="app-loading">Cargando locales...</p>
      ) : locales.length === 0 ? (
        <p className="inicio-vacio">Todavía no hay locales.</p>
      ) : (
        <div className="admin-v1-lista">
          {locales.map((local) => (
            <div key={local.id} className={`admin-v1-fila ${!local.activo ? 'admin-v1-fila--inactivo' : ''}`}>
              {local.foto_url ? (
                <img src={local.foto_url} alt="" className="admin-v1-fila-foto" />
              ) : (
                <div className="admin-v1-fila-foto admin-v1-fila-foto--vacia" aria-hidden="true" />
              )}
              <div className="admin-v1-fila-info">
                <p className="admin-v1-fila-nombre">{local.nombre}</p>
                <p className="admin-v1-fila-detalle">
                  {local.categoria || 'Sin categoría'} · {local.direccion || 'Sin dirección'}
                </p>
              </div>
              <span className={`admin-v1-estado ${local.activo ? 'admin-v1-estado--activo' : 'admin-v1-estado--inactivo'}`}>
                {local.activo ? 'Activo' : 'Inactivo'}
              </span>
              <div className="admin-v1-fila-acciones">
                <button type="button" onClick={() => setEditando(local)}>
                  Editar
                </button>
                <button type="button" onClick={() => handleToggle(local.id)} disabled={procesandoId === local.id}>
                  {procesandoId === local.id ? '...' : local.activo ? 'Desactivar' : 'Activar'}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
