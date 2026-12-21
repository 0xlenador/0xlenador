// ============================================================================
// src/lib/yakkamon/dex.ts
// Tipos, localización bilingüe y helpers reutilizables del catálogo Yakkadex
// ============================================================================

import type { YakkaSkillCatalogEntry } from "./skillsUi"
import { localizeElementType, type YakkaLang } from "./terms"

export interface YakkaSpeciesArchetypeWeight {
  id: string
  weight: number
  pct: number
  primaryStat: "hp" | "atk" | "def" | "spd"
  icon: string
}

export interface YakkaSpeciesBasicAttack {
  id: string
  name: string
  element: string
  power: number
  shape: {
    kind: string
    length?: number
    width?: number
    radius?: number
  }
}

export interface YakkaSpeciesSkillRef {
  id: string
  dexId: string | null
  name: string
  nameEn?: string
  description?: string
  descriptionEn?: string
  condition?: string
  conditionEn?: string
  scope?: string
  target?: string
  usage: "battle" | "work"
  type: string
  rarity: string
  classes?: string[]
  power?: number | string | null
  levelBand?: [number, number] | null
  pending?: boolean
}

export interface YakkaSpeciesAuraRef {
  id: string
  dexId?: string | null
  name: string
  nameEn?: string
  description: string
  descriptionEn?: string
  inGameConfigured?: boolean
}

export interface YakkaSpeciesScheduleStep {
  level: number
  pick: {
    pools: Record<string, number>
    usage?: string
  }
}

export interface YakkaSpeciesSpawn {
  zoneId: string
  zoneName: string
  zoneNameEn?: string
  timeOfDay: "any" | "day" | "night"
  share: number
  schedule: { phase: string; every: number } | null
  section: string
  rarityInZone: string
}

export interface YakkaSpeciesExoticContract {
  sure: { speciesId: string; internalId: string; name: string; amount: number }
  lucky: {
    speciesId: string
    internalId: string
    name: string
    amount: number
    chance: number
    pityStep: number
  }
}

export interface YakkaSpeciesGymAppearance {
  gymId: string
  gymName: string
  gymNameEn?: string
  theme: string
  league: string
  variant: number | null
  fight: number
  level: number
  nickname: string | null
  reserve: boolean
  archetype: string | null
  tierPercent: number | null
  skills: string[]
  presetStats: { hp: number; atk: number; def: number; spd: number } | null
}

export interface YakkaSpeciesGenesisInfo {
  isGenesis: boolean
  genesisTierId: string
  dexNumber: string
  supply: number
  freeMint: number
  airdrop: number
  leaderboard: number
  event: number
  circulating: number
  pctOf22k: number
  eggImg: string
  roleDistribution: string
  abilityNote: string
}

export interface YakkaSpeciesEntry {
  id: string
  internalId: string
  dexId: string
  dexNumber: number
  name: string
  nameEn?: string
  img: string
  earlyAccess: boolean
  type: string
  typeIcon: string
  rarity: string
  activityPattern: "diurnal" | "nocturnal"
  activityIcon: string
  baseStats: {
    hp: number
    atk: number
    def: number
    spd: number
    total: number
  }
  archetypes: YakkaSpeciesArchetypeWeight[]
  basicAttack: YakkaSpeciesBasicAttack
  typeMatchups: {
    strongVs: string[]
    resistedBy: string[]
    weakTo: string[]
    resists: string[]
  }
  hunts: string[]
  diet: {
    feedGroup: string
    feedIcon: string
    primaryFeed: string
    primaryFeedIcon: string
    favoriteSnack: string | null
    favoriteSnackName: string | null
    favoriteSnackNameEn?: string | null
    favoriteSnackIcon: string | null
    compatibleSnacks: string[]
  }
  signatureSkills: YakkaSpeciesSkillRef[]
  legendaryAura: YakkaSpeciesAuraRef | null
  speciesSkills: YakkaSpeciesSkillRef[]
  learnSchedule: {
    starting: Record<string, { pools: Record<string, number>; earliest?: boolean }>
    shown: YakkaSpeciesScheduleStep[]
    usesDefaultSchedule: boolean
  }
  poolSummary: {
    speciesCount: number
    typeCount: number
    genericCount: number
    workSpeciesCount: number
    battleSpeciesCount: number
  }
  farming: {
    typeJobs: Array<{ job: string; unlockLevel: number; icon: string | null }>
    compatibleNodes: Array<{
      id: string
      resource: string
      name: string
      nameEn?: string
      requiresType: string | null
      regenMs: number | null
      bottomless: boolean
      resourceIcon: string | null
    }>
    compatibleCrops: Array<{
      id: string
      name: string
      nameEn?: string
      role: "grower" | "partner"
      cycleMs: number
      yield: number
      icon: string | null
    }>
    canIrrigate: boolean
  }
  safari: {
    unlockChannel: string
    spawns: YakkaSpeciesSpawn[]
    starterRoam: boolean
    isMysteryBell: boolean
    safariGymUnlock: {
      gymId: string
      gymName: string
      gymNameEn?: string
      zoneId: string | null
      section: string | null
    } | null
    earlyUnlock: { zoneId: string; fromLevel: number } | null
    exoticContract: YakkaSpeciesExoticContract | null
  }
  gymAppearances: YakkaSpeciesGymAppearance[]
  genesis: YakkaSpeciesGenesisInfo | null
}

