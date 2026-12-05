/**
 * Cloudflare Worker para 0xLeñador
 * - Intercepta /api/sfl/* y /api/yakka/* desde Cloudflare KV (con alias temporal legacy)
 * - Proxea /api/yakka/metadata/:id hacia api.yakkamon.com con caché edge de 1 hora (CORS habilitado)
 * - Ejecuta un Cron Trigger cada 15 min para consultar las APIs de Sunflower Land y Yakkamon
 * - Para cualquier otra ruta, delega directamente a los archivos estáticos de Astro (ASSETS)
 */

const YAKKA_GENESIS_CONTRACT = "0x6d1bc5247ca99d917d91ec52dbbb5ef6c2435107"
const RONIN_RPC_URL = "https://api.roninchain.com/rpc"
const KV_JSON_HEADERS = {
  "Content-Type": "application/json; charset=utf-8",
  "Access-Control-Allow-Origin": "*",
  "Cache-Control": "public, max-age=60, s-maxage=120",
  "X-Data-Source": "cloudflare-kv",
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

async function fetchCanonicalAsset(request, env, origin, canonicalPath) {
  return env.ASSETS.fetch(new Request(new URL(canonicalPath, origin).toString(), request))
}

async function serveKvJson(request, env, url, { kvKey, canonicalPath }) {
  if (url.searchParams.get("purge") === "1") {
    await env.SFL_KV.delete(kvKey)
    return fetchCanonicalAsset(request, env, url.origin, canonicalPath)
  }

  const cached = await env.SFL_KV.get(kvKey)
  if (cached) {
    return new Response(cached, { headers: KV_JSON_HEADERS })
  }

  return fetchCanonicalAsset(request, env, url.origin, canonicalPath)
}

const YAKKA_META_CORS = {
  "Content-Type": "application/json; charset=utf-8",
  "Access-Control-Allow-Origin": "*",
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
    if (cachedRes) return cachedRes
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
  "/faucets.html": "/faucets/",
  "/en/blog/ganarle-a-la-inflacion": "/en/blog/beating-inflation/",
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

    // 2. Endpoints manuales para forzar actualización inmediata (testing o webhook)
    if (url.pathname === "/api/admin/refresh-sfl") {
      if (url.searchParams.get("purge") === "1") {
        await env.SFL_KV.delete("sfl_data")
        await env.SFL_KV.delete("sfl_dashboard")
      }
      const result = await refreshSflData(env)
      return new Response(JSON.stringify(result, null, 2), {
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          "Access-Control-Allow-Origin": "*",
        },
      })
    }

    if (url.pathname === "/api/admin/refresh-yakka") {
      if (url.searchParams.get("purge") === "1") {
        await env.SFL_KV.delete("yakka_data")
      }
      const result = await refreshYakkaData(env)
      return new Response(JSON.stringify(result, null, 2), {
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          "Access-Control-Allow-Origin": "*",
        },
      })
    }

    // 3. Todo lo demás lo sirve la CDN estática de Astro
    return env.ASSETS.fetch(request)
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

      if (reports) {
        const reportKeys = Object.keys(reports)
        if (reportKeys.length > 0) {
          const report = reports[reportKeys[0]]
          const liveItems = report.items
          const totals = report.totals

          // 1. Actualizar sfl_data.json en KV
          // Siempre cargar primero el archivo base desde ASSETS (dist/api/sfl_data.json)
          // Esto garantiza que cualquier ítem nuevo (recursos, coleccionables, wearables)
          // añadido al repositorio se integre automáticamente a la KV.
          let baseData = null
          try {
            const assetRes = await env.ASSETS.fetch(
              new Request("https://0xlenador.xyz/api/sfl/sfl_data.json"),
            )
            if (assetRes.ok) {
              baseData = await assetRes.json()
            }
          } catch (_) {}

          // Fallback a KV si ASSETS no responde
          if (!baseData) {
            const cachedData = await env.SFL_KV.get("sfl_data")
            if (cachedData) {
              try {
                baseData = JSON.parse(cachedData)
              } catch (_) {}
            }
          } else {
            // Si ASSETS cargó correctamente pero KV ya tenía cotizaciones previas,
            // conservar las métricas más recientes de KV para los ítems existentes
            const cachedData = await env.SFL_KV.get("sfl_data")
            if (cachedData) {
              try {
                const kvJson = JSON.parse(cachedData)
                if (kvJson?.items) {
                  for (const [key, kvItem] of Object.entries(kvJson.items)) {
                    if (baseData.items[key] && kvItem.currentPrice) {
                      baseData.items[key].currentPrice = kvItem.currentPrice
                      if (kvItem.volume24h !== undefined)
                        baseData.items[key].volume24h = kvItem.volume24h
                      if (kvItem.trades24h !== undefined)
                        baseData.items[key].trades24h = kvItem.trades24h
                    }
                  }
                }
              } catch (_) {}
            }
          }

          if (baseData && baseData.items) {
            baseData.lastUpdated = new Date().toISOString()
            if (flowerPrice) baseData.flowerPrice = flowerPrice

            if (liveItems) {
              for (const [key, item] of Object.entries(liveItems)) {
                if (baseData.items[key]) {
                  if (item.latestSale !== undefined && item.latestSale !== null) {
                    baseData.items[key].currentPrice = item.latestSale
                  }
                  if (item.volume !== undefined) {
                    baseData.items[key].volume24h = item.volume
                  }
                  if (item.trades !== undefined) {
                    baseData.items[key].trades24h = item.trades
                  }
                }
              }
            }

            await env.SFL_KV.put("sfl_data", JSON.stringify(baseData))
            results.sfl_data = "success"
          } else {
            results.sfl_data = "error: no se encontró baseData para fusionar"
          }

          // 2. Actualizar sfl_dashboard.json en KV (volumen y trades oficiales)
          let baseDashboard = null
          try {
            const assetDashRes = await env.ASSETS.fetch(
              new Request("https://0xlenador.xyz/api/sfl/sfl_dashboard.json"),
            )
            if (assetDashRes.ok) {
              baseDashboard = await assetDashRes.json()
            }
          } catch (_) {}

          if (!baseDashboard) {
            const cachedDash = await env.SFL_KV.get("sfl_dashboard")
            if (cachedDash) {
              try {
                baseDashboard = JSON.parse(cachedDash)
              } catch (_) {}
            }
          }

          if (baseDashboard) {
            if (totals?.volume) baseDashboard.volume = totals.volume
            if (totals?.trades) baseDashboard.trades = totals.trades
            await env.SFL_KV.put("sfl_dashboard", JSON.stringify(baseDashboard))
            results.dashboard = "success (community-totals)"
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
 * Consulta los endpoints públicos de Yakkamon y Ronin RPC y guarda snapshot en Cloudflare KV
 */
async function refreshYakkaData(env) {
  const results = {
    executedAt: new Date().toISOString(),
    yakka_data: "pending",
  }

  let baseYakka = null
  try {
    const assetRes = await env.ASSETS.fetch(
      new Request("https://0xlenador.xyz/api/yakka/yakka_data.json"),
    )
    if (assetRes.ok) {
      baseYakka = await assetRes.json()
    }
  } catch (_) {}

  if (!baseYakka) {
    const cached = await env.SFL_KV.get("yakka_data")
    if (cached) {
      try {
        baseYakka = JSON.parse(cached)
      } catch (_) {}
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
      announcements: [],
    }
  }

  const reqHeaders = { "User-Agent": "Mozilla/5.0 (compatible; 0xLenadorBot/1.0)" }

  const [signupsRes, flowerRes, newsRes, lbRes, rpcRes] = await Promise.allSettled([
    fetch("https://api.yakkamon.com/signups", { headers: reqHeaders }),
    fetch("https://api.yakkamon.com/prices/flower", { headers: reqHeaders }),
    fetch("https://api.yakkamon.com/news", { headers: reqHeaders }),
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

  if (flowerRes.status === "fulfilled" && flowerRes.value.ok) {
    const flower = await flowerRes.value.json().catch(() => null)
    if (flower && typeof flower.usd === "number") {
      baseYakka.flowerPrice = flower.usd
      baseYakka.flowerFetchedAt = flower.fetchedAt ?? Date.now()
      updatedParts += 1
    }
  }

  if (newsRes.status === "fulfilled" && newsRes.value.ok) {
    const news = await newsRes.value.json().catch(() => null)
    if (news && Array.isArray(news.announcements)) {
      baseYakka.announcements = news.announcements.slice(0, 6).map((a) => ({
        id: a.id,
        url: a.url,
        createdAt: a.createdAt,
        author: a.sender?.displayName || a.sender?.username || "Team",
        excerpt: String(a.content || "")
          .replace(/[*_`>#]+/g, "")
          .replace(/\s+/g, " ")
          .trim()
          .slice(0, 140),
      }))
      updatedParts += 1
    }
  }

  if (lbRes.status === "fulfilled" && lbRes.value.ok) {
    const lb = await lbRes.value.json().catch(() => null)
    if (lb && typeof lb.total === "number") {
      baseYakka.earlyAccess = {
        ...baseYakka.earlyAccess,
        wave1Limit: lb.firstWave ?? baseYakka.earlyAccess?.wave1Limit ?? 1000,
        wave2Limit: lb.secondWave ?? baseYakka.earlyAccess?.wave2Limit ?? 5000,
        totalRanked: lb.total,
        admittedCount: lb.admitted ?? baseYakka.earlyAccess?.admittedCount ?? 1028,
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
  } else {
    results.yakka_data = "skipped: sin fuentes actualizadas"
  }

  return results
}
