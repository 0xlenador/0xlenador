import fs from "node:fs"
import path from "node:path"
import { defineConfig } from "astro/config"
import tailwindcss from "@tailwindcss/vite"
import sitemap from "@astrojs/sitemap"
import mdx from "@astrojs/mdx"
import icon from "astro-icon"
import pagefind from "astro-pagefind"
import rehypeExternalLinks from "rehype-external-links"
import { getAlternateUrl } from "./src/i18n/utils.ts"
import {
  buildBlogSlugMap,
  buildGuiasSlugMap,
  buildSitemapLastmodMap,
} from "./src/lib/sitemapHelpers.mjs"

// ─── Mapas de slugs traducidos y lastmod real (cargados en build-time, costo cero en runtime) ─
// Estructura: { "es/ganarle-a-la-inflacion": "en/beating-inflation", ... }
const blogSlugMap = buildBlogSlugMap()
const guiasSlugMap = buildGuiasSlugMap()
const sitemapLastmodMap = buildSitemapLastmodMap()

// Garantiza trailing slash en cualquier URL (Astro genera /ruta/ siempre)
const ts = (path) => (path === "/" || path.endsWith("/") ? path : path + "/")

/**
 * Dada una URL de blog (ej. /blog/ganarle-a-la-inflacion/) o de operaciones,
 * devuelve las URLs traducidas usando el mapa de slugs.
 * Retorna null si no es una ruta de blog/operaciones dinámica.
 */
function getTranslatedDynamicUrl(pathname) {
  // Blog posts ES: /blog/{slug}/ → /en/blog/{enSlug}/
  const esBlogMatch = pathname.match(/^\/blog\/([^/]+)\/$/)
  if (esBlogMatch) {
    const esKey = `es/${esBlogMatch[1]}`
    const enEntry = blogSlugMap[esKey]
    if (enEntry) {
      const [, enSlug] = enEntry.split("/")
      return {
        es: `/blog/${esBlogMatch[1]}/`,
        en: `/en/blog/${enSlug}/`,
      }
    }
    // Sin translationSlug: apuntar al mismo slug en EN (fallback)
    return { es: pathname, en: `/en/blog/${esBlogMatch[1]}/` }
  }

  // Blog posts EN: /en/blog/{slug}/ → /blog/{esSlug}/
  const enBlogMatch = pathname.match(/^\/en\/blog\/([^/]+)\/$/)
  if (enBlogMatch) {
    const enKey = `en/${enBlogMatch[1]}`
    const esEntry = blogSlugMap[enKey]
    if (esEntry) {
      const [, esSlug] = esEntry.split("/")
      return {
        es: `/blog/${esSlug}/`,
        en: `/en/blog/${enBlogMatch[1]}/`,
      }
    }
    return { es: `/blog/${enBlogMatch[1]}/`, en: pathname }
  }

  // Operaciones ES: /operaciones/{slug}/ → /en/operations/{enSlug}/
  const esOpsMatch = pathname.match(/^\/operaciones\/([^/]+)\/$/)
  if (esOpsMatch) {
    const esKey = `es/${esOpsMatch[1]}`
    const enEntry = guiasSlugMap[esKey]
    const [, enSlug] = enEntry ? enEntry.split("/") : ["en", esOpsMatch[1]]
    return {
      es: `/operaciones/${esOpsMatch[1]}/`,
      en: `/en/operations/${enSlug}/`,
    }
  }

  // Operaciones EN: /en/operations/{slug}/ → /operaciones/{esSlug}/
  const enOpsMatch = pathname.match(/^\/en\/operations\/([^/]+)\/$/)
  if (enOpsMatch) {
    const enKey = `en/${enOpsMatch[1]}`
    const esEntry = guiasSlugMap[enKey]
    const [, esSlug] = esEntry ? esEntry.split("/") : ["es", enOpsMatch[1]]
    return {
      es: `/operaciones/${esSlug}/`,
      en: `/en/operations/${enOpsMatch[1]}/`,
    }
  }

  return null
}

/**
 * Plugin Vite exclusivo de desarrollo local (`pnpm dev`) para probar
 * POST /api/ads/click y GET /api/ads/stats en memoria sin depender de Wrangler.
 */
