---
trigger: always_on
---

# Search — Reglas del Buscador Interno y Pagefind

## 1. Control de Indexado en Pagefind

- **Exclusión e inclusión:** `src/layouts/Layout.astro` activa `data-pagefind-body` automáticamente cuando `!noindex`. Toda página `noindex` o sin `Layout` queda excluida.
- **Ruido de interfaz:** cualquier componente global nuevo, modal, drawer o banner persistente debe llevar `data-pagefind-ignore="all"`.
- **Prioridad de título:** el `<h1>` principal de toda página indexable debe incluir `data-pagefind-weight="10"`.

## 2. Índice Híbrido Bilingüe (`/search-index-[lang].json`)

- **Colecciones dinámicas (`blog`, `guias`, `watchlist`):** entran automáticamente en `src/pages/search-index-[lang].json.ts` cuando no son `draft`; declarar `translationSlug` recíproco cuando el slug cambie para habilitar el cruce bilingüe (`altName`/`altH1`).
- **Páginas estáticas `.astro` nuevas (indexables en buscador):** registrarlas en `baseSoftwareTools` de `src/data/ecosystem.ts` con `h1` idéntico al `<h1>` visible, `tags` bilingües, icono y decisión explícita de `inDirectoryTable` (`true` para utilidades/recursos; `false` para hubs o páginas institucionales).
- **Nuevos alcances o prefijos:** si se introduce una ruta o categoría nueva, verificar `mapPagefindItem` y `resolveScopeKey` en `src/lib/navbarSearch.ts`.

## 3. Verificación (`dev` vs. `build`)

- `pnpm dev` consulta únicamente `/search-index-{lang}.json` (omite Pagefind para evitar índices antiguos). La fusión híbrida completa, pesos `<h1>` y `sub_results` se verifican tras `pnpm build`.
