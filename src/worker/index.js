/**
 * Cloudflare Worker para 0xLeñador
 * - Redirecciones 301 permanentes (REDIRECTS_301) y vista 404 localizada (ES / EN)
 * - Caché KV para /api/sfl/{sfl_data,sfl_dashboard}.json y /api/yakka/yakka_data.json (+ alias legacy)
 * - Proxy con caché edge (1h) para /api/yakka/metadata/:id hacia api.yakkamon.com
 * - Endpoints públicos ligeros: /api/geo, POST /api/ads/click y GET /api/giveaways
 * - Endpoints privados autenticados: GET /api/ads/stats, POST /api/admin/refresh-{sfl,yakka} y /api/admin/giveaways
 * - Cron Trigger cada 15 min: precios/acumulados SFL en vivo y métricas Yakkamon (ventana 24h)
 * - Cualquier otra ruta delega directamente a los archivos estáticos compilados (ASSETS)
 */

const YAKKA_GENESIS_CONTRACT = "0x6d1bc5247ca99d917d91ec52dbbb5ef6c2435107"
const RONIN_RPC_URL = "https://api.roninchain.com/rpc"
const YAKKA_REFRESH_INTERVAL_MS = (24 * 60 - 5) * 60 * 1000 // ~24h (con 5m de margen para el cron cada 15m)
const KV_JSON_HEADERS = {
  "Content-Type": "application/json; charset=utf-8",
  "Access-Control-Allow-Origin": "*",
  "Cache-Control": "public, max-age=60, s-maxage=120",
  "X-Data-Source": "cloudflare-kv",
  "X-Robots-Tag": "noindex",
}
const KV_ROUTE_MAP = {
  "/api/sfl/sfl_data.json": { kvKey: "sfl_data", canonicalPath: "/api/sfl/sfl_data.json" },
  "/api/sfl/sfl_dashboard.json": {
    kvKey: "sfl_dashboard",
    canonicalPath: "/api/sfl/sfl_dashboard.json",
  },
  "/api/yakka/yakka_data.json": {
    kvKey: "yakka_data",
    canonicalPath: "/api/yakka/yakka_data.json",
  },
  // Alias temporales para rutas legacy SFL durante transición/cachés antiguas
  "/api/sfl_data.json": { kvKey: "sfl_data", canonicalPath: "/api/sfl/sfl_data.json" },
  "/api/sfl_dashboard.json": {
    kvKey: "sfl_dashboard",
    canonicalPath: "/api/sfl/sfl_dashboard.json",
  },
}

function withNoIndex(response) {
  if (response.headers.get("X-Robots-Tag") === "noindex") {
    return response
  }
  const headers = new Headers(response.headers)
  headers.set("X-Robots-Tag", "noindex")
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  })
}

async function fetchCanonicalAsset(request, env, origin, canonicalPath) {
  const response = await env.ASSETS.fetch(
    new Request(new URL(canonicalPath, origin).toString(), request),
  )
  return canonicalPath.startsWith("/api/") ? withNoIndex(response) : response
}

async function serveKvJson(request, env, url, { kvKey, canonicalPath }) {
  const cached = await env.SFL_KV.get(kvKey)
  if (cached) {
    return new Response(cached, { headers: KV_JSON_HEADERS })
  }

  return fetchCanonicalAsset(request, env, url.origin, canonicalPath)
}

const YAKKA_META_CORS = {
  "Content-Type": "application/json; charset=utf-8",
  "Access-Control-Allow-Origin": "*",
  "X-Robots-Tag": "noindex",
}

async function serveYakkaMetadata(request, ctx, rawId) {
  const tokenId = Number.parseInt(rawId, 10)
  if (!Number.isFinite(tokenId) || tokenId < 1 || tokenId > 100000) {
    return new Response(JSON.stringify({ error: "Invalid token ID" }), {
      status: 400,
      headers: YAKKA_META_CORS,
    })
  }

  const cache = typeof caches !== "undefined" ? caches.default : null
  const cacheUrl = new URL(request.url)
  cacheUrl.search = ""
  const cacheKey = new Request(cacheUrl.toString(), { method: "GET" })

  if (cache) {
    const cachedRes = await cache.match(cacheKey)
    if (cachedRes) return withNoIndex(cachedRes)
  }

  try {
    const upstream = await fetch(`https://api.yakkamon.com/metadata/${tokenId}`, {
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; 0xLenadorBot/1.0)",
        Accept: "application/json",
      },
    })

    if (!upstream.ok) {
      return new Response(
        JSON.stringify({
          error: upstream.status === 404 ? "Metadata not found" : "Upstream metadata error",
          id: tokenId,
        }),
        {
          status: upstream.status === 404 ? 404 : 502,
          headers: {
            ...YAKKA_META_CORS,
            "Cache-Control": upstream.status === 404 ? "public, max-age=60" : "no-store",
          },
        },
      )
    }

    const body = await upstream.text()
    const response = new Response(body, {
      status: 200,
      headers: {
        ...YAKKA_META_CORS,
        "Cache-Control": "public, max-age=3600, s-maxage=3600",
        "X-Data-Source": "yakkamon-metadata-proxy",
      },
    })

    if (cache && ctx?.waitUntil) {
      ctx.waitUntil(cache.put(cacheKey, response.clone()))
    }

    return response
  } catch (_) {
    return new Response(JSON.stringify({ error: "Upstream fetch failed", id: tokenId }), {
      status: 502,
      headers: YAKKA_META_CORS,
    })
  }
}