function devAdsEndpointsPlugin() {
  const memStats = { updatedAt: null, totalClicks: 0, ads: {} }
  const devGiveawaysFile = path.resolve(".astro/dev-giveaways.json")

  const readDevGiveaways = () => {
    try {
      if (fs.existsSync(devGiveawaysFile)) {
        const parsed = JSON.parse(fs.readFileSync(devGiveawaysFile, "utf8"))
        if (Array.isArray(parsed)) return parsed
      }
    } catch {}
    return []
  }

  const writeDevGiveaways = (items) => {
    try {
      fs.mkdirSync(path.dirname(devGiveawaysFile), { recursive: true })
      fs.writeFileSync(devGiveawaysFile, JSON.stringify(items, null, 2), "utf8")
    } catch {}
  }

  return {
    name: "dev-ads-endpoints",
    configureServer(server) {
      server.middlewares.use("/api/giveaways", (req, res, next) => {
        if (req.method !== "GET") return next()
        res.setHeader("Content-Type", "application/json; charset=utf-8")
        res.end(JSON.stringify({ items: readDevGiveaways(), mode: "dev-local" }))
      })

      server.middlewares.use("/api/admin/giveaways", (req, res) => {
        res.setHeader("Content-Type", "application/json; charset=utf-8")
        const auth = String(req.headers.authorization || "")
        const token = auth.startsWith("Bearer ") ? auth.slice(7).trim() : ""
        const expected = String(process.env.GIVEAWAYS_ADMIN_KEY || "").trim()
        if (!token || (expected && token !== expected)) {
          res.statusCode = 401
          res.end(JSON.stringify({ error: "Unauthorized" }))
          return
        }
        if (req.method === "GET") {
          res.end(JSON.stringify({ ok: true, mode: "dev-local" }))
          return
        }
        if (req.method === "POST") {
          let raw = ""
          req.on("data", (chunk) => {
            raw += chunk
            if (raw.length > 49152) req.destroy()
          })
          req.on("end", () => {
            try {
              const item = JSON.parse(raw || "{}")
              if (!item.id || !item.hash || !Array.isArray(item.entries)) {
                res.statusCode = 400
                res.end(JSON.stringify({ error: "Invalid giveaway fields" }))
                return
              }
              const next = [item, ...readDevGiveaways().filter((x) => x.id !== item.id)].slice(
                0,
                50,
              )
              writeDevGiveaways(next)
              res.end(JSON.stringify({ ok: true, items: next, mode: "dev-local" }))
            } catch {
              res.statusCode = 400
              res.end(JSON.stringify({ error: "Malformed JSON" }))
            }
          })
          return
        }
        if (req.method === "DELETE") {
          const reqUrl = new URL(req.url || "/", "http://localhost")
          const id = (reqUrl.searchParams.get("id") || "").trim()
          const next = readDevGiveaways().filter((x) => x.id !== id)
          writeDevGiveaways(next)
          res.end(JSON.stringify({ ok: true, items: next, mode: "dev-local" }))
          return
        }
        res.statusCode = 405
        res.end(JSON.stringify({ error: "Method not allowed" }))
      })

      server.middlewares.use("/api/ads/click", (req, res, next) => {
        if (req.method !== "POST") return next()
        let raw = ""
        req.on("data", (chunk) => {
          raw += chunk
          if (raw.length > 2048) req.destroy()
        })
        req.on("end", () => {
          try {
            const body = JSON.parse(raw || "{}")
            const adId = String(body.id || "")
              .trim()
              .toLowerCase()
            if (!/^[a-z0-9][a-z0-9_-]{1,79}$/.test(adId)) {
              res.statusCode = 400
              res.end(JSON.stringify({ error: "Invalid ad id" }))
              return
            }
            const nowIso = new Date().toISOString()
            const lang = body.lang === "es" || body.lang === "en" ? body.lang : "other"
            const route = String(body.route || "/").slice(0, 100)
            const cur = memStats.ads[adId] || {
              nombre: String(body.nombre || adId).slice(0, 80),
              clase: String(body.clase || "afiliado").slice(0, 24),
              isFallback: Boolean(body.isFallback),
              clicks: 0,
              lastClickAt: nowIso,
              byLang: {},
              byRoute: {},
            }
            cur.clicks += 1
            cur.lastClickAt = nowIso
            cur.byLang[lang] = (cur.byLang[lang] || 0) + 1
            cur.byRoute[route] = (cur.byRoute[route] || 0) + 1
            memStats.ads[adId] = cur
            memStats.totalClicks += 1
            memStats.updatedAt = nowIso

            res.setHeader("Content-Type", "application/json; charset=utf-8")
            res.end(JSON.stringify({ ok: true, mode: "dev-memory", id: adId, clicks: cur.clicks }))
          } catch {
            res.statusCode = 400
            res.end(JSON.stringify({ error: "Malformed JSON" }))
          }
        })
      })

      server.middlewares.use("/api/ads/stats", (req, res, next) => {
        if (req.method !== "GET") return next()
        const expected = String(process.env.ADMIN_TOKEN || "").trim()
        if (expected) {
          const auth = String(req.headers.authorization || "")
          const token = auth.startsWith("Bearer ") ? auth.slice(7).trim() : ""
          if (!token || token !== expected) {
            res.statusCode = 401
            res.setHeader("Content-Type", "application/json; charset=utf-8")
            res.end(JSON.stringify({ error: "Unauthorized" }))
            return
          }
        }
        const ads = Object.entries(memStats.ads)
          .map(([id, data]) => ({ id, ...data }))
          .sort((a, b) => b.clicks - a.clicks)
        res.setHeader("Content-Type", "application/json; charset=utf-8")
        res.end(
          JSON.stringify(
            {
              mode: "dev-memory",
              updatedAt: memStats.updatedAt,
              totalClicks: memStats.totalClicks,
              adsCount: ads.length,
              ads,
            },
            null,
            2,
          ),
        )
      })
    },
  }
}

