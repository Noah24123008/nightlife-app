import { supabase } from './supabaseClient'

export async function getCiudadPorNombre(nombre) {
  const { data, error } = await supabase
    .from('ciudades')
    .select('id, nombre')
    .eq('nombre', nombre)
    .single()
  return { data, error }
}

export async function getLocalesPorCiudad(ciudadId) {
  const { data, error } = await supabase
    .from('locales')
    .select('id, nombre, categoria, direccion, foto_url, latitud, longitud')
    .eq('ciudad_id', ciudadId)
    .eq('activo', true)
  return { data, error }
}

export async function getLocalPorId(id) {
  const { data, error } = await supabase
    .from('locales')
    .select('id, nombre, categoria, direccion, horario, horario_semana, musica, descripcion, foto_url')
    .eq('id', id)
    .single()
  return { data, error }
}

export async function getEventosDeLocal(localId, fechaDesdeISO) {
  const { data, error } = await supabase
    .from('eventos')
    .select('id, nombre, descripcion, fecha, hora_inicio, hora_fin, foto_url')
    .eq('local_id', localId)
    .eq('activo', true)
    .gte('fecha', fechaDesdeISO)
    .order('fecha', { ascending: true })
    .order('hora_inicio', { ascending: true })
  return { data, error }
}

export async function getEventoPorId(id) {
  const { data, error } = await supabase
    .from('eventos')
    .select('id, nombre, descripcion, fecha, hora_inicio, hora_fin, foto_url, locales(id, nombre, direccion, foto_url)')
    .eq('id', id)
    .single()
  return { data, error }
}

// Privacidad (migración 0038): la tabla votos ya solo deja leer el voto
// PROPIO. Para no tocar las pantallas que cuentan votos (Inicio, ficha de
// local y de evento, Eventos), esta función devuelve la misma forma de
// siempre — una fila por voto — pero:
//   - el voto propio va con su usuario_id real;
//   - los votos de los demás llegan como totales anónimos
//     (get_conteo_votos) y se devuelven como filas con usuario_id = null.
// Así los contadores y el ranking cuadran y nadie sabe quién votó qué.
export async function getVotosDelDia(fechaISO) {
  const [propios, conteos] = await Promise.all([
    supabase.from('votos').select('usuario_id, local_id, evento_id').eq('fecha', fechaISO),
    supabase.rpc('get_conteo_votos', { p_fecha: fechaISO }),
  ])
  if (propios.error) return { data: null, error: propios.error }
  if (conteos.error) return { data: null, error: conteos.error }

  const votos = [...(propios.data ?? [])]
  for (const grupo of conteos.data ?? []) {
    const eventoGrupo = grupo.evento_id ?? null
    const mios = votos.filter(
      (v) => v.usuario_id && v.local_id === grupo.local_id && (v.evento_id ?? null) === eventoGrupo
    ).length
    for (let i = 0; i < Number(grupo.total) - mios; i++) {
      votos.push({ usuario_id: null, local_id: grupo.local_id, evento_id: eventoGrupo })
    }
  }
  return { data: votos, error: null }
}

// Adónde va hoy una persona: solo si es uno mismo o un amigo aceptado
// (migración 0038). Para cualquier otra persona devuelve null.
export async function getDestinoUsuario(usuarioId, fechaISO) {
  const { data, error } = await supabase.rpc('get_destino_usuario', {
    p_usuario: usuarioId,
    p_fecha: fechaISO,
  })
  return { data: data?.[0] ?? null, error }
}

// A diferencia de getVotosDelDia (todos los votos del día, para ranking y
// contadores), esta consulta va filtrada por usuario_id en el propio
// where, así que la respuesta solo puede contener el voto del propio
// usuario, nunca el de nadie más — útil para saber "¿ya soy una de las
// personas contadas aquí?" sin revelar ninguna otra identidad.
export async function getMiVotoDelDia(usuarioId, fechaISO) {
  const { data, error } = await supabase
    .from('votos')
    .select('local_id, evento_id')
    .eq('usuario_id', usuarioId)
    .eq('fecha', fechaISO)
    .maybeSingle()
  return { data, error }
}

