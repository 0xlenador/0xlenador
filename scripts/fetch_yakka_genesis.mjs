/**
 * Indexador y particionador de la colección Monster Genesis de Yakkamon.
 * Genera la carpeta `public/api/yakka/genesis/` separada en:
 *   - bad_eggs.json   (IDs anulados en Free Mint por multi-wallet)
 *   - uncommon.json   (Brazito - 14,422 unidades base de la colección Genesis)
 *   - rare.json       (Malandrix - 4,000 unidades)
 *   - legendary.json  (Dragones Legendarios: Salu, Kova, Ondi, Raigo - 2,750 unidades)
 *   - summary.json    (conteo exacto por especie, origen, rol, build y growth tier)
 *
 * Uso:
 *   node scripts/fetch_yakka_genesis.mjs                 -> escanea Ronin + api.yakkamon.com
 *   node scripts/fetch_yakka_genesis.mjs --from raw.json -> particiona desde un scan previo
 */

import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const OUT_DIR = path.resolve(__dirname, "../public/api/yakka/genesis")
const RONIN_RPC_URL = "https://api.roninchain.com/rpc"
const GENESIS_CONTRACT = "0x6d1bc5247ca99d917d91ec52dbbb5ef6c2435107"
const HEADERS = {
  "User-Agent": "Mozilla/5.0 (compatible; 0xLenadorBot/1.0)",
  Accept: "application/json",
}

const LEGENDARY_SPECIES = new Set(["Salu", "Kova", "Ondi", "Raigo"])

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms))
}

function omitEmpty(obj) {
  const out = {}
  for (const [k, v] of Object.entries(obj)) {
    if (v === null || v === undefined || v === "") continue
    if (Array.isArray(v) && v.length === 0) continue
    out[k] = v
  }
  return out
}

function inc(map, key) {
  const k = key === null || key === undefined || key === "" ? "unknown" : String(key)
  map[k] = (map[k] || 0) + 1
}

function normalizeMetadata(id, raw) {
  const attrs = Array.isArray(raw?.attributes) ? raw.attributes : []
  const s = {}
  const cs = []
  const csl = []
  const fsSkills = []
  const fsl = []

  for (const a of attrs) {
    const k = String(a?.trait_type || "").trim()
    const v = a?.value !== undefined && a?.value !== null ? String(a.value).trim() : ""
    if (!k) continue
    if (k === "Combat Skill") cs.push(v)
    else if (k === "Combat Skill To Learn") csl.push(v)
    else if (k === "Farm Skill") fsSkills.push(v)
    else if (k === "Farm Skill To Learn") fsl.push(v)
    else s[k] = v
  }

  return {
    id,
    monster: s["Monster"] || null,
    status: s["Status"] || null,
    rarity: s["Rarity"] || null,
    type: s["Type"] || null,
    role: s["Role"] || null,
    build: s["Build"] || null,
    tier: s["Growth Tier"] || null,
    sig: s["Signature Skill"] || null,
    cLv: s["Combat Level"] ? Number(s["Combat Level"]) : null,
    hp: s["HP"] ? Number(s["HP"]) : null,
    atk: s["Attack"] ? Number(s["Attack"]) : null,
    def: s["Defence"] ? Number(s["Defence"]) : null,
    spd: s["Speed"] ? Number(s["Speed"]) : null,
    fLv: s["Farm Level"] ? Number(s["Farm Level"]) : null,
    sta: s["Stamina"] ? Number(s["Stamina"]) : null,
    ability: s["Ability"] || null,
    origin: s["Origin"] || null,
    cs,
    csl,
    fs: fsSkills,
    fsl,
  }
}

async function fetchTotalSupply() {
  const res = await fetch(RONIN_RPC_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      jsonrpc: "2.0",
      method: "eth_call",
      params: [{ to: GENESIS_CONTRACT, data: "0x18160ddd" }, "latest"],
      id: 1,
    }),
  })
  const json = await res.json()
  const supply = json?.result ? Number.parseInt(json.result, 16) : 22000
  return Number.isFinite(supply) && supply > 0 ? supply : 22000
}

