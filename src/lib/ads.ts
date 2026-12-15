import rawAdsData from "../content/data/ads.json"
import { adsDataSchema, type AdFallbackItem, type AdItem, type AdsData } from "./schemas"
import { normalizeEcosystemPath } from "../data/ecosystem"
import type { Lang } from "../i18n/ui"
import {
  isAdDateActive,
  matchesCountryVisibility,
  normalizeAdToken,
  type ResolvedTickerAd,
} from "./adsClient"

export type { ResolvedTickerAd }
export { isAdDateActive, matchesCountryVisibility, normalizeAdToken }

export const adsData: AdsData = adsDataSchema.parse(rawAdsData)

function isExcludedPage(
  excluir: string[],
  pageEcosystems: Set<string>,
  pageTags: Set<string>,
  routeCandidates: Set<string>,
): boolean {
  if (excluir.length === 0) return false
  return excluir.some((rawRule) => {
    if (rawRule.includes("/")) {
      return routeCandidates.has(normalizeEcosystemPath(rawRule))
    }
    const token = normalizeAdToken(rawRule)
    return pageEcosystems.has(token) || pageTags.has(token)
  })
}

function scoreAndMatchAd(
  ad: AdItem,
  lang: Lang,
  pageEcosystems: Set<string>,
  pageTags: Set<string>,
  routeCandidates: Set<string>,
): number | null {
  if (ad.estado !== "activo") return null
  if (!ad.idioma.includes(lang)) return null
  if (isExcludedPage(ad.excluir, pageEcosystems, pageTags, routeCandidates)) return null

  const hasUbicacion = ad.ubicacion.length > 0
  const hasEcosistema = ad.ecosistema.length > 0
  const hasTags = ad.tags.length > 0

  if (!hasUbicacion && !hasEcosistema && !hasTags) return null

  let score = 0

  if (hasUbicacion) {
    const isAll = ad.ubicacion.includes("all")
    const isExactRoute = ad.ubicacion.some(
      (r) => r !== "all" && routeCandidates.has(normalizeEcosystemPath(r)),
    )
    if (!isAll && !isExactRoute) return null
    score += isExactRoute ? 200 : 10
  }

  if (hasEcosistema) {
    const ecoMatch = ad.ecosistema.some(
      (eco) => eco === "all" || pageEcosystems.has(normalizeAdToken(eco)),
    )
    if (!ecoMatch) return null
    score += ad.ecosistema.includes("all") ? 5 : 100
  }

  if (hasTags) {
    const matchedTagCount = ad.tags.filter((t) => pageTags.has(normalizeAdToken(t))).length
    if (matchedTagCount === 0) return null
    score += matchedTagCount * 50
  }

  if (ad.clase === "directo") score += 1000
  else if (ad.clase === "destacado") score += 400

  return score
}

function scoreFallbackAffiliate(
  fb: AdFallbackItem,
  pageEcosystems: Set<string>,
  pageTags: Set<string>,
): number {
  let score = 1

  if (pageEcosystems.has("sunflowerland")) {
    if (fb.id === "sunflowerland") score += 200
    else if (fb.categoria === "gaming") score += 50
  }
  if (pageEcosystems.has("yakkamon")) {
    if (fb.id === "yakkamon") score += 200
    else if (fb.categoria === "gaming") score += 50
  }

  if (
    pageEcosystems.has("finanzas") ||
    pageTags.has("stocks") ||
    pageTags.has("inversiones") ||
    pageTags.has("s&p-500") ||
    pageTags.has("berkshire-hathaway")
  ) {
    if (fb.categoria === "broker" || fb.categoria === "charts") score += 120
  }

  if (pageTags.has("perps") || pageTags.has("hyperliquid") || pageTags.has("trading")) {
    if (fb.categoria === "perps") score += 110
    if (fb.id === "hyperliquid" && pageTags.has("hyperliquid")) score += 80
  }

  if (pageTags.has("predicciones") || pageTags.has("polymarket")) {
    if (fb.id === "polymarket") score += 150
  }

  if (pageTags.has("soneium")) {
    if (fb.id === "startale") score += 150
  }

  if (
    pageEcosystems.has("bitcoin") ||
    pageTags.has("bitcoin") ||
    pageTags.has("mineria-pow") ||
    pageTags.has("ethereum") ||
    pageTags.has("layer-1")
  ) {
    if (fb.categoria === "wallet" || fb.categoria === "cex") score += 90
  }

  if (pageTags.has("defi") || pageTags.has("amm") || pageTags.has("airdrops")) {
    if (fb.tags.includes("defi") || fb.categoria === "swap" || fb.categoria === "bridge") {
      score += 75
    }
  }

  if (pageTags.has("wallets") && fb.categoria === "wallet") {
    score += 120
  }

  // Evitar mostrar juegos en páginas puramente financieras TradFi
  if (
    (pageEcosystems.has("finanzas") || pageTags.has("stocks")) &&
    !pageEcosystems.has("sunflowerland") &&
    !pageEcosystems.has("yakkamon") &&
    fb.categoria === "gaming"
  ) {
    score -= 100
  }

  return score
}