export interface YakkaTypeSummary {
  id: string
  icon: string
  defaultActivityPattern: "diurnal" | "nocturnal"
  basicAttack: YakkaSpeciesBasicAttack
  matchups: {
    strongVs: string[]
    resistedBy: string[]
    weakTo: string[]
    resists: string[]
  }
  hunts: string[]
  feedGroup: string
  primaryFeed: string
  farmingJobs: Array<{ job: string; unlockLevel: number }>
  canIrrigate: boolean
  speciesCount: number
}

export interface YakkaSnackEntry {
  id: string
  name: string
  nameEn?: string
  icon: string
  rung: string
  stars: number
  types: "all" | string[]
  cost: {
    resource: string
    amount: number
    resourceIcon: string | null
  }
  unlockLevel: number
  baseCatchOdds: number
  fleeOdds: number
  charmOdds: number
  quirk: number
  steady: boolean
}

export interface YakkaBiomeSummary {
  id: string
  name: string
  nameEn?: string
  ground: string
  spawns: Array<{
    speciesId: string
    internalId: string
    name: string
    timeOfDay: "any" | "day" | "night"
    share: number
    schedule: { phase: string; every: number } | null
    section: string
  }>
}

export interface YakkaGymTeamMember {
  speciesId: string
  internalId: string
  name: string
  level: number
  nickname: string | null
  reserve: boolean
  build: {
    archetype?: string
    tierPercent?: number
    skills?: string[]
    stats?: { hp: number; atk: number; def: number; spd: number }
  } | null
  ai: { healBelowPercent?: number; itemBudget?: number } | null
}

export interface YakkaDojoGymSummary {
  id: string
  name: string
  nameEn?: string
  theme: string
  themeIcon: string
  gate: { team: YakkaGymTeamMember[] }
  leagues: Record<
    string,
    Array<{
      fights: Array<{
        team: YakkaGymTeamMember[]
        ai: Record<string, unknown> | null
      }>
    }>
  >
}

export interface YakkaSpeciesCatalogData {
  meta: {
    version: number
    source: string
    activeSpeciesCount: number
    totalDexSlots: number
    placeholderCount: number
    formulas: {
      roleSplit: {
        fighterChance: number
        farmerChance: number
        maxCombatLevel: number
        maxFarmLevel: number
        milestones: Array<{ level: number; statPercent: number }>
        fixedFarmerChunks: number
        fixedFarmerStamina: number
        staminaPerChunk: number
        hungryWorkSpeedMultiplier: number
        wellFedWorkSpeedPercent: number
        freeStaminaNodes: string[]
        farmerWorkSpeed: {
          pinRung: number
          pinPercentPerLevel: number
          topRung: number
          topTimes: number
        }
      }
      archetypeModifiers: Record<string, { hp: number; atk: number; def: number; spd: number }>
      growthTiers: Record<string, { min: number; max: number; chance: number }>
      rarityScaling: {
        rarityWeight: number
        tierBase: number
        expBase: number
        rarityRanks: Record<string, number>
        scalingRarities: string[]
      }
      basicAttackSpeed: {
        formula: string
        minAtkPerSec: number
        maxAtkPerSec: number
      }
    }
  }
  types: YakkaTypeSummary[]
  snacks: YakkaSnackEntry[]
  biomes: YakkaBiomeSummary[]
  gyms: YakkaDojoGymSummary[]
  species: YakkaSpeciesEntry[]
}

