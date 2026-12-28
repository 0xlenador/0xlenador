// ============================================================================
// src/lib/raffle/engine.ts
// Lógica abierta y auditable de la Ruleta de Sorteos de 0x Leñador.
//
// ¿Cómo garantiza un sorteo justo?
// - Cada entrada en la lista ocupa exactamente el mismo ángulo (360° / N).
// - Sin hash: el ganador se elige con crypto.getRandomValues (muestreo por
//   rechazo), asegurando probabilidad exacta 1 / N sin sesgos.
// - Con hash de bloque Ronin (opcional):
//     Ronda 1: BigInt(hash) % N
//     Ronda k (k >= 2): BigInt("0x" + SHA-256(hash + ":" + k)) % N
//   Así cualquiera puede cargar la misma lista y el mismo hash y reproducir
//   exactamente los mismos ganadores en el mismo orden.
// ============================================================================

export const GITHUB_ENGINE_URL =
  "https://github.com/0xlenador/0xlenador/blob/main/src/lib/raffle/engine.ts"

/**
 * Convierte el texto del cuadro de entradas (una por línea) en una lista limpia,
 * manteniendo exactamente el mismo orden visible en pantalla.
 */
export function parseEntries(rawText: string): string[] {
  return rawText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
}

/**
 * Elimina duplicados sin distinguir mayúsculas/minúsculas,
 * conservando la primera aparición de cada nombre.
 */
export function deduplicateEntries(entries: string[]): { unique: string[]; removed: number } {
  const seen = new Set<string>()
  const unique: string[] = []

  for (const entry of entries) {
    const key = entry.toLowerCase()
    if (!seen.has(key)) {
      seen.add(key)
      unique.push(entry)
    }
  }

  return { unique, removed: entries.length - unique.length }
}

/**
 * Ordena los nombres de la A a la Z sin distinguir mayúsculas/minúsculas.
 */
export function sortEntriesAZ(entries: string[]): string[] {
  return [...entries].sort((a, b) => a.localeCompare(b, undefined, { sensitivity: "base" }))
}

/**
 * Devuelve un entero aleatorio uniforme en [0, maxExclusive) sin sesgo de módulo.
 */
export function cryptoRandomInt(maxExclusive: number): number {
  if (maxExclusive <= 1) return 0
  const maxUint32 = 0x100000000
  const limit = Math.floor(maxUint32 / maxExclusive) * maxExclusive
  const buffer = new Uint32Array(1)

  let value = 0
  do {
    globalThis.crypto.getRandomValues(buffer)
    value = buffer[0]
  } while (value >= limit)

  return value % maxExclusive
}

/**
 * Devuelve un número aleatorio uniforme en [0, 1).
 */
export function cryptoRandomFloat(): number {
  const buffer = new Uint32Array(1)
  globalThis.crypto.getRandomValues(buffer)
  return buffer[0] / 0x100000000
}

/**
 * Baraja la lista de forma imparcial con el algoritmo Fisher-Yates.
 */
export function shuffleEntries(entries: string[]): string[] {
  const result = [...entries]
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = cryptoRandomInt(i + 1)
    const temp = result[i]
    result[i] = result[j]
    result[j] = temp
  }
  return result
}

/**
 * Valida y normaliza un hash hexadecimal (con o sin prefijo 0x).
 * Acepta hashes de bloque Ronin (64 hex chars) o cualquier hex >= 8 chars.
 * Devuelve null si está vacío o no es válido.
 */
export function normalizeHashHex(raw: string): string | null {
  const cleaned = raw.trim().toLowerCase()
  if (!cleaned) return null
  const withoutPrefix = cleaned.startsWith("0x") ? cleaned.slice(2) : cleaned
  if (!/^[0-9a-f]{8,}$/.test(withoutPrefix)) return null
  return `0x${withoutPrefix}`
}

/**
 * Calcula SHA-256 en hexadecimal minúsculas usando Web Crypto API.
 */
export async function sha256Hex(message: string): Promise<string> {
  const bytes = new TextEncoder().encode(message)
  const digest = await globalThis.crypto.subtle.digest("SHA-256", bytes)
  const view = new Uint8Array(digest)
  let hex = ""
  for (let i = 0; i < view.length; i += 1) {
    hex += view[i].toString(16).padStart(2, "0")
  }
  return hex
}

/**
 * Elige de forma determinista el índice ganador para un hash y ronda dada.
 * - Ronda 1: BigInt(hash) % count (verificable con una división simple).
 * - Ronda 2+: BigInt("0x" + SHA-256(`${hash}:${round}`)) % count.
 */
export async function pickWinnerByHash(
  hashHex: string,
  round: number,
  count: number,
): Promise<number> {
  if (count <= 1) return 0
  const normalized = normalizeHashHex(hashHex)
  if (!normalized) {
    throw new Error("Invalid hex hash")
  }
  const safeRound = Math.max(1, Math.floor(round))
  const valueHex =
    safeRound === 1 ? normalized : `0x${await sha256Hex(`${normalized}:${safeRound}`)}`
  return Number(BigInt(valueHex) % BigInt(count))
}
