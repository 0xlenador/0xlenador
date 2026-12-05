// ============================================================================
// src/lib/yakkamon/genesisViewer.ts
// Lógica cliente para el Visor de Monster Genesis y su modal enriquecido
// ============================================================================

export interface YakkaMetadataAttribute {
  trait_type: string
  value: string | number
  display_type?: string
}

export interface YakkaMetadataResponse {
  name?: string
  description?: string
  image?: string
  external_url?: string
  attributes?: YakkaMetadataAttribute[]
}

export interface YakkaSkillCatalogEntry {
  id: string
  dexId: string
  name: string
  description: string
  usage: "battle" | "work"
  type: string
  rarity: string
  pool: string
  classes: string[]
  power?: number | string
  levelBand?: [number, number]
  condition?: string
  range?: string
  pending?: boolean
}

export interface ViewerI18n {
  badge: string
  tierPrefix: string
  levelPrefix: string
  farmPrefix: string
  loading: string
  invalidId: string
  notFound: string
  error: string
  modalDescription: string
  modalAbility: string
  modalCombatStats: string
  modalFarmStats: string
  modalSignature: string
  modalRole: string
  modalBuild: string
  modalGrowth: string
  modalFarmLevel: string
  modalStamina: string
  modalCombatSkills: string
  modalCombatSkillsLearn: string
  modalFarmSkills: string
  modalFarmSkillsLearn: string
  modalExtraTraits: string
  modalSupply: string
  modalOrigin: string
  modalGeneration: string
  modalStatus: string
  statHp: string
  statAtk: string
  statDef: string
  statSpd: string
  statSta: string
  statBuild: string
  statFarmLv: string
  statSkill: string
  statStatus: string
  statOrigin: string
  modeCombat: string
  modeFarm: string
  hybridBadge: string
  modalTabAll: string
  modalTabCombat: string
  modalTabFarm: string
  modalPower: string
  modalSignatureTag: string
}

interface ParsedGenesisMonster {
  tokenId: number
  title: string
  species: string
  description: string
  imageSrc: string
  externalUrl: string
  rarity: string
  type: string | null
  role: string | null
  build: string | null
  growthTier: string | null
  signatureSkill: string | null
  signatureSet: Set<string>
  combatLevel: string | null
  hp: string | null
  attack: string | null
  defence: string | null
  speed: string | null
  farmLevel: string | null
  stamina: string | null
  ability: string | null
  supply: string | null
  generation: string | null
  origin: string | null
  status: string | null
  combatSkills: string[]
  combatSkillsToLearn: string[]
  farmSkills: string[]
  farmSkillsToLearn: string[]
  learnLevels: Map<string, number>
  extraTraits: Array<{ label: string; value: string }>
}

const LOCAL_GENESIS_SPRITES: Record<string, string> = {
  brazito: "/img/yakkamon/genesis/brazito.webp",
  raigo: "/img/yakkamon/genesis/raigo.webp",
  ondi: "/img/yakkamon/genesis/ondi.webp",
  kova: "/img/yakkamon/genesis/kova.webp",
  salu: "/img/yakkamon/genesis/salu.webp",
  malandrix: "/img/yakkamon/genesis/malandrix.webp",
}

const FALLBACK_SPRITE = "/img/yakkamon/genesis/unknown-1.webp"

const KNOWN_MULTI_KEYS = new Set([
  "Combat Skill",
  "Combat Skill To Learn",
  "Farm Skill",
  "Farm Skill To Learn",
])

const KNOWN_SINGLE_KEYS = new Set([
  "Monster",
  "Rarity",
  "Type",
  "Role",
  "Build",
  "Growth Tier",
  "Signature Skill",
  "Combat Level",
  "HP",
  "Attack",
  "Defence",
  "Speed",
  "Farm Level",
  "Stamina",
  "Ability",
  "Supply",
  "Generation",
  "Origin",
  "Status",
])

const RARITY_STYLES: Record<string, { badge: string; aura: string; ring: string }> = {
  legendary: {
    badge: "bg-purple-500/20 text-purple-200 border-purple-400/40",
    aura: "from-purple-500/25 via-amber-500/10 to-transparent",
    ring: "border-purple-400/35",
  },
  epic: {
    badge: "bg-fuchsia-500/20 text-fuchsia-200 border-fuchsia-400/40",
    aura: "from-fuchsia-500/20 via-purple-500/10 to-transparent",
    ring: "border-fuchsia-400/35",
  },
  rare: {
    badge: "bg-sky-500/20 text-sky-200 border-sky-400/40",
    aura: "from-sky-500/20 via-blue-500/10 to-transparent",
    ring: "border-sky-400/35",
  },
  uncommon: {
    badge: "bg-emerald-500/20 text-emerald-200 border-emerald-400/40",
    aura: "from-emerald-500/20 via-teal-500/10 to-transparent",
    ring: "border-emerald-400/35",
  },
  common: {
    badge: "bg-white/10 text-white/80 border-white/20",
    aura: "from-white/10 via-white/5 to-transparent",
    ring: "border-white/20",
  },
}