export interface YakkaSpeciesEsOverlay {
  locale: string
  version: number
  sourceTotal: number
  snacks: Record<string, { sourceEn?: { name?: string }; name: string }>
  zones: Record<string, { sourceEn?: { name?: string }; name: string }>
  gyms: Record<string, { sourceEn?: { name?: string }; name: string }>
  nodes: Record<string, { sourceEn?: { name?: string }; name: string }>
  crops: Record<string, { sourceEn?: { name?: string }; name: string }>
  auras: Record<
    string,
    { sourceEn?: { name?: string; description?: string }; name: string; description: string }
  >
  entries: Record<string, { sourceEn?: { name?: string }; name: string }>
}

const ARCHETYPE_LABELS: Record<string, { es: string; en: string }> = {
  balanced: { es: "Equilibrado", en: "Balanced" },
  bruiser: { es: "Pegador", en: "Bruiser" },
  tank: { es: "Tanque", en: "Tank" },
  swift: { es: "Veloz", en: "Swift" },
  glassCannon: { es: "Cañón de cristal", en: "Glass Cannon" },
  support: { es: "Apoyo", en: "Support" },
}

const JOB_LABELS: Record<string, { es: string; en: string }> = {
  haul: { es: "Transportar", en: "Hauling" },
  regen: { es: "Regenerar", en: "Regenerate" },
  cook: { es: "Cocinar", en: "Cooking" },
  dig: { es: "Excavar veta", en: "Dig Seam" },
  grow: { es: "Cultivar", en: "Grow" },
  irrigate: { es: "Regar", en: "Irrigate" },
}

const FEED_LABELS: Record<string, { es: string; en: string }> = {
  "plant-feed": { es: "Alimento vegetal", en: "Plant Feed" },
  "mineral-feed": { es: "Alimento mineral", en: "Mineral Feed" },
  "energy-feed": { es: "Alimento energético", en: "Energy Feed" },
  "chargrass-feed": { es: "Alimento de hierba ígnea", en: "Chargrass Feed" },
  "firefruit-feed": { es: "Alimento de fruta de fuego", en: "Firefruit Feed" },
  "embercrop-feed": { es: "Alimento de cultivo ascua", en: "Embercrop Feed" },
}

const RESOURCE_LABELS: Record<string, { es: string; en: string }> = {
  berry: { es: "Baya", en: "Berry" },
  wood: { es: "Madera", en: "Wood" },
  stone: { es: "Piedra", en: "Stone" },
  water: { es: "Agua", en: "Water" },
  clay: { es: "Arcilla", en: "Clay" },
  lumber: { es: "Tablones", en: "Lumber" },
  ore: { es: "Mineral", en: "Ore" },
  grass: { es: "Hierba", en: "Grass" },
  psycrop: { es: "Psicultivos", en: "Psycrops" },
  rockfruit: { es: "Fruta de roca", en: "Rockfruit" },
  firefruit: { es: "Fruta de fuego", en: "Firefruit" },
  chargrass: { es: "Hierba ígnea", en: "Chargrass" },
  embercrop: { es: "Cultivos ascua", en: "Ember Crops" },
  crystalcrop: { es: "Cultivos cristal", en: "Crystal Crops" },
  clayBrick: { es: "Ladrillo de arcilla", en: "Clay Brick" },
}

const SAFARI_SECTION_LABELS: Record<string, { es: string; en: string }> = {
  farWest: { es: "Extremo Oeste", en: "Far West" },
  west: { es: "Oeste", en: "West" },
  centre: { es: "Centro", en: "Centre" },
  east: { es: "Este", en: "East" },
  farEast: { es: "Extremo Este", en: "Far East" },
}

const UNLOCK_CHANNEL_LABELS: Record<string, { es: string; en: string }> = {
  safari_wild: { es: "Safari salvaje", en: "Safari Wild" },
  safari_gym_unlock: { es: "Gimnasio Safari", en: "Safari Gym" },
  exotic_contract: { es: "Campana Exótica", en: "Exotic Contract" },
  genesis_nft: { es: "Genesis NFT", en: "Genesis NFT" },
  unreleased: { es: "Próximamente", en: "Upcoming" },
}

