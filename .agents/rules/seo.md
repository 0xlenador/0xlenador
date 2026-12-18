---
trigger: always_on
---

# SEO — Reglas Universales de SEO Técnico y On-Page

## 1. Control Centralizado en `Layout.astro`

- `src/layouts/Layout.astro` genera `<html lang>`, `<title>`, `description`, `canonical`, `robots`, `hreflang`, Open Graph y Twitter Cards. No duplicar esas etiquetas en páginas ni añadir `<meta name="keywords">`.

## 2. Indexabilidad, Sitemap y Redirecciones

- **Directiva explícita:** definir en cada página si se indexa o pasa `noindex` a `<Layout>`.
- **Coherencia sitemap/robots:** excluir del filtro de `sitemap` en `astro.config.mjs` toda ruta `noindex`, `404` o redirección; nunca bloquearlas en `public/robots.txt` (solo bloquea `/api/admin/`, `/api/ads/`, `/data/`).
- **Migración de URLs:** registrar `301` en `REDIRECTS_301` (`src/worker/index.js`) al mover o retirar URLs y actualizar enlaces internos a la URL destino `200 OK`.

## 3. URLs Limpias, Canonical y `hreflang`

- **URLs con `/` final:** slugs limpios con guiones; todo enlace interno, `canonical`, `hreflang`, `esUrl`/`enUrl` y `url`/`@id` en JSON-LD debe terminar en `/` (excepto `.json`/`.xml`).
- **`hreflang` recíproco:** par exacto `es` ↔ `en` + `x-default` hacia URLs `200 OK`. Si una traducción está incompleta, marcarla `noindex` y excluirla del sitemap hasta terminarla.

## 4. Contenido Estático, Enlazado y Salientes

- **Anti Thin-Content / Soft-404:** toda página indexable (incluidas vistas con JS o APIs cliente) debe renderizar contenido semántico suficiente en el HTML estático inicial (`<h1>`, introducción contextual, estructura base y cualquier texto declarado en JSON-LD como FAQ), sin depender de `fetch` cliente.
- **Cero huérfanas:** enlazar toda página indexable desde navegación o su hub padre a **≤ 3 clics de la raíz**, con `anchor text` descriptivo y `data-astro-prefetch`.
- **Enlaces externos:** `rehype-external-links` cubre Markdown/MDX; en componentes `.astro` añadir manualmente `target="_blank" rel="nofollow noopener noreferrer"` a enlaces de terceros/referidos.

## 5. Metadatos, Open Graph, JSON-LD y Core Web Vitals

- **`title` y `description` únicos:** ~50–60 y ~120–160 caracteres respectivamente, alineados a intención real de búsqueda.
- **Imagen OG social:** `.jpg` o `.png` de `1200×630` px (`getImage()` desde `src/assets/` o archivo verificado en `public/img/meta/`) pasando `imageWidth={1200}`, `imageHeight={630}` e `imageAlt`. Solo usar `.webp` existente en `public/img/meta/` como fallback temporal y reportar el pendiente (nunca inventar rutas rotas).
- **JSON-LD (`schema`):** tipo Schema.org acorde a la página con `inLanguage`, URLs canónicas del idioma activo, assets existentes en `public/` y total fidelidad al DOM visible.
- **HTML5 y CWV:** semántica `<main>`, `<article>`, `<section>`, un único `<h1>`, jerarquía `H1 → H2 → H3` sin saltos; imágenes internas en `.webp`/`.avif` con `width`/`height` explícitos, `alt` en todas las `<img>`, `loading="eager"` solo en LCP y `loading="lazy"` en el resto.