const ADS_STATS_KV_KEY = "ads_stats_v1"
const GIVEAWAYS_KV_KEY = "giveaways_history_v1"
const MAX_GIVEAWAYS_ITEMS = 50
const MAX_GIVEAWAY_BODY_BYTES = 49152
const AD_ID_REGEX = /^[a-z0-9][a-z0-9_-]{1,79}$/
const AD_BOT_UA_REGEX = /bot|crawl|spider|slurp|headless|lighthouse|pingdom|uptime/i
const AD_STATS_HEADERS = {
  "Content-Type": "application/json; charset=utf-8",
  "Access-Control-Allow-Origin": "*",
  "Cache-Control": "no-store",
  "X-Robots-Tag": "noindex",
}
const PRIVATE_ADMIN_HEADERS = {
  "Content-Type": "application/json; charset=utf-8",
  "Cache-Control": "no-store",
  "X-Robots-Tag": "noindex",
}

function normalizeTrackedRoute(rawRoute) {
  const clean = String(rawRoute || "/")
    .split(/[?#]/)[0]
    .trim()
  if (!clean || clean === "/") return "/"
  const withSlash = clean.startsWith("/") ? clean : `/${clean}`
  const trailing = withSlash.endsWith("/") ? withSlash : `${withSlash}/`
  return trailing.slice(0, 100)
}

async function readAdsStats(env) {
  const empty = { updatedAt: null, totalClicks: 0, ads: {} }
  if (!env?.SFL_KV) return empty
  const raw = await env.SFL_KV.get(ADS_STATS_KV_KEY)
  if (!raw) return empty
  try {
    const parsed = JSON.parse(raw)
    if (parsed && typeof parsed === "object" && parsed.ads && typeof parsed.ads === "object") {
      return {
        updatedAt: parsed.updatedAt || null,
        totalClicks: Number(parsed.totalClicks) || 0,
        ads: parsed.ads,
      }
    }
  } catch (_) {}
  return empty
}

async function handleAdClick(request, env) {
  if (request.method === "OPTIONS") {
    return new Response(null, {
      status: 204,
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "POST, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type",
      },
    })
  }

  if (request.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: AD_STATS_HEADERS,
    })
  }

  const ua = request.headers.get("user-agent") || ""
  if (AD_BOT_UA_REGEX.test(ua)) {
    return new Response(JSON.stringify({ ok: true, counted: false }), {
      status: 202,
      headers: AD_STATS_HEADERS,
    })
  }

  const rawBody = await request.text().catch(() => "")
  if (!rawBody || rawBody.length > 2048) {
    return new Response(JSON.stringify({ error: "Invalid payload" }), {
      status: 400,
      headers: AD_STATS_HEADERS,
    })
  }

  let body = null
  try {
    body = JSON.parse(rawBody)
  } catch (_) {
    return new Response(JSON.stringify({ error: "Malformed JSON" }), {
      status: 400,
      headers: AD_STATS_HEADERS,
    })
  }

  const adId = String(body?.id || "")
    .trim()
    .toLowerCase()
  if (!AD_ID_REGEX.test(adId)) {
    return new Response(JSON.stringify({ error: "Invalid ad id" }), {
      status: 400,
      headers: AD_STATS_HEADERS,
    })
  }

  if (!env?.SFL_KV) {
    return new Response(JSON.stringify({ ok: true, counted: false, reason: "no-kv" }), {
      status: 202,
      headers: AD_STATS_HEADERS,
    })
  }

  const nowIso = new Date().toISOString()
  const lang = body?.lang === "es" || body?.lang === "en" ? body.lang : "other"
  const country = String(request.cf?.country || "XX")
    .trim()
    .toUpperCase()
    .slice(0, 8)
  const route = normalizeTrackedRoute(body?.route)

  const stats = await readAdsStats(env)
  const current = stats.ads[adId] || {
    nombre: String(body?.nombre || adId)
      .trim()
      .slice(0, 80),
    clase: String(body?.clase || "afiliado")
      .trim()
      .toLowerCase()
      .slice(0, 24),
    isFallback: Boolean(body?.isFallback),
    clicks: 0,
    lastClickAt: nowIso,
    byLang: {},
    byCountry: {},
    byRoute: {},
  }

  current.nombre = String(body?.nombre || current.nombre || adId)
    .trim()
    .slice(0, 80)
  current.clase = String(body?.clase || current.clase || "afiliado")
    .trim()
    .toLowerCase()
    .slice(0, 24)
  current.isFallback = Boolean(body?.isFallback)
  current.clicks = (Number(current.clicks) || 0) + 1
  current.lastClickAt = nowIso
  current.byLang[lang] = (Number(current.byLang[lang]) || 0) + 1
  current.byCountry[country] = (Number(current.byCountry[country]) || 0) + 1

  const routeKey =
    Object.prototype.hasOwnProperty.call(current.byRoute, route) ||
    Object.keys(current.byRoute).length < 50
      ? route
      : "_other"
  current.byRoute[routeKey] = (Number(current.byRoute[routeKey]) || 0) + 1

  stats.ads[adId] = current
  stats.totalClicks = (Number(stats.totalClicks) || 0) + 1
  stats.updatedAt = nowIso

  await env.SFL_KV.put(ADS_STATS_KV_KEY, JSON.stringify(stats))

  return new Response(
    JSON.stringify({ ok: true, counted: true, id: adId, clicks: current.clicks }),
    { headers: AD_STATS_HEADERS },
  )
}

