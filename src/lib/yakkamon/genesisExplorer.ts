// ============================================================================
// src/lib/yakkamon/genesisExplorer.ts
// Explorador cliente para los 22,000 NFTs Genesis (21,172 revelados + 828 Bad Eggs)
// ============================================================================

import { ELEMENT_DEFS } from "./elements"
import {
  LOCAL_GENESIS_SPRITES,
  compactToMetadata,
  getRarityStyle,
  getSkillCatalog,
  mountGenesisModalController,
  parseMonster,
  type GenesisBatchMeta,
  type GenesisCompactRecord,
  type GenesisModalController,
  type ParsedGenesisMonster,
  type ViewerI18n,
  type YakkaMetadataResponse,
  type YakkaSkillCatalogEntry,
} from "./genesisViewer"
import {
  FARM_MAX_LEVEL,
  FIXED_FARMER_STAMINA,
  calcFarmerWorkSpeedBonusPct,
  calcFarmerWorkSpeedPerLevel,
  getFarmerWorkPace,
  type FarmerWorkPace,
} from "./mechanics"
import {
  localizeBuild,
  localizeElementType,
  localizeOrigin,
  localizeRarity,
  localizeRole,
  localizeWorkPace,
  type YakkaLang,
} from "./terms"

export type GenesisBatchKey = "all" | "legendary" | "rare" | "uncommon" | "bad_eggs"
export type GenesisSortKey =
  | "id"
  | "cLv"
  | "hp"
  | "atk"
  | "def"
  | "spd"
  | "combatTotal"
  | "fLv"
  | "workSpeed"

export interface GenesisExplorerI18n {
  lang: YakkaLang
  showing: string
  pageLabel: string
  loadingBatch: string
  loadError: string
  noResults: string
  allBatchesLoaded: string
  skillsMore: string
  learnCount: string
  badEggStatus: string
  badEggRange: string
  badEggReason: string
  viewOnRonin: string
  clickInspect: string
  farmSpeedTooltip: string
}

export interface GenesisExplorerPayload {
  contract: string
  badEggsIds: number[]
  badEggsRange: string
  viewerI18n: ViewerI18n
  explorerI18n: GenesisExplorerI18n
}

interface GenesisJsonFile extends GenesisBatchMeta {
  updatedAt?: string
  genesisTier: "uncommon" | "rare" | "legendary"
  items: GenesisCompactRecord[]
}

interface ExplorerRow {
  id: number
  genesisTier: "uncommon" | "rare" | "legendary"
  species: string
  rarity: string
  type: string
  origin: string
  role: string
  build: string
  tier: string
  sig: string
  cLv: number | null
  hp: number | null
  atk: number | null
  def: number | null
  spd: number | null
  combatTotal: number | null
  fLv: number | null
  sta: number | null
  workPace: FarmerWorkPace | null
  workSpeed: number | null
  workSpeedLv10: number | null
  workSpeedPerLv: number | null
  cs: string[]
  csl: string[]
  fs: string[]
  fsl: string[]
  rawRec: GenesisCompactRecord
  batchMeta: GenesisBatchMeta
  searchBase: string
  searchLocalized: string | null
}

const BUILD_ICONS: Record<string, string> = {
  balanced: "/img/yakkamon/roles/role_balanced.png",
  bruiser: "/img/yakkamon/roles/role_bruiser.png",
  tank: "/img/yakkamon/roles/role_tank.svg",
  swift: "/img/yakkamon/roles/role_swift.svg",
  glasscannon: "/img/yakkamon/roles/role_glass_cannon.png",
  support: "/img/yakkamon/roles/role_support.svg",
}

const ROLE_ICONS: Record<string, string> = {
  fighter: "/img/yakkamon/icons/boxing_glove.webp",
  farmer: "/img/yakkamon/icons/sprout_soil.webp",
  hybrid: "/img/yakkamon/icons/hybrid.png",
}

const ORIGIN_STYLES: Record<string, string> = {
  "free mint": "bg-emerald-500/15 text-emerald-300 border-emerald-400/30",
  airdrop: "bg-teal-500/15 text-teal-200 border-teal-400/30",
  leaderboard: "bg-sky-500/15 text-sky-200 border-sky-400/30",
  event: "bg-white/[0.06] text-terminal-secondary border-white/15",
}

const TIER_PILL_STYLES: Record<string, string> = {
  S: "bg-amber-400/20 text-amber-200 border-amber-400/45",
  A: "bg-orange-500/20 text-orange-200 border-orange-400/45",
  B: "bg-emerald-500/15 text-emerald-300 border-emerald-400/35",
  C: "bg-teal-500/15 text-teal-200 border-teal-400/35",
  D: "bg-purple-500/20 text-purple-200 border-purple-400/40",
  E: "bg-stone-500/20 text-stone-200 border-stone-400/35",
  F: "bg-zinc-500/20 text-zinc-300 border-zinc-400/30",
}

const PACE_PILL_STYLES: Record<FarmerWorkPace, string> = {
  speedy: "bg-[#f2b227]/20 text-[#fcd36d] border-[#f2b227]/45",
  steady: "bg-[#46bb48]/15 text-[#7ee080] border-[#46bb48]/35",
  lazy: "bg-[#8f8578]/20 text-[#c9bfb2] border-[#8f8578]/40",
}