function toResolvedAd(ad: AdItem, lang: Lang): ResolvedTickerAd {
  const displayName = ad.simple.trim() || ad.nombre
  const rawTooltip = lang === "en" ? ad.textoEn.trim() : ad.textoEs.trim()
  return {
    id: ad.id,
    displayName,
    tooltip: rawTooltip || ad.nombre,
    link: ad.link,
    imagen: ad.imagen,
    clase: ad.clase,
    visibilidad: ad.visibilidad,
    inicio: ad.inicio,
    final: ad.final,
    isFallback: false,
  }
}

function toResolvedFallback(fb: AdFallbackItem, lang: Lang): ResolvedTickerAd {
  const displayName = fb.simple.trim() || fb.nombre
  const tooltip = lang === "en" ? fb.nombre : fb.textoEs.trim() || fb.nombre
  return {
    id: `ref-${fb.id}`,
    displayName,
    tooltip,
    link: fb.link,
    imagen: fb.imagen,
    clase: "afiliado",
    visibilidad: ["global"],
    inicio: null,
    final: null,
    isFallback: true,
  }
}

export interface ResolvePageAdsParams {
  pathname: string
  esPath?: string
  lang: Lang
  ecosystems: string[]
  tags: string[]
}

/**
 * Resuelve en build-time la lista ordenada de anuncios candidatos y afiliados fallback
 * aplicables a una ruta concreta, para que el cliente elija según fecha y país sin trackers.
 */
export function resolveAdsForPage({
  pathname,
  esPath,
  lang,
  ecosystems,
  tags,
}: ResolvePageAdsParams): {
  primaryAds: ResolvedTickerAd[]
  fallbackAds: ResolvedTickerAd[]
} {
  const routeCandidates = new Set<string>([normalizeEcosystemPath(pathname)])
  if (esPath) routeCandidates.add(normalizeEcosystemPath(esPath))

  const pageEcosystems = new Set(ecosystems.map(normalizeAdToken))
  const pageTags = new Set(tags.map(normalizeAdToken))

  const primaryAds = adsData.ads
    .map((ad, index) => ({
      ad,
      index,
      score: scoreAndMatchAd(ad, lang, pageEcosystems, pageTags, routeCandidates),
    }))
    .filter((entry): entry is { ad: AdItem; index: number; score: number } => entry.score !== null)
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .map((entry) => toResolvedAd(entry.ad, lang))

  const scoredFallbacks = adsData.fallbackAffiliates
    .map((fb) => ({
      fb,
      score: scoreFallbackAffiliate(fb, pageEcosystems, pageTags),
    }))
    .sort((a, b) => b.score - a.score)

  const maxScore = scoredFallbacks[0]?.score ?? 0
  const topFallbacks = scoredFallbacks
    .filter((entry) => entry.score >= Math.max(1, maxScore - 30))
    .slice(0, 6)
    .map((entry) => toResolvedFallback(entry.fb, lang))

  return {
    primaryAds,
    fallbackAds: topFallbacks,
  }
}