async function fetchTokenMetadata(id, maxRetries = 6) {
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      const res = await fetch(`https://api.yakkamon.com/metadata/${id}`, {
        headers: HEADERS,
        signal: AbortSignal.timeout(15000),
      })
      if (res.status === 429 || res.status >= 500) {
        await sleep(Math.min(12000, 600 * 2 ** (attempt - 1)))
        continue
      }
      if (!res.ok) throw new Error(`HTTP ${res.status} en token #${id}`)
      const raw = await res.json()
      return normalizeMetadata(id, raw)
    } catch (err) {
      if (attempt === maxRetries) throw err
      await sleep(Math.min(10000, 500 * 2 ** (attempt - 1)))
    }
  }
  throw new Error(`No se pudo obtener token #${id}`)
}

function buildCompactItem(item, includeMonster = false) {
  return omitEmpty({
    id: item.id,
    m: includeMonster ? item.monster : undefined,
    o: item.origin,
    ro: item.role,
    b: item.build,
    t: item.tier,
    sig: item.sig,
    cLv: item.cLv,
    hp: item.hp,
    atk: item.atk,
    def: item.def,
    spd: item.spd,
    fLv: item.fLv,
    sta: item.sta,
    cs: item.cs,
    csl: item.csl,
    fs: item.fs,
    fsl: item.fsl,
  })
}

function partitionAndWrite(items, totalSupply, updatedAt) {
  fs.mkdirSync(OUT_DIR, { recursive: true })

  const badEggIds = []
  const uncommonItems = []
  const rareItems = []
  const legendaryItems = []

  const speciesCounts = {}
  const speciesByOrigin = {}
  const originCounts = {}
  const roleCounts = {}
  const buildCounts = {}
  const growthTierCounts = {}
  const statusCounts = {}
  const legendaryAbilities = {}

  const uncommonOrigins = {}
  const uncommonRoles = {}
  const rareOrigins = {}
  const rareRoles = {}
  const legendarySpeciesCounts = {}
  const legendaryOrigins = {}

  for (const item of items) {
    if (item.status === "Bad Egg") {
      badEggIds.push(item.id)
      inc(statusCounts, "Bad Egg")
      inc(speciesCounts, "Bad Egg")
      continue
    }

    inc(statusCounts, item.status || "Revealed")
    inc(speciesCounts, item.monster)
    inc(originCounts, item.origin)
    inc(roleCounts, item.role)
    inc(buildCounts, item.build)
    inc(growthTierCounts, item.tier)

    if (!speciesByOrigin[item.monster]) speciesByOrigin[item.monster] = {}
    inc(speciesByOrigin[item.monster], item.origin)

    if (item.monster === "Brazito") {
      inc(uncommonOrigins, item.origin)
      inc(uncommonRoles, item.role)
      uncommonItems.push(buildCompactItem(item, false))
    } else if (item.monster === "Malandrix") {
      inc(rareOrigins, item.origin)
      inc(rareRoles, item.role)
      rareItems.push(buildCompactItem(item, false))
    } else if (LEGENDARY_SPECIES.has(item.monster)) {
      if (item.ability && !legendaryAbilities[item.monster]) {
        legendaryAbilities[item.monster] = item.ability
      }
      inc(legendarySpeciesCounts, item.monster)
      inc(legendaryOrigins, item.origin)
      legendaryItems.push(buildCompactItem(item, true))
    }
  }

  badEggIds.sort((a, b) => a - b)

  const badEggsPayload = {
    updatedAt,
    contract: GENESIS_CONTRACT,
    totalSupply,
    status: "Bad Egg",
    originRange: badEggIds.length ? `#${badEggIds[0]}-#${badEggIds[badEggIds.length - 1]}` : "",
    count: badEggIds.length,
    ids: badEggIds,
  }

  const uncommonPayload = {
    updatedAt,
    genesisTier: "uncommon",
    inGameRarity: "Rare",
    species: "Brazito",
    type: "Fire",
    total: uncommonItems.length,
    countsByOrigin: uncommonOrigins,
    countsByRole: uncommonRoles,
    items: uncommonItems,
  }

  const rarePayload = {
    updatedAt,
    genesisTier: "rare",
    inGameRarity: "Rare",
    species: "Malandrix",
    type: "Psychic",
    total: rareItems.length,
    countsByOrigin: rareOrigins,
    countsByRole: rareRoles,
    items: rareItems,
  }

  const legendaryPayload = {
    updatedAt,
    genesisTier: "legendary",
    inGameRarity: "Legendary",
    type: "Dragon",
    role: "Hybrid",
    total: legendaryItems.length,
    countsBySpecies: legendarySpeciesCounts,
    countsByOrigin: legendaryOrigins,
    speciesAbilities: legendaryAbilities,
    items: legendaryItems,
  }

  const summaryPayload = {
    updatedAt,
    contract: GENESIS_CONTRACT,
    totalSupply,
    revealedCount: items.length - badEggIds.length,
    badEggsCount: badEggIds.length,
    hiddenCount: statusCounts["Hidden"] || 0,
    byTier: {
      uncommon: uncommonItems.length,
      rare: rareItems.length,
      legendary: legendaryItems.length,
      badEggs: badEggIds.length,
    },
    bySpecies: speciesCounts,
    bySpeciesOrigin: speciesByOrigin,
    byOrigin: originCounts,
    byRole: roleCounts,
    byBuild: buildCounts,
    byGrowthTier: growthTierCounts,
    files: {
      badEggs: "/api/yakka/genesis/bad_eggs.json",
      uncommon: "/api/yakka/genesis/uncommon.json",
      rare: "/api/yakka/genesis/rare.json",
      legendary: "/api/yakka/genesis/legendary.json",
    },
  }

  const outputs = [
    ["bad_eggs.json", badEggsPayload],
    ["uncommon.json", uncommonPayload],
    ["rare.json", rarePayload],
    ["legendary.json", legendaryPayload],
    ["summary.json", summaryPayload],
  ]

  for (const [filename, payload] of outputs) {
    const outPath = path.join(OUT_DIR, filename)
    const content =
      filename === "summary.json"
        ? JSON.stringify(payload, null, 2) + "\n"
        : JSON.stringify(payload)
    fs.writeFileSync(outPath, content, "utf8")
    const kb = (Buffer.byteLength(content, "utf8") / 1024).toFixed(1)
    console.log(`✅ ${filename}: ${kb} KB`)
  }
}

