// ============================================================================
// src/lib/yakkamon/genesisViewer.ts
// Lógica cliente para el Visor de Monster Genesis y su modal unificado
// ============================================================================

import {
  FARM_MAX_LEVEL,
  FIGHTER_MAX_LEVEL,
  FIXED_FARMER_STAMINA,
  GROWTH_TIERS,
  calcFarmerWorkSpeedBonusPct,
  calcFarmerWorkSpeedPerLevel,
  getFarmPerks,
  getFarmerWorkPace,
  getMonsterHunts,
  getStaminaBreakdown,
  getTypeMatchups,
  type FarmPerkItem,
  type FarmerWorkPace,
} from "./mechanics"
import { createElementPill, createMatchupDiagramSection } from "./elements"
import {
  createRichSkillSection,
  localizeSkillsList,
  type YakkaSkillCatalogEntry,
  type YakkaSkillTranslationOverlay,
} from "./skillsUi"
import {
  localizeBuild,
  localizeElementType,
  localizeOrigin,
  localizeRarity,
  localizeRole,
  localizeStatus,
  localizeWorkPace,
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
  modalWorkSpeed: string
  modalWorkSpeedLv10: string
  modalWorkSpeedPerLv: string
  modalWorkPace: string
  modalFixedBarNote: string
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
  statWorkSpd: string
  statWorkPace: string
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
  modalJobHaul: string
  modalJobCook: string
  modalJobRegen: string
  modalJobDig: string
  modalNodeRock: string
  modalNodeWater: string
  modalHunts: string
  modalAtkStat: string
  modalDefStat: string
  modalSpdStat: string
  modalSkillUnlockedAt: string
  modalSkillActive: string
  rarityCommon: string
  rarityUncommon: string
  rarityRare: string
  rarityLegendary: string
  rarityGuaranteed: string
}

export interface GenesisCompactRecord {
  id: number
  m?: string
  o?: string
  ro?: string
  b?: string
  t?: string
  sig?: string
  cLv?: number
  hp?: number
  atk?: number
  def?: number
  spd?: number
  fLv?: number
  sta?: number
  cs?: string[]
  csl?: string[]
  fs?: string[]
  fsl?: string[]
}

export interface GenesisBatchMeta {
  species?: string
  inGameRarity?: string
  type?: string
  role?: string
  total?: number
  countsBySpecies?: Record<string, number>
  speciesAbilities?: Record<string, string>
}