const BATCH_URLS: Record<"legendary" | "rare" | "uncommon", string> = {
  legendary: "/api/yakka/genesis/legendary.json",
  rare: "/api/yakka/genesis/rare.json",
  uncommon: "/api/yakka/genesis/uncommon.json",
}

const batchCache = new Map<"legendary" | "rare" | "uncommon", Promise<ExplorerRow[]>>()
const liveMetaCache = new Map<string, ParsedGenesisMonster>()

function buildRowsFromBatch(data: GenesisJsonFile): ExplorerRow[] {
  const batchMeta: GenesisBatchMeta = {
    species: data.species,
    inGameRarity: data.inGameRarity,
    type: data.type,
    role: data.role,
    total: data.total,
    countsBySpecies: data.countsBySpecies,
    speciesAbilities: data.speciesAbilities,
  }
  const tierKey = data.genesisTier
  const out: ExplorerRow[] = new Array(data.items.length)

  for (let i = 0; i < data.items.length; i++) {
    const rec = data.items[i]
    const species = rec.m || data.species || "Brazito"
    const role = rec.ro || data.role || ""
    const rarity = data.inGameRarity || "Rare"
    const type = data.type || "Fire"
    const origin = rec.o || ""
    const build = rec.b || ""
    const tier = rec.t || ""
    const sig = rec.sig || ""
    const hp = rec.hp ?? null
    const atk = rec.atk ?? null
    const def = rec.def ?? null
    const spd = rec.spd ?? null
    const combatTotal =
      hp !== null && atk !== null && def !== null && spd !== null ? hp + atk + def + spd : null
    const cs = rec.cs || []
    const csl = rec.csl || []
    const fs = rec.fs || []
    const fsl = rec.fsl || []

    const fLv = rec.fLv ?? null
    const isFarmRole = fLv !== null || rec.sta !== undefined || role.toLowerCase() !== "fighter"
    const workPace = isFarmRole ? getFarmerWorkPace(tier) : null
    const workSpeed = isFarmRole ? calcFarmerWorkSpeedBonusPct(rarity, tier, fLv ?? 1) : null
    const workSpeedLv10 = isFarmRole
      ? calcFarmerWorkSpeedBonusPct(rarity, tier, FARM_MAX_LEVEL)
      : null
    const workSpeedPerLv = isFarmRole ? calcFarmerWorkSpeedPerLevel(rarity, tier) : null

    const searchBase = [
      `#${rec.id}`,
      String(rec.id),
      species,
      origin,
      role,
      build,
      tier,
      workPace || "",
      workPace ? localizeWorkPace(workPace, "es") : "",
      sig,
      ...cs,
      ...csl,
      ...fs,
      ...fsl,
    ]
      .join(" ")
      .toLowerCase()

    out[i] = {
      id: rec.id,
      genesisTier: tierKey,
      species,
      rarity,
      type,
      origin,
      role,
      build,
      tier,
      sig,
      cLv: rec.cLv ?? null,
      hp,
      atk,
      def,
      spd,
      combatTotal,
      fLv,
      sta: isFarmRole ? FIXED_FARMER_STAMINA : null,
      workPace,
      workSpeed,
      workSpeedLv10,
      workSpeedPerLv,
      cs,
      csl,
      fs,
      fsl,
      rawRec: rec,
      batchMeta,
      searchBase,
      searchLocalized: null,
    }
  }
  return out
}

function loadBatch(key: "legendary" | "rare" | "uncommon"): Promise<ExplorerRow[]> {
  const existing = batchCache.get(key)
  if (existing) return existing
  const promise = fetch(BATCH_URLS[key])
    .then((res) => {
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      return res.json() as Promise<GenesisJsonFile>
    })
    .then(buildRowsFromBatch)
    .catch((err) => {
      batchCache.delete(key)
      throw err
    })
  batchCache.set(key, promise)
  return promise
}

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag)
  if (className) node.className = className
  if (text !== undefined) node.textContent = text
  return node
}