// Perfil público: solo trae campos no sensibles, vía la función de Supabase
// que los limita explícitamente (nunca email, nunca otros datos internos).
export async function getPerfilPublico(id) {
  const { data, error } = await supabase.rpc('get_perfil_publico', { perfil_id: id })
  return { data: data?.[0] ?? null, error }
}

export async function getPerfilesPublicos(ids) {
  if (!ids || ids.length === 0) return { data: [], error: null }
  const { data, error } = await supabase.rpc('get_perfiles_publicos', { perfil_ids: ids })
  return { data: data ?? [], error }
}

export async function getPersonasQueVanHoy({ localId = null, eventoId = null, fecha } = {}) {
  const params = { p_local_id: localId, p_evento_id: eventoId }
  if (fecha) params.p_fecha = fecha
  const { data, error } = await supabase.rpc('get_personas_que_van_hoy', params)
  return { data: data ?? [], error }
}

// --- Sistema de amistad (solicitudes_amistad) ---
// El sistema antiguo de seguir (seguirUsuario, dejarDeSeguirUsuario,
// compruebaSiSigo, contarSeguidores, contarSeguidos, getSeguidores,
// getSeguidos) se retiró de aquí al no tener ya ningún llamador en el
// frontend. La tabla "seguimientos" y sus RPC siguen existiendo en
// Supabase por compatibilidad histórica, sin tocar.

export async function enviarSolicitudAmistad(destinatarioId) {
  const { error } = await supabase.rpc('enviar_solicitud_amistad', { p_destinatario: destinatarioId })
  return { error }
}

export async function responderSolicitudAmistad(solicitudId, aceptar) {
  const { error } = await supabase.rpc('responder_solicitud_amistad', {
    p_solicitud_id: solicitudId,
    p_aceptar: aceptar,
  })
  return { error }
}

// Relación entre usuarioId y otroId, en cualquiera de las dos direcciones.
// Como mucho puede existir una fila para esa pareja (restricción única de
// solicitudes_amistad), así que "no hay relación" es un resultado válido
// (data: null), no un error.
export async function consultarRelacionAmistad(usuarioId, otroId) {
  const { data, error } = await supabase
    .from('solicitudes_amistad')
    .select('id, usuario_solicitante_id, usuario_receptor_id, estado')
    .or(
      `and(usuario_solicitante_id.eq.${usuarioId},usuario_receptor_id.eq.${otroId}),and(usuario_solicitante_id.eq.${otroId},usuario_receptor_id.eq.${usuarioId})`
    )
    .maybeSingle()
  return { data, error }
}

// Sirve tanto para cancelar una solicitud propia como para eliminar una
// amistad ya aceptada: la policy de RLS decide qué se permite según el
// estado de la fila y quién la llama.
export async function eliminarRelacionAmistad(solicitudId) {
  const { error } = await supabase.from('solicitudes_amistad').delete().eq('id', solicitudId)
  return { error }
}

export async function getAmigos(usuarioId) {
  const { data, error } = await supabase.rpc('get_amigos', { p_usuario_id: usuarioId })
  return { data: data ?? [], error }
}