// https://astro.build/config
export default defineConfig({
  vite: {
    plugins: [tailwindcss(), devAdsEndpointsPlugin()],
    server: {
      proxy: {
        "/api/yakka/metadata": {
          target: "https://api.yakkamon.com",
          changeOrigin: true,
          rewrite: (path) => path.replace(/^\/api\/yakka\/metadata/, "/metadata"),
        },
      },
    },
  },
  site: "https://0xlenador.xyz",
  base: "/",
  trailingSlash: "ignore",

  // ─── Internacionalización (i18n) ────────────────────────────────────────
  // Español = idioma default (sin prefijo de URL)
  // Inglés  = bajo el prefijo /en/
  // Compatible con output estático de GitHub Pages sin configuración extra.
  i18n: {
    defaultLocale: "es",
    locales: ["es", "en"],
    routing: {
      // prefixDefaultLocale: false → / = español, /en/ = inglés
      // Mantiene todas las URLs actuales intactas (SEO preservado).
      prefixDefaultLocale: false,
    },
  },

  // Redirects eliminados intencionalmente (2026-10-01):
  // En output estático (GitHub Pages), Astro genera redirects como páginas HTML
  // con meta-refresh + noindex (status 200), lo cual confunde a Google más que
  // un 404 limpio. Googlebot gastaba crawl budget rastreando 80+ páginas
  // meta-refresh en vez de indexar las páginas reales.
  // Referencia: diagnóstico de Search Console — 80 URLs en "No se ha encontrado (404)"
  // que en realidad devolvían 200 + noindex.
  markdown: {
    rehypePlugins: [
      [
        rehypeExternalLinks,
        {
          target: "_blank",
          rel: ["nofollow", "noopener", "noreferrer"],
        },
      ],
    ],
  },
  integrations: [
    mdx(),
    icon(),
    pagefind(),
    sitemap({
      // Filtrar páginas que no deben estar en el sitemap:
      // - Páginas 404 (/404, /en/404)
      // - Rutas redirect legacy (simulador/, tesis/)
      // - Páginas legales marcadas con noindex (/privacidad/, /terminos/, /en/privacy/, /en/terms/)
      // Nota: /autor/ y /en/author/ se mantienen indexables por señales E-E-A-T y enlazado en JSON-LD.
      filter: (page) => {
        const { pathname } = new URL(page)
        return (
          !pathname.includes("/404") &&
          !pathname.match(/^\/(simulador|tesis)\/$/) &&
          !pathname.match(/^\/(privacidad|terminos)\/$/) &&
          !pathname.match(/^\/en\/(privacy|terms)\/$/)
        )
      },

      serialize(item) {
        const urlObj = new URL(item.url)
        const pathname = urlObj.pathname

        // 1. Intentar resolución específica para rutas dinámicas (blog, operaciones)
        //    que tienen slugs distintos entre idiomas.
        const dynamic = getTranslatedDynamicUrl(pathname)

        let esPath, enPath

        if (dynamic) {
          esPath = dynamic.es
          enPath = dynamic.en
        } else {
          // 2. Fallback: usar getAlternateUrl para rutas estáticas del routeMap
          esPath = ts(getAlternateUrl(urlObj, "es"))
          enPath = ts(getAlternateUrl(urlObj, "en"))
        }

        // Construir hreflang con URLs absolutas y trailing slash garantizado
        item.links = [
          { lang: "es", url: new URL(ts(esPath), urlObj.origin).href },
          { lang: "en", url: new URL(ts(enPath), urlObj.origin).href },
          { lang: "x-default", url: new URL(ts(esPath), urlObj.origin).href },
        ]

        // Inyectar <lastmod> solo cuando existe una fecha editorial verificable
        const canonicalPath = ts(pathname)
        if (sitemapLastmodMap[canonicalPath]) {
          item.lastmod = sitemapLastmodMap[canonicalPath]
        }

        return item
      },
    }),
  ],
})
