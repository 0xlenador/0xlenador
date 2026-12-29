# Guía Rápida de Scripts

Todos los comandos se ejecutan desde la **raíz del proyecto** usando `pnpm` o `node` / `python`.

---

## 1. Los que TÚ ejecutas manualmente (uso frecuente)

### Actualizar enlaces del Directorio Web3 (`update-directory.mjs`)

Alimenta la página `/lista-web3/` (`/en/web3-list/`). **Nunca edites `directory.json` a mano**, haz siempre estos 4 pasos:

1. Abre tu hoja de cálculo (Excel / Google Sheets) con las columnas `nombre`, `categoria`, `tags` y `enlace` _(cualquier otra columna se ignora)_.
2. Expórtala como **TSV** (valores separados por tabulaciones) y reemplaza dentro de `src/content/data/`:
   - `0xL-links-ref.tsv` → enlaces con referido _(quedan como `sponsored: true`)_.
   - `0xL-links-noref.tsv` → enlaces normales _(quedan como `sponsored: false`)_.
3. Si agregaste un sitio nuevo, sube su logo a `public/img/cripto/{nombre-en-minusculas-con-guiones}.webp`.
4. Ejecuta en terminal:

```bash
pnpm run update-links
```

Esto regenera automáticamente `src/content/data/directory.json`.

### Actualizar anuncios y afiliados de la cinta (`update-ads.mjs`)

Alimenta el motor de anuncios y la cinta global debajo del Navbar. **Nunca edites `ads.json` a mano**, sigue estos pasos:

1. Exporta tu hoja `ads` de Google Sheets como **TSV** y reemplaza `src/content/data/0xL-ads.tsv`.
2. Si agregaste una imagen propia nueva, súbela a `public/img/ads/`.
3. Ejecuta en terminal:

```bash
pnpm run update-ads
```

Esto regenera automáticamente `src/content/data/ads.json` combinando `0xL-ads.tsv` y los afiliados fallback de `0xL-links-ref.tsv`.

---

## 2. Los que corren solos por Bot (GitHub Actions)

No necesitas ejecutarlos; el bot los corre y hace commit a `main` automáticamente _(recuerda hacer `git pull --rebase origin main` antes de pushear cambios tuyos)_.

### Acciones y Criptos para Valor Intrínseco (`fetch_stocks.py`)

- **Automatización:** corre 1 vez al día a las `08:23 UTC` (`03:23 AM` `UTC-5`, `.github/workflows/fetch_stocks.yml`).
- **Qué hace:** lee tus listas en `src/content/data/tickers.txt` (acciones) y `src/content/data/cryptos.json` (criptos + su FCF manual), consulta Yahoo Finance y actualiza `src/content/data/stocks_data.json`.
- **Cómo agregar una acción o cripto nueva:** solo agrégala a `tickers.txt` o `cryptos.json`; en la siguiente corrida diaria el bot la descarga solo (o puedes lanzarlo al instante desde la pestaña Actions → _Fetch Stocks Data_ → _Run workflow_).
- **Si un día quieres correrlo a mano** _(requiere Python con `yfinance` y `pandas`)_:

```bash
python scripts/fetch_stocks.py
```

### Mercado e Historial de Sunflower Land (`update_sfl.js`)

- **Automatización:** corre 1 vez al día a las `00:00 UTC` (`.github/workflows/sfl_cron.yml`). _(Los precios y acumulados en vivo de producción los refresca aparte Cloudflare Worker cada 15 min)._
- **Qué hace:** cruza el mercado SFL (`marketplaceActivity`, sin JWT de jugador) con precios de CoinGecko, archiva historial semestral en `data/sfl_history/` y actualiza `public/api/sfl/sfl_data.json`, `public/api/sfl/sfl_buds.json`, `src/content/data/sfl/buds.json` y los acumulados `volume`/`trades` de `public/api/sfl/sfl_dashboard.json` (conservando `owners` y `topTrades` intactos).
- **Ejecución manual** _(opcional, usa `SFL_API_KEY` si está definida)_:

```bash
node scripts/update_sfl.js
```

---

## 3. Utilidades puntuales (solo cuando necesites refrescar algo específico)

| Script                    | Cuándo usarlo                                                                                 | Comando                                                                         | Qué genera / actualiza             |
| ------------------------- | --------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- | ---------------------------------- |
| `fetch_yakka_genesis.mjs` | Cuando revelen nuevos Monster Genesis de Yakkamon y quieras recalcular rarezas y conteos.     | `node scripts/fetch_yakka_genesis.mjs` _(o `--from raw.json` si ya escaneaste)_ | `public/api/yakka/genesis/*.json`  |
| `fetch_buds_traits.js`    | Solo si faltan potenciadores de Buds en el JSON maestro (`update_sfl.js` ya baja los nuevos). | `node scripts/fetch_buds_traits.js`                                             | `src/content/data/sfl/buds.json`   |
| `download_sfl_fish.js`    | Cuando Sunflower Land agregue peces nuevos y quieras bajar sus sprites desde `sfl.world`.     | `node scripts/download_sfl_fish.js`                                             | `public/img/sunflowerland/fish/a/` |
