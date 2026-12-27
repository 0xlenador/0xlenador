import fs from "fs/promises"
import path from "path"
import { createRequire } from "module"

const require = createRequire(import.meta.url)
const sflIds = require("../src/content/data/sfl/resources.json")
const sflPowerUps = require("../src/content/data/sfl/powerups.json")
const sflCosmetics = require("../src/content/data/sfl/cosmetics.json")
const ALLOWED_KEYS = new Set([
  ...Object.keys(sflIds).map((id) => `collectibles-${id}`),
  ...Object.keys(sflPowerUps.power_ups.collectibles).map((id) => `collectibles-${id}`),
  ...(sflPowerUps.power_ups.wearables
    ? Object.keys(sflPowerUps.power_ups.wearables).map((id) => `wearables-${id}`)
    : []),
  ...(sflCosmetics.cosmetics.wearables
    ? Object.keys(sflCosmetics.cosmetics.wearables).map((id) => `wearables-${id}`)
    : []),
  ...(sflCosmetics.cosmetics.collectibles
    ? Object.keys(sflCosmetics.cosmetics.collectibles).map((id) => `collectibles-${id}`)
    : []),
])

function getDateString(daysOffset) {
  const dateObj = new Date()
  dateObj.setUTCDate(dateObj.getUTCDate() - daysOffset)
  const yyyy = dateObj.getUTCFullYear()
  const mm = String(dateObj.getUTCMonth() + 1).padStart(2, "0")
  const dd = String(dateObj.getUTCDate()).padStart(2, "0")
  return `${yyyy}-${mm}-${dd}`
}

// Helpers para Semestres
function getSemesterString(dateStr) {
  if (dateStr === "live") return "live"
  const [yyyy, mm] = dateStr.split("-")
  const month = parseInt(mm, 10)
  const half = month <= 6 ? "H1" : "H2"
  return `${yyyy}-${half}`
}

const SFL_API_KEY = process.env.SFL_API_KEY || ""

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

async function fetchWithRetry(url, maxRetries = 3) {
  const headers = {
    "User-Agent": "Mozilla/5.0 (compatible; 0xLenadorBot/1.0)",
  }
  if (SFL_API_KEY && url.includes("sunflower-land.com")) {
    headers["x-api-key"] = SFL_API_KEY
  }

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      const res = await fetch(url, { headers })
      if (res.ok) return res
      if (res.status < 500) return res
      console.log(
        `  ↩ Intento ${attempt}/${maxRetries} falló con status ${res.status}. Reintentando...`,
      )
    } catch (e) {
      console.log(`  ↩ Intento ${attempt}/${maxRetries} falló (red): ${e.message}. Reintentando...`)
    }
    if (attempt < maxRetries) await sleep(1000 * Math.pow(2, attempt - 1))
  }
  return null
}

async function fetchSFLDate(dateStr) {
  const isLive = dateStr === "live"
  const url = isLive
    ? `https://api.sunflower-land.com/data?type=marketplaceActivity`
    : `https://api.sunflower-land.com/data?type=marketplaceActivity&date=${dateStr}`
  console.log(`⏳ Consultando: ${dateStr}`)
  try {
    const res = await fetchWithRetry(url)
    if (!res || !res.ok) return { items: null, flowerPrice: null, totals: null }
    const data = await res.json()
    if (data && data.data && data.data.reports) {
      const flowerPrice = data.data.flowerPrice || null
      if (isLive) {
        const allKeys = Object.keys(data.data.reports)
        if (allKeys.length > 0) {
          const isoKeys = allKeys.filter((k) => /^\d{4}-\d{2}-\d{2}$/.test(k)).sort()
          const latestKey =
            isoKeys.length > 0 ? isoKeys[isoKeys.length - 1] : allKeys.sort()[allKeys.length - 1]
          const report = data.data.reports[latestKey]
          return {
            items: report?.items || null,
            flowerPrice,
            totals: report?.totals || null,
          }
        }
      } else if (data.data.reports[dateStr]) {
        return {
          items: data.data.reports[dateStr].items,
          flowerPrice: null,
          totals: data.data.reports[dateStr].totals || null,
        }
      }
    }
  } catch (e) {
    console.log(`Error al consultar ${dateStr}: ${e.message}`)
  }
  return { items: null, flowerPrice: null, totals: null }
}