async function scanLive(totalSupply) {
  // Saltar los IDs ya confirmados como Bad Egg para no re-consultarlos innecesariamente
  let knownBadIds = new Set()
  const badEggsPath = path.join(OUT_DIR, "bad_eggs.json")
  if (fs.existsSync(badEggsPath)) {
    try {
      const prevBad = JSON.parse(fs.readFileSync(badEggsPath, "utf8"))
      if (Array.isArray(prevBad.ids)) knownBadIds = new Set(prevBad.ids)
    } catch {}
  }

  const items = new Array(totalSupply)
  const queue = []
  for (let id = 1; id <= totalSupply; id++) {
    if (knownBadIds.has(id)) {
      items[id - 1] = { id, status: "Bad Egg" }
    } else {
      queue.push(id)
    }
  }

  console.log(`🔄 Consultando ${queue.length} tokens (${knownBadIds.size} Bad Eggs omitidos)...`)
  let idx = 0
  const CONCURRENCY = 30

  async function worker() {
    while (true) {
      const cur = idx++
      if (cur >= queue.length) return
      const id = queue[cur]
      items[id - 1] = await fetchTokenMetadata(id)
      if ((cur + 1) % 1000 === 0 || cur + 1 === queue.length) {
        console.log(`  ⏳ ${cur + 1}/${queue.length}`)
      }
    }
  }

  await Promise.all(Array.from({ length: CONCURRENCY }, () => worker()))
  return items
}

async function main() {
  const fromArgIdx = process.argv.indexOf("--from")
  if (fromArgIdx !== -1 && process.argv[fromArgIdx + 1]) {
    const srcPath = path.resolve(process.argv[fromArgIdx + 1])
    const raw = JSON.parse(fs.readFileSync(srcPath, "utf8"))
    const items = Array.isArray(raw.items) ? raw.items : []
    const totalSupply = raw.totalScanned || items.length
    partitionAndWrite(items, totalSupply, raw.updatedAt || new Date().toISOString())
    return
  }

  const totalSupply = await fetchTotalSupply()
  const items = await scanLive(totalSupply)
  partitionAndWrite(items, totalSupply, new Date().toISOString())
}

main().catch((err) => {
  console.error("❌ Error:", err)
  process.exit(1)
})