// Solicitudes pendientes que ha recibido usuarioId, con el perfil público
// de cada solicitante ya incluido (una sola llamada a getPerfilesPublicos,
// sin N+1). Se apoya en la RLS ya existente de solicitudes_amistad (solo
// ves tus propias relaciones), sin necesitar ninguna función SQL nueva.
export async function getSolicitudesPendientesRecibidas(usuarioId) {
  const { data: solicitudes, error } = await supabase
    .from('solicitudes_amistad')
    .select('id, usuario_solicitante_id, creado_en')
    .eq('usuario_receptor_id', usuarioId)
    .eq('estado', 'pendiente')
    .order('creado_en', { ascending: false })

  if (error || !solicitudes || solicitudes.length === 0) {
    return { data: [], error }
  }

  const { data: perfiles } = await getPerfilesPublicos(solicitudes.map((s) => s.usuario_solicitante_id))
  const perfilesPorId = new Map((perfiles ?? []).map((p) => [p.id, p]))

  const combinadas = solicitudes.map((s) => ({
    solicitudId: s.id,
    creadoEn: s.creado_en,
    perfil: perfilesPorId.get(s.usuario_solicitante_id) ?? { id: s.usuario_solicitante_id },
  }))

  return { data: combinadas, error: null }
}

export async function buscarPerfilesPublicos(termino) {
  const limpio = termino.trim().replace(/^@/, '')
  if (limpio.length < 2) return { data: [], error: null }
  const { data, error } = await supabase.rpc('buscar_perfiles_publicos', { termino: limpio })
  return { data: data ?? [], error }
}

export async function getFeedSocialHoy(fecha) {
  const params = {}
  if (fecha) params.p_fecha = fecha
  const { data, error } = await supabase.rpc('get_feed_social_hoy', params)
  return { data: data ?? [], error }
}

export async function getNotificaciones() {
  const { data, error } = await supabase.rpc('get_notificaciones')
  return { data: data ?? [], error }
}

export async function getDondeVaLaGenteHoy(fecha) {
  const params = {}
  if (fecha) params.p_fecha = fecha
  const { data, error } = await supabase.rpc('get_donde_va_la_gente_hoy', params)
  return { data: data ?? [], error }
}

export async function getRecomendacionesSocialesHoy(fecha) {
  const params = {}
  if (fecha) params.p_fecha = fecha
  const { data, error } = await supabase.rpc('get_recomendaciones_sociales_hoy', params)
  return { data: data ?? [], error }
}

export async function getNumeroNotificacionesNoLeidas() {
  const { count, error } = await supabase
    .from('notificaciones')
    .select('*', { count: 'exact', head: true })
    .eq('leida', false)
  return { count: count ?? 0, error }
}

export async function marcarNotificacionLeida(id) {
  const { error } = await supabase.from('notificaciones').update({ leida: true }).eq('id', id)
  return { error }
}

export async function marcarTodasNotificacionesLeidas() {
  const { error } = await supabase.from('notificaciones').update({ leida: true }).eq('leida', false)
  return { error }
}

export async function getEventosDelDia(ciudadId, fechaISO) {
  const { data, error } = await supabase
    .from('eventos')
    .select('id, nombre, descripcion, hora_inicio, hora_fin, foto_url, locales!inner(id, nombre, ciudad_id)')
    .eq('fecha', fechaISO)
    .eq('activo', true)
    .eq('locales.ciudad_id', ciudadId)
    .order('hora_inicio', { ascending: true })
  return { data, error }
}

// Eventos futuros (activo = true, fecha >= fechaDesdeISO — normalmente la
// fecha nocturna actual), de cualquier local de la ciudad, ordenados por
// fecha y luego hora de inicio. Mismo patrón de join que getEventosDelDia
// (locales!inner + filtro por ciudad_id), así que trae el local en la
// misma consulta — sin ninguna llamada extra por evento.
export async function getEventosFuturos(ciudadId, fechaDesdeISO) {
  const { data, error } = await supabase
    .from('eventos')
    .select('id, nombre, descripcion, fecha, hora_inicio, hora_fin, foto_url, locales!inner(id, nombre, ciudad_id)')
    .eq('activo', true)
    .eq('locales.ciudad_id', ciudadId)
    .gte('fecha', fechaDesdeISO)
    .order('fecha', { ascending: true })
    .order('hora_inicio', { ascending: true })
  return { data, error }
}