async function serveAdsStats(request, env, url) {
  if (request.method !== "GET") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { ...PRIVATE_ADMIN_HEADERS, Allow: "GET" },
    })
  }

  const authError = await requireAdminToken(request, env)
  if (authError) return authError

  const stats = await readAdsStats(env)
  const filterId = (url.searchParams.get("id") || "").trim().toLowerCase()

  const items = Object.entries(stats.ads)
    .filter(([id]) => !filterId || id === filterId)
    .map(([id, data]) => ({ id, ...data }))
    .sort((a, b) => (Number(b.clicks) || 0) - (Number(a.clicks) || 0))

  return new Response(
    JSON.stringify(
      {
        updatedAt: stats.updatedAt,
        totalClicks: stats.totalClicks,
        adsCount: items.length,
        ads: items,
      },
      null,
      2,
    ),
    { headers: PRIVATE_ADMIN_HEADERS },
  )
}

async function verifySecretConstantTime(candidate, expected) {
  const aStr = String(candidate || "")
  const bStr = String(expected || "")
  if (!aStr || !bStr) return false

  const enc = new TextEncoder()
  const [aDigest, bDigest] = await Promise.all([
    crypto.subtle.digest("SHA-256", enc.encode(aStr)),
    crypto.subtle.digest("SHA-256", enc.encode(bStr)),
  ])

  if (typeof crypto?.subtle?.timingSafeEqual === "function") {
    return crypto.subtle.timingSafeEqual(aDigest, bDigest)
  }

  const aBytes = new Uint8Array(aDigest)
  const bBytes = new Uint8Array(bDigest)
  let diff = 0
  for (let i = 0; i < 32; i += 1) {
    diff |= aBytes[i] ^ bBytes[i]
  }
  return diff === 0
}

async function requireAdminToken(request, env) {
  const adminSecret = String(env?.ADMIN_TOKEN || "").trim()
  if (!adminSecret) {
    return new Response(
      JSON.stringify({ error: "Secret ADMIN_TOKEN is not configured in Cloudflare" }),
      { status: 503, headers: PRIVATE_ADMIN_HEADERS },
    )
  }

  const authHeader = request.headers.get("authorization") || ""
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : ""
  if (!token || !(await verifySecretConstantTime(token, adminSecret))) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401,
      headers: PRIVATE_ADMIN_HEADERS,
    })
  }

  return null
}

function sanitizeGiveawayRecord(raw) {
  if (!raw || typeof raw !== "object") return null
  const id = String(raw.id || "").trim()
  const title = String(raw.title || "").trim()
  const date = String(raw.date || "").trim()
  const rawHash = String(raw.hash || "")
    .trim()
    .toLowerCase()
  if (!/^[a-z0-9][a-z0-9_-]{0,79}$/i.test(id)) return null
  if (!title || title.length > 100) return null
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null

  const cleanHex = rawHash.startsWith("0x") ? rawHash.slice(2) : rawHash
  if (!/^[0-9a-f]{8,128}$/.test(cleanHex)) return null
  const hash = `0x${cleanHex}`

  if (!Array.isArray(raw.entries) || !Array.isArray(raw.winners)) return null
  const entries = raw.entries
    .filter((x) => typeof x === "string")
    .map((x) => x.trim().slice(0, 80))
    .filter(Boolean)
  const winners = raw.winners
    .filter((x) => typeof x === "string")
    .map((x) => x.trim().slice(0, 80))
    .filter(Boolean)
  if (entries.length < 1 || entries.length > 600) return null
  if (winners.length < 1 || winners.length > 50) return null

  const item = { id, title, date, hash, entries, winners }
  if (
    raw.logoPreset === "default" ||
    raw.logoPreset === "yakkamon" ||
    raw.logoPreset === "sfl" ||
    raw.logoPreset === "none"
  ) {
    item.logoPreset = raw.logoPreset
  } else {
    item.logoPreset = "none"
  }
  if (raw.imageFit === "cover" || raw.imageFit === "contain") item.imageFit = raw.imageFit
  if (raw.hubSize === "sm" || raw.hubSize === "md" || raw.hubSize === "lg") {
    item.hubSize = raw.hubSize
  }
  if (
    raw.palette === "vibrant" ||
    raw.palette === "arcade" ||
    raw.palette === "emerald" ||
    raw.palette === "image"
  ) {
    item.palette = raw.palette
  }
  if (Array.isArray(raw.paletteColors)) {
    const colors = raw.paletteColors.filter(
      (c) => typeof c === "string" && /^#[0-9a-f]{6}$/i.test(c),
    )
    if (colors.length >= 2 && colors.length <= 8) item.paletteColors = colors
  }
  return item
}

async function readGiveawaysFromKv(env) {
  if (!env?.SFL_KV) return []
  const raw = await env.SFL_KV.get(GIVEAWAYS_KV_KEY)
  if (!raw) return []
  try {
    const parsed = JSON.parse(raw)
    if (Array.isArray(parsed)) {
      return parsed
        .map((x) => sanitizeGiveawayRecord(x))
        .filter(Boolean)
        .slice(0, MAX_GIVEAWAYS_ITEMS)
    }
  } catch (_) {}
  return []
}

