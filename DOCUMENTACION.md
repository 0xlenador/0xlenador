# Documentación — 0xLeñador

> Última actualización: 2026-12-14

> **Nota operativa:** Las reglas detalladas de desarrollo y checklists para agentes viven en `.agents/rules/` (`core.md`, `i18n.md`, etc.). Este documento resume la arquitectura actual del proyecto sin duplicar esas reglas.

---

## Índice

1. [Visión General](#1-visión-general)
2. [Stack Tecnológico](#2-stack-tecnológico)
3. [Estructura del Proyecto](#3-estructura-del-proyecto)
4. [Contenido, Colecciones y Datos Vivos](#4-contenido-colecciones-y-datos-vivos)
5. [Internacionalización (i18n), SEO y Buscador](#5-internacionalización-i18n-seo-y-buscador)
6. [Sistema de Componentes](#6-sistema-de-componentes)
7. [Estilos y Design System](#7-estilos-y-design-system)
8. [Deploy, Worker y Automatizaciones](#8-deploy-worker-y-automatizaciones)
9. [Comandos Útiles](#9-comandos-útiles)

---

## 1. Visión General

**0xLeñador** (`https://0xlenador.xyz`) es un hub operativo bilingüe (ES/EN) de **herramientas, calculadoras, dashboards de datos, directorios curados y contenido educativo** enfocado en mercados cripto, gaming Web3 (Sunflower Land, Yakkamon) y finanzas tradicionales. Prioriza densidad de datos, velocidad estática y utilidad operativa por encima de un formato comercial o blog genérico.

---

## 2. Stack Tecnológico

| Herramienta             | Uso                                                                             |
| ----------------------- | ------------------------------------------------------------------------------- |
| Astro v7                | Framework SSG (Static Site Generation)                                          |
| Tailwind CSS v4         | Estilos utility-first vía `@tailwindcss/vite` + clases en `src/styles/main.css` |
| TypeScript + Vanilla JS | Tipado estricto y lógica cliente sin frameworks UI externos (sin React/Vue)     |
| MDX                     | Guías operativas y artículos con componentes interactivos                       |
| Pagefind                | Búsqueda full-text estática (`astro-pagefind`) combinada con índice curado      |
| Sharp (`astro:assets`)  | Optimización de imágenes en build-time                                          |
| `astro-icon` + Lucide   | Iconografía SVG compilada en build                                              |
| Cloudflare Workers + KV | Hosting principal (`ASSETS`), caché KV (`SFL_KV`), proxy API y `REDIRECTS_301`  |
| GitHub Actions          | CI/CD (`deploy.yml`) y crons/webhooks de actualización de datos                 |
| `pnpm` + Prettier       | Gestor de paquetes obligatorio y formateo (`semi: false`, `printWidth: 100`)    |

---

## 3. Estructura del Proyecto

```text
├── .agents/rules/        # Reglas operativas vivas para agentes (core.md, i18n.md, ...)
├── .github/workflows/    # CI/CD (deploy.yml) y bots (fetch_stocks, sfl_cron, add-tweet)
├── data/sfl_history/     # Historial semestral SFL actualizado por cron
├── public/               # Assets estáticos (robots.txt, img/, api/sfl/, api/yakka/)
├── scripts/              # Scripts de datos y utilidades (ver scripts/README.md)
├── src/
│   ├── assets/           # Imágenes procesadas por Astro
│   ├── components/       # UI global (Navbar, NavbarSearch, Footer, CoinGeckoUpdater...)
│   │   ├── activo/       # Bloques de fichas de activos
│   │   ├── blog/         # Cabecera, TOC, artículos relacionados y compartir
│   │   ├── buttons/      # Botones y enlaces reutilizables
│   │   ├── guias/        # Componentes MDX de guías/operaciones
│   │   ├── home/         # Secciones de portada
│   │   ├── intrinseco/   # Calculadora de valor intrínseco
│   │   ├── sfl/          # Módulos interactivos de Sunflower Land
│   │   ├── tesis/        # Tarjetas de tesis/activos
│   │   ├── ui/           # Primitivos de interfaz
│   │   └── views/        # Vistas compartidas ES/EN (*View.astro)
│   ├── content/          # Content Collections (blog/, guias/, data/)
│   ├── data/             # Catálogos y datos tipados (ecosystem.ts, yakkamon.ts, yakkadex.ts)
│   ├── i18n/             # Micro-diccionarios locales/{es,en}/, ui.ts y utils.ts
│   ├── layouts/          # Layout.astro (único layout global)
│   ├── lib/              # Lógica pura/cliente (content.ts, navbarSearch.ts, sfl/, yakkamon/)
│   ├── pages/            # Wrappers de rutas ES, EN (/en/), RSS y search-index-[lang].json.ts
│   ├── styles/           # main.css (tokens @theme inline y utilidades custom)
│   └── worker/           # index.js (Cloudflare Worker: KV, proxy metadata, 301, cron)
├── astro.config.mjs      # Configuración Astro, i18n, sitemap, Pagefind y proxy Vite dev
└── wrangler.jsonc        # Configuración Cloudflare Workers, Static Assets y cron cada 15m
```

---

## 4. Contenido, Colecciones y Datos Vivos

Las colecciones se validan con Zod en `src/content.config.ts`:

- **`blog`**: `src/content/blog/{es,en}/{slug}/index.{md,mdx}`
- **`guias`**: `src/content/guias/{es,en}/{slug}.mdx`
- **`watchlist`**: `src/content/data/watchlist/*.json`
- **`sfl`**: `src/content/data/sfl/*.json` (excluye `buds.json`)

**Datos generados automáticamente (no editar manualmente):**

| Archivo / Ruta                                                             | Fuente automática                                                          |
| -------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| `src/content/data/stocks_data.json`                                        | `fetch_stocks.yml` (diario `08:23 UTC`, Python `yfinance`)                 |
| `src/content/data/sfl/buds.json`, `public/api/sfl/*`, `data/sfl_history/*` | `sfl_cron.yml` (diario `00:00 UTC`, Node.js)                               |
| `src/content/data/x_feed.json`                                             | `add-tweet.yml` (webhook `repository_dispatch` + traducción automática)    |
| `src/content/data/directory.json`                                          | `pnpm run update-links` (generado desde `0xL-links-ref.tsv` y `noref.tsv`) |

---

## 5. Internacionalización (i18n), SEO y Buscador

- **Rutas bilingües:** Español como idioma por defecto sin prefijo (`/blog/`, `/activos/`) e Inglés bajo `/en/` (`/en/blog/`, `/en/watchlist/`), configurado con `prefixDefaultLocale: false` y `trailingSlash: "ignore"` en `astro.config.mjs`.
- **Canonical, `hreflang` y Sitemap:** `Layout.astro` y `astro.config.mjs` (con `src/lib/sitemapHelpers.mjs` y `src/i18n/utils.ts`) normalizan URLs con `/` final. Las páginas con `noindex` se excluyen del sitemap.
- **Buscador global:** `NavbarSearch.astro` + `src/lib/navbarSearch.ts` combinan el índice bilingüe bajo demanda `/search-index-{es,en}.json` (construido desde `src/data/ecosystem.ts`) con Pagefind (`data-pagefind-body` activo solo en páginas indexables y `data-pagefind-ignore="all"` en chrome global).
- Para checklists y reglas paso a paso, consultar `.agents/rules/i18n.md` y las reglas de `.agents/rules/`.

---

## 6. Sistema de Componentes

El proyecto separa responsabilidades en **3 capas**:

1. **`src/pages/` y `src/pages/en/`:** wrappers finos encargados de metadatos SEO, JSON-LD y montaje de `<Layout>`. *(Existen excepciones legacy aún sin migrar a `*View.astro`, como `directorio.astro`y`autor.astro`.)\*
2. **`src/components/views/*View.astro`:** vista única compartida entre ES y EN.
3. **`src/data/` y `src/lib/<dominio>/`:** lógica de negocio, cálculos y utilidades de cliente.

**Componentes globales en `Layout.astro`:** `Navbar` (incluye `NavbarSearch` y `LanguageSwitcher`), `Footer`, `BackToTop`, `LanguageSuggestionBanner` y `CoinGeckoUpdater` (motor centralizado de precios/sparklines con caché `localStorage` de 15 min y evento `coingecko-data-ready`).

---

## 7. Estilos y Design System

Definidos en `src/styles/main.css`:

- **Tokens `@theme inline`:** `terminal-bg` (`#141414`), `terminal-surface` (`#1e1e1e`), `terminal-elevated` (`#282828`), `terminal-border` (`#2a2a2a`), `terminal-border-subtle` (`#1f1f1f`), `terminal-text` (`#f7faf7`), `terminal-secondary` (`#a8b2c1`), `terminal-muted` (`#8892a2`), `terminal-subtle` (`#6b7585`), `terminal-dim` (`#4a5260`).
- **Tipografía y utilidades:** base `ui-monospace` para estética terminal, `.font-sans-override` para lectura larga, `.pixelated` para sprites pixel-art, además de `.hub-card`, `.tool-card`, `.dashboard-card`, `.ops-table`, `.badge-active`, `.badge-routine`, `.badge-claimed`, `.custom-scrollbar`, `.no-scrollbar` y `.section-prompt`.
- `/design` (`src/pages/design.astro`) es un sandbox visual aislado, no una página de producción.

---

## 8. Deploy, Worker y Automatizaciones

- **Producción (`0xlenador.xyz`):** Push a `main` (o finalización exitosa de `SFL Mercado Updater` / `Add Tweet to Feed`) dispara `.github/workflows/deploy.yml`, que compila Astro con Node 22 + `pnpm`, despliega exclusivamente a **Cloudflare Workers** (`workers_dev: false`), sincroniza secretos (`SFL_API_KEY`, `ADMIN_TOKEN`) y refresca KV de inmediato mediante `POST /api/admin/refresh-sfl` y `POST /api/admin/refresh-yakka` autenticados con `Bearer ADMIN_TOKEN`.
- **Cloudflare Worker (`src/worker/index.js`):** sirve redirecciones `REDIRECTS_301` y páginas `404` localizadas (ES/EN), gestiona caché KV (`SFL_KV`) con cron cada 15 minutos (`sfl_data.json`, `sfl_dashboard.json`, `yakka_data.json`), expone rutas públicas ligeras (`GET /api/geo`, `POST /api/ads/click`, `GET /api/giveaways`), protege endpoints privados (`GET /api/ads/stats`, `POST /api/admin/refresh-sfl` y `POST /api/admin/refresh-yakka` con `ADMIN_TOKEN`; `/api/admin/giveaways` con `GIVEAWAYS_ADMIN_KEY`), proxea `/api/yakka/metadata/:id` con caché edge (replicado en desarrollo por `vite.server.proxy`) y delega el resto a `ASSETS`.

---

## 9. Comandos Útiles

| Comando                 | Descripción                                                         |
| ----------------------- | ------------------------------------------------------------------- |
| `pnpm dev`              | Servidor local en `http://localhost:4321`                           |
| `pnpm build`            | Compila el sitio estático y el índice de Pagefind en `./dist/`      |
| `pnpm preview`          | Previsualiza el build compilado localmente                          |
| `pnpm format`           | Formatea el repositorio con Prettier                                |
| `pnpm format:check`     | Verifica formato con Prettier sin modificar archivos                |
| `pnpm lint`             | Ejecuta ESLint (`--max-warnings 0`)                                 |
| `pnpm run update-links` | Regenera `src/content/data/directory.json` desde los TSV de enlaces |