// Un único voto activo por usuario y día: el upsert usa la restricción
// (usuario_id, fecha) ya definida en la base de datos, así que esta misma
// llamada sirve tanto para el primer voto del día como para cambiarlo.
export async function votarPorLocal({ usuarioId, localId, fecha, eventoId = null }) {
  const { error } = await supabase
    .from('votos')
    .upsert(
      { usuario_id: usuarioId, local_id: localId, fecha, evento_id: eventoId },
      { onConflict: 'usuario_id,fecha' }
    )
  return { error }
}

// Solo puede haber un voto por usuario y fecha (misma restricción que usa el
// upsert de arriba), así que borrar por usuario_id + fecha borra únicamente
// el voto de ESE día concreto, sin afectar a otras fechas. Se apoya en la
// política RLS "Borrar voto propio" ya existente (auth.uid() = usuario_id).
export async function eliminarVoto({ usuarioId, fecha }) {
  const { error } = await supabase.from('votos').delete().eq('usuario_id', usuarioId).eq('fecha', fecha)
  return { error }
}

// Carga el perfil del usuario autenticado. Si no existiera todavía (el alta
// normal ya lo crea vía trigger, esto es solo un respaldo), lo crea de forma
// segura: el upsert solo puede afectar a la fila cuyo id sea auth.uid(),
// según las políticas RLS de profiles.
export async function getOCrearPerfil(userId, email) {
  const { data, error } = await supabase
    .from('profiles')
    .upsert({ id: userId, email }, { onConflict: 'id' })
    .select('id, nombre, nombre_usuario, email, foto_url')
    .single()
  return { data, error }
}

export async function guardarPerfil(userId, cambios) {
  const { data, error } = await supabase
    .from('profiles')
    .update(cambios)
    .eq('id', userId)
    .select('id, nombre, nombre_usuario, email, foto_url')
    .single()
  return { data, error }
}

const BUCKET_AVATARES = 'avatares'
const TIPOS_PERMITIDOS = ['image/jpeg', 'image/png', 'image/webp']
const TAMANIO_MAXIMO = 5 * 1024 * 1024 // 5 MB

export function validarImagenAvatar(archivo) {
  if (!TIPOS_PERMITIDOS.includes(archivo.type)) {
    return 'Formato no permitido. Usa JPG, PNG o WEBP.'
  }
  if (archivo.size > TAMANIO_MAXIMO) {
    return 'La imagen no puede superar los 5 MB.'
  }
  return null
}

// Sube la foto de perfil a Storage y elimina cualquier foto anterior del
// usuario (aunque tuviera otra extensión) para no acumular archivos.
export async function subirAvatar(userId, archivo) {
  const extension = archivo.name.split('.').pop().toLowerCase()
  const ruta = `${userId}/avatar.${extension}`

  const { data: existentes } = await supabase.storage.from(BUCKET_AVATARES).list(userId)
  if (existentes && existentes.length > 0) {
    const rutasAntiguas = existentes.map((archivoExistente) => `${userId}/${archivoExistente.name}`)
    await supabase.storage.from(BUCKET_AVATARES).remove(rutasAntiguas)
  }

  const { error: errSubida } = await supabase.storage
    .from(BUCKET_AVATARES)
    .upload(ruta, archivo, { upsert: true, contentType: archivo.type })

  if (errSubida) return { url: null, error: errSubida }

  const { data } = supabase.storage.from(BUCKET_AVATARES).getPublicUrl(ruta)
  // Parámetro de caché: la ruta del archivo es siempre la misma, así que sin
  // esto el navegador podría seguir mostrando la imagen anterior en caché.
  const url = `${data.publicUrl}?v=${Date.now()}`
  return { url, error: null }
}

// ============================================================
// ADMIN — Panel de Administración V1.
// Todas las escrituras pasan por RPCs security definer que
// comprueban es_admin(auth.uid()) en el propio backend; el frontend
// nunca decide la autorización, solo la refleja.
// ============================================================