async function purgeGiveawaysEdgeCache(origin) {
  const cache = typeof caches !== "undefined" ? caches.default : null
  if (!cache) return
  const key = new Request(new URL("/api/giveaways", origin).toString(), { method: "GET" })
  await cache.delete(key)
}

async function serveGiveawaysPublic(request, env, ctx) {
  if (request.method === "OPTIONS") {
    return new Response(null, {
      status: 204,
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "GET, OPTIONS",
      },
    })
  }
  if (request.method !== "GET") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: AD_STATS_HEADERS,
    })
  }

  const cache = typeof caches !== "undefined" ? caches.default : null
  const url = new URL(request.url)
  const cacheKey = new Request(new URL("/api/giveaways", url.origin).toString(), { method: "GET" })
  if (cache) {
    const hit = await cache.match(cacheKey)
    if (hit) return withNoIndex(hit)
  }

  const items = await readGiveawaysFromKv(env)
  const response = new Response(JSON.stringify({ items }), {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Access-Control-Allow-Origin": "*",
      "Cache-Control": "public, max-age=30, s-maxage=300",
      "X-Robots-Tag": "noindex",
    },
  })

  if (cache && ctx?.waitUntil) {
    ctx.waitUntil(cache.put(cacheKey, response.clone()))
  }
  return response
}

async function handleAdminGiveaways(request, env, url) {
  if (request.method === "OPTIONS") {
    return new Response(null, {
      status: 204,
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type, Authorization",
      },
    })
  }

  const adminSecret = String(env?.GIVEAWAYS_ADMIN_KEY || "").trim()
  if (!adminSecret) {
    return new Response(
      JSON.stringify({ error: "Secret GIVEAWAYS_ADMIN_KEY is not configured in Cloudflare" }),
      { status: 503, headers: AD_STATS_HEADERS },
    )
  }

  const authHeader = request.headers.get("authorization") || ""
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : ""
  if (!token || !(await verifySecretConstantTime(token, adminSecret))) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401,
      headers: AD_STATS_HEADERS,
    })
  }

  if (request.method === "GET") {
    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: AD_STATS_HEADERS,
    })
  }

  if (!env?.SFL_KV) {
    return new Response(JSON.stringify({ error: "KV unavailable" }), {
      status: 503,
      headers: AD_STATS_HEADERS,
    })
  }

  if (request.method === "POST") {
    const rawBody = await request.text().catch(() => "")
    if (!rawBody || rawBody.length > MAX_GIVEAWAY_BODY_BYTES) {
      return new Response(JSON.stringify({ error: "Payload empty or too large" }), {
        status: 400,
        headers: AD_STATS_HEADERS,
      })
    }
    let parsed = null
    try {
      parsed = JSON.parse(rawBody)
    } catch (_) {
      return new Response(JSON.stringify({ error: "Malformed JSON" }), {
        status: 400,
        headers: AD_STATS_HEADERS,
      })
    }
    const clean = sanitizeGiveawayRecord(parsed)
    if (!clean) {
      return new Response(JSON.stringify({ error: "Invalid giveaway fields" }), {
        status: 400,
        headers: AD_STATS_HEADERS,
      })
    }

    const existing = await readGiveawaysFromKv(env)
    const filtered = existing.filter((x) => x.id !== clean.id)
    const next = [clean, ...filtered].slice(0, MAX_GIVEAWAYS_ITEMS)
    await env.SFL_KV.put(GIVEAWAYS_KV_KEY, JSON.stringify(next))
    await purgeGiveawaysEdgeCache(url.origin)
    return new Response(JSON.stringify({ ok: true, items: next }), {
      status: 200,
      headers: AD_STATS_HEADERS,
    })
  }

  if (request.method === "DELETE") {
    let targetId = (url.searchParams.get("id") || "").trim()
    if (!targetId) {
      const rawBody = await request.text().catch(() => "")
      if (rawBody && rawBody.length <= 2048) {
        try {
          targetId = String(JSON.parse(rawBody)?.id || "").trim()
        } catch (_) {}
      }
    }
    if (!targetId) {
      return new Response(JSON.stringify({ error: "Missing id" }), {
        status: 400,
        headers: AD_STATS_HEADERS,
      })
    }
    const existing = await readGiveawaysFromKv(env)
    const next = existing.filter((x) => x.id !== targetId)
    await env.SFL_KV.put(GIVEAWAYS_KV_KEY, JSON.stringify(next))
    await purgeGiveawaysEdgeCache(url.origin)
    return new Response(JSON.stringify({ ok: true, items: next }), {
      status: 200,
      headers: AD_STATS_HEADERS,
    })
  }

  return new Response(JSON.stringify({ error: "Method not allowed" }), {
    status: 405,
    headers: AD_STATS_HEADERS,
  })
}