const DEFAULT_RARITY_STYLE = {
  badge: "bg-white/10 text-white/80 border-white/20",
  aura: "from-emerald-500/15 via-transparent to-purple-500/15",
  ring: "border-white/15",
}

const ELEMENT_BADGES: Record<string, string> = {
  fire: "bg-orange-500/15 text-orange-200 border-orange-400/35",
  electric: "bg-amber-400/15 text-amber-200 border-amber-400/35",
  dragon: "bg-purple-500/15 text-purple-200 border-purple-400/35",
  water: "bg-sky-500/15 text-sky-200 border-sky-400/35",
  grass: "bg-emerald-500/15 text-emerald-200 border-emerald-400/35",
  psychic: "bg-fuchsia-500/15 text-fuchsia-200 border-fuchsia-400/35",
  rock: "bg-stone-500/20 text-stone-200 border-stone-400/35",
  dark: "bg-zinc-600/25 text-zinc-200 border-zinc-400/35",
  spirit: "bg-indigo-500/15 text-indigo-200 border-indigo-400/35",
  wind: "bg-teal-500/15 text-teal-200 border-teal-400/35",
  bug: "bg-lime-500/15 text-lime-200 border-lime-400/35",
  normal: "bg-white/10 text-white/80 border-white/20",
}

function getRarityStyle(rarity: string) {
  return RARITY_STYLES[rarity.trim().toLowerCase()] || DEFAULT_RARITY_STYLE
}