export async function getMiRol(usuarioId) {
  const { data, error } = await supabase.from('profiles').select('rol').eq('id', usuarioId).single()
  return { data, error }
}

// Lectura simple de todos los locales (activos e inactivos), para el
// panel. La tabla ya tiene lectura pública en RLS; esta función solo
// evita repetir el .eq('activo', true) que sí usa getLocalesPorCiudad
// para el listado público.
export async function getTodosLosLocalesAdmin() {
  const { data, error } = await supabase.from('locales').select('*').order('nombre')
  return { data, error }
}

export async function adminGuardarLocal(payload) {
  const { data, error } = await supabase.rpc('admin_guardar_local', payload)
  return { data, error }
}

// Música y horario por día (migración 0034). Se guarda con una función
// aparte para no tocar admin_guardar_local.
export async function adminGuardarFichaLocal({ localId, musica, horarioSemana }) {
  const { error } = await supabase.rpc('admin_guardar_ficha_local', {
    p_local_id: localId,
    p_musica: musica,
    p_horario_semana: horarioSemana,
  })
  return { error }
}

// Precios por local (migración 0035). Lectura pública; se guardan con una
// función de admin que sustituye la lista completa.
export async function getPreciosLocal(localId) {
  const { data, error } = await supabase
    .from('locales_precios')
    .select('id, nombre, precio')
    .eq('local_id', localId)
    .order('orden', { ascending: true })
  return { data: data ?? [], error }
}

export async function adminGuardarPreciosLocal({ localId, precios }) {
  const { error } = await supabase.rpc('admin_guardar_precios_local', {
    p_local_id: localId,
    p_precios: precios,
  })
  return { error }
}

// Insignia "Fundador" (migración 0036).
export async function getFundadores() {
  const { data, error } = await supabase.from('fundadores').select('usuario_id')
  return { data: data ?? [], error }
}

export async function adminCambiarFundador(usuarioId, esFundador) {
  const { error } = await supabase.rpc('admin_cambiar_fundador', {
    p_usuario: usuarioId,
    p_fundador: esFundador,
  })
  return { error }
}

export async function adminToggleLocalActivo(localId) {
  const { data, error } = await supabase.rpc('admin_toggle_local_activo', { p_local_id: localId })
  return { data, error }
}

export async function getTodosLosEventosAdmin() {
  const { data, error } = await supabase
    .from('eventos')
    .select('*, locales(id, nombre)')
    .order('fecha', { ascending: false })
  return { data, error }
}

export async function adminGuardarEvento(payload) {
  const { data, error } = await supabase.rpc('admin_guardar_evento', payload)
  return { data, error }
}

export async function adminToggleEventoActivo(eventoId) {
  const { data, error } = await supabase.rpc('admin_toggle_evento_activo', { p_evento_id: eventoId })
  return { data, error }
}

export async function adminListarUsuarios() {
  const { data, error } = await supabase.rpc('admin_listar_usuarios')
  return { data, error }
}

export async function adminMetricas() {
  const { data, error } = await supabase.rpc('admin_metricas')
  return { data, error }
}

// --- Aceptación legal (términos/privacidad) ---

// Lectura mínima: solo las 4 columnas necesarias para decidir si hay que
// mostrar el modal de aceptación pendiente. No trae el resto del perfil
// (para eso ya existe getOCrearPerfil, usado por Perfil.jsx).
export async function getAceptacionLegal(usuarioId) {
  const { data, error } = await supabase
    .from('profiles')
    .select('terminos_aceptados_en, privacidad_informada_en, version_terminos, version_privacidad')
    .eq('id', usuarioId)
    .single()
  return { data, error }
}