// Redirecciones 301 permanentes (migración WordPress / URLs legacy a Astro)
const REDIRECTS_301 = {
  "/que-es-polkadot": "/blog/que-es-polkadot/",
  "/que-es-ethereum-y-por-que-es-clave-en-el-futuro-digital":
    "/blog/que-es-ethereum-y-por-que-es-clave-en-el-futuro-digital/",
  "/que-es-blockchain-y-como-funciona-esta-tecnologia":
    "/blog/que-es-blockchain-y-como-funciona-esta-tecnologia/",
  "/satoshi-nakamoto-el-enigma-que-transformo-el-dinero-digital":
    "/blog/satoshi-nakamoto-el-enigma-que-transformo-el-dinero-digital/",
  "/que-es-defi-invierte-gana-rendimientos-y-recibe-airdrops":
    "/blog/que-es-defi-invierte-gana-rendimientos-y-recibe-airdrops/",
  "/que-es-solana-y-por-que-esta-revolucionando-el-mundo-cripto":
    "/blog/que-es-solana-y-por-que-esta-revolucionando-el-mundo-cripto/",
  "/que-es-un-airdrop-de-criptomonedas": "/blog/que-es-un-airdrop-de-criptomonedas/",
  "/que-es-depin": "/blog/que-es-depin/",
  "/que-son-los-futuros-perpetuos": "/blog/que-son-los-futuros-perpetuos/",
  "/que-es-un-amm-automated-market-maker": "/blog/que-es-un-amm-automated-market-maker/",
  "/tesis": "/blog/tesis-de-inversion/",
  "/simulador": "/riskfolio/",
  "/tweets": "/contenido-social/",
  "/en/tweets": "/en/social-content/",
  "/bitcoin": "/activos/bitcoin/",
  "/ethereum": "/activos/ethereum/",
  "/hyperliquid": "/activos/hyperliquid/",
  "/runestone": "/activos/runestone/",
  "/faucets.html": "/faucets/",
  "/fishing": "/sfl-fishing/",
  "/en/fishing": "/en/sfl-fishing/",
  "/en/blog/ganarle-a-la-inflacion": "/en/blog/beating-inflation/",
  "/en/blog/que-es-fomo": "/en/blog/what-is-fomo/",
  "/blog/what-is-fomo": "/blog/que-es-fomo/",
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url)

    // 0. Redirecciones 301 permanentes (legacy / WordPress a Astro)
    const normalizedPath =
      url.pathname.endsWith("/") && url.pathname.length > 1
        ? url.pathname.slice(0, -1)
        : url.pathname

    const targetRedirect = REDIRECTS_301[normalizedPath] || REDIRECTS_301[url.pathname]
    if (targetRedirect) {
      const targetUrl = new URL(targetRedirect, url.origin)
      targetUrl.search = url.search
      return Response.redirect(targetUrl.toString(), 301)
    }

    // 1. Interceptar endpoints JSON cacheados en KV (SFL + Yakkamon + alias legacy)
    const kvRoute = KV_ROUTE_MAP[url.pathname]
    if (kvRoute) {
      return serveKvJson(request, env, url, kvRoute)
    }

    // Alias temporal para sfl_buds.json estático movido a /api/sfl/
    if (url.pathname === "/api/sfl_buds.json") {
      return fetchCanonicalAsset(request, env, url.origin, "/api/sfl/sfl_buds.json")
    }

    // 1b. Proxy cacheado de metadata oficial de Monster Genesis (/api/yakka/metadata/:id)
    const yakkaMetaMatch = url.pathname.match(/^\/api\/yakka\/metadata\/(\d+)$/)
    if (yakkaMetaMatch) {
      return serveYakkaMetadata(request, ctx, yakkaMetaMatch[1])
    }

    // 1c. Detección ligera de país para anuncios regionales (sin cookies ni rastreo)
    if (url.pathname === "/api/geo") {
      const country = request.cf?.country || "XX"
      return new Response(JSON.stringify({ country }), {
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          "Cache-Control": "no-store",
          "X-Robots-Tag": "noindex",
        },
      })
    }

    // 1d. Contador anónimo de clics en anuncios (POST) y consulta agregada (GET)
    if (url.pathname === "/api/ads/click") {
      return handleAdClick(request, env)
    }

    if (url.pathname === "/api/ads/stats") {
      return serveAdsStats(request, env, url)
    }

    // 1e. Historial oficial de sorteos (GET público con caché Edge + POST/DELETE admin en KV)
    if (url.pathname === "/api/giveaways") {
      return serveGiveawaysPublic(request, env, ctx)
    }

    if (url.pathname === "/api/admin/giveaways") {
      return handleAdminGiveaways(request, env, url)
    }

    // 2. Endpoints privados (POST + Bearer ADMIN_TOKEN) para forzar actualización inmediata
    if (url.pathname === "/api/admin/refresh-sfl") {
      if (request.method !== "POST") {
        return new Response(JSON.stringify({ error: "Method not allowed" }), {
          status: 405,
          headers: { ...PRIVATE_ADMIN_HEADERS, Allow: "POST" },
        })
      }
      const authError = await requireAdminToken(request, env)
      if (authError) return authError

      if (url.searchParams.get("purge") === "1" && env?.SFL_KV) {
        await env.SFL_KV.delete("sfl_data")
        await env.SFL_KV.delete("sfl_dashboard")
      }
      const result = await refreshSflData(env)
      return new Response(JSON.stringify(result, null, 2), {
        headers: PRIVATE_ADMIN_HEADERS,
      })
    }

    if (url.pathname === "/api/admin/refresh-yakka") {
      if (request.method !== "POST") {
        return new Response(JSON.stringify({ error: "Method not allowed" }), {
          status: 405,
          headers: { ...PRIVATE_ADMIN_HEADERS, Allow: "POST" },
        })
      }
      const authError = await requireAdminToken(request, env)
      if (authError) return authError

      if (url.searchParams.get("purge") === "1" && env?.SFL_KV) {
        await env.SFL_KV.delete("yakka_data")
      }
      const result = await refreshYakkaData(env, { force: true })
      return new Response(JSON.stringify(result, null, 2), {
        headers: PRIVATE_ADMIN_HEADERS,
      })
    }

    // 3. Todo lo demás lo sirve la CDN estática de Astro
    const assetResponse = await env.ASSETS.fetch(request)
    if (url.pathname.startsWith("/api/")) {
      return withNoIndex(assetResponse)
    }

    // 4. Si la ruta no existe, servir la vista 404 localizada (ES o EN) manteniendo HTTP 404
    if (
      assetResponse.status === 404 &&
      (request.method === "GET" || request.method === "HEAD") &&
      !/\.(?:avif|css|gif|ico|jpe?g|js|json|map|mjs|pdf|png|svg|txt|webmanifest|webp|woff2?|xml)$/i.test(
        url.pathname,
      )
    ) {
      const isEnRoute = url.pathname === "/en" || url.pathname.startsWith("/en/")
      const candidates = isEnRoute ? ["/en/404/", "/en/404"] : ["/404", "/404.html"]
      for (const candidate of candidates) {
        const notFoundAssetUrl = new URL(candidate, url.origin)
        const notFoundPage = await env.ASSETS.fetch(new Request(notFoundAssetUrl.toString()))
        if (notFoundPage.ok) {
          const headers = new Headers(notFoundPage.headers)
          headers.set("X-Robots-Tag", "noindex")
          return new Response(request.method === "HEAD" ? null : notFoundPage.body, {
            status: 404,
            headers,
          })
        }
      }
    }

    return assetResponse
  },

  async scheduled(event, env, ctx) {
    ctx.waitUntil(Promise.allSettled([refreshSflData(env), refreshYakkaData(env)]))
  },
}

