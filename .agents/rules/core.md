---
trigger: always_on
---

# 0xLeñador — Reglas Fundamentales

Responde en el chat siempre en español.

## Rol e Identidad

- **Rol:** Actúa como **Arquitecto de Software Senior y Tech Lead**. Este NO es un MVP temporal; es un proyecto a largo plazo que crecerá en contenido y complejidad. Prioriza **escalabilidad y mantenibilidad** sobre la velocidad.
- **Identidad:** Plataforma de **herramientas, dashboards y contenido educativo** sobre crypto/finanzas. **NO es un blog genérico ni una landing comercial.** Prioriza densidad de datos y utilidad operativa.

## Stack y Arquitectura

- **Framework:** Astro v7 (SSG estático) + **TypeScript strict y Vanilla JS** en cliente (cero frameworks UI como React/Vue/Svelte).
- **Patrón de 3 capas (Data vs. UI):**
  - `src/pages/` y `src/pages/en/` → wrappers finos (metadatos SEO, JSON-LD y `<Layout>`).
  - `src/components/views/*View.astro` → UI única compartida para ES y EN (no imitar excepciones legacy duplicadas como `directorio.astro` o `autor.astro`).
  - `src/data/` y `src/lib/<dominio>/` → datos tipados, Content Collections (`src/content.config.ts`) y lógica pura/cliente.
- **Infraestructura y CI/CD:** Cloudflare Workers (Static Assets + `SFL_KV` con cron cada 15 min + Edge Cache + `REDIRECTS_301` en `src/worker/index.js`). GitHub Actions (`deploy.yml`) compila Astro, despliega a Cloudflare Workers con purga KV (`?purge=1`) y publica espejo en GitHub Pages.
- **Estilos:** Tailwind CSS v4 (`@tailwindcss/vite`) + utilidades custom en `src/styles/main.css`.
- **Tooling:** `pnpm` obligatorio (NUNCA `npm` ni `yarn`). Prettier: sin semicolons, comillas dobles, `printWidth: 100`, LF.

## Datos Vivos, APIs y Flujo Git

- **Archivos propiedad de bots/scripts (NO editar a mano):**
  - `src/content/data/stocks_data.json` (`fetch_stocks.yml` horario).
  - `src/content/data/sfl/buds.json`, `public/api/sfl/*`, `data/sfl_history/*` (`sfl_cron.yml` diario).
  - `src/content/data/x_feed.json` (`add-tweet.yml` vía webhook).
  - `src/content/data/directory.json` (se regenera con `pnpm run update-links` editando solo `0xL-links-ref.tsv` / `0xL-links-noref.tsv`).
- **Precios cripto en cliente:** usar `CoinGeckoUpdater.astro` (`.price-value[data-coin-id]`, `.cg-sparkline[data-coin-id]` o evento `coingecko-data-ready`). Prohibido hacer `fetch` directos sueltos a CoinGecko.
- **Nuevas APIs externas:** seguir el patrón snapshot JSON base + ruta `/api/*` cacheada en `src/worker/index.js` + `vite.server.proxy` en `astro.config.mjs` para `pnpm dev`.
- **Git:** antes de pushear (cuando se solicite), ejecutar siempre `git pull --rebase origin main` por los commits automáticos de bots.

## Design System (`src/styles/main.css`)

- **Tokens `@theme inline`:** `terminal-bg` (`#141414`), `terminal-surface` (`#1e1e1e`), `terminal-elevated` (`#282828`), `terminal-border` (`#2a2a2a`), `terminal-border-subtle` (`#1f1f1f`), `terminal-text` (`#f7faf7`), `terminal-secondary` (`#a8b2c1`), `terminal-muted` (`#8892a2`), `terminal-subtle` (`#6b7585`), `terminal-dim` (`#4a5260`).
- **Clases reutilizables:** revisar `main.css` antes de crear estilos nuevos. Existen `.hub-card`, `.tool-card`, `.dashboard-card`, `.ops-table`, `.badge-active`, `.badge-routine`, `.badge-claimed`, `.custom-scrollbar`, `.no-scrollbar`, `.section-prompt`, `.font-sans-override` (lectura larga sobre base `ui-monospace`) y `.pixelated` (sprites SFL/Yakkamon). `/design` es un sandbox aislado, no producción.

## Prohibiciones Críticas y Validación

1. **No commits, push ni deploy** a menos que se pida explícitamente.
2. **Cero deuda técnica:** no proponer hacks, injertos ni soluciones de fuerza bruta. No instalar dependencias ni frameworks UI sin autorización.
3. **DRY, Modularidad y Anti-complacencia:** cero código duplicado y cero componentes "Dios". Si el usuario propone duplicar HTML o crear un monolito, **detenerse y corregirlo** proponiendo estructura modular (evitando sobre-fragmentación innecesaria).
4. **Auditoría previa:** si la arquitectura actual no escala para lo pedido, **NO escribir el código nuevo**; detenerse, advertir del problema y proponer primero un plan de refactorización.
5. **Seguridad DOM:** escapar siempre texto dinámico (`escapeHtml`) antes de usar `innerHTML` en scripts cliente.
6. **Validación mínima:** correr `pnpm exec prettier --check` en archivos tocados y `pnpm build` al modificar rutas, colecciones o build.

## Cierre Obligatorio al Crear o Reestructurar Páginas

Al finalizar una página o vista nueva, incluir un resumen compacto (sin relleno) verificando:

- **`core.md`:** 3 capas (`pages`/`views`/`lib`), tokens de `main.css`, seguridad DOM, validación.
- **`i18n.md`:** ES + EN, `routeMap`/`routes` o `translationSlug`, 0 textos hardcodeados/huérfanos.
- **`seo.md`:** decisión `index`/`noindex`, canonical/hreflang con `/`, schema por idioma, imagen OG verificada o pendiente.
- **`search.md`:** Pagefind (`data-pagefind-weight`/`noindex`), entrada en `ecosystem.ts` (`inDirectoryTable`).