async function updateSFLData() {
  try {
    console.log("Iniciando motor avanzado de recolección SFL (Semestral)...")

    const historyDir = path.join(process.cwd(), "data", "sfl_history")
    await fs.mkdir(historyDir, { recursive: true })

    let rawData = {}
    let hasChanges = false
    let semestersLoaded = new Set()
    let migratedDatesCount = 0

    // 1. MIGRACIÓN INICIAL (Si existe el archivo viejo, lo lee y lo inyecta a la memoria)
    const oldCachePath = path.join(process.cwd(), "public", "api", "raw_sfl_history.json")
    try {
      const oldCached = await fs.readFile(oldCachePath, "utf8")
      const oldData = JSON.parse(oldCached)
      for (const [dateStr, items] of Object.entries(oldData)) {
        if (items !== "error") {
          rawData[dateStr] = items
          semestersLoaded.add(getSemesterString(dateStr))
          migratedDatesCount++
        }
      }
      if (migratedDatesCount > 0) {
        console.log(
          `Migrando ${migratedDatesCount} días desde el archivo viejo a la nueva estructura semestral.`,
        )
        hasChanges = true
      }
    } catch (e) {
      // No existe archivo viejo, omitimos migración
    }

    // 2. CARGA INTELIGENTE (Solo cargar archivos recientes necesarios)
    const maxDays = 210 // 7 meses
    const recentSemesters = new Set()
    for (let offset = 0; offset <= maxDays; offset++) {
      recentSemesters.add(getSemesterString(getDateString(offset)))
    }

    for (const sem of recentSemesters) {
      if (!semestersLoaded.has(sem) && sem !== "live") {
        const semPath = path.join(historyDir, `${sem}.json`)
        try {
          const semData = JSON.parse(await fs.readFile(semPath, "utf8"))
          for (const [dateStr, items] of Object.entries(semData)) {
            rawData[dateStr] = items
          }
          semestersLoaded.add(sem)
          console.log(`Semestre ${sem} cargado de disco.`)
        } catch (e) {
          // Archivo no existe aún
          semestersLoaded.add(sem)
        }
      }
    }

    let currentFlowerPrice = null

    // 3. DESCARGA DE DÍAS FALTANTES
    for (let offset = 0; offset <= maxDays; offset++) {
      const dateStr = getDateString(offset)
      if (!rawData[dateStr] || rawData[dateStr] === "error") {
        const result = await fetchSFLDate(dateStr)
        if (result && result.items) {
          rawData[dateStr] = result.items
          if (offset === 0 && result.flowerPrice) {
            currentFlowerPrice = result.flowerPrice
          }
          hasChanges = true
          await sleep(500)
        } else {
          rawData[dateStr] = "error"
        }
      }
    }

    // 4. DATA EN VIVO
    const liveResult = await fetchSFLDate("live")
    if (liveResult && liveResult.items) {
      rawData["live"] = liveResult.items
      if (liveResult.flowerPrice) {
        currentFlowerPrice = liveResult.flowerPrice
      }
    }

    // 5. GUARDAR DATOS HISTÓRICOS (Solo si hubo cambios nuevos)
    if (hasChanges) {
      const semestersData = {}
      for (const [dateStr, items] of Object.entries(rawData)) {
        if (items === "error" || dateStr === "live") continue
        const sem = getSemesterString(dateStr)
        if (!semestersData[sem]) semestersData[sem] = {}
        semestersData[sem][dateStr] = items
      }

      for (const [sem, data] of Object.entries(semestersData)) {
        const semPath = path.join(historyDir, `${sem}.json`)
        await fs.writeFile(semPath, JSON.stringify(data))
        console.log(`✅ Semestre ${sem} guardado (${Object.keys(data).length} días).`)
      }

      // Borrar el archivo viejo tras migración exitosa
      if (migratedDatesCount > 0) {
        try {
          await fs.unlink(oldCachePath)
          console.log(`🗑️ Archivo viejo raw_sfl_history.json eliminado exitosamente.`)
        } catch (e) {
          console.log(`No se pudo borrar el archivo viejo.`)
        }
      }
    } else {
      console.log(`⚡ Sin cambios en historia (API al día). Omitiendo escritura semestral.`)
    }

    // 5.5 Obtener historial de precios de FLOWER desde CoinGecko
    let dailyUsdPrices = {}
    try {
      console.log("Obteniendo precios históricos de FLOWER en USD (CoinGecko)...")
      const cgRes = await fetchWithRetry(
        "https://api.coingecko.com/api/v3/coins/flower-2/market_chart?vs_currency=usd&days=10&interval=daily",
      )
      if (cgRes && cgRes.ok) {
        const cgData = await cgRes.json()
        for (const [ts, price] of cgData.prices) {
          const dObj = new Date(ts)
          const yyyy = dObj.getUTCFullYear()
          const mm = String(dObj.getUTCMonth() + 1).padStart(2, "0")
          const dd = String(dObj.getUTCDate()).padStart(2, "0")
          dailyUsdPrices[`${yyyy}-${mm}-${dd}`] = price
        }
        console.log("✅ Historial de FLOWER cargado exitosamente.")
      }
    } catch (e) {
      console.log("⚠️ Error obteniendo historial de CoinGecko:", e.message)
    }

    // 5.6 Fallback para precio live de FLOWER si la API oficial no lo proveyó
    if (!currentFlowerPrice) {
      try {
        console.log("Obteniendo precio live de FLOWER desde CoinGecko...")
        const cgPriceRes = await fetchWithRetry(
          "https://api.coingecko.com/api/v3/simple/price?ids=flower-2&vs_currencies=usd",
        )
        if (cgPriceRes && cgPriceRes.ok) {
          const pData = await cgPriceRes.json()
          if (pData["flower-2"] && pData["flower-2"].usd) {
            currentFlowerPrice = pData["flower-2"].usd
            console.log(`✅ Precio live de FLOWER obtenido de CoinGecko: $${currentFlowerPrice}`)
          }
        }
      } catch (e) {
        console.log("⚠️ No se pudo obtener precio live de FLOWER desde CoinGecko:", e.message)
      }
    }

    // 6. GENERAR sfl_data.json (Siempre se ejecuta para actualizar live)
    const dirPath = path.join(process.cwd(), "public", "api", "sfl")
    await fs.mkdir(dirPath, { recursive: true })

    // Si aún no tenemos flowerPrice (ej. sandbox sin red), reutilizar el guardado previamente o baseline
    if (!currentFlowerPrice) {
      try {
        const prevData = JSON.parse(await fs.readFile(path.join(dirPath, "sfl_data.json"), "utf8"))
        if (prevData && prevData.flowerPrice) currentFlowerPrice = prevData.flowerPrice
      } catch {}
      if (!currentFlowerPrice) currentFlowerPrice = 0.125279
    }

    // Detección inteligente del día base más reciente disponible
    const hasLive =
      rawData["live"] && rawData["live"] !== "error" && typeof rawData["live"] === "object"
    let baseOffset = 0
    if (!hasLive) {
      while (baseOffset <= 30) {
        const dStr = getDateString(baseOffset)
        if (rawData[dStr] && rawData[dStr] !== "error" && typeof rawData[dStr] === "object") {
          break
        }
        baseOffset++
      }
    }
    const baseItems = hasLive ? rawData["live"] : rawData[getDateString(baseOffset)] || {}
    console.log(
      `📅 Día base para cálculos: ${hasLive ? "live" : getDateString(baseOffset)} (offset ${baseOffset})`,
    )

    const processItemKey = (itemKey) => {
      const itemData = baseItems[itemKey] || {}

      const getItemPrice = (offset) => {
        if (offset === 0 && hasLive)
          return rawData["live"][itemKey] ? rawData["live"][itemKey].latestSale : null
        const effectiveOffset = hasLive ? offset : baseOffset + offset
        const dStr = getDateString(effectiveOffset)
        return rawData[dStr] && rawData[dStr] !== "error" && rawData[dStr][itemKey]
          ? rawData[dStr][itemKey].latestSale
          : null
      }

      const getItemTrades = (offset) => {
        if (offset === 0 && hasLive)
          return rawData["live"][itemKey] ? rawData["live"][itemKey].trades : null
        const effectiveOffset = hasLive ? offset : baseOffset + offset
        const dStr = getDateString(effectiveOffset)
        return rawData[dStr] && rawData[dStr] !== "error" && rawData[dStr][itemKey]
          ? rawData[dStr][itemKey].trades
          : null
      }

      const getItemVolume = (offset) => {
        if (offset === 0 && hasLive)
          return rawData["live"][itemKey] ? rawData["live"][itemKey].volume : null
        const effectiveOffset = hasLive ? offset : baseOffset + offset
        const dStr = getDateString(effectiveOffset)
        return rawData[dStr] && rawData[dStr] !== "error" && rawData[dStr][itemKey]
          ? rawData[dStr][itemKey].volume
          : null
      }

      let p0 = getItemPrice(0) || itemData.latestSale || 0
      if (!p0) {
        for (let i = 1; i <= 30; i++) {
          const fallback = getItemPrice(i)
          if (fallback) {
            p0 = fallback
            break
          }
        }
      }

      const t0 = getItemTrades(0) || itemData.trades || 0
      const t1 = getItemTrades(1) || getItemTrades(2) || getItemTrades(3) || 0
      const t7 = getItemTrades(7) || getItemTrades(8) || getItemTrades(9) || getItemTrades(10) || 0

      const v0 = getItemVolume(0) || itemData.volume || 0
      const v1 = getItemVolume(1) || getItemVolume(2) || getItemVolume(3) || 0
      const v7 = getItemVolume(7) || getItemVolume(8) || getItemVolume(9) || getItemVolume(10) || 0

      const trades24h = t1 > 0 && t0 >= t1 ? t0 - t1 : 0
      const trades7d = t7 > 0 && t0 >= t7 ? t0 - t7 : 0

      const volume24h = v1 > 0 && v0 >= v1 ? v0 - v1 : 0
      const volume7d = v7 > 0 && v0 >= v7 ? v0 - v7 : 0

      // CRUCE HISTÓRICO (Vector Match)
      let exactVolume7dUsd = 0
      let lastValidVolume = v0

      for (let i = 1; i <= 7; i++) {
        const currentVol = getItemVolume(i)
        if (currentVol !== null && currentVol > 0 && lastValidVolume >= currentVol) {
          const volumeDiff = lastValidVolume - currentVol
          const effectiveOffset = hasLive ? i - 1 : baseOffset + i - 1
          const price = dailyUsdPrices[getDateString(effectiveOffset)] || currentFlowerPrice || 0
          exactVolume7dUsd += volumeDiff * price

          lastValidVolume = currentVol
        }
      }

      const getSparklinePrice = (offset) => {
        if (offset === 0) return p0
        let p = getItemPrice(offset)
        if (p) return p
        for (let i = 1; i <= 30; i++) {
          p = getItemPrice(offset + i)
          if (p) return p
        }
        return null
      }

      return {
        key: itemKey,
        currentPrice: p0,
        low: itemData.low || p0,
        volume: itemData.volume || 0,
        trades: t0,
        trades24h: trades24h,
        trades7d: trades7d,
        volume24h: volume24h,
        volume7d: volume7d,
        volume7dUsd: exactVolume7dUsd,
        history: {
          "1d": getItemPrice(1) || getItemPrice(2) || getItemPrice(3) || null,
          "7d": getItemPrice(7) || getItemPrice(6) || getItemPrice(5) || getItemPrice(4) || null,
          "30d":
            getItemPrice(30) ||
            getItemPrice(31) ||
            getItemPrice(29) ||
            getItemPrice(32) ||
            getItemPrice(28) ||
            null,
          "180d":
            getItemPrice(180) ||
            getItemPrice(181) ||
            getItemPrice(179) ||
            getItemPrice(182) ||
            getItemPrice(178) ||
            null,
          sparkline7d: (() => {
            const arr = Array.from({ length: 8 }, (_, i) => 7 - i).map((o) => getSparklinePrice(o))
            if (p0 > 0 && arr.length > 0) arr[arr.length - 1] = p0
            return arr
          })(),
          sparkline30d: (() => {
            const arr = Array.from({ length: 31 }, (_, i) => 30 - i).map((o) =>
              getSparklinePrice(o),
            )
            if (p0 > 0 && arr.length > 0) arr[arr.length - 1] = p0
            return arr
          })(),
          sparkline180d: (() => {
            const arr = Array.from({ length: 181 }, (_, i) => 180 - i).map((o) =>
              getSparklinePrice(o),
            )
            if (p0 > 0 && arr.length > 0) arr[arr.length - 1] = p0
            return arr
          })(),
        },
      }
    }

    // 1. Buds aislados (sfl_buds.json) - Con traits y potenciadores fusionados
    const allBudKeys = new Set()
    for (const [dateKey, dayItems] of Object.entries(rawData)) {
      if (dayItems && typeof dayItems === "object" && dayItems !== "error") {
        for (const k of Object.keys(dayItems)) {
          if (k.startsWith("buds-")) allBudKeys.add(k)
        }
      }
    }

    // Calcular resumen agregado liviano de Buds para que viaje en sfl_data.json
    let budsTotalVolume7d = 0
    let budsTotalTrades7d = 0
    let budsTotalVolume = 0
    let budsTotalTrades = 0
    for (const budKey of allBudKeys) {
      const p = processItemKey(budKey)
      budsTotalVolume7d += p.volume7d || 0
      budsTotalTrades7d += p.trades7d || 0
      budsTotalVolume += p.volume || 0
      budsTotalTrades += p.trades || 0
    }

    // 2. Items estándar de mercado (sfl_data.json)
    const filteredItems = {}
    for (const itemKey of ALLOWED_KEYS) {
      filteredItems[itemKey] = processItemKey(itemKey)
    }

    const finalJSON = {
      lastUpdated: new Date().toISOString(),
      flowerPrice: currentFlowerPrice,
      budsSummary: {
        volume7d: budsTotalVolume7d,
        trades7d: budsTotalTrades7d,
        volume: budsTotalVolume,
        trades: budsTotalTrades,
      },
      items: filteredItems,
    }

    const filePath = path.join(dirPath, "sfl_data.json")
    await fs.writeFile(filePath, JSON.stringify(finalJSON, null, 2))
    console.log(`🚀 API en vivo procesada y optimizada en: ${filePath}`)

    // Cargar maestro de traits desde src/content/data/sfl/buds.json
    const budsDataMasterPath = path.join(process.cwd(), "src/content/data/sfl/buds.json")
    let existingTraits = {}
    try {
      existingTraits = JSON.parse(await fs.readFile(budsDataMasterPath, "utf8"))
    } catch {
      existingTraits = {}
    }

    const DEFAULT_TYPE_BOOSTS = {
      Plaza: "+0.3 Basic Crops",
      Castle: "+0.3 Medium Crops",
      Snow: "+0.3 Advanced Crops",
      Saphiro: "-10% Crop Time",
      Cave: "+0.2 Minerals",
      Beach: "+0.2 Fruit",
      Woodlands: "+0.2 Wood",
      Port: "+10% Fish XP",
      Sea: "+10% Extra Fish",
      Retreat: "Animal Speed Boost",
    }

    const missingBudIds = []
    for (const budKey of allBudKeys) {
      const bId = budKey.replace("buds-", "")
      if (!existingTraits[bId]) missingBudIds.push(bId)
    }

    if (missingBudIds.length > 0) {
      console.log(
        `🔍 Encontrados ${missingBudIds.length} buds nuevos sin traits. Obteniendo metadata...`,
      )
      for (const bId of missingBudIds.slice(0, 30)) {
        try {
          const res = await fetch(`https://api.sunflower-land.com/buds/metadata/${bId}`, {
            headers: {
              "User-Agent": "Mozilla/5.0 (compatible; 0xLenadorBot/1.0)",
              Accept: "application/json",
            },
          })
          if (res.ok) {
            const json = await res.json()
            const attributes = json.attributes || []
            let type = "",
              stem = "",
              aura = "",
              ears = "",
              colour = ""
            let mainBoost = "",
              stemBoost = "",
              auraBoost = ""
            for (const attr of attributes) {
              if (!attr || !attr.trait_type) continue
              if (attr.trait_type === "Type") type = attr.value || ""
              else if (attr.trait_type === "Stem") stem = attr.value || ""
              else if (attr.trait_type === "Aura") aura = attr.value !== "No Aura" ? attr.value : ""
              else if (attr.trait_type === "Ears")
                ears = attr.value === "Ears" ? "Goblin" : "Bumpkin"
              else if (attr.trait_type === "Colour") colour = attr.value || ""
              else if (attr.trait_type === "Bud Boost Increase") auraBoost = `+${attr.value}% Aura`
              else if (attr.trait_type.includes("(Stem)")) {
                const clean = attr.trait_type
                  .replace("Increase Yield of ", "")
                  .replace(" (Stem)", "")
                stemBoost = `Stem: +${attr.value} ${clean}`
              } else if (attr.display_type === "boost_percentage") {
                if (attr.trait_type === "Reduced Crop Growth Time")
                  mainBoost = `-${attr.value}% Crop Time`
                else if (attr.trait_type === "XP Boost when eating Fish")
                  mainBoost = `+${attr.value}% Fish XP`
                else if (attr.trait_type === "Chance of getting 1 extra Fish")
                  mainBoost = `+${attr.value}% Extra Fish`
                else mainBoost = `+${attr.value}% ${attr.trait_type}`
              } else if (attr.display_type === "boost_number") {
                const clean = attr.trait_type.replace("Increase Yield of ", "")
                mainBoost = `+${attr.value} ${clean}`
              }
            }
            if (!mainBoost && type) mainBoost = DEFAULT_TYPE_BOOSTS[type] || type
            const parts = []
            if (mainBoost) parts.push(mainBoost)
            if (stemBoost) parts.push(stemBoost)
            if (auraBoost) parts.push(`(${auraBoost})`)
            existingTraits[bId] = {
              type,
              stem,
              aura,
              ears,
              colour,
              boost: parts.join(" | ") || (type ? `${type} Bud` : "Bud"),
              mainBoost,
              stemBoost,
              auraBoost,
            }
          }
        } catch {}
      }
      await fs.writeFile(budsDataMasterPath, JSON.stringify(existingTraits, null, 2), "utf8")
      console.log(`✨ Maestro src/content/data/sfl/buds.json actualizado con Buds nuevos.`)
    }

    const budItems = {}
    for (const budKey of allBudKeys) {
      const bId = budKey.replace("buds-", "")
      const trait = existingTraits[bId] || {}
      budItems[budKey] = {
        ...processItemKey(budKey),
        boost: trait.boost || "",
        type: trait.type || "",
        stem: trait.stem || "",
        aura: trait.aura || "",
        ears: trait.ears || "",
        colour: trait.colour || "",
        mainBoost: trait.mainBoost || "",
        stemBoost: trait.stemBoost || "",
        auraBoost: trait.auraBoost || "",
      }
    }

    const budsJSON = {
      lastUpdated: new Date().toISOString(),
      flowerPrice: currentFlowerPrice,
      items: budItems,
    }

    const budsFilePath = path.join(dirPath, "sfl_buds.json")
    await fs.writeFile(budsFilePath, JSON.stringify(budsJSON, null, 2))
    console.log(
      `🌸 Catálogo de Buds fusionado (precios + potenciadores) guardado en: ${budsFilePath}`,
    )

    // 7. Sincronizar acumulados de sfl_dashboard.json sin JWT (conservando owners y topTrades intactos)
    const liveTotals = liveResult?.totals
    if (
      liveTotals &&
      typeof liveTotals.volume === "number" &&
      Number.isFinite(liveTotals.volume) &&
      liveTotals.volume > 0 &&
      typeof liveTotals.trades === "number" &&
      Number.isFinite(liveTotals.trades) &&
      liveTotals.trades > 0
    ) {
      const dashFilePath = path.join(dirPath, "sfl_dashboard.json")
      try {
        const existingDash = JSON.parse(await fs.readFile(dashFilePath, "utf8"))
        if (existingDash && typeof existingDash === "object") {
          const curVol =
            typeof existingDash.volume === "number" && Number.isFinite(existingDash.volume)
              ? existingDash.volume
              : 0
          const curTrades =
            typeof existingDash.trades === "number" && Number.isFinite(existingDash.trades)
              ? existingDash.trades
              : 0
          if (liveTotals.volume >= curVol && liveTotals.trades >= curTrades) {
            existingDash.volume = liveTotals.volume
            existingDash.trades = liveTotals.trades
            await fs.writeFile(dashFilePath, JSON.stringify(existingDash, null, 2), "utf8")
            console.log(`📊 Totales acumulados de sfl_dashboard.json actualizados sin JWT.`)
          }
        }
      } catch (e) {
        console.log(`⚠️ No se pudo sincronizar sfl_dashboard.json: ${e.message}`)
      }
    }
  } catch (error) {
    console.error("Error crítico:", error)
    process.exit(1)
  }
}

updateSFLData()
