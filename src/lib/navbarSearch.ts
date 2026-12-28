export type SearchScope =
  | "all"
  | "herramientas"
  | "sfl"
  | "games"
  | "activos"
  | "guias"
  | "blog"
  | "directorio"

export interface SearchSubResult {
  title: string
  url: string
  excerpt: string
}

export interface SearchIndexItem {
  id: string
  name: string
  h1?: string
  description: string
  url: string
  category: string
  categoryLabel: string
  ecosystem?: string
  ecosystemLabel?: string
  tags?: string[]
  altName?: string
  altH1?: string
  altTags?: string[]
  icon?: string
  iconName?: string
  featured?: boolean
}

export interface SearchResultItem extends SearchIndexItem {
  score?: number
  isHtmlDescription?: boolean
  matchedAlias?: string
  subResults?: SearchSubResult[]
}

export interface SearchGroup {
  id: string
  iconName: string
  title: string
  items: SearchResultItem[]
  canClear?: boolean
  isTopMatch?: boolean
}

export interface StoredRecentSearch {
  id: string
  name: string
  url: string
  description: string
  category: string
  categoryLabel: string
  icon?: string
  iconName?: string
  lang?: string
}

export interface SearchUiStrings {
  recentSearches: string
  clearHistory: string
  exploreTitle: string
  topMatch: string
  groupGames: string
  groupSfl: string
  groupTools: string
  groupOps: string
  groupAssets: string
  groupDirectory: string
  groupBlog: string
  groupGeneral: string
  noResults: string
  kbdHint: string
  kbdHintMac: string
  visit: string
  itemsLabel: string
  noResultsTip: string
  pageFallback: string
  loading: string
  resultsCount: string
}

export interface PagefindSubResultRaw {
  title?: string
  url?: string
  excerpt?: string
}

export interface PagefindRawItem {
  url: string
  excerpt?: string
  meta?: {
    title?: string
    description?: string
    image?: string
  }
  sub_results?: PagefindSubResultRaw[]
}

const MAX_RECENT_SEARCHES = 5
const MAX_HYBRID_RESULTS = 28

const HTML_ESCAPE_MAP: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
}

export function escapeHtml(value: string): string {
  return (value || "").replace(/[&<>"']/g, (char) => HTML_ESCAPE_MAP[char] ?? char)
}

export function sanitizeUrl(rawUrl: string, fallback = "/"): string {
  const trimmed = (rawUrl || "").trim()
  if (!trimmed) return fallback
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) {
    return trimmed
  }
  try {
    const parsed = new URL(trimmed)
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.href
    }
  } catch {
    return fallback
  }
  return fallback
}

export function sanitizeImageSrc(rawSrc?: string): string | undefined {
  const trimmed = (rawSrc || "").trim()
  if (!trimmed) return undefined
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) {
    return trimmed
  }
  try {
    const parsed = new URL(trimmed)
    if (parsed.protocol === "https:") {
      return parsed.href
    }
  } catch {
    return undefined
  }
  return undefined
}

/**
 * Escapa todo HTML del fragmento de Pagefind preservando únicamente etiquetas <mark>...</mark>.
 */
export function sanitizePagefindExcerpt(rawExcerpt: string): string {
  if (!rawExcerpt) return ""
  const markOpen = "\u0000MARK_OPEN\u0000"
  const markClose = "\u0000MARK_CLOSE\u0000"
  const tokenized = rawExcerpt.replace(/<mark\b[^>]*>/gi, markOpen).replace(/<\/mark>/gi, markClose)
  return escapeHtml(tokenized).split(markOpen).join("<mark>").split(markClose).join("</mark>")
}

