// Insignia "Fundador" (migración 0036).
// La lista de fundadores es pequeña (los testers de la prueba), así que se
// pide UNA vez y se guarda en memoria para toda la app; todas las estrellas
// leen de esa misma copia. Tras dar o quitar una insignia desde el admin se
// llama a refrescarFundadores() y se actualizan todas a la vez.
import { useEffect, useState } from 'react'
import { getFundadores } from './api'

let promesa = null
let conjunto = new Set()
const oyentes = new Set()

function cargar(forzar = false) {
  if (!promesa || forzar) {
    promesa = getFundadores().then(({ data, error }) => {
      if (error) {
        promesa = null // se reintenta la próxima vez
        return conjunto
      }
      conjunto = new Set(data.map((f) => f.usuario_id))
      oyentes.forEach((avisar) => avisar())
      return conjunto
    })
  }
  return promesa
}

export async function refrescarFundadores() {
  await cargar(true)
}

export function useEsFundador(usuarioId) {
  const [, setVersion] = useState(0)

  useEffect(() => {
    const avisar = () => setVersion((v) => v + 1)
    oyentes.add(avisar)
    cargar()
    return () => {
      oyentes.delete(avisar)
    }
  }, [])

  return Boolean(usuarioId) && conjunto.has(usuarioId)
}
