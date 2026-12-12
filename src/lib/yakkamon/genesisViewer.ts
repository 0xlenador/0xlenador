// ============================================================================
// src/lib/yakkamon/genesisViewer.ts
// Lógica cliente para el Visor de Monster Genesis y su modal unificado
// ============================================================================

import {
  FARM_MAX_LEVEL,
  FIGHTER_MAX_LEVEL,
  GROWTH_TIERS,
  calcActionsPerSec,
  getFarmPerks,
  getMonsterHunts,
  getStaminaBreakdown,
  getTypeMatchups,
  predictFarmerStamina,
  predictFighterStats,
  type FarmPerkItem,
  type StaminaPrediction,
} from "./mechanics"
import { createElementPill, createMatchupDiagramSection } from "./elements"
import {
  createRichSkillSection,
  localizeSkillsList,
  type YakkaSkillCatalogEntry,
  type YakkaSkillTranslationOverlay,
} from "./skillsUi"
import {
  localizeBasicAttackName,
  localizeBuild,
  localizeElementType,
  localizeOrigin,
  localizeRarity,
  localizeRole,
  localizeStatus,
  type YakkaLang,
} from "./terms"

export type { YakkaSkillCatalogEntry }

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

export interface ViewerI18n {
  lang?: YakkaLang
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
  modalPower: string
  modalSignatureTag: string
  modalAtkPerSec: string
  modalBasicAtk: string
  modalMatchupTitle: string
  modalMatchupStrong: string
  modalMatchupWeak: string
  modalMatchupResists: string
  modalMatchupMultStrong: string
  modalMatchupMultResists: string
  modalMatchupMultWeak: string
  modalBandPrefix: string
  modalPendingTag: string
  modalAimPrefix: string
  modalStaminaChunks: string
  modalStaminaRem: string
  modalFarmPerks: string
  modalPerkUnlocked: string
  modalPerkLvUnlock: string
  modalPerkSpeedLv5: string
  modalJobHaul: string
  modalJobCook: string
  modalJobRegen: string
  modalJobDig: string
  modalNodeRock: string
  modalNodeWater: string
  modalSimFarmLvLabel: string
  modalResetRealLv: string
  modalMaxLvBtn: string
  modalStaminaCalibrated: string
  modalStaminaEstimated: string
  modalHunts: string
  modalSimCombatLvLabel: string
  modalMaxCombatBtn: string
  modalMilestoneBonus: string
  modalResetBtn: string
  modalAtkStat: string
  modalDefStat: string
  modalSpdStat: string
  modalReachMaxLabel: string
  modalCombatCalibrated: string
  modalSkillUnlockedAt: string
  modalSkillActive: string
  rarityCommon: string
  rarityUncommon: string
  rarityRare: string
  rarityLegendary: string
  rarityGuaranteed: string
}

interface ParsedGenesisMonster {
  tokenId: number
  title: string
  species: string
  description: string
  imageSrc: string
  remoteImage: string | null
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
  brazito: "/img/yakkamon/species/brazito.webp",
  raigo: "/img/yakkamon/species/raigo.webp",
  ondi: "/img/yakkamon/species/ondi.webp",
  kova: "/img/yakkamon/species/kova.webp",
  salu: "/img/yakkamon/species/salu.webp",
  malandrix: "/img/yakkamon/species/malandrix.webp",
}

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
  "bad egg": {
    badge: "bg-rose-500/20 text-rose-200 border-rose-400/40",
    aura: "from-rose-500/25 via-red-500/10 to-transparent",
    ring: "border-rose-400/40",
  },
}

const DEFAULT_RARITY_STYLE = {
  badge: "bg-white/10 text-white/80 border-white/20",
  aura: "from-emerald-500/15 via-transparent to-purple-500/15",
  ring: "border-white/15",
}

const GROWTH_TIER_SCALE = [...GROWTH_TIERS].reverse()

const GROWTH_TIER_COLORS: Record<string, string> = {
  S: "bg-[#f2b227] shadow-[0_0_10px_rgba(242,178,39,0.45),0_2px_0_rgba(0,0,0,0.4)]",
  A: "bg-[#f08a2c] shadow-[0_2px_0_rgba(0,0,0,0.4)]",
  B: "bg-[#46bb48] shadow-[0_2px_0_rgba(0,0,0,0.4)]",
  C: "bg-[#2fae9c] shadow-[0_2px_0_rgba(0,0,0,0.4)]",
  D: "bg-[#9a7fd1] shadow-[0_2px_0_rgba(0,0,0,0.4)]",
  E: "bg-[#b3a289] shadow-[0_2px_0_rgba(0,0,0,0.4)]",
  F: "bg-[#8f8578] shadow-[0_2px_0_rgba(0,0,0,0.4)]",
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
  return local || remoteImage || ""
}