const DEX_RARITY_LABELS: Record<string, { es: string; en: string }> = {
  common: { es: "Común", en: "Common" },
  uncommon: { es: "Poco común", en: "Uncommon" },
  exotic: { es: "Exótico", en: "Exotic" },
  rare: { es: "Raro", en: "Rare" },
  legendary: { es: "Legendario", en: "Legendary" },
}

export const DEX_RARITY_BADGES: Record<string, string> = {
  common:
    "bg-[#716a61] text-white border border-black/30 shadow-[inset_0_1px_0_rgba(255,255,255,0.22)] [text-shadow:0_1px_1px_rgba(0,0,0,0.65)]",
  uncommon:
    "bg-[#389b3b] text-white border border-black/30 shadow-[inset_0_1px_0_rgba(255,255,255,0.22)] [text-shadow:0_1px_1px_rgba(0,0,0,0.65)]",
  exotic:
    "bg-[#c97a1e] text-white border border-black/30 shadow-[inset_0_1px_0_rgba(255,255,255,0.22)] [text-shadow:0_1px_1px_rgba(0,0,0,0.65)]",
  rare: "bg-[#2b8bc4] text-white border border-black/30 shadow-[inset_0_1px_0_rgba(255,255,255,0.22)] [text-shadow:0_1px_1px_rgba(0,0,0,0.65)]",
  legendary:
    "bg-[#c9921a] text-white border border-black/30 shadow-[inset_0_1px_0_rgba(255,255,255,0.25)] [text-shadow:0_1px_1px_rgba(0,0,0,0.75)]",
}

export function localizeArchetype(id: string, lang: YakkaLang): string {
  const entry = ARCHETYPE_LABELS[id]
  return entry ? entry[lang] : id
}

export function localizeFarmJob(id: string, lang: YakkaLang): string {
  const entry = JOB_LABELS[id]
  return entry ? entry[lang] : id
}

export function localizeFeedName(id: string, lang: YakkaLang): string {
  const entry = FEED_LABELS[id]
  return entry ? entry[lang] : id
}

export function localizeResourceName(id: string, lang: YakkaLang): string {
  const entry = RESOURCE_LABELS[id]
  return entry ? entry[lang] : id
}

export function localizeSafariSection(section: string, lang: YakkaLang): string {
  const entry = SAFARI_SECTION_LABELS[section]
  return entry ? entry[lang] : section
}

export function localizeUnlockChannel(channel: string, lang: YakkaLang): string {
  const entry = UNLOCK_CHANNEL_LABELS[channel]
  return entry ? entry[lang] : channel
}

export function localizeDexRarity(rarity: string, lang: YakkaLang): string {
  const key = (rarity || "").trim().toLowerCase()
  const entry = DEX_RARITY_LABELS[key]
  return entry ? entry[lang] : rarity
}

export function localizeTypeList(types: string[], lang: YakkaLang): string {
  return types.map((t) => localizeElementType(t, lang)).join(", ")
}

export function formatCycleDuration(ms: number | null | undefined, lang: YakkaLang): string {
  if (!ms || !Number.isFinite(ms)) return "∞"
  const sec = Math.round(ms / 1000)
  if (sec < 60) return `${sec}s`
  const min = ms / 60000
  const clean = Number.isInteger(min) ? String(min) : min.toFixed(2).replace(/\.?0+$/, "")
  return lang === "es" ? `${clean} min` : `${clean} min`
}

function readLocalizedName<T extends { sourceEn?: { name?: string }; name: string }>(
  overlayItem: T | undefined,
  sourceName: string,
  lang: YakkaLang,
): string {
  if (lang === "en" || !overlayItem) return sourceName
  if (overlayItem.sourceEn?.name && overlayItem.sourceEn.name !== sourceName) return sourceName
  return overlayItem.name || sourceName
}