/**
 * Función que consulta Sunflower Land y actualiza los precios en Cloudflare KV
 */
async function refreshSflData(env) {
  const headers = {
    "User-Agent": "Mozilla/5.0 (compatible; 0xLenadorBot/1.0)",
  }
  if (env.SFL_API_KEY) {
    headers["x-api-key"] = env.SFL_API_KEY
  }

  const results = {
    executedAt: new Date().toISOString(),
    dashboard: "pending",
    sfl_data: "pending",
  }

  // Consultar el reporte de actividad de mercado (Community API oficial con x-api-key)
  try {
    const liveRes = await fetch("https://api.sunflower-land.com/data?type=marketplaceActivity", {
      headers,
    })
    if (liveRes.ok) {
      const liveJson = await liveRes.json()
      const reports = liveJson?.data?.reports
      const flowerPrice = liveJson?.data?.flowerPrice

      if (reports && typeof reports === "object") {
        const allReportKeys = Object.keys(reports)
        if (allReportKeys.length > 0) {
          // Priorizar claves YYYY-MM-DD ordenadas cronológicamente para tomar siempre
          // el corte UTC más reciente si la API devuelve dos días en transición de medianoche.
          const isoDateKeys = allReportKeys.filter((k) => /^\d{4}-\d{2}-\d{2}$/.test(k)).sort()
          const latestKey =
            isoDateKeys.length > 0
              ? isoDateKeys[isoDateKeys.length - 1]
              : allReportKeys.sort()[allReportKeys.length - 1]
          const report = reports[latestKey]
          const liveItems = report?.items
          const totals = report?.totals

          // 1. Actualizar sfl_data.json en KV
          // Siempre cargar primero el archivo base desde ASSETS (dist/api/sfl/sfl_data.json).
          // Esto conserva las métricas móviles limpias (volume24h, trades24h, 7d) del snapshot diario
          // e integra automáticamente cualquier ítem nuevo añadido al repositorio.
          let baseData = null
          try {
            const assetRes = await env.ASSETS.fetch(
              new Request("https://0xlenador.xyz/api/sfl/sfl_data.json"),
            )
            if (assetRes.ok) {
              baseData = await assetRes.json()
            }
          } catch (_) {}

          // Fallback a KV únicamente si ASSETS falla, saneando métricas 24h contaminadas
          if (!baseData) {
            const cachedData = await env.SFL_KV.get("sfl_data")
            if (cachedData) {
              try {
                baseData = JSON.parse(cachedData)
                if (baseData?.items && typeof baseData.items === "object") {
                  for (const it of Object.values(baseData.items)) {
                    if (!it || typeof it !== "object") continue
                    if (it.volume > 0 && it.volume24h >= it.volume) {
                      it.volume24h = 0
                    }
                    if (it.trades > 0 && it.trades24h >= it.trades) {
                      it.trades24h = 0
                    }
                  }
                }
              } catch (_) {}
            }
          }

          if (baseData && baseData.items) {
            baseData.lastUpdated = new Date().toISOString()
            if (
              typeof flowerPrice === "number" &&
              Number.isFinite(flowerPrice) &&
              flowerPrice > 0
            ) {
              baseData.flowerPrice = flowerPrice
            }

            if (liveItems && typeof liveItems === "object") {
              for (const [key, item] of Object.entries(liveItems)) {
                const target = baseData.items[key]
                if (!target || !item || typeof item !== "object") continue

                const curVolume =
                  typeof target.volume === "number" && Number.isFinite(target.volume)
                    ? target.volume
                    : 0
                const curTrades =
                  typeof target.trades === "number" && Number.isFinite(target.trades)
                    ? target.trades
                    : 0

                // Si el reporte trae menos trades o volumen acumulado que el snapshot actual,
                // proviene de un corte anterior: omitir también latestSale para no regresar precio.
                const isStaleItem =
                  (typeof item.trades === "number" &&
                    Number.isFinite(item.trades) &&
                    item.trades < curTrades) ||
                  (typeof item.volume === "number" &&
                    Number.isFinite(item.volume) &&
                    item.volume < curVolume)
                if (isStaleItem) continue

                if (
                  typeof item.latestSale === "number" &&
                  Number.isFinite(item.latestSale) &&
                  item.latestSale > 0
                ) {
                  target.currentPrice = item.latestSale
                }

                if (
                  typeof item.volume === "number" &&
                  Number.isFinite(item.volume) &&
                  item.volume >= curVolume
                ) {
                  target.volume = item.volume
                }

                if (
                  typeof item.trades === "number" &&
                  Number.isFinite(item.trades) &&
                  item.trades >= curTrades
                ) {
                  target.trades = item.trades
                }
              }
            }

            await env.SFL_KV.put("sfl_data", JSON.stringify(baseData))
            results.sfl_data = "success"
          } else {
            results.sfl_data = "error: no se encontró baseData para fusionar"
          }

          // 2. Actualizar sfl_dashboard.json en KV (volumen y trades oficiales acumulados)
          // Cargar tanto ASSETS (3.3 KB, estructura/topTrades/owners del build) como KV (3.3 KB,
          // último acumulado vivo) para garantizar piso monotónico real y actualización atómica.
          let assetDashboard = null
          try {
            const assetDashRes = await env.ASSETS.fetch(
              new Request("https://0xlenador.xyz/api/sfl/sfl_dashboard.json"),
            )
            if (assetDashRes.ok) {
              assetDashboard = await assetDashRes.json()
            }
          } catch (_) {}

          let cachedDashRaw = null
          let kvDashboard = null
          try {
            cachedDashRaw = await env.SFL_KV.get("sfl_dashboard")
            if (cachedDashRaw) {
              kvDashboard = JSON.parse(cachedDashRaw)
            }
          } catch (_) {}

          const baseDashboard =
            assetDashboard && typeof assetDashboard === "object"
              ? assetDashboard
              : kvDashboard && typeof kvDashboard === "object"
                ? kvDashboard
                : null

          if (baseDashboard) {
            const toFiniteNonNeg = (v) =>
              typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : 0

            const curDashVolume = Math.max(
              toFiniteNonNeg(assetDashboard?.volume),
              toFiniteNonNeg(kvDashboard?.volume),
            )
            const curDashTrades = Math.max(
              toFiniteNonNeg(assetDashboard?.trades),
              toFiniteNonNeg(kvDashboard?.trades),
            )

            const nextVolume = totals?.volume
            const nextTrades = totals?.trades
            const hasValidTotals =
              typeof nextVolume === "number" &&
              Number.isFinite(nextVolume) &&
              nextVolume > 0 &&
              nextVolume >= curDashVolume &&
              typeof nextTrades === "number" &&
              Number.isFinite(nextTrades) &&
              nextTrades > 0 &&
              nextTrades >= curDashTrades

            if (hasValidTotals) {
              baseDashboard.volume = nextVolume
              baseDashboard.trades = nextTrades
              const nextDashRaw = JSON.stringify(baseDashboard)
              if (nextDashRaw !== cachedDashRaw) {
                await env.SFL_KV.put("sfl_dashboard", nextDashRaw)
              }
              results.dashboard = "success (community-totals)"
            } else {
              results.dashboard = "skipped: totales incompletos o menores al acumulado actual"
            }
          } else {
            results.dashboard = "skipped: base dashboard no disponible"
          }
        }
      }
    } else {
      results.sfl_data = `error: status ${liveRes.status}`
      results.dashboard = `skipped: api status ${liveRes.status}`
    }
  } catch (e) {
    results.sfl_data = `error: ${e.message}`
    results.dashboard = `error: ${e.message}`
  }

  return results
}