function applyMonsterSprite(img: HTMLImageElement, monster: ParsedGenesisMonster) {
  img.alt = monster.species
  img.onerror = () => {
    img.onerror = null
    if (monster.remoteImage && img.src !== monster.remoteImage) {
      img.src = monster.remoteImage
    }
  }
  if (monster.imageSrc) img.src = monster.imageSrc
  else img.removeAttribute("src")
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

function parseMonster(
  raw: YakkaMetadataResponse,
  fallbackId: number,
  lang: YakkaLang = "en",
): ParsedGenesisMonster {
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
    remoteImage: raw.image || null,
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
    supply: Number.isFinite(supplyNum)
      ? supplyNum.toLocaleString(lang === "en" ? "en-US" : "es-CO")
      : supplyRaw || null,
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
let skillCatalogLang: YakkaLang | null = null
let skillCatalogPromise: Promise<Map<string, YakkaSkillCatalogEntry>> | null = null

async function getSkillCatalog(lang: YakkaLang): Promise<Map<string, YakkaSkillCatalogEntry>> {
  if (skillLookupCache && skillCatalogLang === lang) return skillLookupCache
  if (skillCatalogLang !== lang) {
    skillLookupCache = null
    skillCatalogPromise = null
    skillCatalogLang = lang
  }
  if (!skillCatalogPromise) {
    const basePromise = fetch("/api/yakka/skills.json").then((res) => (res.ok ? res.json() : null))
    const overlayPromise =
      lang === "es"
        ? fetch("/api/yakka/skills.es.json")
            .then((res) => (res.ok ? res.json() : null))
            .catch(() => null)
        : Promise.resolve(null)

    skillCatalogPromise = Promise.all([basePromise, overlayPromise])
      .then(
        ([data, overlay]: [
          { skills?: YakkaSkillCatalogEntry[] } | null,
          YakkaSkillTranslationOverlay | null,
        ]) => {
          const localized = localizeSkillsList(data?.skills || [], overlay, lang)
          const map = new Map<string, YakkaSkillCatalogEntry>()
          for (const s of localized) {
            const key = (s.nameEn || s.name).trim().toLowerCase()
            if (key) map.set(key, s)
          }
          skillLookupCache = map
          return map
        },
      )
      .catch(() => {
        const empty = new Map<string, YakkaSkillCatalogEntry>()
        skillCatalogPromise = null
        return empty
      })
  }
  return skillCatalogPromise
}

function resolveSignatureNames(
  rawSig: string | null,
  skillsMap: Map<string, YakkaSkillCatalogEntry> | null,
): string | null {
  if (!rawSig) return null
  if (!skillsMap) return rawSig
  return rawSig
    .split(",")
    .map((part) => {
      const clean = part.trim()
      if (!clean) return ""
      return skillsMap.get(clean.toLowerCase())?.name || clean
    })
    .filter(Boolean)
    .join(", ")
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

function renderSegmentedSegments(container: HTMLElement, stamina: number) {
  container.textContent = ""
  const info = getStaminaBreakdown(stamina)
  const slots = Math.max(1, info.chunks)

  for (let i = 0; i < slots; i++) {
    const slot = el("div", "relative min-w-0 flex-1 h-full bg-[#3a2a2a]")
    if (i < info.chunks) {
      slot.appendChild(el("div", "absolute inset-0 bg-[#f35959]"))
    }
    container.appendChild(slot)
  }
}

function createLevelHexagon(level: number, tone: "emerald" | "amber"): HTMLElement {
  const outer = el(
    "div",
    `w-11 h-12 shrink-0 flex items-center justify-center p-[2px] ${
      tone === "emerald" ? "bg-emerald-400/70" : "bg-amber-400/70"
    }`,
  )
  outer.style.clipPath = "polygon(50% 0%, 96% 25%, 96% 75%, 50% 100%, 4% 75%, 4% 25%)"

  const inner = el(
    "div",
    "w-full h-full bg-[#111316] flex items-center justify-center font-mono font-black text-base text-white",
    String(level),
  )
  inner.style.clipPath = "polygon(50% 0%, 96% 25%, 96% 75%, 50% 100%, 4% 75%, 4% 25%)"
  outer.appendChild(inner)
  return outer
}

function createLevelStepper(opts: {
  label: string
  value: number
  realValue: number
  maxLevel: number
  maxBtnLabel: string
  resetLabel: string
  accent: "emerald" | "amber"
  onChange: (nextLv: number) => void
}): HTMLElement {
  const wrap = el("div", "flex items-center gap-1.5 flex-wrap")
  wrap.appendChild(el("span", "text-[10px] font-mono text-terminal-muted", opts.label))

  const minus = el(
    "button",
    "w-6 h-6 rounded-md bg-black/50 hover:bg-white/10 border border-white/15 text-xs font-mono text-white cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed",
    "−",
  )
  minus.type = "button"
  minus.disabled = opts.value <= 1
  minus.addEventListener("click", () => opts.onChange(Math.max(1, opts.value - 1)))

  const input = el(
    "input",
    `w-11 h-6 px-1 rounded-md bg-black/65 border border-white/15 ${
      opts.accent === "emerald" ? "focus:border-emerald-400" : "focus:border-amber-300"
    } text-center text-xs font-mono font-bold text-white outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none`,
  )
  input.type = "number"
  input.min = "1"
  input.max = String(opts.maxLevel)
  input.value = String(opts.value)
  input.addEventListener("change", () => {
    const parsed = Number.parseInt(input.value || String(opts.realValue), 10)
    const next = Number.isFinite(parsed)
      ? Math.min(opts.maxLevel, Math.max(1, parsed))
      : opts.realValue
    opts.onChange(next)
  })

  const plus = el(
    "button",
    "w-6 h-6 rounded-md bg-black/50 hover:bg-white/10 border border-white/15 text-xs font-mono text-white cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed",
    "+",
  )
  plus.type = "button"
  plus.disabled = opts.value >= opts.maxLevel
  plus.addEventListener("click", () => opts.onChange(Math.min(opts.maxLevel, opts.value + 1)))

  wrap.append(minus, input, plus)

  if (opts.value !== opts.maxLevel) {
    const maxBtn = el(
      "button",
      `h-6 px-2 rounded-md border text-[10px] font-mono font-semibold cursor-pointer ${
        opts.accent === "emerald"
          ? "bg-emerald-500/15 hover:bg-emerald-500/25 border-emerald-400/35 text-emerald-300"
          : "bg-amber-500/15 hover:bg-amber-500/25 border-amber-400/35 text-amber-200"
      }`,
      opts.maxBtnLabel,
    )
    maxBtn.type = "button"
    maxBtn.addEventListener("click", () => opts.onChange(opts.maxLevel))
    wrap.appendChild(maxBtn)
  }

  if (opts.value !== opts.realValue) {
    const resetBtn = el(
      "button",
      "h-6 px-2 rounded-md bg-white/[0.07] hover:bg-white/[0.14] border border-white/20 text-[10px] font-mono font-semibold text-white/90 cursor-pointer",
      opts.resetLabel,
    )
    resetBtn.type = "button"
    resetBtn.title = `${opts.realValue}`
    resetBtn.addEventListener("click", () => opts.onChange(opts.realValue))
    wrap.appendChild(resetBtn)
  }

  return wrap
}

function createIdentityPills(
  monster: ParsedGenesisMonster,
  isHybrid: boolean,
  i18n: ViewerI18n,
): HTMLElement {
  const row = el("div", "flex flex-wrap items-center gap-1.5")
  const style = getRarityStyle(monster.rarity)
  const lang: YakkaLang = i18n.lang || "en"

  row.appendChild(
    el(
      "span",
      "px-2 py-0.5 rounded-full text-[11px] font-mono font-semibold bg-sky-500/20 text-sky-200 border border-sky-400/35",
      monster.species,
    ),
  )
  if (monster.type) {
    row.appendChild(createElementPill(monster.type, { size: "md", rounded: "pill", lang }))
  }
  if (monster.role) {
    const roleLabel = isHybrid ? i18n.hybridBadge : localizeRole(monster.role, lang)
    const roleClass = isHybrid
      ? "bg-purple-500/20 text-purple-200 border-purple-400/35"
      : hasCombatData(monster)
        ? "bg-rose-500/20 text-rose-200 border-rose-400/35"
        : "bg-emerald-500/20 text-emerald-200 border-emerald-400/35"
    row.appendChild(
      el(
        "span",
        `px-2 py-0.5 rounded-full text-[11px] font-mono font-semibold border ${roleClass}`,
        roleLabel,
      ),
    )
  }
  row.appendChild(
    el(
      "span",
      `px-2 py-0.5 rounded-full text-[11px] font-mono font-bold uppercase border ${style.badge}`,
      localizeRarity(monster.rarity, lang),
    ),
  )
  return row
}

function createHpBar(simHp: number, baseHp: number): HTMLElement {
  const diff = simHp - baseHp
  const wrap = el("div", "flex items-center gap-2")

  const track = el(
    "div",
    "relative flex-1 h-5 rounded-full border-2 border-black bg-[#0f1612] overflow-hidden shadow-inner flex items-center justify-center",
  )
  const fill = el("div", "absolute inset-0 bg-gradient-to-b from-[#6ee777] to-[#2eb843]")
  const label = el(
    "span",
    "relative z-10 text-[11px] font-mono font-black text-black drop-shadow-[0_1px_0_rgba(255,255,255,0.45)] tabular-nums",
    `${simHp.toLocaleString()} / ${simHp.toLocaleString()}`,
  )
  track.append(fill, label)
  wrap.appendChild(track)

  if (diff !== 0) {
    const sign = diff > 0 ? `+${diff.toLocaleString()}` : String(diff)
    const cls =
      diff > 0
        ? "px-1.5 py-0.5 rounded text-[10px] font-mono font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/35 shrink-0"
        : "px-1.5 py-0.5 rounded text-[10px] font-mono font-bold bg-rose-500/20 text-rose-300 border border-rose-500/35 shrink-0"
    wrap.appendChild(el("span", cls, sign))
  }

  return wrap
}

function createProportionalStatRow(
  label: string,
  val: number,
  baseVal: number,
  reachLv60: number,
  ceiling: number,
  i18n: ViewerI18n,
): HTMLElement {
  const safeCeil = Math.max(1, ceiling, reachLv60, val)
  const nowPct = Math.min(100, Math.max(4, Math.round((val / safeCeil) * 100)))
  const reachPct = Math.min(100, Math.max(nowPct, Math.round((reachLv60 / safeCeil) * 100)))
  const diff = val - baseVal

  const row = el("div", "grid grid-cols-[4.5rem_minmax(0,1fr)_auto] items-center gap-2.5")
  row.appendChild(el("span", "text-xs font-mono text-white/70 truncate", label))

  const bar = el(
    "div",
    "relative h-3.5 rounded-full border border-black bg-[#101418] overflow-hidden",
  )
  bar.title = i18n.modalReachMaxLabel.replace("{max}", reachLv60.toLocaleString())

  const potentialFill = el("div", "absolute inset-y-0 left-0 bg-[#325b6c]/65 rounded-full")
  potentialFill.style.width = `${reachPct}%`

  const activeFill = el(
    "div",
    "absolute inset-y-0 left-0 bg-gradient-to-r from-[#22a7c7] to-[#38bdf8] rounded-full transition-all duration-200",
  )
  activeFill.style.width = `${nowPct}%`

  bar.append(potentialFill, activeFill)

  const right = el("div", "flex items-center justify-end gap-1.5 min-w-[3.5rem]")
  right.appendChild(
    el("span", "text-xs font-mono font-bold text-white tabular-nums", val.toLocaleString()),
  )
  if (diff !== 0) {
    const sign = diff > 0 ? `+${diff}` : String(diff)
    right.appendChild(
      el(
        "span",
        `text-[10px] font-mono font-bold ${diff > 0 ? "text-emerald-300" : "text-rose-300"}`,
        sign,
      ),
    )
  }

  row.append(bar, right)
  return row
}

function createHuntsRow(rawType: string | null, i18n: ViewerI18n): HTMLElement | null {
  const hunts = getMonsterHunts(rawType)
  if (hunts.length === 0) return null
  const lang: YakkaLang = i18n.lang || "en"

  const row = el("div", "flex items-center justify-between gap-2 flex-wrap pt-1")
  row.appendChild(el("span", "text-xs font-mono text-white/70", i18n.modalHunts))

  const pills = el("div", "flex flex-wrap gap-1.5")
  for (const h of hunts) {
    pills.appendChild(createElementPill(h, { size: "sm", rounded: "pill", lang }))
  }
  row.appendChild(pills)
  return row
}

function createDottedIdentityRow(
  monster: ParsedGenesisMonster,
  i18n: ViewerI18n,
  skillsMap: Map<string, YakkaSkillCatalogEntry> | null,
): HTMLElement {
  const lang: YakkaLang = i18n.lang || "en"
  const wrap = el(
    "div",
    "flex flex-wrap items-center justify-between gap-x-5 gap-y-2.5 border-y border-dashed border-white/15 py-2.5",
  )

  const buildCell = el("div", "flex items-center gap-2 min-w-0")
  buildCell.appendChild(
    el("span", "text-[11px] font-mono text-terminal-muted shrink-0", i18n.modalBuild),
  )
  buildCell.appendChild(
    el(
      "span",
      "text-xs font-mono font-bold text-white truncate",
      localizeBuild(monster.build, lang) || "—",
    ),
  )
  wrap.appendChild(buildCell)

  const tierCell = el("div", "flex items-center gap-2.5 flex-wrap")
  tierCell.appendChild(
    el("span", "text-[11px] font-mono text-terminal-muted shrink-0", i18n.modalGrowth),
  )

  const activeTier = (monster.growthTier || "").trim().toUpperCase()
  const scale = el("div", "grid grid-cols-7 gap-1 px-0.5 items-center shrink-0")
  for (const t of GROWTH_TIER_SCALE) {
    const isCurrent = t.key === activeTier
    const rangeLabel = `${i18n.tierPrefix} ${t.key} (${Math.round(t.min * 100)}–${Math.round(t.max * 100)}%)`
    if (isCurrent) {
      const activeCls = GROWTH_TIER_COLORS[t.key] || GROWTH_TIER_COLORS.F
      const box = el(
        "span",
        `relative z-10 scale-125 inline-flex w-5 h-5 sm:w-6 sm:h-6 items-center justify-center rounded-sm text-xs font-mono font-black text-white select-none ${activeCls}`,
        t.key,
      )
      box.style.textShadow = "0 1.5px 0 rgba(0, 0, 0, 0.35)"
      box.title = rangeLabel
      box.setAttribute("aria-current", "true")
      scale.appendChild(box)
    } else {
      const box = el(
        "span",
        "inline-flex w-5 h-5 sm:w-6 sm:h-6 items-center justify-center rounded-sm bg-white/[0.08] text-[11px] font-mono font-black text-white/30 select-none",
        t.key,
      )
      box.title = rangeLabel
      scale.appendChild(box)
    }
  }
  tierCell.appendChild(scale)
  wrap.appendChild(tierCell)

  if (monster.signatureSkill) {
    const sigCell = el("div", "flex items-center gap-2 min-w-0")
    sigCell.appendChild(
      el("span", "text-[11px] font-mono text-terminal-muted shrink-0", i18n.modalSignature),
    )
    sigCell.appendChild(
      el(
        "span",
        "text-xs font-mono font-semibold text-emerald-300 truncate",
        resolveSignatureNames(monster.signatureSkill, skillsMap) || monster.signatureSkill,
      ),
    )
    wrap.appendChild(sigCell)
  }

  return wrap
}

function createStaminaBarCard(
  baseStaminaNum: number,
  baseFarmLv: number,
  targetFarmLv: number,
  prediction: StaminaPrediction,
  growthTier: string | null,
  i18n: ViewerI18n,
): HTMLElement {
  const info = getStaminaBreakdown(prediction.stamina)
  const diff = prediction.stamina - baseStaminaNum

  const card = el(
    "div",
    "bg-black/45 border border-white/[0.08] rounded-xl px-3.5 py-2.5 flex flex-col justify-between gap-2",
  )

  const top = el("div", "flex items-center justify-between gap-2 flex-wrap")
  const left = el("div", "flex items-center gap-2 flex-wrap")
  left.appendChild(
    el(
      "span",
      "text-[10px] font-mono uppercase tracking-wider text-terminal-muted",
      i18n.modalStamina,
    ),
  )
  left.appendChild(
    el(
      "span",
      "text-base font-extrabold font-mono text-white",
      `⚡ ${info.total.toLocaleString()}`,
    ),
  )

  if (diff !== 0) {
    const sign = diff > 0 ? `+${diff.toLocaleString()}` : String(diff)
    const pillClass =
      diff > 0
        ? "px-1.5 py-0.5 rounded text-[10px] font-mono font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/35"
        : "px-1.5 py-0.5 rounded text-[10px] font-mono font-bold bg-rose-500/20 text-rose-300 border border-rose-500/35"
    left.appendChild(el("span", pillClass, sign))
  }

  const right = el("div", "flex items-center gap-1.5 font-mono text-[10px]")
  right.appendChild(
    el(
      "span",
      "px-1.5 py-0.5 rounded bg-rose-500/15 text-rose-200 border border-rose-400/30 font-semibold",
      i18n.modalStaminaChunks.replace("{chunks}", String(info.chunks)),
    ),
  )
  if (info.remainder > 0) {
    right.appendChild(
      el(
        "span",
        "px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-200 border border-amber-400/30",
        i18n.modalStaminaRem.replace("{rem}", String(info.remainder)),
      ),
    )
  }

  top.append(left, right)
  card.appendChild(top)

  const trackGapClass = info.chunks > 20 ? "gap-px" : "gap-0.5"
  const track = el(
    "div",
    `relative flex h-3.5 ${trackGapClass} overflow-hidden rounded-full border-2 border-black bg-black shadow-[0_2px_0_rgba(0,0,0,0.35)]`,
  )
  renderSegmentedSegments(track, prediction.stamina)
  card.appendChild(track)

  if (prediction.calibrated || targetFarmLv !== baseFarmLv) {
    const noteText = prediction.calibrated
      ? i18n.modalStaminaCalibrated
          .replace("{lv}", String(baseFarmLv))
          .replace("{stam}", String(baseStaminaNum))
      : i18n.modalStaminaEstimated
          .replace("{tier}", growthTier || "B")
          .replace("{min}", prediction.min.toLocaleString())
          .replace("{max}", prediction.max.toLocaleString())
    card.appendChild(
      el(
        "div",
        `text-[10px] font-mono ${prediction.calibrated ? "text-emerald-300/80" : "text-white/50"}`,
        noteText,
      ),
    )
  }

  return card
}

function resolvePerkLabel(perkId: FarmPerkItem["id"], i18n: ViewerI18n): string {
  switch (perkId) {
    case "jobHaul":
      return i18n.modalJobHaul
    case "jobCook":
      return i18n.modalJobCook
    case "jobRegen":
      return i18n.modalJobRegen
    case "jobDig":
      return i18n.modalJobDig
    case "nodeRock":
      return i18n.modalNodeRock
    case "nodeWater":
      return i18n.modalNodeWater
    case "perkSpeedLv5":
      return i18n.modalPerkSpeedLv5
  }
}

function createFarmPerksStrip(
  monster: ParsedGenesisMonster,
  farmLv: number,
  i18n: ViewerI18n,
): HTMLElement | null {
  const perks = getFarmPerks(monster.type, farmLv)
  if (perks.length === 0) return null

  const box = el("div", "bg-black/30 border border-white/[0.06] rounded-xl px-3.5 py-2.5 space-y-2")
  box.appendChild(
    el(
      "div",
      "text-[10px] font-mono uppercase tracking-wider text-terminal-muted",
      i18n.modalFarmPerks,
    ),
  )
  const row = el("div", "flex flex-wrap gap-1.5")
  for (const perk of perks) {
    const label = resolvePerkLabel(perk.id, i18n)
    const statusText = perk.unlocked
      ? i18n.modalPerkUnlocked
      : i18n.modalPerkLvUnlock.replace("{lv}", String(perk.unlockLv))
    const chipClass = perk.unlocked
      ? "px-2 py-1 rounded-lg text-[11px] font-mono bg-emerald-500/15 text-emerald-300 border border-emerald-500/30"
      : "px-2 py-1 rounded-lg text-[11px] font-mono bg-black/40 text-white/55 border border-white/10"
    row.appendChild(el("span", chipClass, `${label} · ${statusText}`))
  }
  box.appendChild(row)
  return box
}

function createTypeMatchupStrip(rawType: string | null, i18n: ViewerI18n): HTMLElement | null {
  if (!rawType) return null
  const summary = getTypeMatchups(rawType)
  if (!summary) return null

  return createMatchupDiagramSection(rawType, summary, {
    lang: i18n.lang,
    matchupTitle: i18n.modalMatchupTitle,
    matchupStrong: i18n.modalMatchupStrong,
    matchupResists: i18n.modalMatchupResists,
    matchupWeak: i18n.modalMatchupWeak,
    matchupMultStrong: i18n.modalMatchupMultStrong,
    matchupMultResists: i18n.modalMatchupMultResists,
    matchupMultWeak: i18n.modalMatchupMultWeak,
  })
}

function createInfoTile(label: string, value: string, highlight = false): HTMLElement {
  const box = el("div", "bg-black/35 border border-white/[0.06] rounded-xl px-2.5 py-1.5")
  box.appendChild(
    el("div", "text-[9px] font-mono uppercase tracking-wider text-terminal-muted", label),
  )
  box.appendChild(
    el(
      "div",
      `text-[11px] font-mono font-semibold mt-0.5 truncate ${highlight ? "text-amber-300" : "text-white/90"}`,
      value,
    ),
  )
  return box
}

function createStageSatellite(
  label: string,
  value: string,
  align: "left" | "right",
  dotClass = "bg-emerald-400/80",
  valueClass = "text-white/95",
): HTMLElement {
  const isRight = align === "right"
  const card = el(
    "div",
    `relative bg-[#141414]/85 backdrop-blur-sm border border-white/10 rounded-xl px-2.5 py-1.5 shadow-[0_4px_14px_rgba(0,0,0,0.45)] max-w-full ${
      isRight ? "justify-self-end text-right" : "justify-self-start text-left"
    }`,
  )
  const labelRow = el(
    "div",
    `flex items-center gap-1.5 ${isRight ? "justify-end" : "justify-start"}`,
  )
  const dot = el("span", `w-1.5 h-1.5 rounded-full shrink-0 ${dotClass}`)
  const lbl = el("span", "text-[9px] font-mono uppercase tracking-wider text-terminal-muted", label)
  if (isRight) labelRow.append(lbl, dot)
  else labelRow.append(dot, lbl)

  card.appendChild(labelRow)
  card.appendChild(
    el("div", `text-[11px] font-mono font-bold mt-0.5 truncate ${valueClass}`, value),
  )
  return card
}

function createOrbitalStage(
  monster: ParsedGenesisMonster,
  auraClass: string,
  i18n: ViewerI18n,
): HTMLElement {
  const stageWrap = el(
    "div",
    "relative flex flex-col justify-between gap-3 p-3.5 sm:p-4 rounded-2xl border border-white/[0.08] bg-black/35 overflow-hidden",
  )

  const stageGlow = el(
    "div",
    `pointer-events-none absolute inset-0 bg-gradient-to-tr ${auraClass} opacity-75`,
  )
  stageWrap.appendChild(stageGlow)

  const svgNs = "http://www.w3.org/2000/svg"
  const orbitSvg = document.createElementNS(svgNs, "svg")
  orbitSvg.setAttribute("aria-hidden", "true")
  orbitSvg.className.baseVal = "pointer-events-none absolute inset-0 w-full h-full"

  const innerRing = document.createElementNS(svgNs, "ellipse")
  innerRing.setAttribute("cx", "50%")
  innerRing.setAttribute("cy", "50%")
  innerRing.setAttribute("rx", "17%")
  innerRing.setAttribute("ry", "20%")
  innerRing.setAttribute("fill", "none")
  innerRing.setAttribute("stroke", "rgba(52,211,153,0.14)")
  innerRing.setAttribute("stroke-width", "1")
  orbitSvg.appendChild(innerRing)

  const outerRing = document.createElementNS(svgNs, "ellipse")
  outerRing.setAttribute("cx", "50%")
  outerRing.setAttribute("cy", "50%")
  outerRing.setAttribute("rx", "29%")
  outerRing.setAttribute("ry", "33%")
  outerRing.setAttribute("fill", "none")
  outerRing.setAttribute("stroke", "rgba(255,255,255,0.09)")
  outerRing.setAttribute("stroke-width", "1")
  outerRing.setAttribute("stroke-dasharray", "4 4")
  orbitSvg.appendChild(outerRing)

  const spokes: Array<[string, string]> = [
    ["18%", "18%"],
    ["82%", "18%"],
    ["18%", "82%"],
    ["82%", "82%"],
  ]
  for (const [x2, y2] of spokes) {
    const line = document.createElementNS(svgNs, "line")
    line.setAttribute("x1", "50%")
    line.setAttribute("y1", "50%")
    line.setAttribute("x2", x2)
    line.setAttribute("y2", y2)
    line.setAttribute("stroke", "rgba(255,255,255,0.07)")
    line.setAttribute("stroke-width", "1")
    line.setAttribute("stroke-dasharray", "3 3")
    orbitSvg.appendChild(line)
  }
  stageWrap.appendChild(orbitSvg)

  const lang: YakkaLang = i18n.lang || "en"
  const hasAnySat = Boolean(
    monster.origin || monster.supply || monster.generation || monster.status,
  )
  if (hasAnySat) {
    const topRow = el("div", "grid grid-cols-2 gap-2 relative z-20")
    topRow.append(
      createStageSatellite(
        i18n.modalOrigin,
        localizeOrigin(monster.origin, lang) || "—",
        "left",
        "bg-sky-400/80",
      ),
      createStageSatellite(i18n.modalSupply, monster.supply || "—", "right", "bg-amber-400/80"),
    )
    stageWrap.appendChild(topRow)
  }

  const center = el("div", "relative z-10 flex flex-col items-center justify-center py-2 sm:py-3")
  center.appendChild(
    el("div", "pointer-events-none absolute w-32 h-32 rounded-full bg-white/[0.04] blur-xl"),
  )
  const levitateWrap = el(
    "div",
    "relative z-10 w-24 h-24 sm:w-28 sm:h-28 flex items-center justify-center monster-levitate pointer-events-none",
  )
  const stageImg = el(
    "img",
    "w-full h-full object-contain pixelated scale-[1.75] sm:scale-[1.85] drop-shadow-[0_10px_16px_rgba(0,0,0,0.9)]",
  )
  applyMonsterSprite(stageImg, monster)
  levitateWrap.appendChild(stageImg)
  const groundShadow = el(
    "div",
    "relative z-0 w-20 sm:w-24 h-2.5 rounded-full bg-black/80 blur-[2px] mt-1",
  )
  center.append(levitateWrap, groundShadow)
  stageWrap.appendChild(center)

  if (hasAnySat) {
    const bottomRow = el("div", "grid grid-cols-2 gap-2 relative z-20")
    const isRevealed = (monster.status || "").trim().toLowerCase() === "revealed"
    bottomRow.append(
      createStageSatellite(
        i18n.modalGeneration,
        monster.generation || "—",
        "left",
        "bg-purple-400/80",
      ),
      createStageSatellite(
        i18n.modalStatus,
        localizeStatus(monster.status, lang) || "—",
        "right",
        isRevealed ? "bg-emerald-400" : "bg-white/40",
        isRevealed ? "text-emerald-300" : "text-white/95",
      ),
    )
    stageWrap.appendChild(bottomRow)
  }

  return stageWrap
}

const memoryCache = new Map<string, ParsedGenesisMonster>()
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
  const compactStaminaBar = document.getElementById("yakka-gv-stamina-bar")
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

  const viewerLang: YakkaLang = i18n.lang || "en"
  let currentMonster = parseMonster(initialRaw, 1, viewerLang)
  let compactHybridView: "combat" | "farm" = "combat"
  let simCombatLevel: number | null = null
  let simFarmLevel: number | null = null
  memoryCache.set(`${viewerLang}:${currentMonster.tokenId}`, currentMonster)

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
    if (monster.tokenId !== currentMonster.tokenId) {
      simCombatLevel = null
      simFarmLevel = null
    }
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
      applyMonsterSprite(spriteEl, monster)
    }
    if (nameEl) nameEl.textContent = monster.species
    if (idEl) idEl.textContent = `#${monster.tokenId}`
    if (rarityEl) {
      rarityEl.textContent = localizeRarity(monster.rarity, viewerLang)
      rarityEl.className = `px-1.5 py-0.5 rounded text-[9px] font-mono font-semibold uppercase tracking-wide border shrink-0 ${style.badge}`
    }

    if (compactStaminaBar) {
      const stamNum = Number.parseFloat(monster.stamina || "")
      if (Number.isFinite(stamNum) && stamNum > 0) {
        const info = getStaminaBreakdown(stamNum)
        compactStaminaBar.classList.remove("hidden")
        compactStaminaBar.classList.add("flex")
        compactStaminaBar.title = `⚡ ${info.total} · ${i18n.modalStaminaChunks.replace("{chunks}", String(info.chunks))}${info.remainder > 0 ? " " + i18n.modalStaminaRem.replace("{rem}", String(info.remainder)) : ""}`
        renderSegmentedSegments(compactStaminaBar, info.total)
      } else {
        compactStaminaBar.classList.add("hidden")
        compactStaminaBar.classList.remove("flex")
        compactStaminaBar.textContent = ""
        compactStaminaBar.removeAttribute("title")
      }
    }

    const showFarmInCompact = !isCombat ? isFarm : isHybrid && compactHybridView === "farm"

    if (metaLineEl) {
      const levelPart = showFarmInCompact
        ? monster.farmLevel
          ? `${i18n.farmPrefix}${monster.farmLevel}`
          : null
        : monster.combatLevel
          ? `${i18n.levelPrefix}${monster.combatLevel}`
          : localizeOrigin(monster.origin, viewerLang)
      const metaParts = [
        localizeElementType(monster.type, viewerLang),
        localizeRole(monster.role, viewerLang),
        monster.growthTier ? `${i18n.tierPrefix} ${monster.growthTier}` : null,
        levelPart,
      ].filter(Boolean)
      metaLineEl.textContent = metaParts.join(" · ")
    }

    const rawCompactFarmSkill = monster.farmSkills[0] || monster.farmSkillsToLearn[0] || null
    const compactFarmSkill =
      resolveSignatureNames(rawCompactFarmSkill, skillLookupCache) || rawCompactFarmSkill || "—"
    if (showFarmInCompact && rawCompactFarmSkill && !skillLookupCache && viewerLang === "es") {
      void getSkillCatalog(viewerLang).then((map) => {
        if (currentMonster.tokenId === monster.tokenId && map.size > 0) {
          renderCompactCard(monster)
        }
      })
    }

    const compactStats: Array<[string, string]> = showFarmInCompact
      ? [
          [i18n.statSta, monster.stamina || "—"],
          [i18n.statFarmLv, monster.farmLevel ? `${i18n.levelPrefix}${monster.farmLevel}` : "—"],
          [i18n.statBuild, localizeBuild(monster.build, viewerLang) || "—"],
          [i18n.statSkill, compactFarmSkill],
        ]
      : isCombat
        ? [
            [i18n.statHp, monster.hp || "—"],
            [i18n.statAtk, monster.attack || "—"],
            [i18n.statDef, monster.defence || "—"],
            [i18n.statSpd, monster.speed || "—"],
          ]
        : [
            [i18n.statStatus, localizeStatus(monster.status, viewerLang) || "—"],
            [i18n.statOrigin, localizeOrigin(monster.origin, viewerLang) || "—"],
            [i18n.modalSupply, monster.supply || "—"],
            [i18n.statBuild, localizeBuild(monster.build, viewerLang) || "—"],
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

    const baseCombatLv = Math.min(
      FIGHTER_MAX_LEVEL,
      Math.max(1, Number.parseInt(monster.combatLevel || "1", 10) || 1),
    )
    const activeCombatLv =
      simCombatLevel !== null
        ? Math.min(FIGHTER_MAX_LEVEL, Math.max(1, simCombatLevel))
        : baseCombatLv

    const baseFarmLv = Math.min(
      FARM_MAX_LEVEL,
      Math.max(1, Number.parseInt(monster.farmLevel || "1", 10) || 1),
    )
    const activeFarmLv =
      simFarmLevel !== null ? Math.min(FARM_MAX_LEVEL, Math.max(1, simFarmLevel)) : baseFarmLv

    const baseHp = Math.max(1, Number.parseInt(monster.hp || "100", 10) || 100)
    const baseAtk = Math.max(1, Number.parseInt(monster.attack || "10", 10) || 10)
    const baseDef = Math.max(1, Number.parseInt(monster.defence || "5", 10) || 5)
    const baseSpd = Math.max(1, Number.parseInt(monster.speed || "3", 10) || 3)

    const combatPrediction = isCombat
      ? predictFighterStats({
          speciesName: monster.species,
          buildName: monster.build,
          growthTier: monster.growthTier,
          currentCombatLevel: baseCombatLv,
          currentStats: { hp: baseHp, atk: baseAtk, def: baseDef, spd: baseSpd },
          targetLevel: activeCombatLv,
        })
      : null

    if (modalAuraEl) {
      modalAuraEl.className = `pointer-events-none absolute inset-x-0 top-0 h-32 bg-gradient-to-b ${style.aura}`
    }
    if (modalHeaderSpriteEl) {
      applyMonsterSprite(modalHeaderSpriteEl, monster)
    }
    if (modalTitleEl) modalTitleEl.textContent = `${monster.species} #${monster.tokenId}`
    if (modalSubtitleEl) {
      const roleLabel = isHybrid ? i18n.hybridBadge : localizeRole(monster.role, viewerLang)
      const subParts = [
        localizeRarity(monster.rarity, viewerLang),
        localizeElementType(monster.type, viewerLang),
        roleLabel,
        localizeBuild(monster.build, viewerLang),
      ].filter(Boolean)
      modalSubtitleEl.textContent = subParts.join(" · ")
    }
    if (modalExternalEl) modalExternalEl.href = monster.externalUrl
    if (modalPrevBtn) modalPrevBtn.disabled = monster.tokenId <= 1
    if (modalNextBtn) modalNextBtn.disabled = monster.tokenId >= maxId

    modalBodyEl.textContent = ""

    // =========================================================================
    // 1. BLOQUE PRINCIPAL ESTILO FICHA DEL JUEGO + 0xLEÑADOR (2 Columnas, SIN pestañas)
    // =========================================================================
    const mainCard = el(
      "div",
      "rounded-2xl border border-white/10 bg-[#18181b]/70 overflow-hidden grid grid-cols-1 lg:grid-cols-12",
    )

    // COLUMNA IZQUIERDA: Medallón Nivel + Calculadora + Barras + Hunts + Granja
    const leftCol = el(
      "div",
      "lg:col-span-7 p-4 sm:p-5 lg:border-r lg:border-dashed lg:border-white/15 space-y-4",
    )

    // A) Sub-bloque Combate (si es Fighter o Hybrid)
    if (isCombat && combatPrediction) {
      const combatBlock = el("div", "space-y-3")

      // Cabecera Combate: Hexágono de Nivel + Píldoras + HP Barra Verde
      const topStrip = el("div", "flex items-start gap-3")
      topStrip.appendChild(createLevelHexagon(activeCombatLv, "emerald"))

      const topRight = el("div", "flex-1 min-w-0 space-y-2")
      topRight.appendChild(createIdentityPills(monster, isHybrid, i18n))
      topRight.appendChild(createHpBar(combatPrediction.hp, baseHp))
      topStrip.appendChild(topRight)
      combatBlock.appendChild(topStrip)

      // Calculadora Nivel Combate (1..60) + bono hitos Nv.10/Nv.20
      const calcRow = el(
        "div",
        "flex items-center justify-between gap-2 flex-wrap bg-black/35 border border-white/[0.07] rounded-xl px-3 py-2",
      )
      calcRow.appendChild(
        createLevelStepper({
          label: i18n.modalSimCombatLvLabel,
          value: activeCombatLv,
          realValue: baseCombatLv,
          maxLevel: FIGHTER_MAX_LEVEL,
          maxBtnLabel: i18n.modalMaxCombatBtn,
          resetLabel: i18n.modalResetBtn,
          accent: "emerald",
          onChange: (nextLv) => {
            simCombatLevel = nextLv
            renderModal(monster, skillsMap)
          },
        }),
      )
      if (combatPrediction.milestoneBonusPct > 0) {
        calcRow.appendChild(
          el(
            "span",
            "px-2 py-0.5 rounded-md text-[10px] font-mono font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30",
            i18n.modalMilestoneBonus.replace("{pct}", String(combatPrediction.milestoneBonusPct)),
          ),
        )
      }
      combatBlock.appendChild(calcRow)

      // Fila punteada: Build + Growth Tier + Signature
      combatBlock.appendChild(createDottedIdentityRow(monster, i18n, skillsMap))

      // 3 Barras Horizontales Proporcionales (Attack, Defence, Speed)
      const barsWrap = el("div", "space-y-2")
      barsWrap.appendChild(
        createProportionalStatRow(
          i18n.modalAtkStat,
          combatPrediction.atk,
          baseAtk,
          combatPrediction.reachLv60.atk,
          combatPrediction.ceiling.atk,
          i18n,
        ),
      )
      barsWrap.appendChild(
        createProportionalStatRow(
          i18n.modalDefStat,
          combatPrediction.def,
          baseDef,
          combatPrediction.reachLv60.def,
          combatPrediction.ceiling.def,
          i18n,
        ),
      )
      barsWrap.appendChild(
        createProportionalStatRow(
          i18n.modalSpdStat,
          combatPrediction.spd,
          baseSpd,
          combatPrediction.reachLv60.spd,
          combatPrediction.ceiling.spd,
          i18n,
        ),
      )
      combatBlock.appendChild(barsWrap)

      if (activeCombatLv !== baseCombatLv) {
        combatBlock.appendChild(
          el("div", "text-[10px] font-mono text-emerald-300/80", i18n.modalCombatCalibrated),
        )
      }

      // Hunts (tipos que caza) + Cadencia + Ataque básico
      const huntsRow = createHuntsRow(monster.type, i18n)
      if (huntsRow) combatBlock.appendChild(huntsRow)

      const matchups = getTypeMatchups(monster.type)
      const perfRow = el("div", "flex flex-wrap items-center gap-2 text-[11px] font-mono pt-0.5")
      const rate = calcActionsPerSec(combatPrediction.spd).toFixed(2)
      perfRow.appendChild(
        el(
          "span",
          "px-2.5 py-1 rounded-lg bg-black/45 border border-white/[0.08] text-amber-300",
          `⚡ ${i18n.modalAtkPerSec.replace("{rate}", rate)}`,
        ),
      )
      if (matchups) {
        perfRow.appendChild(
          el(
            "span",
            "px-2.5 py-1 rounded-lg bg-black/45 border border-white/[0.08] text-orange-200",
            `${i18n.modalBasicAtk}: ${localizeBasicAttackName(matchups.basicAttack.name, viewerLang)} (${i18n.modalPower} ${matchups.basicAttack.power})`,
          ),
        )
      }
      combatBlock.appendChild(perfRow)

      const matchupStrip = createTypeMatchupStrip(monster.type, i18n)
      if (matchupStrip) combatBlock.appendChild(matchupStrip)

      leftCol.appendChild(combatBlock)
    }

    // B) Sub-bloque Granja (si es Farmer o Hybrid, SIEMPRE visible en la misma tarjeta sin pestañas)
    if (isFarm) {
      const farmBlock = el(
        "div",
        isCombat ? "space-y-3 border-t border-dashed border-white/15 pt-4" : "space-y-3",
      )

      const farmTop = el("div", "flex items-start gap-3")
      farmTop.appendChild(createLevelHexagon(activeFarmLv, "amber"))

      const farmTopRight = el("div", "flex-1 min-w-0 space-y-2")
      if (!isCombat) {
        farmTopRight.appendChild(createIdentityPills(monster, false, i18n))
      } else {
        farmTopRight.appendChild(
          el(
            "div",
            "text-[10px] font-mono uppercase tracking-wider text-amber-300 font-bold",
            i18n.modalFarmStats,
          ),
        )
      }

      if (monster.stamina) {
        const baseStamNum = Number.parseFloat(monster.stamina)
        const safeBaseStam = Number.isFinite(baseStamNum) && baseStamNum > 0 ? baseStamNum : 100
        const prediction = predictFarmerStamina({
          speciesName: monster.species,
          buildName: monster.build,
          growthTier: monster.growthTier,
          currentFarmLevel: baseFarmLv,
          currentStamina: safeBaseStam,
          targetLevel: activeFarmLv,
        })
        farmTopRight.appendChild(
          createStaminaBarCard(
            safeBaseStam,
            baseFarmLv,
            activeFarmLv,
            prediction,
            monster.growthTier,
            i18n,
          ),
        )
      }
      farmTop.appendChild(farmTopRight)
      farmBlock.appendChild(farmTop)

      // Calculadora Nivel Granja (1..10) + Botón volver a lo normal
      const farmCalcRow = el(
        "div",
        "flex items-center justify-between gap-2 flex-wrap bg-black/35 border border-white/[0.07] rounded-xl px-3 py-2",
      )
      farmCalcRow.appendChild(
        createLevelStepper({
          label: i18n.modalSimFarmLvLabel,
          value: activeFarmLv,
          realValue: baseFarmLv,
          maxLevel: FARM_MAX_LEVEL,
          maxBtnLabel: i18n.modalMaxLvBtn,
          resetLabel: i18n.modalResetBtn,
          accent: "amber",
          onChange: (nextLv) => {
            simFarmLevel = nextLv
            renderModal(monster, skillsMap)
          },
        }),
      )
      farmBlock.appendChild(farmCalcRow)

      if (!isCombat) {
        farmBlock.appendChild(createDottedIdentityRow(monster, i18n, skillsMap))
        const huntsRow = createHuntsRow(monster.type, i18n)
        if (huntsRow) farmBlock.appendChild(huntsRow)
      }

      const perksStrip = createFarmPerksStrip(monster, activeFarmLv, i18n)
      if (perksStrip) farmBlock.appendChild(perksStrip)

      leftCol.appendChild(farmBlock)
    }

    // COLUMNA DERECHA: Escenario Orbital con 4 Satélites + Aura + Lore
    const rightCol = el(
      "div",
      "lg:col-span-5 p-4 sm:p-5 bg-gradient-to-b from-black/25 via-black/40 to-black/60 flex flex-col justify-between gap-4",
    )

    rightCol.appendChild(createOrbitalStage(monster, style.aura, i18n))

    // Aura especial + Descripción oficial abajo
    const loreCol = el("div", "space-y-3")
    if (monster.ability) {
      const abilityCard = el(
        "div",
        "rounded-xl bg-purple-500/10 border border-purple-400/25 px-3.5 py-2.5",
      )
      abilityCard.appendChild(
        el(
          "div",
          "text-[10px] font-mono uppercase tracking-wider text-purple-300 mb-0.5",
          i18n.modalAbility,
        ),
      )
      abilityCard.appendChild(
        el("p", "font-sans text-xs sm:text-sm text-white/90 font-medium", monster.ability),
      )
      loreCol.appendChild(abilityCard)
    }

    if (monster.description) {
      const descCard = el("div", "rounded-xl bg-black/30 border border-white/[0.06] px-3.5 py-2.5")
      descCard.appendChild(
        el(
          "div",
          "text-[10px] font-mono uppercase tracking-wider text-terminal-muted mb-1",
          i18n.modalDescription,
        ),
      )
      descCard.appendChild(
        el("p", "font-sans text-xs sm:text-sm text-white/80 leading-relaxed", monster.description),
      )
      loreCol.appendChild(descCard)
    }
    rightCol.appendChild(loreCol)

    mainCard.append(leftCol, rightCol)
    modalBodyEl.appendChild(mainCard)

    // =========================================================================
    // 2. SECCIONES DE HABILIDADES EN LA MISMA TARJETA (Combate + Granja, SIN pestañas)
    // =========================================================================
    if (isCombat && combatPrediction) {
      const combatSkillGrid = el("div", "grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1")
      combatSkillGrid.append(
        createRichSkillSection(
          i18n.modalCombatSkills,
          monster.combatSkills,
          monster,
          skillsMap,
          i18n,
          "combat",
          activeCombatLv,
          activeFarmLv,
        ),
        createRichSkillSection(
          i18n.modalCombatSkillsLearn,
          monster.combatSkillsToLearn,
          monster,
          skillsMap,
          i18n,
          "learn",
          activeCombatLv,
          activeFarmLv,
        ),
      )
      modalBodyEl.appendChild(combatSkillGrid)
    }

    if (isFarm && (monster.farmSkills.length > 0 || monster.farmSkillsToLearn.length > 0)) {
      const farmSkillGrid = el("div", "grid grid-cols-1 sm:grid-cols-2 gap-3")
      farmSkillGrid.append(
        createRichSkillSection(
          i18n.modalFarmSkills,
          monster.farmSkills,
          monster,
          skillsMap,
          i18n,
          "farm",
          activeCombatLv,
          activeFarmLv,
        ),
        createRichSkillSection(
          i18n.modalFarmSkillsLearn,
          monster.farmSkillsToLearn,
          monster,
          skillsMap,
          i18n,
          "learn",
          activeCombatLv,
          activeFarmLv,
        ),
      )
      modalBodyEl.appendChild(farmSkillGrid)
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
    simCombatLevel = null
    simFarmLevel = null
    renderModal(currentMonster, skillLookupCache)
    modal.classList.remove("hidden")
    document.body.style.overflow = "hidden"

    if (!skillLookupCache || skillCatalogLang !== viewerLang) {
      const catalog = await getSkillCatalog(viewerLang)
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

    const cacheKey = `${viewerLang}:${tokenId}`
    const cached = memoryCache.get(cacheKey)
    if (cached) {
      renderCompactCard(cached)
      if (alsoUpdateModal) {
        simCombatLevel = null
        simFarmLevel = null
        renderModal(cached, skillLookupCache)
      }
      return
    }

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
      const parsed = parseMonster(raw, tokenId, viewerLang)
      memoryCache.set(cacheKey, parsed)
      renderCompactCard(parsed)
      if (alsoUpdateModal || (modal && !modal.classList.contains("hidden"))) {
        simCombatLevel = null
        simFarmLevel = null
        const skillsMap =
          skillLookupCache && skillCatalogLang === viewerLang
            ? skillLookupCache
            : await getSkillCatalog(viewerLang)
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
    void getSkillCatalog(viewerLang)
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
