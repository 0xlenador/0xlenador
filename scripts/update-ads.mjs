import fs from "fs"
import path from "path"
import { fileURLToPath } from "url"

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

const DATA_DIR = path.resolve(__dirname, "../src/content/data")
const PUBLIC_DIR = path.resolve(__dirname, "../public")
const ADS_TSV_FILE = path.join(DATA_DIR, "0xL-ads.tsv")
const REF_TSV_FILE = path.join(DATA_DIR, "0xL-links-ref.tsv")
const OUTPUT_JSON_FILE = path.join(DATA_DIR, "ads.json")

/**
 * Normaliza encabezados y tokens quitando tildes y espacios extra.
 */
function normalizeText(value) {
  return (value || "")
    .toString()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
}

function normalizeToken(value) {
  return normalizeText(value)
    .replace(/[_\s]+/g, "-")
    .replace(/-+/g, "-")
}

function slugify(value) {
  return normalizeText(value)
    .replace(/\s+/g, "-")
    .replace(/[^\w-]+/g, "")
    .replace(/--+/g, "-")
}

function splitList(rawValue) {
  if (!rawValue) return []
  return rawValue
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean)
}

/**
 * Convierte fechas DD/MM/YYYY (Google Sheets ES) o YYYY-MM-DD a ISO YYYY-MM-DD.
 */
function parseSheetDate(rawDate) {
  const clean = (rawDate || "").trim()
  if (!clean) return null

  const dmyMatch = clean.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/)
  if (dmyMatch) {
    const [, day, month, year] = dmyMatch
    const iso = `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`
    return Number.isNaN(Date.parse(iso)) ? null : iso
  }

  const isoMatch = clean.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/)
  if (isoMatch) {
    const [, year, month, day] = isoMatch
    const iso = `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`
    return Number.isNaN(Date.parse(iso)) ? null : iso
  }

  console.warn(`⚠️ Fecha con formato no reconocido (${clean}). Se tratará como vacía.`)
  return null
}