function parseTokenIdFromName(name: string | undefined, fallbackId: number): number {
  const match = name?.match(/#(\d+)/)
  if (match) {
    const parsed = Number.parseInt(match[1], 10)
    if (Number.isFinite(parsed) && parsed > 0) return parsed
  }
  return fallbackId
}

function resolveSprite(species: string, remoteImage?: string): string {
  const local = LOCAL_GENESIS_SPRITES[species.trim().toLowerCase()]
  if (local) return local
  return remoteImage || FALLBACK_SPRITE
}

function hasCombatData(m: ParsedGenesisMonster): boolean {
  return Boolean(m.combatLevel || m.hp || m.attack || m.defence || m.speed)
}

function hasFarmData(m: ParsedGenesisMonster): boolean {
  return Boolean(m.farmLevel || m.stamina || m.farmSkills.length || m.farmSkillsToLearn.length)
}

function parseLearnLevels(description: string): Map<string, number> {
  const levels = new Map<string, number>()
  const cleaned = description.replace(/(?:^|[,.]\s*)learns\s+/gi, ", ")
  const matches = cleaned.matchAll(/([A-Za-z0-9' -]+?)\s+at\s+level\s+(\d+)/gi)
  for (const m of matches) {
    const skillName = m[1]?.trim().toLowerCase()
    const lvl = Number.parseInt(m[2] || "", 10)
    if (skillName && Number.isFinite(lvl) && lvl > 0) {
      levels.set(skillName, lvl)
    }
  }
  return levels
}

function parseMonster(raw: YakkaMetadataResponse, fallbackId: number): ParsedGenesisMonster {
  const singles = new Map<string, string>()
  const lists = new Map<string, string[]>()
  const extraTraits: Array<{ label: string; value: string }> = []

  for (const attr of raw.attributes || []) {
    const key = String(attr.trait_type || "").trim()
    const val = attr.value !== undefined && attr.value !== null ? String(attr.value).trim() : ""
    if (!key || !val) continue

    if (KNOWN_MULTI_KEYS.has(key)) {
      const existing = lists.get(key) || []
      existing.push(val)
      lists.set(key, existing)
    } else if (KNOWN_SINGLE_KEYS.has(key)) {
      singles.set(key, val)
    } else {
      extraTraits.push({ label: key, value: val })
    }
  }

  const tokenId = parseTokenIdFromName(raw.name, fallbackId)
  const species = singles.get("Monster") || raw.name || `#${tokenId}`
  const supplyRaw = singles.get("Supply")
  const supplyNum = supplyRaw ? Number(supplyRaw) : Number.NaN
  const signatureSkill = singles.get("Signature Skill") || null
  const signatureSet = new Set(
    (signatureSkill || "")
      .split(",")
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean),
  )
  const description = raw.description || ""

  return {
    tokenId,
    title: raw.name || `Yakkamon #${tokenId}`,
    species,
    description,
    imageSrc: resolveSprite(species, raw.image),
    externalUrl: raw.external_url || "https://yakkamon.com",
    rarity: singles.get("Rarity") || singles.get("Status") || "—",
    type: singles.get("Type") || null,
    role: singles.get("Role") || null,
    build: singles.get("Build") || null,
    growthTier: singles.get("Growth Tier") || null,
    signatureSkill,
    signatureSet,
    combatLevel: singles.get("Combat Level") || null,
    hp: singles.get("HP") || null,
    attack: singles.get("Attack") || null,
    defence: singles.get("Defence") || null,
    speed: singles.get("Speed") || null,
    farmLevel: singles.get("Farm Level") || null,
    stamina: singles.get("Stamina") || null,
    ability: singles.get("Ability") || null,
    supply: Number.isFinite(supplyNum) ? supplyNum.toLocaleString() : supplyRaw || null,
    generation: singles.get("Generation") || null,
    origin: singles.get("Origin") || null,
    status: singles.get("Status") || null,
    combatSkills: lists.get("Combat Skill") || [],
    combatSkillsToLearn: lists.get("Combat Skill To Learn") || [],
    farmSkills: lists.get("Farm Skill") || [],
    farmSkillsToLearn: lists.get("Farm Skill To Learn") || [],
    learnLevels: parseLearnLevels(description),
    extraTraits,
  }
}

let skillLookupCache: Map<string, YakkaSkillCatalogEntry> | null = null
let skillCatalogPromise: Promise<Map<string, YakkaSkillCatalogEntry>> | null = null

async function getSkillCatalog(): Promise<Map<string, YakkaSkillCatalogEntry>> {
  if (skillLookupCache) return skillLookupCache
  if (!skillCatalogPromise) {
    skillCatalogPromise = fetch("/api/yakka/skills.json")
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { skills?: YakkaSkillCatalogEntry[] } | null) => {
        const map = new Map<string, YakkaSkillCatalogEntry>()
        for (const s of data?.skills || []) {
          if (s.name) map.set(s.name.trim().toLowerCase(), s)
        }
        skillLookupCache = map
        return map
      })
      .catch(() => {
        const empty = new Map<string, YakkaSkillCatalogEntry>()
        skillCatalogPromise = null
        return empty
      })
  }
  return skillCatalogPromise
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

function createStatBox(label: string, value: string, accentClass: string): HTMLElement {
  const box = el("div", "bg-black/45 border border-white/[0.08] rounded-xl px-3 py-2 text-center")
  box.appendChild(
    el("div", "text-[10px] font-mono uppercase tracking-wider text-terminal-muted", label),
  )
  box.appendChild(el("div", `text-lg font-extrabold font-mono mt-0.5 ${accentClass}`, value))
  return box
}

function createInfoTile(label: string, value: string, highlight = false): HTMLElement {
  const box = el("div", "bg-white/[0.025] border border-white/[0.06] rounded-xl px-3 py-2")
  box.appendChild(
    el("div", "text-[10px] font-mono uppercase tracking-wider text-terminal-muted", label),
  )
  box.appendChild(
    el(
      "div",
      `text-xs font-mono font-semibold mt-0.5 truncate ${highlight ? "text-amber-300" : "text-white/90"}`,
      value,
    ),
  )
  return box
}

function createRichSkillCard(
  skillName: string,
  monster: ParsedGenesisMonster,
  skillsMap: Map<string, YakkaSkillCatalogEntry> | null,
  i18n: ViewerI18n,
  tone: "combat" | "farm" | "learn",
): HTMLElement {
  const key = skillName.trim().toLowerCase()
  const info = skillsMap?.get(key)
  const unlockLevel = monster.learnLevels.get(key)
  const isSignature = monster.signatureSet.has(key)

  const borderClass = isSignature
    ? "border-amber-400/35 bg-amber-500/[0.05]"
    : tone === "combat"
      ? "border-emerald-500/25 bg-emerald-500/[0.04]"
      : tone === "farm"
        ? "border-amber-400/20 bg-white/[0.025]"
        : "border-white/[0.07] bg-black/35"

  const card = el("div", `rounded-xl border px-3 py-2.5 ${borderClass}`)

  // Fila superior: Nombre + Dex ID + Badges
  const head = el("div", "flex items-center justify-between gap-2 flex-wrap")
  const left = el("div", "flex items-center gap-1.5 min-w-0 flex-wrap")
  left.appendChild(el("span", "text-xs font-mono font-bold text-white", skillName))
  if (info?.dexId) {
    left.appendChild(el("span", "text-[10px] font-mono text-white/40", info.dexId))
  }
  if (isSignature) {
    left.appendChild(
      el(
        "span",
        "px-1.5 py-0.5 rounded text-[9px] font-mono font-semibold bg-amber-400/20 text-amber-200 border border-amber-400/35",
        i18n.modalSignatureTag,
      ),
    )
  }

  const right = el("div", "flex items-center gap-1 flex-wrap shrink-0")
  if (unlockLevel) {
    right.appendChild(
      el(
        "span",
        "px-1.5 py-0.5 rounded text-[9px] font-mono font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-500/35",
        `${i18n.levelPrefix}${unlockLevel}`,
      ),
    )
  }
  if (info?.type) {
    const elemStyle = ELEMENT_BADGES[info.type.toLowerCase()] || ELEMENT_BADGES.normal
    right.appendChild(
      el(
        "span",
        `px-1.5 py-0.5 rounded text-[9px] font-mono uppercase border ${elemStyle}`,
        info.type,
      ),
    )
  }
  if (info?.power !== undefined) {
    right.appendChild(
      el(
        "span",
        "px-1.5 py-0.5 rounded text-[9px] font-mono font-semibold bg-rose-500/15 text-rose-200 border border-rose-400/30",
        `${i18n.modalPower} ${info.power}`,
      ),
    )
  }
  if (info?.range) {
    right.appendChild(
      el(
        "span",
        "px-1.5 py-0.5 rounded text-[9px] font-mono capitalize bg-white/[0.06] text-white/75 border border-white/10",
        info.range,
      ),
    )
  }

  head.append(left, right)
  card.appendChild(head)

  if (info?.description) {
    card.appendChild(
      el("p", "font-sans text-xs text-white/75 leading-snug mt-1.5", info.description),
    )
  }

  const footParts: string[] = []
  if (info?.rarity) footParts.push(info.rarity)
  if (info?.classes?.length) footParts.push(info.classes.join(" · "))
  if (info?.condition) footParts.push(info.condition)
  if (info?.pool) footParts.push(info.pool)
  if (footParts.length > 0) {
    card.appendChild(
      el("div", "text-[10px] font-mono text-white/45 capitalize mt-1", footParts.join(" · ")),
    )
  }

  return card
}

function createRichSkillSection(
  title: string,
  skills: string[],
  monster: ParsedGenesisMonster,
  skillsMap: Map<string, YakkaSkillCatalogEntry> | null,
  i18n: ViewerI18n,
  tone: "combat" | "farm" | "learn",
): HTMLElement {
  const wrap = el("div", "bg-white/[0.02] border border-white/[0.06] rounded-xl p-3.5 space-y-2")
  wrap.appendChild(
    el("div", "text-[10px] font-mono uppercase tracking-wider text-terminal-muted", title),
  )

  if (skills.length === 0) {
    wrap.appendChild(el("div", "text-xs font-mono text-white/40", "—"))
    return wrap
  }

  const list = el("div", "space-y-2")
  for (const skill of skills) {
    list.appendChild(createRichSkillCard(skill, monster, skillsMap, i18n, tone))
  }
  wrap.appendChild(list)
  return wrap
}

const memoryCache = new Map<number, ParsedGenesisMonster>()
let globalListenersAttached = false

export function initGenesisViewer(): void {
  const root = document.getElementById("yakka-genesis-viewer")
  if (!root || root.dataset.init === "true") return
  root.dataset.init = "true"

  let i18n: ViewerI18n
  let initialRaw: YakkaMetadataResponse
  try {
    i18n = JSON.parse(root.dataset.i18n || "{}") as ViewerI18n
    initialRaw = JSON.parse(root.dataset.initial || "{}") as YakkaMetadataResponse
  } catch {
    return
  }

  const getMaxGenesisId = (): number => {
    const parsed = Number.parseInt(root.dataset.maxId || "22000", 10)
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 22000
  }

  const form = document.getElementById("yakka-genesis-form") as HTMLFormElement | null
  const input = document.getElementById("yakka-genesis-id-input") as HTMLInputElement | null
  const submitBtn = document.getElementById("yakka-genesis-search-btn") as HTMLButtonElement | null
  const openModalBtn = document.getElementById(
    "yakka-genesis-open-modal",
  ) as HTMLButtonElement | null
  const statusEl = document.getElementById("yakka-gv-status")
  const modeBtn = document.getElementById("yakka-gv-mode-btn") as HTMLButtonElement | null

  const spriteEl = document.getElementById("yakka-gv-sprite") as HTMLImageElement | null
  const nameEl = document.getElementById("yakka-gv-name")
  const idEl = document.getElementById("yakka-gv-id")
  const rarityEl = document.getElementById("yakka-gv-rarity")
  const metaLineEl = document.getElementById("yakka-gv-meta")

  const statSlots = [1, 2, 3, 4].map((idx) => ({
    label: document.getElementById(`yakka-gv-label-${idx}`),
    value: document.getElementById(`yakka-gv-val-${idx}`),
  }))

  const modal = document.getElementById("yakka-genesis-modal")
  const modalBackdrop = document.getElementById("yakka-modal-backdrop")
  const modalCloseBtn = document.getElementById("yakka-modal-close")
  const modalFooterCloseBtn = document.getElementById("yakka-modal-footer-close")
  const modalPrevBtn = document.getElementById("yakka-modal-prev") as HTMLButtonElement | null
  const modalNextBtn = document.getElementById("yakka-modal-next") as HTMLButtonElement | null
  const modalTitleEl = document.getElementById("yakka-modal-title")
  const modalSubtitleEl = document.getElementById("yakka-modal-subtitle")
  const modalHeaderSpriteEl = document.getElementById(
    "yakka-modal-header-sprite",
  ) as HTMLImageElement | null
  const modalBodyEl = document.getElementById("yakka-modal-body")
  const modalExternalEl = document.getElementById(
    "yakka-modal-external",
  ) as HTMLAnchorElement | null
  const modalAuraEl = document.getElementById("yakka-modal-aura")

  let currentMonster = parseMonster(initialRaw, 1)
  let compactHybridView: "combat" | "farm" = "combat"
  let modalFilter: "all" | "combat" | "farm" = "all"
  memoryCache.set(currentMonster.tokenId, currentMonster)

  function setStatus(text: string, tone: "idle" | "loading" | "error" = "idle") {
    if (!statusEl) return
    statusEl.textContent = text
    statusEl.classList.toggle("hidden", !text)
    if (!text) return
    if (tone === "error") {
      statusEl.className = "text-[10px] font-mono text-rose-400 truncate"
    } else if (tone === "loading") {
      statusEl.className = "text-[10px] font-mono text-emerald-300 truncate"
    } else {
      statusEl.className =
        "text-[10px] font-mono uppercase tracking-wider text-terminal-muted truncate"
    }
  }

  function renderCompactCard(monster: ParsedGenesisMonster) {
    currentMonster = monster
    const style = getRarityStyle(monster.rarity)
    const isCombat = hasCombatData(monster)
    const isFarm = hasFarmData(monster)
    const isHybrid = isCombat && isFarm

    if (modeBtn) {
      if (isHybrid) {
        modeBtn.classList.remove("hidden")
        modeBtn.textContent = `${compactHybridView === "combat" ? i18n.modeCombat : i18n.modeFarm} ⇄`
        modeBtn.className =
          compactHybridView === "combat"
            ? "px-1.5 py-0.5 rounded-md bg-purple-500/20 hover:bg-purple-500/30 border border-purple-400/35 text-[9px] font-mono font-semibold text-purple-200 transition-colors cursor-pointer shrink-0 whitespace-nowrap"
            : "px-1.5 py-0.5 rounded-md bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/35 text-[9px] font-mono font-semibold text-amber-200 transition-colors cursor-pointer shrink-0 whitespace-nowrap"
      } else {
        modeBtn.classList.add("hidden")
      }
    }

    if (spriteEl) {
      spriteEl.src = monster.imageSrc
      spriteEl.alt = monster.species
      spriteEl.onerror = () => {
        spriteEl.onerror = null
        spriteEl.src = FALLBACK_SPRITE
      }
    }
    if (nameEl) nameEl.textContent = monster.species
    if (idEl) idEl.textContent = `#${monster.tokenId}`
    if (rarityEl) {
      rarityEl.textContent = monster.rarity
      rarityEl.className = `px-1.5 py-0.5 rounded text-[9px] font-mono font-semibold uppercase tracking-wide border shrink-0 ${style.badge}`
    }

    const showFarmInCompact = !isCombat ? isFarm : isHybrid && compactHybridView === "farm"

    if (metaLineEl) {
      const levelPart = showFarmInCompact
        ? monster.farmLevel
          ? `${i18n.farmPrefix}${monster.farmLevel}`
          : null
        : monster.combatLevel
          ? `${i18n.levelPrefix}${monster.combatLevel}`
          : monster.origin
      const metaParts = [
        monster.type,
        monster.role,
        monster.growthTier ? `${i18n.tierPrefix} ${monster.growthTier}` : null,
        levelPart,
      ].filter(Boolean)
      metaLineEl.textContent = metaParts.join(" · ")
    }

    const compactStats: Array<[string, string]> = showFarmInCompact
      ? [
          [i18n.statSta, monster.stamina || "—"],
          [i18n.statFarmLv, monster.farmLevel ? `${i18n.levelPrefix}${monster.farmLevel}` : "—"],
          [i18n.statBuild, monster.build || "—"],
          [i18n.statSkill, monster.farmSkills[0] || monster.farmSkillsToLearn[0] || "—"],
        ]
      : isCombat
        ? [
            [i18n.statHp, monster.hp || "—"],
            [i18n.statAtk, monster.attack || "—"],
            [i18n.statDef, monster.defence || "—"],
            [i18n.statSpd, monster.speed || "—"],
          ]
        : [
            [i18n.statStatus, monster.status || "—"],
            [i18n.statOrigin, monster.origin || "—"],
            [i18n.modalSupply, monster.supply || "—"],
            [i18n.statBuild, monster.build || "—"],
          ]

    compactStats.forEach(([label, val], idx) => {
      const slot = statSlots[idx]
      if (!slot) return
      if (slot.label) slot.label.textContent = label
      if (slot.value) {
        slot.value.textContent = val
        slot.value.title = val
      }
    })

    if (input) input.value = String(monster.tokenId)
    setStatus(isHybrid ? "" : i18n.badge, "idle")
    if (statusEl) statusEl.classList.toggle("hidden", isHybrid)
  }

  function renderModal(
    monster: ParsedGenesisMonster,
    skillsMap: Map<string, YakkaSkillCatalogEntry> | null,
  ) {
    if (!modal || !modalBodyEl) return
    const style = getRarityStyle(monster.rarity)
    const maxId = getMaxGenesisId()
    const isCombat = hasCombatData(monster)
    const isFarm = hasFarmData(monster)
    const isHybrid = isCombat && isFarm
    const activeFilter = isHybrid ? modalFilter : isCombat ? "combat" : "farm"

    if (modalAuraEl) {
      modalAuraEl.className = `pointer-events-none absolute inset-x-0 top-0 h-32 bg-gradient-to-b ${style.aura}`
    }
    if (modalHeaderSpriteEl) {
      modalHeaderSpriteEl.src = monster.imageSrc
      modalHeaderSpriteEl.alt = monster.species
      modalHeaderSpriteEl.onerror = () => {
        modalHeaderSpriteEl.onerror = null
        modalHeaderSpriteEl.src = FALLBACK_SPRITE
      }
    }
    if (modalTitleEl) modalTitleEl.textContent = `${monster.species} #${monster.tokenId}`
    if (modalSubtitleEl) {
      const roleLabel = isHybrid ? i18n.hybridBadge : monster.role
      const subParts = [monster.rarity, monster.type, roleLabel, monster.build].filter(Boolean)
      modalSubtitleEl.textContent = subParts.join(" · ")
    }
    if (modalExternalEl) {
      modalExternalEl.href = monster.externalUrl
    }
    if (modalPrevBtn) modalPrevBtn.disabled = monster.tokenId <= 1
    if (modalNextBtn) modalNextBtn.disabled = monster.tokenId >= maxId

    modalBodyEl.textContent = ""

    // 1. Showcase superior (Artwork + Descripción + Badges)
    const topGrid = el("div", "flex flex-col sm:flex-row gap-4 items-start")
    const artBox = el(
      "div",
      `w-24 h-24 sm:w-28 sm:h-28 rounded-2xl bg-black/55 border ${style.ring} flex items-center justify-center shrink-0 relative overflow-hidden mx-auto sm:mx-0`,
    )
    const glow = el("div", `pointer-events-none absolute inset-0 bg-gradient-to-tr ${style.aura}`)
    const artImg = el(
      "img",
      "relative z-10 w-20 h-20 sm:w-24 sm:h-24 object-contain pixelated monster-levitate drop-shadow-[0_10px_18px_rgba(0,0,0,0.85)]",
    )
    artImg.src = monster.imageSrc
    artImg.alt = monster.species
    artImg.onerror = () => {
      artImg.onerror = null
      artImg.src = FALLBACK_SPRITE
    }
    artBox.append(glow, artImg)
    topGrid.appendChild(artBox)

    const introCol = el("div", "flex-1 min-w-0")
    const badgeRow = el("div", "flex flex-wrap items-center gap-1.5 mb-2.5")
    badgeRow.appendChild(
      el(
        "span",
        `px-2 py-0.5 rounded-md text-[10px] font-mono font-bold uppercase border ${style.badge}`,
        monster.rarity,
      ),
    )
    if (monster.type) {
      const elemStyle = ELEMENT_BADGES[monster.type.toLowerCase()] || ELEMENT_BADGES.normal
      badgeRow.appendChild(
        el(
          "span",
          `px-2 py-0.5 rounded-md text-[10px] font-mono border ${elemStyle}`,
          monster.type,
        ),
      )
    }
    if (isHybrid) {
      badgeRow.appendChild(
        el(
          "span",
          "px-2 py-0.5 rounded-md text-[10px] font-mono font-semibold bg-purple-500/15 text-purple-200 border border-purple-400/35",
          i18n.hybridBadge,
        ),
      )
    }
    if (monster.combatLevel) {
      badgeRow.appendChild(
        el(
          "span",
          "px-2 py-0.5 rounded-md text-[10px] font-mono bg-emerald-500/15 text-emerald-300 border border-emerald-500/30",
          `${i18n.levelPrefix}${monster.combatLevel}`,
        ),
      )
    }
    if (monster.farmLevel) {
      badgeRow.appendChild(
        el(
          "span",
          "px-2 py-0.5 rounded-md text-[10px] font-mono bg-amber-500/15 text-amber-200 border border-amber-500/30",
          `${i18n.modalFarmLevel} ${monster.farmLevel}`,
        ),
      )
    }
    introCol.appendChild(badgeRow)

    if (monster.description) {
      introCol.appendChild(
        el(
          "div",
          "text-[10px] font-mono uppercase tracking-wider text-terminal-muted mb-1",
          i18n.modalDescription,
        ),
      )
      introCol.appendChild(
        el("p", "font-sans text-sm text-white/80 leading-relaxed", monster.description),
      )
    }
    topGrid.appendChild(introCol)
    modalBodyEl.appendChild(topGrid)

    // 2. Ability Banner (aura especial en granja)
    if (monster.ability) {
      const abilityCard = el(
        "div",
        "rounded-xl bg-purple-500/10 border border-purple-400/25 px-4 py-3",
      )
      abilityCard.appendChild(
        el(
          "div",
          "text-[10px] font-mono uppercase tracking-wider text-purple-300 mb-1",
          i18n.modalAbility,
        ),
      )
      abilityCard.appendChild(
        el("p", "font-sans text-sm text-white/90 font-medium", monster.ability),
      )
      modalBodyEl.appendChild(abilityCard)
    }

    // 3. Selector de Rol para Híbridos (Todo | Luchador | Granjero)
    if (isHybrid) {
      const tabBar = el(
        "div",
        "inline-flex items-center gap-1 p-1 rounded-xl bg-black/50 border border-white/10",
      )
      const tabSpecs: Array<{ id: "all" | "combat" | "farm"; label: string }> = [
        { id: "all", label: i18n.modalTabAll },
        { id: "combat", label: i18n.modalTabCombat },
        { id: "farm", label: i18n.modalTabFarm },
      ]
      for (const tab of tabSpecs) {
        const active = modalFilter === tab.id
        const btn = el(
          "button",
          `px-3 py-1 rounded-lg text-xs font-mono font-semibold transition-colors cursor-pointer ${
            active
              ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/35"
              : "text-white/65 hover:text-white border border-transparent"
          }`,
          tab.label,
        )
        btn.type = "button"
        btn.addEventListener("click", () => {
          modalFilter = tab.id
          renderModal(monster, skillsMap)
        })
        tabBar.appendChild(btn)
      }
      modalBodyEl.appendChild(tabBar)
    }

    // 4. Identidad Operativa base
    const traitTiles: HTMLElement[] = []
    if (monster.role) traitTiles.push(createInfoTile(i18n.modalRole, monster.role))
    if (monster.build) traitTiles.push(createInfoTile(i18n.modalBuild, monster.build))
    if (monster.growthTier)
      traitTiles.push(createInfoTile(i18n.modalGrowth, monster.growthTier, true))
    if (monster.signatureSkill) {
      traitTiles.push(createInfoTile(i18n.modalSignature, monster.signatureSkill, true))
    }
    if (traitTiles.length > 0) {
      const colsClass =
        traitTiles.length >= 4
          ? "sm:grid-cols-4"
          : traitTiles.length === 3
            ? "sm:grid-cols-3"
            : traitTiles.length === 2
              ? "sm:grid-cols-2"
              : "sm:grid-cols-1"
      const traitGrid = el("div", `grid grid-cols-2 ${colsClass} gap-2`)
      traitGrid.append(...traitTiles)
      modalBodyEl.appendChild(traitGrid)
    }

    // 5. Sección Combate / Luchador
    const showCombatSection = isCombat && (activeFilter === "all" || activeFilter === "combat")
    if (showCombatSection) {
      const combatSection = el("div", "space-y-3 pt-1")
      combatSection.appendChild(
        el(
          "div",
          "text-[10px] font-mono uppercase tracking-wider text-emerald-400",
          i18n.modalCombatStats,
        ),
      )
      const statGrid = el("div", "grid grid-cols-2 sm:grid-cols-4 gap-2.5")
      statGrid.append(
        createStatBox(i18n.statHp, monster.hp || "—", "text-emerald-400"),
        createStatBox(i18n.statAtk, monster.attack || "—", "text-rose-300"),
        createStatBox(i18n.statDef, monster.defence || "—", "text-sky-300"),
        createStatBox(i18n.statSpd, monster.speed || "—", "text-amber-300"),
      )
      combatSection.appendChild(statGrid)

      const combatSkillGrid = el("div", "grid grid-cols-1 sm:grid-cols-2 gap-3")
      combatSkillGrid.append(
        createRichSkillSection(
          i18n.modalCombatSkills,
          monster.combatSkills,
          monster,
          skillsMap,
          i18n,
          "combat",
        ),
        createRichSkillSection(
          i18n.modalCombatSkillsLearn,
          monster.combatSkillsToLearn,
          monster,
          skillsMap,
          i18n,
          "learn",
        ),
      )
      combatSection.appendChild(combatSkillGrid)
      modalBodyEl.appendChild(combatSection)
    }

    // 6. Sección Granja / Granjero
    const showFarmSection = isFarm && (activeFilter === "all" || activeFilter === "farm")
    if (showFarmSection) {
      const farmSection = el("div", "space-y-3 pt-1")
      farmSection.appendChild(
        el(
          "div",
          "text-[10px] font-mono uppercase tracking-wider text-amber-300",
          i18n.modalFarmStats,
        ),
      )
      if (monster.farmLevel || monster.stamina) {
        const farmStatGrid = el("div", "grid grid-cols-2 gap-2.5")
        if (monster.farmLevel) {
          farmStatGrid.appendChild(
            createStatBox(i18n.modalFarmLevel, monster.farmLevel, "text-sky-300"),
          )
        }
        if (monster.stamina) {
          farmStatGrid.appendChild(
            createStatBox(i18n.modalStamina, monster.stamina, "text-emerald-400"),
          )
        }
        farmSection.appendChild(farmStatGrid)
      }

      if (monster.farmSkills.length > 0 || monster.farmSkillsToLearn.length > 0) {
        const farmSkillGrid = el("div", "grid grid-cols-1 sm:grid-cols-2 gap-3")
        farmSkillGrid.append(
          createRichSkillSection(
            i18n.modalFarmSkills,
            monster.farmSkills,
            monster,
            skillsMap,
            i18n,
            "farm",
          ),
          createRichSkillSection(
            i18n.modalFarmSkillsLearn,
            monster.farmSkillsToLearn,
            monster,
            skillsMap,
            i18n,
            "learn",
          ),
        )
        farmSection.appendChild(farmSkillGrid)
      }
      modalBodyEl.appendChild(farmSection)
    }

    // 7. Datos de Colección & Atributos Extra
    const metaGrid = el("div", "grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1")
    if (monster.supply) metaGrid.appendChild(createInfoTile(i18n.modalSupply, monster.supply))
    if (monster.origin) metaGrid.appendChild(createInfoTile(i18n.modalOrigin, monster.origin))
    if (monster.generation) {
      metaGrid.appendChild(createInfoTile(i18n.modalGeneration, monster.generation))
    }
    if (monster.status) metaGrid.appendChild(createInfoTile(i18n.modalStatus, monster.status))
    if (metaGrid.childElementCount > 0) {
      modalBodyEl.appendChild(metaGrid)
    }

    if (monster.extraTraits.length > 0) {
      const extraWrap = el("div", "space-y-2")
      extraWrap.appendChild(
        el(
          "div",
          "text-[10px] font-mono uppercase tracking-wider text-terminal-muted",
          i18n.modalExtraTraits,
        ),
      )
      const extraGrid = el("div", "grid grid-cols-2 sm:grid-cols-3 gap-2")
      for (const trait of monster.extraTraits) {
        extraGrid.appendChild(createInfoTile(trait.label, trait.value))
      }
      extraWrap.appendChild(extraGrid)
      modalBodyEl.appendChild(extraWrap)
    }
  }

  async function openModal() {
    if (!modal) return
    modalFilter = "all"
    renderModal(currentMonster, skillLookupCache)
    modal.classList.remove("hidden")
    document.body.style.overflow = "hidden"

    if (!skillLookupCache) {
      const catalog = await getSkillCatalog()
      if (!modal.classList.contains("hidden")) {
        renderModal(currentMonster, catalog)
      }
    }
  }

  function closeModal() {
    if (!modal || modal.classList.contains("hidden")) return
    modal.classList.add("hidden")
    document.body.style.overflow = ""
  }

  async function loadToken(tokenId: number, alsoUpdateModal = false) {
    const maxId = getMaxGenesisId()
    if (!Number.isFinite(tokenId) || tokenId < 1 || tokenId > maxId) {
      setStatus(i18n.invalidId.replace("{max}", maxId.toLocaleString()), "error")
      return
    }

    const cached = memoryCache.get(tokenId)
    if (cached) {
      renderCompactCard(cached)
      if (alsoUpdateModal) renderModal(cached, skillLookupCache)
      return
    }

    if (statusEl) statusEl.classList.remove("hidden")
    setStatus(i18n.loading, "loading")
    if (submitBtn) submitBtn.disabled = true
    if (modalPrevBtn) modalPrevBtn.disabled = true
    if (modalNextBtn) modalNextBtn.disabled = true

    try {
      const res = await fetch(`/api/yakka/metadata/${tokenId}`)
      if (res.status === 404) {
        setStatus(i18n.notFound.replace("{id}", String(tokenId)), "error")
        return
      }
      if (!res.ok) {
        setStatus(i18n.error, "error")
        return
      }
      const raw = (await res.json()) as YakkaMetadataResponse
      const parsed = parseMonster(raw, tokenId)
      memoryCache.set(tokenId, parsed)
      renderCompactCard(parsed)
      if (alsoUpdateModal || (modal && !modal.classList.contains("hidden"))) {
        const skillsMap = skillLookupCache || (await getSkillCatalog())
        renderModal(parsed, skillsMap)
      }
    } catch {
      setStatus(i18n.error, "error")
    } finally {
      if (submitBtn) submitBtn.disabled = false
      if (modalPrevBtn) modalPrevBtn.disabled = currentMonster.tokenId <= 1
      if (modalNextBtn) modalNextBtn.disabled = currentMonster.tokenId >= getMaxGenesisId()
    }
  }

  form?.addEventListener("submit", (e) => {
    e.preventDefault()
    const rawVal = Number.parseInt(input?.value || "", 10)
    void loadToken(rawVal, false)
  })

  modeBtn?.addEventListener("click", () => {
    compactHybridView = compactHybridView === "combat" ? "farm" : "combat"
    renderCompactCard(currentMonster)
  })

  openModalBtn?.addEventListener("mouseenter", () => {
    void getSkillCatalog()
  })
  openModalBtn?.addEventListener("click", () => {
    void openModal()
  })

  modalCloseBtn?.addEventListener("click", closeModal)
  modalFooterCloseBtn?.addEventListener("click", closeModal)
  modalBackdrop?.addEventListener("click", closeModal)

  modalPrevBtn?.addEventListener("click", () => {
    if (currentMonster.tokenId > 1) void loadToken(currentMonster.tokenId - 1, true)
  })

  modalNextBtn?.addEventListener("click", () => {
    if (currentMonster.tokenId < getMaxGenesisId()) void loadToken(currentMonster.tokenId + 1, true)
  })

  if (!globalListenersAttached) {
    globalListenersAttached = true
    document.addEventListener("keydown", (e) => {
      if (e.key !== "Escape") return
      const activeModal = document.getElementById("yakka-genesis-modal")
      if (activeModal && !activeModal.classList.contains("hidden")) {
        activeModal.classList.add("hidden")
        document.body.style.overflow = ""
      }
    })
    document.addEventListener("astro:before-swap", () => {
      document.body.style.overflow = ""
    })
  }

  renderCompactCard(currentMonster)
}