export function applyDexCatalogLocalization(
  catalog: YakkaSpeciesCatalogData,
  overlay: YakkaSpeciesEsOverlay | null,
  skillsById: Map<string, YakkaSkillCatalogEntry>,
  lang: YakkaLang,
): YakkaSpeciesCatalogData {
  const enrichSkillRef = (ref: YakkaSpeciesSkillRef): YakkaSpeciesSkillRef => {
    const full = skillsById.get(ref.id)
    if (!full) return { ...ref, nameEn: ref.nameEn ?? ref.name }
    return {
      ...ref,
      dexId: full.dexId,
      name: full.name,
      nameEn: full.nameEn ?? ref.name,
      description: full.description,
      descriptionEn: full.descriptionEn,
      condition: full.condition,
      conditionEn: full.conditionEn,
      usage: full.usage,
      type: full.type,
      rarity: full.rarity,
      classes: full.classes,
      power: full.power ?? ref.power ?? null,
      levelBand: full.levelBand ?? ref.levelBand ?? null,
      pending: full.pending ?? ref.pending,
    }
  }

  return {
    ...catalog,
    snacks: catalog.snacks.map((sn) => ({
      ...sn,
      nameEn: sn.name,
      name: readLocalizedName(overlay?.snacks?.[sn.id], sn.name, lang),
    })),
    biomes: catalog.biomes.map((b) => ({
      ...b,
      nameEn: b.name,
      name: readLocalizedName(overlay?.zones?.[b.id], b.name, lang),
    })),
    gyms: catalog.gyms.map((g) => ({
      ...g,
      nameEn: g.name,
      name: readLocalizedName(overlay?.gyms?.[g.id], g.name, lang),
    })),
    species: catalog.species.map((sp) => {
      const auraOv = sp.legendaryAura ? overlay?.auras?.[sp.legendaryAura.id] : undefined
      const auraEnName = sp.legendaryAura?.name ?? ""
      const auraEnDesc = sp.legendaryAura?.description ?? ""
      const auraFresh = !auraOv?.sourceEn?.name || auraOv.sourceEn.name === auraEnName
      const auraDescFresh =
        !auraOv?.sourceEn?.description || auraOv.sourceEn.description === auraEnDesc

      return {
        ...sp,
        nameEn: sp.name,
        name: readLocalizedName(overlay?.entries?.[sp.id], sp.name, lang),
        signatureSkills: sp.signatureSkills.map(enrichSkillRef),
        speciesSkills: sp.speciesSkills.map(enrichSkillRef),
        legendaryAura: sp.legendaryAura
          ? {
              ...sp.legendaryAura,
              nameEn: auraEnName,
              descriptionEn: auraEnDesc,
              name: lang === "en" || !auraFresh ? auraEnName : auraOv?.name || auraEnName,
              description:
                lang === "en" || !auraDescFresh ? auraEnDesc : auraOv?.description || auraEnDesc,
            }
          : null,
        diet: {
          ...sp.diet,
          favoriteSnackNameEn: sp.diet.favoriteSnackName,
          favoriteSnackName:
            sp.diet.favoriteSnack && sp.diet.favoriteSnackName
              ? readLocalizedName(
                  overlay?.snacks?.[sp.diet.favoriteSnack],
                  sp.diet.favoriteSnackName,
                  lang,
                )
              : null,
        },
        farming: {
          ...sp.farming,
          compatibleNodes: sp.farming.compatibleNodes.map((n) => ({
            ...n,
            nameEn: n.name,
            name: readLocalizedName(overlay?.nodes?.[n.id], n.name, lang),
          })),
          compatibleCrops: sp.farming.compatibleCrops.map((c) => ({
            ...c,
            nameEn: c.name,
            name: readLocalizedName(overlay?.crops?.[c.id], c.name, lang),
          })),
        },
        safari: {
          ...sp.safari,
          spawns: sp.safari.spawns.map((s) => ({
            ...s,
            zoneNameEn: s.zoneName,
            zoneName: readLocalizedName(overlay?.zones?.[s.zoneId], s.zoneName, lang),
          })),
          safariGymUnlock: sp.safari.safariGymUnlock
            ? {
                ...sp.safari.safariGymUnlock,
                gymNameEn: sp.safari.safariGymUnlock.gymName,
                gymName: readLocalizedName(
                  overlay?.gyms?.[sp.safari.safariGymUnlock.gymId],
                  sp.safari.safariGymUnlock.gymName,
                  lang,
                ),
              }
            : null,
        },
        gymAppearances: sp.gymAppearances.map((ga) => ({
          ...ga,
          gymNameEn: ga.gymName,
          gymName: readLocalizedName(overlay?.gyms?.[ga.gymId], ga.gymName, lang),
        })),
      }
    }),
  }
}