export function initGenesisExplorer(): void {
  const root = document.getElementById("genesis-explorer-root")
  const payloadEl = document.getElementById("yakka-genesis-explorer-payload")
  if (!root || !payloadEl?.textContent || root.dataset.init === "true") return
  root.dataset.init = "true"

  const payload = JSON.parse(payloadEl.textContent) as GenesisExplorerPayload
  const { contract, badEggsIds, viewerI18n, explorerI18n } = payload
  const lang = explorerI18n.lang || "es"
  const lvPrefix = lang === "es" ? "Nv." : "Lv."

  const batchBtns = Array.from(document.querySelectorAll<HTMLButtonElement>("[data-genesis-batch]"))
  const searchInput = document.getElementById("gen-search") as HTMLInputElement | null
  const speciesSel = document.getElementById("gen-filter-species") as HTMLSelectElement | null
  const roleSel = document.getElementById("gen-filter-role") as HTMLSelectElement | null
  const buildSel = document.getElementById("gen-filter-build") as HTMLSelectElement | null
  const originSel = document.getElementById("gen-filter-origin") as HTMLSelectElement | null
  const tierSel = document.getElementById("gen-filter-tier") as HTMLSelectElement | null
  const resetBtn = document.getElementById("gen-reset-btn") as HTMLButtonElement | null
  const presetBtns = Array.from(document.querySelectorAll<HTMLButtonElement>("[data-gen-preset]"))
  const sortHeaders = Array.from(document.querySelectorAll<HTMLElement>("[data-gen-sort]"))

  const statusText = document.getElementById("gen-status-text")
  const countBadge = document.getElementById("gen-showing-badge")
  const pageSizeSel = document.getElementById("gen-page-size") as HTMLSelectElement | null
  const prevBtns = Array.from(document.querySelectorAll<HTMLButtonElement>("[data-gen-prev]"))
  const nextBtns = Array.from(document.querySelectorAll<HTMLButtonElement>("[data-gen-next]"))
  const pageLabels = Array.from(document.querySelectorAll<HTMLElement>("[data-gen-page-label]"))

  const mainTableWrap = document.getElementById("gen-table-wrap")
  const tbody = document.getElementById("gen-tbody")
  const emptyRow = document.getElementById("gen-empty-row")
  const filtersBar = document.getElementById("gen-filters-bar")
  const presetsBar = document.getElementById("gen-presets-bar")

  const badEggsWrap = document.getElementById("gen-bad-eggs-wrap")
  const badEggsTbody = document.getElementById("gen-bad-eggs-tbody")

  let activeBatch: GenesisBatchKey = "all"
  let sortKey: GenesisSortKey = "id"
  let sortDir: 1 | -1 = 1
  let page = 1
  let pageSize = Number(pageSizeSel?.value || 50)
  let loadedRows: ExplorerRow[] = []
  let filteredRows: ExplorerRow[] = []
  let filteredBadEggs: number[] = [...badEggsIds]
  let currentModalIdx = -1
  let skillMap: Map<string, YakkaSkillCatalogEntry> | null = null
  let isLoading = false

  const localizeSkill = (rawName: string): string => {
    if (!skillMap) return rawName
    const hit = skillMap.get(rawName.trim().toLowerCase())
    return hit?.name || rawName
  }

  const getLocalizedBlob = (row: ExplorerRow): string => {
    if (!skillMap) return row.searchBase
    if (row.searchLocalized !== null) return row.searchLocalized
    const extra: string[] = []
    if (row.sig) {
      for (const s of row.sig.split(",")) {
        const t = localizeSkill(s)
        if (t !== s.trim()) extra.push(t)
      }
    }
    for (const s of [...row.cs, ...row.csl, ...row.fs, ...row.fsl]) {
      const t = localizeSkill(s)
      if (t !== s) extra.push(t)
    }
    row.searchLocalized =
      extra.length > 0 ? `${row.searchBase} ${extra.join(" ").toLowerCase()}` : row.searchBase
    return row.searchLocalized
  }

  const modalCtrl: GenesisModalController | null = mountGenesisModalController({
    i18n: viewerI18n,
    onPrev: () => {
      if (currentModalIdx > 0) void openRowModal(currentModalIdx - 1)
    },
    onNext: () => {
      if (currentModalIdx >= 0 && currentModalIdx < filteredRows.length - 1) {
        void openRowModal(currentModalIdx + 1)
      }
    },
  })

  async function openRowModal(idx: number) {
    const row = filteredRows[idx]
    if (!row || !modalCtrl) return
    currentModalIdx = idx
    const nav = { hasPrev: idx > 0, hasNext: idx < filteredRows.length - 1 }
    const cacheKey = `${lang}:${row.id}`
    const cachedLive = liveMetaCache.get(cacheKey)
    if (cachedLive) {
      await modalCtrl.open(cachedLive, nav)
      return
    }

    const initialMeta = compactToMetadata(row.rawRec, row.batchMeta)
    const initialParsed = parseMonster(initialMeta, row.id, lang)
    await modalCtrl.open(initialParsed, nav)

    // Enriquecimiento silencioso en vivo desde api.yakkamon.com/metadata/{id}
    // Actualiza tanto el modal abierto como la fila en tabla para esa sesión
    fetch(`/api/yakka/metadata/${row.id}`)
      .then((res) => (res.ok ? (res.json() as Promise<YakkaMetadataResponse>) : null))
      .then((raw) => {
        if (!raw) return
        const enriched = parseMonster(raw, row.id, lang)
        liveMetaCache.set(cacheKey, enriched)

        // Sincronizar fila en memoria con los niveles/stats reales más recientes
        const parseNum = (s: string | null): number | null => {
          if (!s) return null
          const n = Number.parseInt(s, 10)
          return Number.isFinite(n) ? n : null
        }
        const liveCLv = parseNum(enriched.combatLevel)
        const liveHp = parseNum(enriched.hp)
        const liveAtk = parseNum(enriched.attack)
        const liveDef = parseNum(enriched.defence)
        const liveSpd = parseNum(enriched.speed)
        const liveFLv = parseNum(enriched.farmLevel)

        let rowChanged = false
        if (liveCLv !== null && liveCLv !== row.cLv) {
          row.cLv = liveCLv
          row.rawRec.cLv = liveCLv
          rowChanged = true
        }
        if (liveHp !== null && liveHp !== row.hp) {
          row.hp = liveHp
          row.rawRec.hp = liveHp
          rowChanged = true
        }
        if (liveAtk !== null && liveAtk !== row.atk) {
          row.atk = liveAtk
          row.rawRec.atk = liveAtk
          rowChanged = true
        }
        if (liveDef !== null && liveDef !== row.def) {
          row.def = liveDef
          row.rawRec.def = liveDef
          rowChanged = true
        }
        if (liveSpd !== null && liveSpd !== row.spd) {
          row.spd = liveSpd
          row.rawRec.spd = liveSpd
          rowChanged = true
        }
        if (row.hp !== null && row.atk !== null && row.def !== null && row.spd !== null) {
          row.combatTotal = row.hp + row.atk + row.def + row.spd
        }
        if (liveFLv !== null && liveFLv !== row.fLv) {
          row.fLv = liveFLv
          row.rawRec.fLv = liveFLv
          row.workSpeed = calcFarmerWorkSpeedBonusPct(row.rarity, row.tier, liveFLv)
          row.sta = FIXED_FARMER_STAMINA
          row.rawRec.sta = FIXED_FARMER_STAMINA
          rowChanged = true
        }
        const skillsChanged = (prev: string[], next: string[]) =>
          prev.length !== next.length || prev.some((v, idx) => v !== next[idx])

        if (enriched.combatSkills.length > 0 && skillsChanged(row.cs, enriched.combatSkills)) {
          row.cs = enriched.combatSkills
          row.rawRec.cs = enriched.combatSkills
          rowChanged = true
        }
        if (row.cLv !== null && skillsChanged(row.csl, enriched.combatSkillsToLearn)) {
          row.csl = enriched.combatSkillsToLearn
          row.rawRec.csl = enriched.combatSkillsToLearn
          rowChanged = true
        }
        if (enriched.farmSkills.length > 0 && skillsChanged(row.fs, enriched.farmSkills)) {
          row.fs = enriched.farmSkills
          row.rawRec.fs = enriched.farmSkills
          rowChanged = true
        }
        if (row.fLv !== null && skillsChanged(row.fsl, enriched.farmSkillsToLearn)) {
          row.fsl = enriched.farmSkillsToLearn
          row.rawRec.fsl = enriched.farmSkillsToLearn
          rowChanged = true
        }

        if (rowChanged) {
          row.searchLocalized = null
          renderTablePage()
        }
        if (modalCtrl.isOpen() && modalCtrl.getCurrentTokenId() === row.id) {
          modalCtrl.update(enriched, nav)
        }
      })
      .catch(() => {})
  }

  function syncToolbarUi() {
    batchBtns.forEach((btn) => {
      const isAct = btn.dataset.genesisBatch === activeBatch
      const isBad = btn.dataset.genesisBatch === "bad_eggs"
      btn.setAttribute("aria-pressed", String(isAct))
      btn.classList.toggle("bg-emerald-500/20", isAct && !isBad)
      btn.classList.toggle("text-emerald-300", isAct && !isBad)
      btn.classList.toggle("border-emerald-500/35", isAct && !isBad)
      btn.classList.toggle("bg-rose-500/20", isAct && isBad)
      btn.classList.toggle("text-rose-200", isAct && isBad)
      btn.classList.toggle("border-rose-500/40", isAct && isBad)
      btn.classList.toggle("text-white/65", !isAct)
      btn.classList.toggle("border-transparent", !isAct)
    })

    const isBadMode = activeBatch === "bad_eggs"
    mainTableWrap?.classList.toggle("hidden", isBadMode)
    badEggsWrap?.classList.toggle("hidden", !isBadMode)
    filtersBar?.classList.toggle("hidden", isBadMode)
    filtersBar?.classList.toggle("flex", !isBadMode)
    presetsBar?.classList.toggle("hidden", isBadMode)
    presetsBar?.classList.toggle("flex", !isBadMode)

    const hasFilters =
      Boolean((searchInput?.value || "").trim()) ||
      (!isBadMode &&
        ((speciesSel?.value || "all") !== "all" ||
          (roleSel?.value || "all") !== "all" ||
          (buildSel?.value || "all") !== "all" ||
          (originSel?.value || "all") !== "all" ||
          (tierSel?.value || "all") !== "all"))
    resetBtn?.classList.toggle("hidden", !hasFilters)

    presetBtns.forEach((btn) => {
      const k = btn.dataset.genPreset
      const active = k === sortKey
      btn.classList.toggle("bg-emerald-500/20", active)
      btn.classList.toggle("text-emerald-300", active)
      btn.classList.toggle("border-emerald-500/35", active)
      btn.classList.toggle("bg-black/35", !active)
      btn.classList.toggle("text-white/65", !active)
      btn.classList.toggle("border-white/10", !active)
    })
  }

  function renderPagination(totalCount: number) {
    const totalPages = Math.max(1, Math.ceil(totalCount / pageSize))
    if (page > totalPages) page = totalPages
    if (page < 1) page = 1

    const start = totalCount === 0 ? 0 : (page - 1) * pageSize + 1
    const end = Math.min(totalCount, page * pageSize)

    if (countBadge) {
      countBadge.textContent = explorerI18n.showing
        .replace("{visible}", totalCount.toLocaleString())
        .replace(
          "{total}",
          (activeBatch === "bad_eggs" ? badEggsIds.length : loadedRows.length).toLocaleString(),
        )
    }

    const labelStr = explorerI18n.pageLabel
      .replace("{page}", String(page))
      .replace("{pages}", String(totalPages))
      .replace("{from}", start.toLocaleString())
      .replace("{to}", end.toLocaleString())
    pageLabels.forEach((node) => {
      node.textContent = labelStr
    })

    prevBtns.forEach((b) => {
      b.disabled = page <= 1 || isLoading
    })
    nextBtns.forEach((b) => {
      b.disabled = page >= totalPages || isLoading
    })
  }

  function renderBadEggsPage() {
    if (!badEggsTbody) return
    const q = (searchInput?.value || "").trim().replace(/^#/, "")
    filteredBadEggs = q ? badEggsIds.filter((id) => String(id).includes(q)) : [...badEggsIds]
    renderPagination(filteredBadEggs.length)

    const startIdx = (page - 1) * pageSize
    const slice = filteredBadEggs.slice(startIdx, startIdx + pageSize)
    const frag = document.createDocumentFragment()

    for (const id of slice) {
      const tr = el("tr", "hover:bg-rose-500/[0.04] transition-colors")
      tr.appendChild(el("td", "font-mono font-bold text-rose-200 whitespace-nowrap", `#${id}`))

      const stTd = el("td", "whitespace-nowrap")
      stTd.appendChild(
        el(
          "span",
          "inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase bg-rose-500/15 text-rose-300 border border-rose-500/30",
          explorerI18n.badEggStatus,
        ),
      )
      tr.appendChild(stTd)

      tr.appendChild(
        el(
          "td",
          "font-mono text-xs text-terminal-secondary whitespace-nowrap",
          payload.badEggsRange,
        ),
      )
      tr.appendChild(el("td", "text-xs text-white/75", explorerI18n.badEggReason))

      const linkTd = el("td", "!text-right whitespace-nowrap")
      const a = el(
        "a",
        "inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-[11px] font-mono text-emerald-300 transition-colors",
        `${explorerI18n.viewOnRonin} ↗`,
      )
      a.href = `https://app.roninchain.com/token/${contract}/${id}`
      a.target = "_blank"
      a.rel = "noopener noreferrer"
      linkTd.appendChild(a)
      tr.appendChild(linkTd)

      frag.appendChild(tr)
    }

    badEggsTbody.replaceChildren(frag)
  }

  function renderTablePage() {
    if (!tbody) return
    renderPagination(filteredRows.length)

    const startIdx = (page - 1) * pageSize
    const slice = filteredRows.slice(startIdx, startIdx + pageSize)
    const frag = document.createDocumentFragment()

    if (slice.length === 0) {
      emptyRow?.classList.remove("hidden")
      tbody.replaceChildren(emptyRow || document.createTextNode(""))
      return
    }
    emptyRow?.classList.add("hidden")

    for (let i = 0; i < slice.length; i++) {
      const row = slice[i]
      const absIdx = startIdx + i
      const tr = el("tr", "hover:bg-white/[0.03] transition-colors cursor-pointer group")
      tr.tabIndex = 0
      tr.setAttribute("role", "button")
      tr.title = explorerI18n.clickInspect
      tr.addEventListener("click", () => void openRowModal(absIdx))
      tr.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault()
          void openRowModal(absIdx)
        }
      })

      // 1. #ID
      tr.appendChild(
        el(
          "td",
          "font-mono font-bold text-white/85 group-hover:text-emerald-300 whitespace-nowrap tabular-nums transition-colors",
          `#${row.id}`,
        ),
      )

      // 2. Yakkamon (Sprite + Especie + Rareza/Tipo + Origen)
      const spTd = el("td", "min-w-[205px]")
      const spWrap = el("div", "flex items-center gap-2.5")
      const imgWrap = el(
        "div",
        "w-10 h-10 rounded-xl bg-black/45 border border-white/10 group-hover:border-emerald-400/45 flex items-center justify-center shrink-0",
      )
      const spriteSrc =
        LOCAL_GENESIS_SPRITES[row.species.toLowerCase()] || "/img/cripto/yakkamon.webp"
      const img = el("img", "w-8 h-8 object-contain pixelated")
      img.src = spriteSrc
      img.alt = row.species
      img.loading = "lazy"
      imgWrap.appendChild(img)

      const info = el("div", "min-w-0")
      const line1 = el("div", "flex items-center gap-1.5 flex-wrap")
      line1.appendChild(
        el(
          "span",
          "font-bold text-white group-hover:text-emerald-300 transition-colors",
          row.species,
        ),
      )
      const rarStyle = getRarityStyle(row.rarity)
      line1.appendChild(
        el(
          "span",
          `inline-flex items-center h-[16px] px-1.5 rounded-full border text-[9px] font-mono font-bold uppercase leading-none ${rarStyle.badge}`,
          localizeRarity(row.rarity, lang),
        ),
      )
      const elemDef = ELEMENT_DEFS[row.type.toLowerCase()]
      if (elemDef) {
        const tpPill = el(
          "span",
          `inline-flex items-center h-[16px] px-1.5 rounded-full border text-[9px] font-mono font-semibold leading-none ${elemDef.badge}`,
          localizeElementType(row.type, lang),
        )
        line1.appendChild(tpPill)
      }

      const line2 = el("div", "flex items-center gap-1.5 mt-1")
      const origCls = ORIGIN_STYLES[row.origin.toLowerCase()] || ORIGIN_STYLES.event
      line2.appendChild(
        el(
          "span",
          `inline-flex items-center px-1.5 py-0 rounded-full border text-[9px] font-mono leading-tight ${origCls}`,
          localizeOrigin(row.origin, lang) || row.origin,
        ),
      )

      info.append(line1, line2)
      spWrap.append(imgWrap, info)
      spTd.appendChild(spWrap)
      tr.appendChild(spTd)

      // 3. Rol, Arquetipo (Combate) y Ritmo de trabajo (Granja)
      const rbTd = el("td", "min-w-[170px]")
      const rbTop = el("div", "flex items-center gap-1.5 flex-wrap")
      const rKey = row.role.toLowerCase()
      const isPureFarmer = rKey === "farmer"
      const roleBadgeCls =
        rKey === "hybrid"
          ? "bg-purple-500/15 text-purple-200 border-purple-400/35"
          : rKey === "fighter"
            ? "bg-rose-500/15 text-rose-200 border-rose-400/35"
            : "bg-emerald-500/15 text-emerald-200 border-emerald-400/35"
      const roleSpan = el(
        "span",
        `inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md border text-[10px] font-mono font-semibold ${roleBadgeCls}`,
      )
      if (ROLE_ICONS[rKey]) {
        const rImg = el("img", "w-3 h-3 object-contain shrink-0")
        rImg.src = ROLE_ICONS[rKey]
        rImg.alt = ""
        roleSpan.appendChild(rImg)
      }
      roleSpan.appendChild(document.createTextNode(localizeRole(row.role, lang)))
      rbTop.appendChild(roleSpan)

      if (!isPureFarmer && row.tier) {
        const tCls = TIER_PILL_STYLES[row.tier] || TIER_PILL_STYLES.B
        rbTop.appendChild(
          el(
            "span",
            `inline-flex items-center px-1.5 py-0.5 rounded-md border text-[10px] font-mono font-black ${tCls}`,
            `${viewerI18n.tierPrefix} ${row.tier}`,
          ),
        )
      }

      if (row.workPace) {
        const pCls = PACE_PILL_STYLES[row.workPace]
        rbTop.appendChild(
          el(
            "span",
            `inline-flex items-center px-1.5 py-0.5 rounded-md border text-[10px] font-mono font-bold ${pCls}`,
            localizeWorkPace(row.workPace, lang),
          ),
        )
      }

      if (isPureFarmer) {
        const rbBot = el("div", "text-[10px] font-mono text-white/55 mt-1")
        rbBot.textContent = `⚡ ${FIXED_FARMER_STAMINA} · ${viewerI18n.modalWorkPace}`
        rbTd.append(rbTop, rbBot)
      } else {
        const rbBot = el(
          "div",
          "flex items-center gap-1.5 mt-1 text-[10px] font-mono text-white/75",
        )
        const bKey = row.build.replace(/\s+/g, "").toLowerCase()
        if (BUILD_ICONS[bKey]) {
          const bImg = el("img", "w-3.5 h-3.5 object-contain shrink-0")
          bImg.src = BUILD_ICONS[bKey]
          bImg.alt = ""
          rbBot.appendChild(bImg)
        }
        rbBot.appendChild(document.createTextNode(localizeBuild(row.build, lang) || row.build))
        rbTd.append(rbTop, rbBot)
      }
      tr.appendChild(rbTd)

      // 4. Niveles (Combate / Granja)
      const lvTd = el("td", "whitespace-nowrap font-mono text-xs tabular-nums")
      if (row.cLv !== null) {
        lvTd.appendChild(el("div", "text-emerald-300 font-bold", `⚔ ${lvPrefix}${row.cLv}`))
      }
      if (row.fLv !== null) {
        lvTd.appendChild(
          el(
            "div",
            row.cLv !== null ? "text-[10px] text-amber-300/90 mt-0.5" : "text-amber-300 font-bold",
            `🌱 ${lvPrefix}${row.fLv}`,
          ),
        )
      }
      if (row.cLv === null && row.fLv === null) {
        lvTd.appendChild(el("span", "text-white/35", "—"))
      }
      tr.appendChild(lvTd)

      // 5. HP
      const hpTd = el("td", "whitespace-nowrap !text-right font-mono tabular-nums")
      hpTd.appendChild(
        el(
          "div",
          row.hp !== null ? "font-bold text-emerald-300" : "text-white/30",
          row.hp !== null ? row.hp.toLocaleString() : "—",
        ),
      )
      tr.appendChild(hpTd)

      // 6. ATQ
      const atkTd = el("td", "whitespace-nowrap !text-right font-mono tabular-nums")
      atkTd.appendChild(
        el(
          "div",
          row.atk !== null ? "font-bold text-rose-300" : "text-white/30",
          row.atk !== null ? row.atk.toLocaleString() : "—",
        ),
      )
      tr.appendChild(atkTd)

      // 7. DEF
      const defTd = el("td", "whitespace-nowrap !text-right font-mono tabular-nums")
      defTd.appendChild(
        el(
          "div",
          row.def !== null ? "font-bold text-sky-300" : "text-white/30",
          row.def !== null ? row.def.toLocaleString() : "—",
        ),
      )
      tr.appendChild(defTd)

      // 8. VEL
      const spdTd = el("td", "whitespace-nowrap !text-right font-mono tabular-nums")
      spdTd.appendChild(
        el(
          "div",
          row.spd !== null ? "font-bold text-amber-300" : "text-white/30",
          row.spd !== null ? row.spd.toLocaleString() : "—",
        ),
      )
      tr.appendChild(spdTd)

      // 9. Total Combate / Velocidad de Trabajo Granja
      const totTd = el("td", "whitespace-nowrap !text-right font-mono tabular-nums")
      if (row.combatTotal !== null) {
        totTd.appendChild(
          el(
            "span",
            "inline-block px-2 py-0.5 rounded-md bg-white/[0.05] border border-white/10 font-black text-white",
            row.combatTotal.toLocaleString(),
          ),
        )
      }
      if (row.workSpeed !== null) {
        const spdTip = explorerI18n.farmSpeedTooltip
          .replace("{perLv}", String(row.workSpeedPerLv ?? 0))
          .replace("{lv10}", String(row.workSpeedLv10 ?? 0))
        const spdNode = el(
          "div",
          row.combatTotal !== null
            ? "text-[10px] text-cyan-300 mt-1 font-semibold"
            : "inline-block px-2 py-0.5 rounded-md bg-cyan-500/10 border border-cyan-400/25 font-bold text-cyan-200",
          `⚡ +${row.workSpeed}%`,
        )
        spdNode.title = spdTip
        totTd.appendChild(spdNode)
        if (
          row.combatTotal === null &&
          row.workSpeedLv10 !== null &&
          (row.fLv ?? 1) < FARM_MAX_LEVEL
        ) {
          const maxHint = el(
            "div",
            "text-[10px] text-white/45 mt-0.5",
            `${lvPrefix}10: +${row.workSpeedLv10}%`,
          )
          maxHint.title = spdTip
          totTd.appendChild(maxHint)
        }
      }
      if (row.combatTotal === null && row.workSpeed === null) {
        totTd.appendChild(el("span", "text-white/30", "—"))
      }
      tr.appendChild(totTd)

      // 10. Firma & Skills
      const skTd = el("td", "min-w-[180px]")
      if (row.sig) {
        const sigWrap = el("div", "flex flex-wrap gap-1 mb-1")
        for (const sName of row.sig.split(",")) {
          const clean = sName.trim()
          if (!clean) continue
          sigWrap.appendChild(
            el(
              "span",
              "inline-flex items-center rounded-md px-1.5 py-0.5 text-[10px] font-mono font-bold bg-amber-500/15 text-amber-200 border border-amber-400/30",
              `★ ${localizeSkill(clean)}`,
            ),
          )
        }
        skTd.appendChild(sigWrap)
      }
      const activeList = row.cs.length > 0 ? row.cs : row.fs
      const learnCount = row.csl.length + row.fsl.length
      if (activeList.length > 0 || learnCount > 0) {
        const preview = activeList.slice(0, 2).map(localizeSkill).join(", ")
        const extra =
          activeList.length > 2
            ? ` ${explorerI18n.skillsMore.replace("{n}", String(activeList.length - 2))}`
            : ""
        const learnSuffix =
          learnCount > 0 ? ` · ${explorerI18n.learnCount.replace("{n}", String(learnCount))}` : ""
        skTd.appendChild(
          el(
            "div",
            "text-[10px] font-mono text-white/65 truncate max-w-[230px]",
            `${preview}${extra}${learnSuffix}`.replace(/^ · /, ""),
          ),
        )
      } else {
        skTd.appendChild(el("span", "text-[10px] font-mono text-white/30", "—"))
      }
      tr.appendChild(skTd)

      frag.appendChild(tr)
    }

    tbody.replaceChildren(frag)
  }

  function applyFilterAndSort(resetPage = true) {
    syncToolbarUi()
    if (activeBatch === "bad_eggs") {
      if (resetPage) page = 1
      renderBadEggsPage()
      return
    }

    const rawQuery = (searchInput?.value || "").trim().toLowerCase()
    const cleanNumQuery = rawQuery.replace(/^#/, "")
    const isPureNumeric = /^\d+$/.test(cleanNumQuery)
    const speciesVal = speciesSel?.value || "all"
    const roleVal = roleSel?.value || "all"
    const buildVal = buildSel?.value || "all"
    const originVal = originSel?.value || "all"
    const tierVal = tierSel?.value || "all"

    const matched: ExplorerRow[] = []
    for (const row of loadedRows) {
      if (speciesVal !== "all" && row.species !== speciesVal) continue
      if (roleVal !== "all" && row.role !== roleVal) continue
      if (buildVal !== "all" && row.build !== buildVal) continue
      if (originVal !== "all" && row.origin !== originVal) continue
      if (tierVal !== "all" && row.tier !== tierVal) continue
      if (rawQuery) {
        if (isPureNumeric) {
          if (String(row.id) !== cleanNumQuery && !String(row.id).includes(cleanNumQuery)) {
            if (!getLocalizedBlob(row).includes(rawQuery)) continue
          }
        } else if (!getLocalizedBlob(row).includes(rawQuery)) {
          continue
        }
      }
      matched.push(row)
    }

    matched.sort((a, b) => {
      if (sortKey === "id") return (a.id - b.id) * sortDir

      const valA = a[sortKey]
      const valB = b[sortKey]
      if (valA === null && valB === null) return a.id - b.id
      if (valA === null) return 1
      if (valB === null) return -1
      if (valA !== valB) return (valA - valB) * sortDir

      // Desempates operativos útiles
      if (sortKey === "cLv") {
        const totDiff = (b.combatTotal ?? -1) - (a.combatTotal ?? -1)
        if (totDiff !== 0) return totDiff
      } else if (sortKey === "fLv" || sortKey === "workSpeed") {
        const wsDiff = (b.workSpeed ?? -1) - (a.workSpeed ?? -1)
        if (wsDiff !== 0) return wsDiff
        const lv10Diff = (b.workSpeedLv10 ?? -1) - (a.workSpeedLv10 ?? -1)
        if (lv10Diff !== 0) return lv10Diff
      }
      return a.id - b.id
    })

    filteredRows = matched
    if (resetPage) page = 1
    renderTablePage()
  }

  async function selectBatch(nextBatch: GenesisBatchKey) {
    activeBatch = nextBatch
    page = 1
    syncToolbarUi()

    if (nextBatch === "bad_eggs") {
      if (statusText) statusText.textContent = ""
      applyFilterAndSort(true)
      return
    }

    isLoading = true
    if (statusText) statusText.textContent = explorerI18n.loadingBatch
    renderPagination(0)

    try {
      const skillPromise = skillMap
        ? Promise.resolve(skillMap)
        : getSkillCatalog(lang).then((m) => {
            skillMap = m
            return m
          })

      let rows: ExplorerRow[]
      if (nextBatch === "all") {
        const [leg, rar, unc] = await Promise.all([
          loadBatch("legendary"),
          loadBatch("rare"),
          loadBatch("uncommon"),
          skillPromise,
        ])
        rows = [...leg, ...rar, ...unc]
      } else {
        const [batchRows] = await Promise.all([loadBatch(nextBatch), skillPromise])
        rows = batchRows
      }

      if (activeBatch !== nextBatch) return
      loadedRows = rows
      if (statusText) {
        statusText.textContent = nextBatch === "all" ? explorerI18n.allBatchesLoaded : ""
      }
      isLoading = false
      applyFilterAndSort(true)
    } catch {
      isLoading = false
      if (statusText) statusText.textContent = explorerI18n.loadError
      renderPagination(0)
    }
  }

  // Event listeners
  batchBtns.forEach((btn) =>
    btn.addEventListener("click", () => {
      const target = (btn.dataset.genesisBatch || "all") as GenesisBatchKey
      void selectBatch(target)
    }),
  )

  let searchTimer: number | null = null
  searchInput?.addEventListener("input", () => {
    if (searchTimer !== null) window.clearTimeout(searchTimer)
    searchTimer = window.setTimeout(() => applyFilterAndSort(true), 120)
  })
  ;[speciesSel, roleSel, buildSel, originSel, tierSel].forEach((sel) =>
    sel?.addEventListener("change", () => applyFilterAndSort(true)),
  )

  resetBtn?.addEventListener("click", () => {
    if (searchInput) searchInput.value = ""
    if (speciesSel) speciesSel.value = "all"
    if (roleSel) roleSel.value = "all"
    if (buildSel) buildSel.value = "all"
    if (originSel) originSel.value = "all"
    if (tierSel) tierSel.value = "all"
    applyFilterAndSort(true)
  })

  presetBtns.forEach((btn) =>
    btn.addEventListener("click", () => {
      const key = (btn.dataset.genPreset || "id") as GenesisSortKey
      if (sortKey === key && key !== "id") {
        sortDir = sortDir === -1 ? 1 : -1
      } else {
        sortKey = key
        sortDir = key === "id" ? 1 : -1
      }
      applyFilterAndSort(true)
    }),
  )

  sortHeaders.forEach((th) =>
    th.addEventListener("click", () => {
      const key = (th.dataset.genSort || "id") as GenesisSortKey
      if (sortKey === key) sortDir = sortDir === -1 ? 1 : -1
      else {
        sortKey = key
        sortDir = key === "id" ? 1 : -1
      }
      applyFilterAndSort(true)
    }),
  )

  pageSizeSel?.addEventListener("change", () => {
    pageSize = Number(pageSizeSel.value || 50)
    page = 1
    if (activeBatch === "bad_eggs") renderBadEggsPage()
    else renderTablePage()
  })

  prevBtns.forEach((b) =>
    b.addEventListener("click", () => {
      if (page <= 1) return
      page--
      if (activeBatch === "bad_eggs") renderBadEggsPage()
      else renderTablePage()
    }),
  )

  nextBtns.forEach((b) =>
    b.addEventListener("click", () => {
      const total = activeBatch === "bad_eggs" ? filteredBadEggs.length : filteredRows.length
      const totalPages = Math.max(1, Math.ceil(total / pageSize))
      if (page >= totalPages) return
      page++
      if (activeBatch === "bad_eggs") renderBadEggsPage()
      else renderTablePage()
    }),
  )

  // Dashboard interactive quick filters (Tier A/B/D & Builds pills)
  document.querySelectorAll<HTMLElement>("[data-dash-filter-tier]").forEach((btn) =>
    btn.addEventListener("click", () => {
      const tVal = btn.dataset.dashFilterTier || "all"
      if (tierSel) tierSel.value = tVal
      if (activeBatch === "bad_eggs") {
        void selectBatch("all").then(() => {
          if (tierSel) tierSel.value = tVal
          applyFilterAndSort(true)
        })
      } else {
        applyFilterAndSort(true)
      }
      document.getElementById("genesis-explorer-section")?.scrollIntoView({ behavior: "smooth" })
    }),
  )

  document.querySelectorAll<HTMLElement>("[data-dash-filter-build]").forEach((btn) =>
    btn.addEventListener("click", () => {
      const bVal = btn.dataset.dashFilterBuild || "all"
      if (buildSel) buildSel.value = bVal
      if (activeBatch === "bad_eggs") {
        void selectBatch("all").then(() => {
          if (buildSel) buildSel.value = bVal
          applyFilterAndSort(true)
        })
      } else {
        applyFilterAndSort(true)
      }
      document.getElementById("genesis-explorer-section")?.scrollIntoView({ behavior: "smooth" })
    }),
  )

  // Initial load: all 21,172 revealed NFTs
  void selectBatch("all")
}