function resolveAdImagePath(rawImage) {
  const clean = (rawImage || "").trim()
  if (!clean) return ""
  if (/^https?:\/\//i.test(clean)) return clean

  const publicRel = clean.startsWith("/") ? clean : `/img/ads/${clean}`
  const diskPath = path.join(PUBLIC_DIR, publicRel.replace(/^\//, ""))
  if (!fs.existsSync(diskPath)) {
    console.warn(`⚠️ Imagen de anuncio no encontrada en public: ${publicRel}`)
  }
  return publicRel
}

function parseIdioma(rawLang) {
  const tokens = splitList(rawLang).map(normalizeText)
  if (tokens.length === 0 || tokens.includes("ambos") || tokens.includes("all")) {
    return ["es", "en"]
  }
  const langs = []
  if (tokens.includes("es")) langs.push("es")
  if (tokens.includes("en")) langs.push("en")
  return langs.length > 0 ? langs : ["es", "en"]
}

function parseVisibilidad(rawVisibility) {
  const list = splitList(rawVisibility).map(normalizeToken).filter(Boolean)
  return list.length > 0 ? list : ["global"]
}

function parseRouteList(rawRoutes) {
  return splitList(rawRoutes).map((entry) => {
    const norm = normalizeText(entry)
    if (norm === "all") return "all"
    const clean = entry.trim()
    if (clean === "/") return "/"
    const withLeading = clean.startsWith("/") ? clean : `/${clean}`
    return withLeading.endsWith("/") ? withLeading : `${withLeading}/`
  })
}

function findHeaderIndex(headers, candidates) {
  for (const candidate of candidates) {
    const idx = headers.indexOf(normalizeText(candidate))
    if (idx !== -1) return idx
  }
  return -1
}

function parseAdsTsv() {
  if (!fs.existsSync(ADS_TSV_FILE)) {
    console.warn("⚠️ No se encontró 0xL-ads.tsv. Se generará lista vacía de ads.")
    return []
  }

  const content = fs.readFileSync(ADS_TSV_FILE, "utf-8")
  const lines = content.split(/\r?\n/).filter((line) => line.trim().length > 0)
  if (lines.length < 2) return []

  const headers = lines[0].split("\t").map(normalizeText)

  const col = {
    id: findHeaderIndex(headers, ["#", "id"]),
    nombre: findHeaderIndex(headers, ["nombre", "name"]),
    simple: findHeaderIndex(headers, ["simple", "corto", "nombre simple"]),
    clase: findHeaderIndex(headers, ["clase", "tipo"]),
    sponsor: findHeaderIndex(headers, ["sponsor", "patrocinador"]),
    inicio: findHeaderIndex(headers, ["inicio", "start"]),
    final: findHeaderIndex(headers, ["final", "fin", "end"]),
    visibilidad: findHeaderIndex(headers, ["visibilidad", "pais", "region"]),
    link: findHeaderIndex(headers, ["link", "enlace", "url"]),
    estado: findHeaderIndex(headers, ["estado", "status"]),
    idioma: findHeaderIndex(headers, ["idioma", "lang"]),
    imagen: findHeaderIndex(headers, ["imagen", "image", "logo"]),
    ubicacion: findHeaderIndex(headers, ["ubicacion", "ruta", "rutas"]),
    ecosistema: findHeaderIndex(headers, ["ecosistema", "ecosistemas"]),
    tags: findHeaderIndex(headers, ["tags", "etiquetas"]),
    excluir: findHeaderIndex(headers, ["excluir", "exclude"]),
    textoEs: findHeaderIndex(headers, ["texto es", "texto_es", "texto"]),
    textoEn: findHeaderIndex(headers, ["texto en", "text en", "texto_en"]),
  }

  if (col.nombre === -1 || col.link === -1) {
    throw new Error("0xL-ads.tsv debe tener al menos las columnas 'Nombre' y 'Link'.")
  }

  const ads = []
  for (let i = 1; i < lines.length; i++) {
    const cols = lines[i].split("\t")
    const get = (idx) => (idx !== -1 ? (cols[idx] || "").trim() : "")

    const nombre = get(col.nombre)
    const link = get(col.link)
    if (!nombre || !link) continue

    const rawId = get(col.id)
    const id = rawId ? `ad-${slugify(rawId)}-${slugify(nombre)}` : `ad-${slugify(nombre)}`

    ads.push({
      id,
      nombre,
      simple: get(col.simple),
      clase: normalizeText(get(col.clase)) || "afiliado",
      sponsor: get(col.sponsor),
      inicio: parseSheetDate(get(col.inicio)),
      final: parseSheetDate(get(col.final)),
      visibilidad: parseVisibilidad(get(col.visibilidad)),
      link,
      estado: normalizeText(get(col.estado)) || "pausado",
      idioma: parseIdioma(get(col.idioma)),
      imagen: resolveAdImagePath(get(col.imagen)),
      ubicacion: parseRouteList(get(col.ubicacion)),
      ecosistema: splitList(get(col.ecosistema)).map(normalizeToken),
      tags: splitList(get(col.tags)).map(normalizeToken),
      excluir: splitList(get(col.excluir)).map((entry) => {
        const trimmed = entry.trim()
        if (trimmed.includes("/")) {
          return parseRouteList(trimmed)[0]
        }
        return normalizeToken(trimmed)
      }),
      textoEs: get(col.textoEs),
      textoEn: get(col.textoEn),
    })
  }

  return ads
}

function parseFallbackAffiliates() {
  if (!fs.existsSync(REF_TSV_FILE)) {
    console.warn("⚠️ No se encontró 0xL-links-ref.tsv. No habrá fallbacks.")
    return []
  }

  const content = fs.readFileSync(REF_TSV_FILE, "utf-8")
  const lines = content.split(/\r?\n/).filter((line) => line.trim().length > 0)
  if (lines.length < 2) return []

  const headers = lines[0].split("\t").map(normalizeText)
  const col = {
    nombre: findHeaderIndex(headers, ["nombre"]),
    simple: findHeaderIndex(headers, ["simple"]),
    categoria: findHeaderIndex(headers, ["categoria"]),
    tags: findHeaderIndex(headers, ["tags"]),
    texto: findHeaderIndex(headers, ["frase / texto", "frase", "texto"]),
    enlace: findHeaderIndex(headers, ["enlace", "link"]),
  }

  if (col.nombre === -1 || col.enlace === -1) return []

  const affiliates = []
  for (let i = 1; i < lines.length; i++) {
    const cols = lines[i].split("\t")
    const get = (idx) => (idx !== -1 ? (cols[idx] || "").trim() : "")

    const nombre = get(col.nombre)
    const link = get(col.enlace)
    if (!nombre || !link) continue

    const id = slugify(nombre)
    const logoPath = `/img/cripto/${id}.webp`
    const hasLogo = fs.existsSync(path.join(PUBLIC_DIR, logoPath.replace(/^\//, "")))

    const rawText = get(col.texto).replace(/:$/, "").trim()

    affiliates.push({
      id,
      nombre: nombre.replace(/\b\w/g, (c) => c.toUpperCase()),
      simple: get(col.simple),
      categoria: normalizeToken(get(col.categoria)),
      tags: splitList(get(col.tags)).map(normalizeToken),
      textoEs: rawText,
      link,
      imagen: hasLogo ? logoPath : "",
    })
  }

  return affiliates
}

function main() {
  const ads = parseAdsTsv()
  const fallbackAffiliates = parseFallbackAffiliates()

  const payload = {
    generatedAt: new Date().toISOString(),
    ads,
    fallbackAffiliates,
  }

  fs.writeFileSync(OUTPUT_JSON_FILE, JSON.stringify(payload, null, 2) + "\n")
  console.log(
    `✅ ads.json generado: ${ads.length} anuncios de 0xL-ads.tsv y ${fallbackAffiliates.length} afiliados fallback de 0xL-links-ref.tsv.`,
  )
}

main()
