---
name: senso-seo
description: >-
  Audits any route, page, or view of the project against core.md, i18n.md, seo.md, and search.md.
  Use when the user writes "senso md", "censo md", "seo md", or asks for a comprehensive SEO,
  technical indexability, i18n, and search audit of a URL or newly created page.
---

# Senso SEO — Auditoría Integral Bajo Demanda

Ejecuta esta auditoría en **modo solo lectura** (sin editar archivos salvo que el usuario autorice aplicar los cambios después).

## Paso 1 — Mapear la Ruta Objetivo

Para la ruta o vista indicada (ej. `/ruta/`), localizar todos sus archivos asociados antes de emitir conclusiones:

1. **Rutas y vista:** wrapper ES (`src/pages/...`) y par EN (`src/pages/en/...`) —o archivo en colección (`src/content/blog/`, `guias/`, `data/watchlist/`)— + vista compartida (`src/components/views/*View.astro`).
2. **i18n y ruteo:** diccionarios `src/i18n/locales/{es,en}/`, entradas en `routes` (`src/i18n/ui.ts`), `routeMap` (`src/i18n/utils.ts`) o `translationSlug` + `src/lib/sitemapHelpers.mjs`.
3. **Configuración, buscador y build:** filtro de `sitemap` en `astro.config.mjs`, `REDIRECTS_301` en `src/worker/index.js`, registro en `src/data/ecosystem.ts` y HTML/JSON compilados en `dist/` (si existen).

## Paso 2 — Verificar Contra las 4 Reglas

### A. `core.md` (Arquitectura y calidad)

- Separación en 3 capas (`pages/` → `views/` → `content/data/lib/`) sin vistas duplicadas ni componentes de un solo uso innecesarios.
- Uso de tokens y clases de `src/styles/main.css`, escala de `<h1>` acorde al tipo de vista, reutilización de motores de `Layout.astro` y escape de HTML dinámico antes de `innerHTML`.

### B. `i18n.md` (Paridad bilingüe)

- Existencia de versión ES y EN completas, 0 palabras en español en `locales/en/`, 0 llaves huérfanas y 0 textos hardcodeados o ternarios `lang === "es"` en componentes/scripts.
- Uso de `getLocalizedPath` en enlaces internos compartidos y coherencia de `routes` / `routeMap` / `translationSlug`.

### C. `seo.md` (SEO técnico, indexación y on-page)

- **Indexabilidad:** `index` vs. `noindex` coherente con el filtro de `sitemap` en `astro.config.mjs` y `public/robots.txt`.
- **URLs y `hreflang`:** trailing slash `/` estricto en enlaces, `canonical`, `hreflang` recíproco (`es`, `en`, `x-default`) y JSON-LD; comprobar que ninguna URL o `schema` dentro de `/en/` quede hardcodeada apuntando a español.
- **Imágenes y OG:** confirmar existencia física en `public/` o `src/assets/` de la `og:image` y assets de JSON-LD (preferencia `.jpg`/`.png` `1200×630` con `imageWidth`/`imageHeight`/`imageAlt`; reportar si usa `.webp` temporal).
- **Contenido inicial y DOM ↔ Schema:** en vistas con JS/APIs, validar HTML estático suficiente en compilación (anti Soft-404 / Thin Content) y que todo dato en JSON-LD (`FAQPage`, `HowTo`, etc.) sea visible en el DOM.
- **Enlazado y CWV:** verificar enlaces entrantes desde navegación o Hub padre (≤ 3 clics, no huérfana, `data-astro-prefetch`), `rel="nofollow noopener noreferrer"` en externos dentro de `.astro`, `title` (~50–60) y `description` (~120–160) únicos, único `<h1>` con jerarquía `H1 → H2 → H3`, `width`/`height`, `alt` y `loading="eager"` solo en LCP.

### D. `search.md` (Buscador interno)

- En páginas indexables: `data-pagefind-weight="10"` en el `<h1>`, `data-pagefind-ignore="all"` en overlays/UI global nueva, y registro correcto en `src/data/ecosystem.ts` (`h1`, `tags`, `inDirectoryTable`) si es página `.astro` estática.
- Si existe `dist/`, comprobar presencia en `dist/search-index-{es,en}.json` y exclusión en Pagefind si lleva `noindex`.

## Paso 3 — Formato de Respuesta (Compacto y Accionable)

1. **Tabla de hallazgos verificados** ordenada por severidad (**Crítico** / **Medio** / **Bajo**), citando exactamente `archivo:línea` observada y acción concreta para resolverlo.
2. **Resumen de 4 líneas** (`core.md`, `i18n.md`, `seo.md`, `search.md`) con estado y pendientes reales.
3. **Sugerencia de modelo para ejecutar los arreglos:**
   - **Razonamiento máximo (Extra High / Opus):** si hay fallos multi-archivo (`hreflang`, JSON-LD, thin-content SSR, refactor de capas).
   - **Modelo equilibrado:** para correcciones acotadas sobre un diagnóstico ya cerrado.
   - **Modelo rápido/ligero:** si solo faltan ajustes de copy, longitudes de meta o traducciones JSON.
4. Preguntar al usuario si desea que se apliquen los cambios propuestos.
