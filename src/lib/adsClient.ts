export interface ResolvedTickerAd {
  id: string
  displayName: string
  tooltip: string
  link: string
  imagen: string
  clase: string
  visibilidad: string[]
  inicio: string | null
  final: string | null
  isFallback: boolean
}

export function normalizeAdToken(value: string): string {
  return (value || "")
    .toString()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .replace(/[_\s]+/g, "-")
    .replace(/-+/g, "-")
}

const REGION_COUNTRIES: Record<string, string[]> = {
  colombia: ["CO"],
  co: ["CO"],
  latam: [
    "AR",
    "BO",
    "BR",
    "CL",
    "CO",
    "CR",
    "CU",
    "DO",
    "EC",
    "SV",
    "GT",
    "HN",
    "MX",
    "NI",
    "PA",
    "PY",
    "PE",
    "PR",
    "UY",
    "VE",
  ],
  usa: ["US"],
  us: ["US"],
  eeuu: ["US"],
  europa: [
    "ES",
    "PT",
    "FR",
    "DE",
    "IT",
    "GB",
    "UK",
    "NL",
    "BE",
    "CH",
    "AT",
    "SE",
    "NO",
    "DK",
    "FI",
    "PL",
    "IE",
    "GR",
    "CZ",
    "RO",
    "HU",
  ],
  europe: [
    "ES",
    "PT",
    "FR",
    "DE",
    "IT",
    "GB",
    "UK",
    "NL",
    "BE",
    "CH",
    "AT",
    "SE",
    "NO",
    "DK",
    "FI",
    "PL",
    "IE",
    "GR",
    "CZ",
    "RO",
    "HU",
  ],
  asia: [
    "JP",
    "KR",
    "CN",
    "SG",
    "IN",
    "ID",
    "PH",
    "TH",
    "VN",
    "MY",
    "TW",
    "HK",
    "AE",
    "SA",
    "TR",
    "IL",
  ],
  australia: ["AU", "NZ"],
  au: ["AU", "NZ"],
  africa: ["ZA", "NG", "KE", "EG", "MA", "GH", "TN", "DZ"],
  // Alias de nombres completos de países comunes para columnas en español/inglés
  mexico: ["MX"],
  argentina: ["AR"],
  espana: ["ES"],
  spain: ["ES"],
  chile: ["CL"],
  peru: ["PE"],
  ecuador: ["EC"],
  venezuela: ["VE"],
  uruguay: ["UY"],
  paraguay: ["PY"],
  bolivia: ["BO"],
  panama: ["PA"],
  "costa-rica": ["CR"],
  "republica-dominicana": ["DO"],
  guatemala: ["GT"],
  "el-salvador": ["SV"],
  honduras: ["HN"],
  nicaragua: ["NI"],
  brasil: ["BR"],
  brazil: ["BR"],
  canada: ["CA"],
  "reino-unido": ["GB"],
  "united-kingdom": ["GB"],
  uk: ["GB"],
  alemania: ["DE"],
  germany: ["DE"],
  francia: ["FR"],
  france: ["FR"],
  italia: ["IT"],
  italy: ["IT"],
  portugal: ["PT"],
  "estados-unidos": ["US"],
  "united-states": ["US"],
}

/**
 * Verifica si un anuncio está dentro de su rango de fechas [inicio, final].
 * Si inicio o final son null, ese extremo queda abierto.
 */
export function isAdDateActive(
  ad: Pick<ResolvedTickerAd, "inicio" | "final">,
  todayIso: string,
): boolean {
  if (ad.inicio && todayIso < ad.inicio) return false
  if (ad.final && todayIso > ad.final) return false
  return true
}

/**
 * Evalúa si el código de país (ISO-3166 alpha-2) coincide con la visibilidad del anuncio.
 */
export function matchesCountryVisibility(visibilidad: string[], countryCode: string): boolean {
  const list = visibilidad.length > 0 ? visibilidad : ["global"]
  if (list.includes("global")) return true

  const upperCountry = (countryCode || "").trim().toUpperCase()
  if (!upperCountry || upperCountry === "XX" || upperCountry === "GLOBAL") {
    return false
  }

  return list.some((entry) => {
    const token = normalizeAdToken(entry)
    if (token === "global") return true
    if (token.toUpperCase() === upperCountry) return true
    const regionList = REGION_COUNTRIES[token]
    return Boolean(regionList && regionList.includes(upperCountry))
  })
}

const TIMEZONE_TO_COUNTRY: Record<string, string> = {
  "America/Bogota": "CO",
  "America/Mexico_City": "MX",
  "America/Monterrey": "MX",
  "America/Tijuana": "MX",
  "America/Cancun": "MX",
  "America/Merida": "MX",
  "America/Chihuahua": "MX",
  "America/Argentina/Buenos_Aires": "AR",
  "America/Buenos_Aires": "AR",
  "America/Santiago": "CL",
  "America/Lima": "PE",
  "America/Guayaquil": "EC",
  "America/Caracas": "VE",
  "America/Montevideo": "UY",
  "America/La_Paz": "BO",
  "America/Asuncion": "PY",
  "America/Panama": "PA",
  "America/Costa_Rica": "CR",
  "America/Santo_Domingo": "DO",
  "America/Guatemala": "GT",
  "America/El_Salvador": "SV",
  "America/Tegucigalpa": "HN",
  "America/Managua": "NI",
  "Europe/Madrid": "ES",
  "Atlantic/Canary": "ES",
  "America/New_York": "US",
  "America/Chicago": "US",
  "America/Denver": "US",
  "America/Los_Angeles": "US",
  "America/Phoenix": "US",
  "America/Anchorage": "US",
  "Pacific/Honolulu": "US",
  "Australia/Sydney": "AU",
  "Australia/Melbourne": "AU",
}

/**
 * Fecha local del navegador en formato ISO YYYY-MM-DD.
 */
export function getLocalTodayIso(now = new Date()): string {
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, "0")
  const day = String(now.getDate()).padStart(2, "0")
  return `${year}-${month}-${day}`
}

/**
 * Fallback local cuando /api/geo no está disponible (ej. desarrollo local sin Cloudflare Worker):
 * infiere país aproximado desde zona horaria e idioma del navegador sin cookies ni red.
 */
export function inferCountryFromBrowser(): string {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone
    if (tz && TIMEZONE_TO_COUNTRY[tz]) {
      return TIMEZONE_TO_COUNTRY[tz]
    }
  } catch {
    /* ignore */
  }

  try {
    const langs = navigator.languages?.length ? navigator.languages : [navigator.language]
    for (const locale of langs) {
      const match = (locale || "").match(/[-_]([A-Za-z]{2})$/)
      if (match) return match[1].toUpperCase()
    }
  } catch {
    /* ignore */
  }

  return "XX"
}
