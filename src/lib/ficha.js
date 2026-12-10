// Datos compartidos de la ficha de local (música y horario por día).
// La lista de etiquetas de música es la MISMA que valida la función
// admin_guardar_ficha_local de la migración 0034: si se cambia aquí,
// hay que cambiarla también allí.

export const MUSICAS = [
  'Reguetón',
  'Comercial',
  'Techno / House',
  'Electrónica',
  'Pop',
  'Hip hop / Trap',
  'Rock',
  'Indie',
  'Latina',
  'En directo',
]

// Orden de lunes a domingo (el de la semana en España).
export const DIAS_SEMANA = [
  { clave: 'lun', etiqueta: 'Lunes' },
  { clave: 'mar', etiqueta: 'Martes' },
  { clave: 'mie', etiqueta: 'Miércoles' },
  { clave: 'jue', etiqueta: 'Jueves' },
  { clave: 'vie', etiqueta: 'Viernes' },
  { clave: 'sab', etiqueta: 'Sábado' },
  { clave: 'dom', etiqueta: 'Domingo' },
]

// Date.getDay(): 0 = domingo ... 6 = sábado.
const CLAVE_POR_GETDAY = ['dom', 'lun', 'mar', 'mie', 'jue', 'vie', 'sab']

// fechaISO = 'YYYY-MM-DD' (la misma fecha de contexto que usa la ficha).
export function claveDiaDeFecha(fechaISO) {
  const fecha = new Date(`${fechaISO}T00:00:00`)
  return CLAVE_POR_GETDAY[fecha.getDay()]
}

// Horario a mostrar para esa fecha: el del día si el local tiene horario
// por días y ese día está rellenado; si no, el texto general de siempre
// (campo "horario"); si tampoco hay, null.
export function horarioDeFecha(local, fechaISO) {
  const delDia = local?.horario_semana?.[claveDiaDeFecha(fechaISO)]
  if (typeof delDia === 'string' && delDia.trim()) return delDia.trim()
  return local?.horario?.trim() || null
}

// ---- Precios (migración 0035) ----

const FORMATO_EUROS = new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR' })

// 2.5 -> "2,50 €"
export function formatearPrecio(valor) {
  return FORMATO_EUROS.format(Number(valor))
}

// Texto del formulario ("2,5", "2.50", "10") -> número, o null si no vale.
// Máximo 999,99 y 2 decimales (lo mismo que valida la base de datos).
export function parsearPrecio(texto) {
  const limpio = String(texto ?? '').trim().replace(',', '.')
  if (!/^\d{1,3}(\.\d{1,2})?$/.test(limpio)) return null
  return Number(limpio)
}