export interface ParsedGenesisMonster {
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

export const LOCAL_GENESIS_SPRITES: Record<string, string> = {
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

const WORK_PACE_STYLES: Record<FarmerWorkPace, { badge: string; dot: string }> = {
  speedy: {
    badge: "bg-[#f2b227]/20 text-[#fcd36d] border-[#f2b227]/45",
    dot: "bg-[#f2b227]",
  },
  steady: {
    badge: "bg-[#46bb48]/15 text-[#7ee080] border-[#46bb48]/35",
    dot: "bg-[#46bb48]",
  },
  lazy: {
    badge: "bg-[#8f8578]/20 text-[#c9bfb2] border-[#8f8578]/40",
    dot: "bg-[#8f8578]",
  },
}

const DRAGON_AURA_BY_SPECIES: Record<string, { skillKey?: string; es: string; en: string }> = {
  kova: {
    skillKey: "unsleeping",
    es: "Insomne — Nunca usa energía. Aura: los demás Yakkamon tienen un 75% de probabilidad de no usar energía. Los Yakkamon que hacen el mismo trabajo nunca usan energía.",
    en: "Unsleeping — Never uses stamina. Aura: other Yakkamon have a 75% chance to not use stamina. Yakkamon doing the same job never use stamina.",
  },
  raigo: {
    skillKey: "storm charged",
    es: "Carga de tormenta — Aura: todos los Yakkamon trabajan el doble de rápido y obtienen +2 segmentos de energía durante 1 h tras descansar. Los nodos reaparecen el doble de rápido.",
    en: "Storm Charged — Aura: all Yakkamon work twice as fast and gain +2 stamina chunks for 1h after resting. Nodes regrow twice as fast.",
  },
  ondi: {
    skillKey: "resonance",
    es: "Resonancia — Produce el doble de recursos. Aura: los demás Yakkamon tienen un 25% de probabilidad de hacer lo mismo.",
    en: "Resonance — Produce twice as many resources. Aura: other Yakkamon have a 25% chance to do the same.",
  },
  salu: {
    es: "Regeneración dracónica — Recupera un 5% de los HP máx. en cada turno de combate.",
    en: "Dragon Regeneration — Regains 5% of max HP each combat turn.",
  },
}

function resolveDragonAbilityText(
  monster: ParsedGenesisMonster,
  skillsMap: Map<string, YakkaSkillCatalogEntry> | null,
  lang: YakkaLang,
): string | null {
  const speciesKey = monster.species.trim().toLowerCase()
  const dragonAura = DRAGON_AURA_BY_SPECIES[speciesKey]
  if (dragonAura) {
    if (dragonAura.skillKey && skillsMap) {
      const entry = skillsMap.get(dragonAura.skillKey)
      if (entry?.name && entry?.description) {
        return `${entry.name} — ${entry.description}`
      }
    }
    return dragonAura[lang]
  }
  return monster.ability
}

function createWorkPacePill(growthTier: string | null | undefined, lang: YakkaLang): HTMLElement {
  const pace = getFarmerWorkPace(growthTier)
  const style = WORK_PACE_STYLES[pace]
  const pill = el(
    "span",
    `inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border text-[11px] font-mono font-bold leading-tight ${style.badge}`,
  )
  pill.append(
    el("span", `w-1.5 h-1.5 rounded-full shrink-0 ${style.dot}`),
    document.createTextNode(localizeWorkPace(pace, lang)),
  )
  return pill
}

export function getRarityStyle(rarity: string) {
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

export function parseMonster(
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

export function compactToMetadata(
  rec: GenesisCompactRecord,
  meta: GenesisBatchMeta,
): YakkaMetadataResponse {
  const species = rec.m || meta.species || "Brazito"
  const role = rec.ro || meta.role || ""
  const supply =
    meta.countsBySpecies && meta.countsBySpecies[species]
      ? meta.countsBySpecies[species]
      : meta.total
  const ability = meta.speciesAbilities?.[species]
  const attrs: YakkaMetadataAttribute[] = [
    { trait_type: "Monster", value: species, display_type: "string" },
    { trait_type: "Rarity", value: meta.inGameRarity || "Rare", display_type: "string" },
    { trait_type: "Type", value: meta.type || "Fire", display_type: "string" },
    { trait_type: "Generation", value: "Genesis", display_type: "string" },
    { trait_type: "Status", value: "Revealed", display_type: "string" },
  ]
  if (role) attrs.push({ trait_type: "Role", value: role, display_type: "string" })
  if (rec.b) attrs.push({ trait_type: "Build", value: rec.b, display_type: "string" })
  if (rec.t) attrs.push({ trait_type: "Growth Tier", value: rec.t, display_type: "string" })
  if (rec.sig) attrs.push({ trait_type: "Signature Skill", value: rec.sig, display_type: "string" })
  if (rec.o) attrs.push({ trait_type: "Origin", value: rec.o, display_type: "string" })
  if (ability) attrs.push({ trait_type: "Ability", value: ability, display_type: "string" })
  if (supply) attrs.push({ trait_type: "Supply", value: supply, display_type: "number" })
  if (rec.cLv !== undefined) {
    attrs.push({ trait_type: "Combat Level", value: rec.cLv, display_type: "number" })
  }
  if (rec.hp !== undefined) attrs.push({ trait_type: "HP", value: rec.hp, display_type: "number" })
  if (rec.atk !== undefined) {
    attrs.push({ trait_type: "Attack", value: rec.atk, display_type: "number" })
  }
  if (rec.def !== undefined) {
    attrs.push({ trait_type: "Defence", value: rec.def, display_type: "number" })
  }
  if (rec.spd !== undefined) {
    attrs.push({ trait_type: "Speed", value: rec.spd, display_type: "number" })
  }
  if (rec.fLv !== undefined) {
    attrs.push({ trait_type: "Farm Level", value: rec.fLv, display_type: "number" })
  }
  if (rec.sta !== undefined || rec.fLv !== undefined) {
    attrs.push({ trait_type: "Stamina", value: FIXED_FARMER_STAMINA, display_type: "number" })
  }
  for (const s of rec.cs || []) {
    attrs.push({ trait_type: "Combat Skill", value: s, display_type: "string" })
  }
  for (const s of rec.csl || []) {
    attrs.push({ trait_type: "Combat Skill To Learn", value: s, display_type: "string" })
  }
  for (const s of rec.fs || []) {
    attrs.push({ trait_type: "Farm Skill", value: s, display_type: "string" })
  }
  for (const s of rec.fsl || []) {
    attrs.push({ trait_type: "Farm Skill To Learn", value: s, display_type: "string" })
  }

  return {
    name: `Yakkamon #${rec.id}`,
    external_url: "https://yakkamon.com",
    attributes: attrs,
  }
}

let skillLookupCache: Map<string, YakkaSkillCatalogEntry> | null = null
let skillCatalogLang: YakkaLang | null = null
let skillCatalogPromise: Promise<Map<string, YakkaSkillCatalogEntry>> | null = null

export async function getSkillCatalog(
  lang: YakkaLang,
): Promise<Map<string, YakkaSkillCatalogEntry>> {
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
    const slot = el("div", "relative min-w-0 flex-1 h-full bg-[#1b2b1e]")
    if (i < info.chunks) {
      slot.appendChild(el("div", "absolute inset-0 bg-[#4cc25e]"))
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

function createHpBar(hp: number): HTMLElement {
  const track = el(
    "div",
    "relative w-full h-5 rounded-full border-2 border-black bg-[#0f1612] overflow-hidden shadow-inner flex items-center justify-center",
  )
  const fill = el("div", "absolute inset-0 bg-gradient-to-b from-[#6ee777] to-[#2eb843]")
  const label = el(
    "span",
    "relative z-10 text-[11px] font-mono font-black text-black drop-shadow-[0_1px_0_rgba(255,255,255,0.45)] tabular-nums",
    `${hp.toLocaleString()} / ${hp.toLocaleString()}`,
  )
  track.append(fill, label)
  return track
}

function createProportionalStatRow(label: string, val: number, scaleMax: number): HTMLElement {
  const safeMax = Math.max(1, scaleMax, val)
  const pct = val <= 0 ? 0 : Math.min(100, Math.max(6, Math.round((val / safeMax) * 100)))

  const row = el("div", "grid grid-cols-[4.5rem_minmax(0,1fr)_auto] items-center gap-2.5")
  row.appendChild(el("span", "text-xs font-mono text-white/70 truncate", label))

  const bar = el(
    "div",
    "relative h-3.5 rounded-full border border-black bg-[#101418] overflow-hidden",
  )
  const activeFill = el(
    "div",
    "absolute inset-y-0 left-0 bg-gradient-to-r from-[#22a7c7] to-[#38bdf8] rounded-full transition-all duration-200",
  )
  activeFill.style.width = `${pct}%`
  bar.appendChild(activeFill)

  const right = el("div", "flex items-center justify-end min-w-[2.5rem]")
  right.appendChild(
    el("span", "text-xs font-mono font-bold text-white tabular-nums", val.toLocaleString()),
  )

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
  mode: "combat" | "farm" = "combat",
): HTMLElement {
  const lang: YakkaLang = i18n.lang || "en"
  const wrap = el(
    "div",
    "flex flex-wrap items-center justify-between gap-x-5 gap-y-2.5 border-y border-dashed border-white/15 py-2.5",
  )

  if (mode === "farm") {
    const paceCell = el("div", "flex items-center gap-2 min-w-0")
    paceCell.appendChild(
      el("span", "text-[11px] font-mono text-terminal-muted shrink-0", i18n.modalWorkPace),
    )
    paceCell.appendChild(createWorkPacePill(monster.growthTier, lang))
    wrap.appendChild(paceCell)
  } else {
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
      const tierLabel = `${i18n.tierPrefix} ${t.key}`
      if (isCurrent) {
        const activeCls = GROWTH_TIER_COLORS[t.key] || GROWTH_TIER_COLORS.F
        const box = el(
          "span",
          `relative z-10 scale-125 inline-flex w-5 h-5 sm:w-6 sm:h-6 items-center justify-center rounded-sm text-xs font-mono font-black text-white select-none ${activeCls}`,
          t.key,
        )
        box.style.textShadow = "0 1.5px 0 rgba(0, 0, 0, 0.35)"
        box.title = tierLabel
        box.setAttribute("aria-current", "true")
        scale.appendChild(box)
      } else {
        const box = el(
          "span",
          "inline-flex w-5 h-5 sm:w-6 sm:h-6 items-center justify-center rounded-sm bg-white/[0.08] text-[11px] font-mono font-black text-white/30 select-none",
          t.key,
        )
        box.title = tierLabel
        scale.appendChild(box)
      }
    }
    tierCell.appendChild(scale)
    wrap.appendChild(tierCell)
  }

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
  monster: ParsedGenesisMonster,
  farmLv: number,
  i18n: ViewerI18n,
): HTMLElement {
  const info = getStaminaBreakdown(FIXED_FARMER_STAMINA)
  const workSpdNow = calcFarmerWorkSpeedBonusPct(monster.rarity, monster.growthTier, farmLv)
  const workSpdLv10 = calcFarmerWorkSpeedBonusPct(
    monster.rarity,
    monster.growthTier,
    FARM_MAX_LEVEL,
  )
  const workSpdPerLv = calcFarmerWorkSpeedPerLevel(monster.rarity, monster.growthTier)

  const card = el(
    "div",
    "bg-black/45 border border-white/[0.08] rounded-xl px-3.5 py-2.5 flex flex-col justify-between gap-2.5",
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

  const lang: YakkaLang = i18n.lang || "en"
  const right = el("div", "flex items-center gap-1.5 flex-wrap font-mono text-[10px]")
  right.appendChild(createWorkPacePill(monster.growthTier, lang))
  right.appendChild(
    el(
      "span",
      "px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-200 border border-emerald-400/30 font-semibold",
      i18n.modalStaminaChunks.replace("{chunks}", String(info.chunks)),
    ),
  )

  top.append(left, right)
  card.appendChild(top)

  const track = el(
    "div",
    "relative flex h-3.5 gap-0.5 overflow-hidden rounded-full border-2 border-black bg-black shadow-[0_2px_0_rgba(0,0,0,0.35)]",
  )
  renderSegmentedSegments(track, info.total)
  card.appendChild(track)

  const speedGrid = el(
    "div",
    "grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 border-t border-white/[0.06]",
  )

  const nowTile = el("div", "rounded-lg bg-white/[0.03] border border-white/[0.06] px-2.5 py-1.5")
  nowTile.appendChild(
    el("div", "text-[9px] font-mono uppercase text-terminal-muted", i18n.modalWorkSpeed),
  )
  const nowValRow = el("div", "flex items-baseline justify-between gap-1.5 mt-0.5 font-mono")
  nowValRow.appendChild(
    el("span", "text-xs font-black text-cyan-300 tabular-nums", `+${workSpdNow}%`),
  )
  nowValRow.appendChild(
    el(
      "span",
      "text-[10px] text-white/55 tabular-nums",
      i18n.modalWorkSpeedPerLv.replace("{pct}", String(workSpdPerLv)),
    ),
  )
  nowTile.appendChild(nowValRow)

  const lv10Tile = el(
    "div",
    "rounded-lg bg-cyan-500/[0.06] border border-cyan-400/20 px-2.5 py-1.5",
  )
  lv10Tile.appendChild(
    el("div", "text-[9px] font-mono uppercase text-cyan-200/80", i18n.modalWorkSpeedLv10),
  )
  lv10Tile.appendChild(
    el("div", "text-xs font-black font-mono text-cyan-200 tabular-nums mt-0.5", `+${workSpdLv10}%`),
  )

  speedGrid.append(nowTile, lv10Tile)
  card.appendChild(speedGrid)

  card.appendChild(
    el("div", "text-[10px] font-mono text-white/45 leading-tight", i18n.modalFixedBarNote),
  )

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

export interface GenesisModalNav {
  hasPrev?: boolean
  hasNext?: boolean
}

export interface GenesisModalController {
  open: (monster: ParsedGenesisMonster, nav?: GenesisModalNav) => Promise<void>
  update: (monster: ParsedGenesisMonster, nav?: GenesisModalNav) => void
  close: () => void
  isOpen: () => boolean
  setNavDisabled: (nav: GenesisModalNav) => void
  getCurrentTokenId: () => number | null
}

export function mountGenesisModalController(opts: {
  i18n: ViewerI18n
  onPrev?: () => void
  onNext?: () => void
}): GenesisModalController | null {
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

  if (!modal || !modalBodyEl) return null

  const { i18n } = opts
  const viewerLang: YakkaLang = i18n.lang || "en"
  let activeMonster: ParsedGenesisMonster | null = null

  const setNavDisabled = (nav?: GenesisModalNav) => {
    if (modalPrevBtn && nav?.hasPrev !== undefined) modalPrevBtn.disabled = !nav.hasPrev
    if (modalNextBtn && nav?.hasNext !== undefined) modalNextBtn.disabled = !nav.hasNext
  }

  function renderModal(
    monster: ParsedGenesisMonster,
    skillsMap: Map<string, YakkaSkillCatalogEntry> | null,
    nav?: GenesisModalNav,
  ) {
    if (!modalBodyEl) return
    activeMonster = monster
    const style = getRarityStyle(monster.rarity)
    const isCombat = hasCombatData(monster)
    const isFarm = hasFarmData(monster)
    const isHybrid = isCombat && isFarm

    const baseCombatLv = Math.min(
      FIGHTER_MAX_LEVEL,
      Math.max(1, Number.parseInt(monster.combatLevel || "1", 10) || 1),
    )
    const baseFarmLv = Math.min(
      FARM_MAX_LEVEL,
      Math.max(1, Number.parseInt(monster.farmLevel || "1", 10) || 1),
    )

    const parseStatInt = (raw: string | null, fallback = 0): number => {
      const parsed = Number.parseInt(raw ?? "", 10)
      return Number.isFinite(parsed) ? Math.max(0, parsed) : fallback
    }
    const baseHp = parseStatInt(monster.hp, 100)
    const baseAtk = parseStatInt(monster.attack, 0)
    const baseDef = parseStatInt(monster.defence, 0)
    const baseSpd = parseStatInt(monster.speed, 0)
    const statBarScaleMax = Math.max(1, baseAtk, baseDef, baseSpd)

    if (modalAuraEl) {
      modalAuraEl.className = `pointer-events-none absolute inset-x-0 top-0 h-32 bg-gradient-to-b ${style.aura}`
    }
    if (modalHeaderSpriteEl) {
      applyMonsterSprite(modalHeaderSpriteEl, monster)
    }
    if (modalTitleEl) modalTitleEl.textContent = `${monster.species} #${monster.tokenId}`
    if (modalSubtitleEl) {
      const roleLabel = isHybrid ? i18n.hybridBadge : localizeRole(monster.role, viewerLang)
      const traitSummary =
        !isCombat && isFarm
          ? localizeWorkPace(getFarmerWorkPace(monster.growthTier), viewerLang)
          : localizeBuild(monster.build, viewerLang)
      const subParts = [
        localizeRarity(monster.rarity, viewerLang),
        localizeElementType(monster.type, viewerLang),
        roleLabel,
        traitSummary,
      ].filter(Boolean)
      modalSubtitleEl.textContent = subParts.join(" · ")
    }
    if (modalExternalEl) modalExternalEl.href = monster.externalUrl
    if (nav) setNavDisabled(nav)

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
    if (isCombat) {
      const combatBlock = el("div", "space-y-3")

      // Cabecera Combate: Hexágono de Nivel real + Píldoras + HP Barra Verde
      const topStrip = el("div", "flex items-start gap-3")
      topStrip.appendChild(createLevelHexagon(baseCombatLv, "emerald"))

      const topRight = el("div", "flex-1 min-w-0 space-y-2")
      topRight.appendChild(createIdentityPills(monster, isHybrid, i18n))
      topRight.appendChild(createHpBar(baseHp))
      topStrip.appendChild(topRight)
      combatBlock.appendChild(topStrip)

      // Fila punteada: Build + Growth Tier + Signature
      combatBlock.appendChild(createDottedIdentityRow(monster, i18n, skillsMap, "combat"))

      // 3 Barras Horizontales Proporcionales (Attack, Defence, Speed oficiales actuales)
      const barsWrap = el("div", "space-y-2")
      barsWrap.appendChild(createProportionalStatRow(i18n.modalAtkStat, baseAtk, statBarScaleMax))
      barsWrap.appendChild(createProportionalStatRow(i18n.modalDefStat, baseDef, statBarScaleMax))
      barsWrap.appendChild(createProportionalStatRow(i18n.modalSpdStat, baseSpd, statBarScaleMax))
      combatBlock.appendChild(barsWrap)

      // Hunts (tipos que caza) + Efectividad Elemental (160% / 63%)
      const huntsRow = createHuntsRow(monster.type, i18n)
      if (huntsRow) combatBlock.appendChild(huntsRow)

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
      farmTop.appendChild(createLevelHexagon(baseFarmLv, "amber"))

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

      farmTopRight.appendChild(createStaminaBarCard(monster, baseFarmLv, i18n))
      farmTop.appendChild(farmTopRight)
      farmBlock.appendChild(farmTop)

      if (!isCombat) {
        farmBlock.appendChild(createDottedIdentityRow(monster, i18n, skillsMap, "farm"))
        const huntsRow = createHuntsRow(monster.type, i18n)
        if (huntsRow) farmBlock.appendChild(huntsRow)
      }

      const perksStrip = createFarmPerksStrip(monster, baseFarmLv, i18n)
      if (perksStrip) farmBlock.appendChild(perksStrip)

      leftCol.appendChild(farmBlock)
    }

    // COLUMNA DERECHA: Escenario Orbital con 4 Satélites + Aura + Lore
    const rightCol = el(
      "div",
      "lg:col-span-5 p-4 sm:p-5 bg-gradient-to-b from-black/25 via-black/40 to-black/60 flex flex-col justify-between gap-4",
    )

    rightCol.appendChild(createOrbitalStage(monster, style.aura, i18n))

    // Aura especial (resuelta al texto vigente del juego) + Descripción oficial abajo
    const loreCol = el("div", "space-y-3")
    const resolvedAbility = resolveDragonAbilityText(monster, skillsMap, viewerLang)
    if (resolvedAbility) {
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
        el("p", "font-sans text-xs sm:text-sm text-white/90 font-medium", resolvedAbility),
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
    if (isCombat) {
      const combatSkillGrid = el("div", "grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1")
      combatSkillGrid.append(
        createRichSkillSection(
          i18n.modalCombatSkills,
          monster.combatSkills,
          monster,
          skillsMap,
          i18n,
          "combat",
          baseCombatLv,
          baseFarmLv,
        ),
        createRichSkillSection(
          i18n.modalCombatSkillsLearn,
          monster.combatSkillsToLearn,
          monster,
          skillsMap,
          i18n,
          "learn",
          baseCombatLv,
          baseFarmLv,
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
          baseCombatLv,
          baseFarmLv,
        ),
        createRichSkillSection(
          i18n.modalFarmSkillsLearn,
          monster.farmSkillsToLearn,
          monster,
          skillsMap,
          i18n,
          "learn",
          baseCombatLv,
          baseFarmLv,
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

  const open = async (monster: ParsedGenesisMonster, nav?: GenesisModalNav) => {
    renderModal(monster, skillLookupCache, nav)
    modal.classList.remove("hidden")
    document.body.style.overflow = "hidden"

    if (!skillLookupCache || skillCatalogLang !== viewerLang) {
      const catalog = await getSkillCatalog(viewerLang)
      if (!modal.classList.contains("hidden") && activeMonster?.tokenId === monster.tokenId) {
        renderModal(monster, catalog, nav)
      }
    }
  }

  const update = (monster: ParsedGenesisMonster, nav?: GenesisModalNav) => {
    if (modal.classList.contains("hidden")) return
    renderModal(monster, skillLookupCache, nav)
  }

  const close = () => {
    if (modal.classList.contains("hidden")) return
    modal.classList.add("hidden")
    document.body.style.overflow = ""
  }

  if (modal.dataset.bound !== "true") {
    modal.dataset.bound = "true"
    modalCloseBtn?.addEventListener("click", close)
    modalFooterCloseBtn?.addEventListener("click", close)
    modalBackdrop?.addEventListener("click", close)
    modalPrevBtn?.addEventListener("click", () => opts.onPrev?.())
    modalNextBtn?.addEventListener("click", () => opts.onNext?.())
  }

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

  return {
    open,
    update,
    close,
    isOpen: () => !modal.classList.contains("hidden"),
    setNavDisabled,
    getCurrentTokenId: () => activeMonster?.tokenId ?? null,
  }
}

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

  const viewerLang: YakkaLang = i18n.lang || "en"
  let currentMonster = parseMonster(initialRaw, 1, viewerLang)
  let compactHybridView: "combat" | "farm" = "combat"
  memoryCache.set(`${viewerLang}:${currentMonster.tokenId}`, currentMonster)

  const getModalNav = (id: number): GenesisModalNav => ({
    hasPrev: id > 1,
    hasNext: id < getMaxGenesisId(),
  })

  const modalCtrl = mountGenesisModalController({
    i18n,
    onPrev: () => {
      if (currentMonster.tokenId > 1) void loadToken(currentMonster.tokenId - 1, true)
    },
    onNext: () => {
      if (currentMonster.tokenId < getMaxGenesisId()) {
        void loadToken(currentMonster.tokenId + 1, true)
      }
    },
  })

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
      applyMonsterSprite(spriteEl, monster)
    }
    if (nameEl) nameEl.textContent = monster.species
    if (idEl) idEl.textContent = `#${monster.tokenId}`
    if (rarityEl) {
      rarityEl.textContent = localizeRarity(monster.rarity, viewerLang)
      rarityEl.className = `px-1.5 py-0.5 rounded text-[9px] font-mono font-semibold uppercase tracking-wide border shrink-0 ${style.badge}`
    }

    if (compactStaminaBar) {
      if (isFarm) {
        const info = getStaminaBreakdown(FIXED_FARMER_STAMINA)
        compactStaminaBar.classList.remove("hidden")
        compactStaminaBar.classList.add("flex")
        compactStaminaBar.title = `⚡ ${info.total} · ${i18n.modalStaminaChunks.replace("{chunks}", String(info.chunks))}`
        renderSegmentedSegments(compactStaminaBar, info.total)
      } else {
        compactStaminaBar.classList.add("hidden")
        compactStaminaBar.classList.remove("flex")
        compactStaminaBar.textContent = ""
        compactStaminaBar.removeAttribute("title")
      }
    }

    const showFarmInCompact = !isCombat ? isFarm : isHybrid && compactHybridView === "farm"
    const compactWorkPaceLabel = localizeWorkPace(getFarmerWorkPace(monster.growthTier), viewerLang)

    if (metaLineEl) {
      const levelPart = showFarmInCompact
        ? monster.farmLevel
          ? `${i18n.farmPrefix}${monster.farmLevel}`
          : null
        : monster.combatLevel
          ? `${i18n.levelPrefix}${monster.combatLevel}`
          : localizeOrigin(monster.origin, viewerLang)
      const tierOrPacePart = showFarmInCompact
        ? compactWorkPaceLabel
        : monster.growthTier
          ? `${i18n.tierPrefix} ${monster.growthTier}`
          : null
      const metaParts = [
        localizeElementType(monster.type, viewerLang),
        localizeRole(monster.role, viewerLang),
        tierOrPacePart,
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

    const parsedFarmLv = Math.min(
      FARM_MAX_LEVEL,
      Math.max(1, Number.parseInt(monster.farmLevel || "1", 10) || 1),
    )
    const compactWorkSpd = calcFarmerWorkSpeedBonusPct(
      monster.rarity,
      monster.growthTier,
      parsedFarmLv,
    )
    const compactWorkSpdLv10 = calcFarmerWorkSpeedBonusPct(
      monster.rarity,
      monster.growthTier,
      FARM_MAX_LEVEL,
    )
    const compactWorkSpdPerLv = calcFarmerWorkSpeedPerLevel(monster.rarity, monster.growthTier)

    const compactStats: Array<[string, string, string?]> = showFarmInCompact
      ? [
          [
            i18n.statWorkSpd,
            `+${compactWorkSpd}%`,
            `${i18n.modalWorkSpeed}: +${compactWorkSpd}% (${i18n.modalWorkSpeedPerLv.replace("{pct}", String(compactWorkSpdPerLv))} · ${i18n.modalWorkSpeedLv10}: +${compactWorkSpdLv10}%) · ⚡ ${FIXED_FARMER_STAMINA}`,
          ],
          [i18n.statFarmLv, monster.farmLevel ? `${i18n.levelPrefix}${monster.farmLevel}` : "—"],
          [i18n.statWorkPace, compactWorkPaceLabel],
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

    compactStats.forEach(([label, val, tip], idx) => {
      const slot = statSlots[idx]
      if (!slot) return
      if (slot.label) slot.label.textContent = label
      if (slot.value) {
        slot.value.textContent = val
        slot.value.title = tip || val
      }
    })

    if (input) input.value = String(monster.tokenId)
    setStatus(isHybrid ? "" : i18n.badge, "idle")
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
      if (alsoUpdateModal || modalCtrl?.isOpen()) {
        void modalCtrl?.open(cached, getModalNav(cached.tokenId))
      }
      return
    }

    setStatus(i18n.loading, "loading")
    if (submitBtn) submitBtn.disabled = true
    modalCtrl?.setNavDisabled({ hasPrev: false, hasNext: false })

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
      if (alsoUpdateModal || modalCtrl?.isOpen()) {
        await modalCtrl?.open(parsed, getModalNav(parsed.tokenId))
      }
    } catch {
      setStatus(i18n.error, "error")
    } finally {
      if (submitBtn) submitBtn.disabled = false
      modalCtrl?.setNavDisabled(getModalNav(currentMonster.tokenId))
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
    void modalCtrl?.open(currentMonster, getModalNav(currentMonster.tokenId))
  })

  renderCompactCard(currentMonster)
}