export function normalizeSearchText(text: string): string {
  return (text || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
}

export function normalizeUrlPath(rawUrl: string): string {
  const clean = sanitizeUrl(rawUrl, "")
  if (!clean) return ""
  try {
    const parsed = clean.startsWith("http")
      ? new URL(clean)
      : new URL(clean, "https://0xlenador.xyz")
    const path = parsed.pathname.toLowerCase()
    return path.length > 1 && path.endsWith("/") ? path.slice(0, -1) : path
  } catch {
    return clean.split(/[?#]/)[0].toLowerCase()
  }
}

export function inferLangFromUrl(url: string): "es" | "en" {
  const path = normalizeUrlPath(url)
  return path === "/en" || path.startsWith("/en/") ? "en" : "es"
}

function splitWords(normalized: string): string[] {
  return normalized.split(/[^a-z0-9]+/).filter(Boolean)
}

function hasWholeWord(normalizedText: string, token: string): boolean {
  if (!normalizedText || !token) return false
  return splitWords(normalizedText).includes(token)
}

/**
 * Distancia Damerau-Levenshtein acotada para tolerar errores tipográficos sin penalizar rendimiento.
 */
export function boundedEditDistance(a: string, b: string, maxDist: number): number {
  if (a === b) return 0
  const lenA = a.length
  const lenB = b.length
  if (Math.abs(lenA - lenB) > maxDist) return maxDist + 1

  const dp: number[][] = Array.from({ length: lenA + 1 }, () => new Array(lenB + 1).fill(0))
  for (let i = 0; i <= lenA; i++) dp[i][0] = i
  for (let j = 0; j <= lenB; j++) dp[0][j] = j

  for (let i = 1; i <= lenA; i++) {
    let rowMin = maxDist + 1
    for (let j = 1; j <= lenB; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1
      let val = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost)
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        val = Math.min(val, dp[i - 2][j - 2] + cost)
      }
      dp[i][j] = val
      if (val < rowMin) rowMin = val
    }
    if (rowMin > maxDist) return maxDist + 1
  }

  return dp[lenA][lenB]
}

function bestWordFuzzyDistance(text: string, token: string, maxDist: number): number | null {
  const words = splitWords(text)
  let best: number | null = null
  for (const word of words) {
    if (word.length < 3) continue
    const d = boundedEditDistance(word, token, maxDist)
    if (d <= maxDist && (best === null || d < best)) {
      best = d
      if (best === 1) return 1
    }
  }
  return best
}

/**
 * Resalta términos coincidentes en texto plano escapando HTML y respetando tildes.
 */
export function highlightSearchMatches(text: string, query: string): string {
  const raw = text || ""
  if (!raw) return ""
  const tokens = Array.from(
    new Set(
      normalizeSearchText(query)
        .split(/\s+/)
        .filter((t) => t.length >= 2),
    ),
  )
  if (tokens.length === 0) return escapeHtml(raw)

  let normStr = ""
  const charToOrigStart: number[] = []
  const charToOrigEnd: number[] = []

  for (let i = 0; i < raw.length; i++) {
    const clean = raw[i]
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
    for (let k = 0; k < clean.length; k++) {
      normStr += clean[k]
      charToOrigStart.push(i)
      charToOrigEnd.push(i + 1)
    }
  }

  const ranges: Array<[number, number]> = []
  for (const token of tokens) {
    let startAt = 0
    while (startAt < normStr.length) {
      const found = normStr.indexOf(token, startAt)
      if (found === -1) break
      const origStart = charToOrigStart[found]
      const origEnd = charToOrigEnd[found + token.length - 1]
      if (origStart !== undefined && origEnd !== undefined) {
        ranges.push([origStart, origEnd])
      }
      startAt = found + token.length
    }
  }

  if (ranges.length === 0) return escapeHtml(raw)

  ranges.sort((a, b) => a[0] - b[0] || b[1] - a[1])
  const merged: Array<[number, number]> = []
  for (const r of ranges) {
    const prev = merged[merged.length - 1]
    if (!prev || r[0] > prev[1]) {
      merged.push([r[0], r[1]])
    } else if (r[1] > prev[1]) {
      prev[1] = r[1]
    }
  }

  let out = ""
  let cursor = 0
  for (const [start, end] of merged) {
    if (start > cursor) {
      out += escapeHtml(raw.slice(cursor, start))
    }
    out += `<mark>${escapeHtml(raw.slice(start, end))}</mark>`
    cursor = end
  }
  if (cursor < raw.length) {
    out += escapeHtml(raw.slice(cursor))
  }
  return out
}

export function resolveScopeKey(
  item: Pick<SearchIndexItem, "category" | "ecosystem">,
): SearchScope {
  if (item.category === "activos") return "activos"
  if (item.category === "guias") return "guias"
  if (item.category === "sfl" || item.ecosystem === "sunflowerland") return "sfl"
  if (item.category === "games" || item.ecosystem === "yakkamon") return "games"
  if (item.category === "herramientas") return "herramientas"
  if (item.category === "blog") return "blog"
  if (item.category === "directorio") return "directorio"
  return "all"
}

export function filterItemsByScope<T extends Pick<SearchIndexItem, "category" | "ecosystem">>(
  items: T[],
  scope: SearchScope,
): T[] {
  if (scope === "all") return items
  return items.filter((item) => resolveScopeKey(item) === scope)
}

export function searchIndexItems(
  items: SearchIndexItem[],
  query: string,
  scope: SearchScope = "all",
): SearchResultItem[] {
  const scopedItems = filterItemsByScope(items, scope)
  const q = normalizeSearchText(query)

  if (!q) {
    return scope === "all" ? scopedItems.filter((item) => item.featured) : scopedItems
  }

  const tokens = q.split(/\s+/).filter(Boolean)

  return scopedItems
    .map((item): SearchResultItem => {
      let score = 0
      const h1Norm = normalizeSearchText(item.h1 || item.name)
      const nameNorm = normalizeSearchText(item.name)
      const altH1Norm = normalizeSearchText(item.altH1 || item.altName || "")
      const altNameNorm = normalizeSearchText(item.altName || "")
      const descNorm = normalizeSearchText(item.description)
      const ecoNorm = normalizeSearchText(item.ecosystem || "")
      const ecoLabelNorm = normalizeSearchText(item.ecosystemLabel || "")
      const catNorm = normalizeSearchText(item.category)
      const catLabelNorm = normalizeSearchText(item.categoryLabel)
      const tagsNorm = (item.tags || []).map(normalizeSearchText)
      const altTagsNorm = (item.altTags || []).map(normalizeSearchText)

      // 1. Prioridad máxima a H1 y título principal
      if (h1Norm === q || nameNorm === q) {
        score += 260
      } else if (h1Norm.startsWith(q) || nameNorm.startsWith(q)) {
        score += 170
      } else if (h1Norm.includes(q) || nameNorm.includes(q)) {
        score += 110
      }

      // 2. Coincidencia de frase en título/H1 del idioma alterno
      let matchedOwnHeading = false
      let matchedAltHeading = false

      if (altH1Norm && (altH1Norm === q || altNameNorm === q)) {
        score += 180
        matchedAltHeading = true
      } else if (altH1Norm && (altH1Norm.startsWith(q) || altNameNorm.startsWith(q))) {
        score += 120
        matchedAltHeading = true
      } else if (altH1Norm && (altH1Norm.includes(q) || altNameNorm.includes(q))) {
        score += 80
        matchedAltHeading = true
      }

      let matchedTokens = 0
      tokens.forEach((token) => {
        if (hasWholeWord(h1Norm, token) || hasWholeWord(nameNorm, token)) {
          score += 130
          matchedOwnHeading = true
          matchedTokens++
        } else if (h1Norm.includes(token) || nameNorm.includes(token)) {
          score += 70
          matchedOwnHeading = true
          matchedTokens++
        } else if (hasWholeWord(altH1Norm, token) || hasWholeWord(altNameNorm, token)) {
          score += 85
          matchedAltHeading = true
          matchedTokens++
        } else if (altH1Norm.includes(token) || altNameNorm.includes(token)) {
          score += 48
          matchedAltHeading = true
          matchedTokens++
        } else if (tagsNorm.some((tag) => tag === token)) {
          score += 28
          matchedTokens++
        } else if (tagsNorm.some((tag) => tag.includes(token))) {
          score += 18
          matchedTokens++
        } else if (altTagsNorm.some((tag) => tag === token || tag.includes(token))) {
          score += 16
          matchedAltHeading = true
          matchedTokens++
        } else if (ecoNorm.includes(token) || ecoLabelNorm.includes(token)) {
          score += 15
          matchedTokens++
        } else if (catNorm.includes(token) || catLabelNorm.includes(token)) {
          score += 10
          matchedTokens++
        } else if (descNorm.includes(token)) {
          score += 8
          matchedTokens++
        } else if (token.length >= 4) {
          // 3. Tolerancia ligera a typos sobre H1/nombre/tags
          const maxDist = token.length >= 6 ? 2 : 1
          const ownDist =
            bestWordFuzzyDistance(h1Norm, token, maxDist) ??
            bestWordFuzzyDistance(nameNorm, token, maxDist)
          if (ownDist !== null) {
            score += ownDist === 1 ? 34 : 18
            matchedOwnHeading = true
            matchedTokens++
            return
          }

          const altDist =
            bestWordFuzzyDistance(altH1Norm, token, maxDist) ??
            bestWordFuzzyDistance(altNameNorm, token, maxDist)
          if (altDist !== null) {
            score += altDist === 1 ? 24 : 12
            matchedAltHeading = true
            matchedTokens++
            return
          }

          const tagDist = tagsNorm.reduce<number | null>((acc, tag) => {
            const d = bestWordFuzzyDistance(tag, token, 1)
            if (d === null) return acc
            return acc === null || d < acc ? d : acc
          }, null)
          if (tagDist !== null) {
            score += 14
            matchedTokens++
          }
        }
      })

      if (tokens.length > 1 && matchedTokens === tokens.length) {
        score += 55
      }

      const matchedAlias =
        !matchedOwnHeading && matchedAltHeading ? item.altName || item.altH1 : undefined

      return { ...item, score, matchedAlias }
    })
    .filter((item) => (item.score ?? 0) > 0)
    .sort((a, b) => (b.score ?? 0) - (a.score ?? 0))
}

export function mapPagefindItem(
  item: PagefindRawItem,
  lang: "es" | "en",
  pageFallback: string,
): SearchResultItem {
  const isEn = lang === "en"
  const safeUrl = sanitizeUrl(item.url)
  const rawTitle = item.meta?.title || safeUrl
  const cleanTitle = rawTitle.split(/\s+[|—–-]\s+0x/i)[0].trim()

  let category = "general"
  let categoryLabel = pageFallback
  let iconName = "lucide:link"
  let icon = sanitizeImageSrc(item.meta?.image)
  let ecosystem: string | undefined

  const u = safeUrl.toLowerCase()
  if (u.includes("/blog/")) {
    category = "blog"
    categoryLabel = isEn ? "Education" : "Artículos"
    iconName = "lucide:book-open"
  } else if (u.includes("/operaciones/") || u.includes("/operations/")) {
    category = "guias"
    categoryLabel = isEn ? "Guides" : "Guías"
    iconName = "lucide:compass"
  } else if (u.includes("/activos/") || u.includes("/watchlist/")) {
    category = "activos"
    categoryLabel = isEn ? "Assets" : "Activos"
    iconName = "lucide:trending-up"
  } else if (u.includes("/sfl-") || u.includes("/sunflowerland")) {
    category = "sfl"
    ecosystem = "sunflowerland"
    categoryLabel = "Sunflower Land"
    icon = "/img/cripto/sunflowerland.webp"
  } else if (
    u.includes("/yakkamon") ||
    u.includes("/yakka-genesis") ||
    u.includes("/yakkadex") ||
    u.includes("/yakka-skills")
  ) {
    category = "games"
    ecosystem = "yakkamon"
    categoryLabel = "Yakkamon"
    icon = "/img/cripto/yakkamon.webp"
  } else if (u.includes("/faucets")) {
    category = "directorio"
    categoryLabel = "Faucets"
    iconName = "lucide:droplet"
  } else if (u.includes("/sorteos") || u.includes("/giveaways")) {
    category = "herramientas"
    categoryLabel = isEn ? "Tools" : "Herramientas"
    iconName = "lucide:dices"
  } else if (
    u.includes("/intrinseco") ||
    u.includes("/intrinsic") ||
    u.includes("/riskfolio") ||
    u.includes("/herramientas") ||
    u.includes("/tools")
  ) {
    category = "herramientas"
    categoryLabel = isEn ? "Tools" : "Herramientas"
    iconName = "lucide:calculator"
  } else if (
    u.includes("/directorio") ||
    u.includes("/directory") ||
    u.includes("/lista-web3") ||
    u.includes("/infravalorados")
  ) {
    category = "directorio"
    categoryLabel = isEn ? "Directory" : "Directorio"
    iconName = "lucide:folder"
  }

  const rawDescription = item.excerpt || item.meta?.description || ""
  const isExcerpt = Boolean(item.excerpt)
  const rootPath = normalizeUrlPath(safeUrl)

  const subResults: SearchSubResult[] = (item.sub_results || [])
    .filter((sub) => {
      if (!sub.url || !sub.title) return false
      const subCleanUrl = sanitizeUrl(sub.url, "")
      if (!subCleanUrl) return false
      const isRootDuplicate =
        normalizeUrlPath(subCleanUrl) === rootPath && !subCleanUrl.includes("#")
      return !isRootDuplicate && sub.title.trim().toLowerCase() !== cleanTitle.toLowerCase()
    })
    .slice(0, 2)
    .map((sub) => ({
      title: sub.title!.trim(),
      url: sanitizeUrl(sub.url!),
      excerpt: sub.excerpt ? sanitizePagefindExcerpt(sub.excerpt) : "",
    }))

  return {
    id: safeUrl,
    name: cleanTitle,
    h1: cleanTitle,
    description: isExcerpt ? sanitizePagefindExcerpt(rawDescription) : rawDescription,
    isHtmlDescription: isExcerpt,
    url: safeUrl,
    category,
    categoryLabel,
    ecosystem,
    icon,
    iconName,
    subResults: subResults.length > 0 ? subResults : undefined,
  }
}

function scorePagefindTitle(item: SearchResultItem, query: string, positionIndex: number): number {
  const q = normalizeSearchText(query)
  const titleNorm = normalizeSearchText(item.name)
  const tokens = q.split(/\s+/).filter(Boolean)

  let score = Math.max(8, 36 - positionIndex * 2)
  if (titleNorm === q) score += 200
  else if (titleNorm.startsWith(q)) score += 130
  else if (titleNorm.includes(q)) score += 90

  tokens.forEach((token) => {
    if (hasWholeWord(titleNorm, token)) score += 95
    else if (titleNorm.includes(token)) score += 45
  })

  return score
}

/**
 * Fusiona resultados curados del índice con coincidencias de Pagefind,
 * ordenando por puntaje real (H1/título primero) y deduplicando por ruta.
 */
export function mergeHybridResults(
  indexItems: SearchResultItem[],
  pagefindItems: SearchResultItem[] | null,
  query: string,
  scope: SearchScope = "all",
): SearchResultItem[] {
  const scopedPf = pagefindItems ? filterItemsByScope(pagefindItems, scope) : null
  if (!scopedPf || scopedPf.length === 0) {
    return indexItems.slice(0, MAX_HYBRID_RESULTS)
  }

  const qNorm = normalizeSearchText(query)
  const pagefindByPath = new Map<string, SearchResultItem>()
  for (const pfItem of scopedPf) {
    const key = normalizeUrlPath(pfItem.url)
    if (key && !pagefindByPath.has(key)) {
      pagefindByPath.set(key, pfItem)
    }
  }

  const seenPaths = new Set<string>()
  const merged: SearchResultItem[] = []

  for (const item of indexItems) {
    const key = normalizeUrlPath(item.url)
    if (key) seenPaths.add(key)

    const pfMatch = key ? pagefindByPath.get(key) : undefined
    const descNorm = normalizeSearchText(item.description)
    const nameNorm = normalizeSearchText(item.name)
    const matchedInCuratedFields =
      Boolean(qNorm) && (nameNorm.includes(qNorm) || descNorm.includes(qNorm))

    merged.push({
      ...item,
      description:
        pfMatch?.isHtmlDescription && pfMatch.description && !matchedInCuratedFields
          ? pfMatch.description
          : item.description,
      isHtmlDescription: Boolean(
        pfMatch?.isHtmlDescription && pfMatch.description && !matchedInCuratedFields,
      ),
      subResults: pfMatch?.subResults,
    })
  }

  scopedPf.forEach((pfItem, idx) => {
    const key = normalizeUrlPath(pfItem.url)
    if (key && seenPaths.has(key)) return
    if (key) seenPaths.add(key)
    merged.push({
      ...pfItem,
      score: scorePagefindTitle(pfItem, query, idx),
    })
  })

  return merged.sort((a, b) => (b.score ?? 0) - (a.score ?? 0)).slice(0, MAX_HYBRID_RESULTS)
}

function resolveGroupKey(
  item: SearchResultItem,
  isEmptyQuery: boolean,
  scope: SearchScope,
): string {
  if (item.category === "activos") return "activos"
  if (item.category === "guias") return "guias"
  if (item.category === "sfl" || item.ecosystem === "sunflowerland") return "sfl"
  if (item.category === "games" || item.ecosystem === "yakkamon") {
    return isEmptyQuery && scope === "all" ? "directorio" : "games"
  }
  return item.category || (isEmptyQuery ? "directorio" : "general")
}

export function groupSearchResults(
  items: SearchResultItem[],
  query: string,
  recents: SearchResultItem[],
  ui: SearchUiStrings,
  scope: SearchScope = "all",
): SearchGroup[] {
  const q = normalizeSearchText(query)
  const groups: SearchGroup[] = []

  if (!q) {
    const filteredRecents = filterItemsByScope(recents, scope)
    if (filteredRecents.length > 0 && scope === "all") {
      groups.push({
        id: "recents",
        iconName: "lucide:clock",
        title: ui.recentSearches,
        items: filteredRecents,
        canClear: true,
      })
    }

    const showcaseMap: Record<string, SearchGroup> = {
      herramientas: {
        id: "herramientas",
        iconName: "lucide:zap",
        title: ui.groupTools,
        items: [],
      },
      sfl: {
        id: "sfl",
        iconName: "lucide:sprout",
        title: ui.groupSfl,
        items: [],
      },
      games: {
        id: "games",
        iconName: "lucide:gamepad-2",
        title: ui.groupGames,
        items: [],
      },
      activos: {
        id: "activos",
        iconName: "lucide:trending-up",
        title: ui.groupAssets,
        items: [],
      },
      guias: {
        id: "guias",
        iconName: "lucide:compass",
        title: ui.groupOps,
        items: [],
      },
      blog: {
        id: "blog",
        iconName: "lucide:book-open",
        title: ui.groupBlog,
        items: [],
      },
      directorio: {
        id: "directorio",
        iconName: "lucide:folder",
        title: ui.groupDirectory,
        items: [],
      },
    }

    items.forEach((item) => {
      const cat = resolveGroupKey(item, true, scope)
      const target = showcaseMap[cat] || showcaseMap.directorio
      target.items.push(item)
    })

    Object.values(showcaseMap).forEach((group) => {
      if (group.items.length > 0) {
        groups.push(group)
      }
    })

    return groups
  }

  if (items.length === 0) return groups

  // Promover la mejor coincidencia al bloque superior cuando estamos buscando
  let remainingItems = items
  if (items.length > 0) {
    groups.push({
      id: "top-match",
      iconName: "lucide:zap",
      title: ui.topMatch,
      items: [items[0]],
      isTopMatch: true,
    })
    remainingItems = items.slice(1)
  }

  if (remainingItems.length === 0) return groups

  const catMap: Record<string, SearchGroup> = {
    herramientas: {
      id: "herramientas",
      iconName: "lucide:zap",
      title: ui.groupTools,
      items: [],
    },
    sfl: {
      id: "sfl",
      iconName: "lucide:sprout",
      title: ui.groupSfl,
      items: [],
    },
    games: {
      id: "games",
      iconName: "lucide:gamepad-2",
      title: ui.groupGames,
      items: [],
    },
    activos: {
      id: "activos",
      iconName: "lucide:trending-up",
      title: ui.groupAssets,
      items: [],
    },
    guias: {
      id: "guias",
      iconName: "lucide:compass",
      title: ui.groupOps,
      items: [],
    },
    blog: {
      id: "blog",
      iconName: "lucide:book-open",
      title: ui.groupBlog,
      items: [],
    },
    directorio: {
      id: "directorio",
      iconName: "lucide:folder",
      title: ui.groupDirectory,
      items: [],
    },
    general: {
      id: "general",
      iconName: "lucide:search",
      title: ui.groupGeneral,
      items: [],
    },
  }

  remainingItems.forEach((item) => {
    const catKey = resolveGroupKey(item, false, scope)
    const target = catMap[catKey] || catMap.general
    target.items.push(item)
  })

  // Ordenar dinámicamente los grupos por el puntaje máximo de sus resultados
  const sortedCategoryGroups = Object.values(catMap)
    .filter((group) => group.items.length > 0)
    .sort((a, b) => (b.items[0]?.score ?? 0) - (a.items[0]?.score ?? 0))

  groups.push(...sortedCategoryGroups)
  return groups
}

export function resolveRecentSearches(
  rawStored: unknown,
  items: SearchIndexItem[],
  currentLang: "es" | "en",
): SearchResultItem[] {
  if (!Array.isArray(rawStored)) return []

  return rawStored
    .map((entry): SearchResultItem | null => {
      if (!entry || typeof entry !== "object") return null
      const record = entry as Partial<StoredRecentSearch>

      const byId = record.id ? items.find((item) => item.id === record.id) : undefined
      if (byId) return byId

      const recordPath = record.url ? normalizeUrlPath(record.url) : ""
      const byUrl = recordPath
        ? items.find((item) => normalizeUrlPath(item.url) === recordPath)
        : undefined
      if (byUrl) return byUrl

      if (!record.url || !record.name) return null
      const entryLang =
        record.lang === "en" || record.lang === "es" ? record.lang : inferLangFromUrl(record.url)
      if (entryLang !== currentLang) return null

      return {
        id: record.id || record.url,
        name: record.name,
        url: sanitizeUrl(record.url),
        description: record.description || "",
        category: record.category || "general",
        categoryLabel: record.categoryLabel || "",
        icon: sanitizeImageSrc(record.icon),
        iconName: record.iconName,
      }
    })
    .filter((item): item is SearchResultItem => item !== null)
}

export function buildUpdatedRecentSearches(
  existingRaw: unknown,
  item: SearchResultItem,
  currentLang: "es" | "en",
): StoredRecentSearch[] {
  const safeUrl = sanitizeUrl(item.url)
  const nextPath = normalizeUrlPath(safeUrl)
  const existing = Array.isArray(existingRaw)
    ? existingRaw.filter((entry): entry is StoredRecentSearch => {
        if (!entry || typeof entry !== "object") return false
        const candidate = entry as Partial<StoredRecentSearch>
        if (!candidate.url || !candidate.name) return false
        if (candidate.id && candidate.id === item.id) return false
        if (normalizeUrlPath(candidate.url) === nextPath) return false
        return true
      })
    : []

  const freshEntry: StoredRecentSearch = {
    id: item.id || safeUrl,
    name: item.name,
    url: safeUrl,
    description: item.isHtmlDescription ? "" : item.description || "",
    category: item.category || "general",
    categoryLabel: item.categoryLabel || "",
    icon: sanitizeImageSrc(item.icon),
    iconName: item.iconName,
    lang: currentLang,
  }

  return [freshEntry, ...existing].slice(0, MAX_RECENT_SEARCHES)
}
