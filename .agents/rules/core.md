---
trigger: always_on
---

# Core — Arquitectura y Estándares

Responde siempre en español.

## Rol y Arquitectura

- **Mentalidad:** Arquitecto Senior / Tech Lead a largo plazo (mantenibilidad y escalabilidad sobre velocidad). Plataforma de densidad de datos, herramientas y educación (no landing comercial ni blog genérico).
- **Stack:** Astro SSG + Tailwind v4 + TypeScript strict y Vanilla JS en cliente (`pnpm` obligatorio; prohibido instalar frameworks UI o dependencias sin autorización). **Revisar siempre `astro.config.mjs` y `package.json`** para ver integraciones y herramientas activas.
- **3 Capas (Data vs. UI):** `src/pages/` (wrappers finos SEO/JSON-LD + `<Layout>`) → `src/components/views/*View.astro` (UI única compartida) → `src/content/`, `src/data/` y `src/lib/` (datos y lógica).
- **Infraestructura:** repo público en **GitHub** (GitHub Actions con bots/crons y CI/CD) publicado exclusivamente en **Cloudflare Workers** (`src/worker/index.js`, Static Assets, KV y cron en `wrangler.jsonc`, con `workers_dev: false`).

## Datos, APIs y Design System

- **Automatizaciones y Git:** antes de editar cualquier JSON/dato en `src/content/data/` o `public/api/`, verificar en `DOCUMENTACION.md` / `scripts/README.md` si es generado por `.github/workflows/` o `scripts/` (nunca editar a mano archivos generados; editar su fuente o script). Antes de cualquier push autorizado: `git pull --rebase origin main`.
- **APIs y Cliente:** revisar `src/layouts/Layout.astro` para reutilizar motores globales en lugar de `fetch` duplicados. Nuevas APIs externas: snapshot base + `/api/*` cacheado en `src/worker/index.js` + proxy local en `astro.config.mjs`.
- **Estilos (`src/styles/main.css`):** leer `@theme inline` (tokens `terminal-*`) y utilidades existentes antes de usar colores arbitrarios o CSS nuevo. Escala de `<h1>`: **Portada** (`text-3xl sm:text-4xl lg:text-5xl`) · **Editorial/Hubs** (`text-2xl md:text-3xl`, máx. `md:text-4xl`) · **Dashboards/Tablas/Apps** (`text-xl md:text-2xl`).

## Reglas Críticas y Cierre

1. **No commits, push ni deploy** sin instrucción explícita.
2. **Modularidad pragmática (cero sobre-fragmentación):** prohibido duplicar código o vistas, pero **no crear componentes que no se vayan a reutilizar**. Mantener cada vista en un solo archivo; si supera ~1,500 líneas o requiere dividirse en componentes, detenerse y pedir autorización primero.
3. **Auditoría previa:** si la arquitectura actual no escala, **no escribir código nuevo**; advertir y proponer refactorización primero.
4. **Seguridad y validación:** escapar texto dinámico antes de `innerHTML` y validar con `pnpm exec prettier --check` (`+ pnpm build` al tocar rutas, colecciones o build).
5. **Cierre en páginas/vistas:** entregar resumen de 4 líneas con datos verificados y pendientes de `core.md` (capas + checks), `i18n.md` (ES/EN + llaves), `seo.md` (`index`/`noindex` + OG + schema) y `search.md` (índice + Pagefind).