/**
 * Consulta signups, leaderboard final y Ronin RPC (totalSupply) como máximo 1 vez cada 24h y guarda en Cloudflare KV
 */
async function refreshYakkaData(env, { force = false } = {}) {
  const results = {
    executedAt: new Date().toISOString(),
    yakka_data: "pending",
  }

  let kvParsed = null
  const cached = await env.SFL_KV.get("yakka_data")
  if (cached) {
    try {
      kvParsed = JSON.parse(cached)
    } catch (_) {}
  }

  let assetYakka = null
  try {
    const assetRes = await env.ASSETS.fetch(
      new Request("https://0xlenador.xyz/api/yakka/yakka_data.json"),
    )
    if (assetRes.ok) {
      assetYakka = await assetRes.json()
    }
  } catch (_) {}

  if (!force && kvParsed?.lastUpdated) {
    const lastTs = Date.parse(kvParsed.lastUpdated)
    const assetTs = assetYakka?.lastUpdated ? Date.parse(assetYakka.lastUpdated) : Number.NaN
    const assetIsNewer = Number.isFinite(assetTs) && Number.isFinite(lastTs) && assetTs > lastTs
    if (
      !assetIsNewer &&
      Number.isFinite(lastTs) &&
      Date.now() - lastTs < YAKKA_REFRESH_INTERVAL_MS
    ) {
      results.yakka_data = "skipped (<24h)"
      return results
    }
  }

  let baseYakka = assetYakka ? structuredClone(assetYakka) : kvParsed

  // Si ASSETS cargó estructura nueva (ej. catalogCounts) y KV ya tenía métricas vivas previas,
  // usar las métricas vivas de KV como piso de respaldo por si alguna fuente externa falla.
  if (assetYakka && kvParsed && typeof kvParsed === "object") {
    if (kvParsed.signups && typeof kvParsed.signups.claimed === "number") {
      baseYakka.signups = { ...baseYakka.signups, ...kvParsed.signups }
    }
    if (kvParsed.earlyAccess && typeof kvParsed.earlyAccess === "object") {
      baseYakka.earlyAccess = { ...baseYakka.earlyAccess, ...kvParsed.earlyAccess }
    }
    if (
      typeof kvParsed.ronin?.genesisTotalSupply === "number" &&
      kvParsed.ronin.genesisTotalSupply >= (baseYakka.ronin?.genesisTotalSupply || 0)
    ) {
      baseYakka.ronin = {
        ...baseYakka.ronin,
        genesisTotalSupply: kvParsed.ronin.genesisTotalSupply,
      }
    }
  }

  if (!baseYakka) {
    baseYakka = {
      source: "https://api.yakkamon.com",
      ronin: {
        genesisContract: YAKKA_GENESIS_CONTRACT,
        genesisTotalSupply: 22000,
        metadataBaseUrl: "https://api.yakkamon.com/metadata/",
      },
      earlyAccess: {},
      signups: {},
    }
  }

  delete baseYakka.flowerPrice
  delete baseYakka.flowerFetchedAt
  delete baseYakka.announcements

  const reqHeaders = { "User-Agent": "Mozilla/5.0 (compatible; 0xLenadorBot/1.0)" }

  const [signupsRes, lbRes, rpcRes] = await Promise.allSettled([
    fetch("https://api.yakkamon.com/signups", { headers: reqHeaders }),
    fetch("https://api.yakkamon.com/leaderboard/final", { headers: reqHeaders }),
    fetch(RONIN_RPC_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        jsonrpc: "2.0",
        method: "eth_call",
        params: [{ to: YAKKA_GENESIS_CONTRACT, data: "0x18160ddd" }, "latest"],
        id: 1,
      }),
    }),
  ])

  let updatedParts = 0

  if (signupsRes.status === "fulfilled" && signupsRes.value.ok) {
    const signups = await signupsRes.value.json().catch(() => null)
    if (signups && typeof signups.claimed === "number") {
      baseYakka.signups = {
        claimed: signups.claimed,
        remaining: signups.remaining ?? 0,
        total: signups.total ?? 500000,
        tier: signups.tier ?? "BASIC",
      }
      updatedParts += 1
    }
  }

  if (lbRes.status === "fulfilled" && lbRes.value.ok) {
    const lb = await lbRes.value.json().catch(() => null)
    if (lb && typeof lb.total === "number") {
      const wave1Limit = lb.firstWave ?? baseYakka.earlyAccess?.wave1Limit ?? 1000
      const wave2Limit = lb.secondWave ?? baseYakka.earlyAccess?.wave2Limit ?? 5000
      const wave3Limit = lb.thirdWave ?? baseYakka.earlyAccess?.wave3Limit ?? 20000
      const admittedCount = lb.admitted ?? baseYakka.earlyAccess?.admittedCount ?? 1028
      const status =
        admittedCount > wave2Limit
          ? "wave-3-live"
          : admittedCount > wave1Limit
            ? "wave-2-live"
            : baseYakka.earlyAccess?.status || "wave-1-live"

      baseYakka.earlyAccess = {
        ...baseYakka.earlyAccess,
        status,
        wave1Limit,
        wave2Limit,
        wave3Limit,
        totalRanked: lb.total,
        admittedCount,
      }
      updatedParts += 1
    }
  }

  if (rpcRes.status === "fulfilled" && rpcRes.value.ok) {
    const rpc = await rpcRes.value.json().catch(() => null)
    if (rpc && typeof rpc.result === "string" && rpc.result.startsWith("0x")) {
      const supply = Number.parseInt(rpc.result, 16)
      if (Number.isFinite(supply) && supply > 0) {
        baseYakka.ronin = {
          ...baseYakka.ronin,
          genesisContract: YAKKA_GENESIS_CONTRACT,
          genesisTotalSupply: supply,
        }
        updatedParts += 1
      }
    }
  }

  if (updatedParts > 0) {
    baseYakka.lastUpdated = new Date().toISOString()
    await env.SFL_KV.put("yakka_data", JSON.stringify(baseYakka))
    results.yakka_data = `success (${updatedParts} sources)`
  } else if (force && baseYakka) {
    baseYakka.lastUpdated = kvParsed?.lastUpdated || new Date().toISOString()
    const nextRaw = JSON.stringify(baseYakka)
    if (nextRaw !== cached) {
      await env.SFL_KV.put("yakka_data", nextRaw)
      results.yakka_data = "synced static fields (upstream unavailable)"
    } else {
      results.yakka_data = "skipped: sin fuentes actualizadas"
    }
  } else {
    results.yakka_data = "skipped: sin fuentes actualizadas"
  }

  return results
}