export async function guardarAceptacionLegal(versionTerminos, versionPrivacidad) {
  // Vía RPC segura (registrar_aceptacion_legal, migración 0028): el
  // usuario sale exclusivamente de auth.uid() dentro de la función, y los
  // timestamps se generan con now() en PostgreSQL — nunca se envía un id
  // ni una fecha desde aquí.
  const { error } = await supabase.rpc('registrar_aceptacion_legal', {
    p_version_terminos: versionTerminos,
    p_version_privacidad: versionPrivacidad,
  })
  return { error }
}

// --- Eliminación de cuenta ---

// Nunca borra nada directamente desde el cliente: invoca la Edge
// Function, que verifica la identidad a partir del JWT de la sesión
// actual (adjuntado automáticamente por el SDK) y usa la service role
// exclusivamente en el servidor para borrar auth.users — nunca aquí.
export async function eliminarCuenta() {
  const { data, error } = await supabase.functions.invoke('eliminar-cuenta')
  return { data, error }
}

// --- Feedback beta ---

// INSERT directo protegido solo por RLS (auth.uid() = usuario_id) — el
// mismo patrón ya usado por votarPorLocal. No hace falta ninguna RPC
// para crear: Postgres rechaza cualquier usuario_id que no coincida con
// la sesión real, sea lo que sea lo que se envíe desde aquí.
export async function enviarFeedback({ usuarioId, tipo, mensaje, rutaActual }) {
  const { error } = await supabase.from('feedback_beta').insert({
    usuario_id: usuarioId,
    tipo,
    mensaje,
    ruta_actual: rutaActual,
  })
  return { error }
}

export async function adminListarFeedback() {
  const { data, error } = await supabase.rpc('admin_listar_feedback')
  return { data, error }
}

export async function adminCambiarEstadoFeedback(id, estado) {
  const { error } = await supabase.rpc('admin_cambiar_estado_feedback', { p_id: id, p_estado: estado })
  return { error }
}

export async function adminListarReportes() {
  const { data, error } = await supabase.rpc('admin_listar_reportes')
  return { data, error }
}

export async function adminCambiarEstadoReporte(id, estado) {
  const { error } = await supabase.rpc('admin_cambiar_estado_reporte', { p_id: id, p_estado: estado })
  return { error }
}

// --- Bloquear y reportar usuarios (migración 0032) ---
// Todo pasa por funciones de Supabase: las tablas "bloqueos" y
// "reportes_usuario" no son accesibles directamente desde el frontend.

export async function bloquearUsuario(usuarioId) {
  const { error } = await supabase.rpc('bloquear_usuario', { p_usuario: usuarioId })
  return { error }
}

export async function desbloquearUsuario(usuarioId) {
  const { error } = await supabase.rpc('desbloquear_usuario', { p_usuario: usuarioId })
  return { error }
}

export async function reportarUsuario({ usuarioId, motivo, detalle }) {
  const { error } = await supabase.rpc('reportar_usuario', {
    p_usuario: usuarioId,
    p_motivo: motivo,
    p_detalle: detalle || null,
  })
  return { error }
}

export async function listarBloqueados() {
  const { data, error } = await supabase.rpc('listar_bloqueados')
  return { data: data ?? [], error }
}

// Pestaña "Beta" del admin (migración 0037).
export async function adminListarInvitaciones() {
  const { data, error } = await supabase.rpc('admin_listar_invitaciones')
  return { data: data ?? [], error }
}

export async function adminListarReferidos() {
  const { data, error } = await supabase.rpc('admin_listar_referidos')
  return { data: data ?? [], error }
}

export async function adminCrearInvitacion({ etiqueta, maxUsos }) {
  const { data, error } = await supabase.rpc('admin_crear_invitacion', {
    p_etiqueta: etiqueta,
    p_max_usos: maxUsos,
  })
  return { data, error }
}

export async function adminCambiarInvitacionActiva(id, activa) {
  const { error } = await supabase.rpc('admin_cambiar_invitacion_activa', { p_id: id, p_activa: activa })
  return { error }
}