export interface YakkaSkillLearnerRef {
  id: string
  dexId: string
  dexNumber: number
  name: string
  img: string
  type: string
  isSignature: boolean
  isGenesis: boolean
}

export interface YakkaSkillLearnersInfo {
  scope: "species" | "type" | "generic" | "variant"
  totalCount: number
  learners: YakkaSkillLearnerRef[]
}

/**
 * Cruza el catálogo oficial de 375 habilidades con las 39 especies del Yakkadex
 * respetando las 3 bolsas oficiales del motor (`species`, `type`, `generic`)
 * más las skills firma garantizadas a Nv.1 y las pasivas `#V` de variante/shiny.
 */
export function buildSkillLearnersMap(
  skills: YakkaSkillCatalogEntry[],
  species: YakkaSpeciesEntry[],
): Map<string, YakkaSkillLearnersInfo> {
  const sortedSpecies = [...species].sort((a, b) => a.dexNumber - b.dexNumber)
  const speciesByType = new Map<string, YakkaSpeciesEntry[]>()
  const signatureBySkillId = new Map<string, YakkaSpeciesEntry[]>()
  const exclusiveBySkillId = new Map<string, YakkaSpeciesEntry[]>()

  for (const sp of sortedSpecies) {
    const tKey = (sp.type || "").trim().toLowerCase()
    const byType = speciesByType.get(tKey)
    if (byType) byType.push(sp)
    else speciesByType.set(tKey, [sp])

    for (const sig of sp.signatureSkills || []) {
      const list = signatureBySkillId.get(sig.id)
      if (list) list.push(sp)
      else signatureBySkillId.set(sig.id, [sp])
    }

    for (const ex of sp.speciesSkills || []) {
      const list = exclusiveBySkillId.get(ex.id)
      if (list) list.push(sp)
      else exclusiveBySkillId.set(ex.id, [sp])
    }
  }

  const toRef = (sp: YakkaSpeciesEntry, isSignature: boolean): YakkaSkillLearnerRef => ({
    id: sp.id,
    dexId: sp.dexId,
    dexNumber: sp.dexNumber,
    name: sp.name,
    img: sp.img,
    type: sp.type,
    isSignature,
    isGenesis: Boolean(sp.genesis?.isGenesis),
  })

  const out = new Map<string, YakkaSkillLearnersInfo>()

  for (const skill of skills) {
    const pool = (skill.pool || "").trim().toLowerCase()
    const sigSpecies = signatureBySkillId.get(skill.id) || []
    const sigIds = new Set(sigSpecies.map((s) => s.id))

    if (pool === "generic") {
      const learners: YakkaSkillLearnerRef[] = [
        ...sigSpecies.map((sp) => toRef(sp, true)),
        ...sortedSpecies.filter((sp) => !sigIds.has(sp.id)).map((sp) => toRef(sp, false)),
      ]
      out.set(skill.id, {
        scope: "generic",
        totalCount: learners.length,
        learners,
      })
      continue
    }

    if (pool === "type") {
      const typeMatches = speciesByType.get((skill.type || "").trim().toLowerCase()) || []
      const learners: YakkaSkillLearnerRef[] = [
        ...sigSpecies.map((sp) => toRef(sp, true)),
        ...typeMatches.filter((sp) => !sigIds.has(sp.id)).map((sp) => toRef(sp, false)),
      ]
      out.set(skill.id, {
        scope: "type",
        totalCount: learners.length,
        learners,
      })
      continue
    }

    const exclusiveMatches = exclusiveBySkillId.get(skill.id) || []
    const seen = new Set<string>()
    const learners: YakkaSkillLearnerRef[] = []

    for (const sp of sigSpecies) {
      if (seen.has(sp.id)) continue
      seen.add(sp.id)
      learners.push(toRef(sp, true))
    }
    for (const sp of exclusiveMatches) {
      if (seen.has(sp.id)) continue
      seen.add(sp.id)
      learners.push(toRef(sp, false))
    }

    if (learners.length === 0 && (skill.dexId || "").trim().toUpperCase().startsWith("#V")) {
      out.set(skill.id, {
        scope: "variant",
        totalCount: sortedSpecies.length,
        learners: sortedSpecies.map((sp) => toRef(sp, false)),
      })
      continue
    }

    out.set(skill.id, {
      scope: "species",
      totalCount: learners.length,
      learners,
    })
  }

  return out
}
