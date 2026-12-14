// ============================================================================
// src/lib/yakkamon/mechanics.ts
// Constantes y reglas verificadas del motor oficial de Yakkamon (datos reales)
// ============================================================================

export const STAMINA_PER_CHUNK = 25
export const FARM_MAX_LEVEL = 10
export const FIGHTER_MAX_LEVEL = 60

export interface StaminaBreakdown {
  total: number
  chunks: number
  remainder: number
  remainderPct: number
}

export interface TypeChartEntry {
  resists: string[]
  strongAgainst: string[]
}

export interface TypeMatchupSummary {
  strongVs: string[]
  resists: string[]
  weakTo: string[]
  basicAttack: { name: string; power: number; element: string }
}

export interface FarmPerkItem {
  id: "jobHaul" | "jobCook" | "jobRegen" | "jobDig" | "nodeRock" | "nodeWater" | "perkSpeedLv5"
  unlockLv: number
  unlocked: boolean
}

export interface ArchetypeWeights {
  hp: number
  atk: number
  def: number
  spd: number
}

export const ARCHETYPE_MAP: Record<string, ArchetypeWeights> = {
  balanced: { hp: 0.5, atk: 0.5, def: 0.5, spd: 0.5 },
  bruiser: { hp: 0.6, atk: 0.7, def: 0.45, spd: 0.4 },
  tank: { hp: 0.75, atk: 0.35, def: 0.75, spd: 0.35 },
  swift: { hp: 0.35, atk: 0.75, def: 0.35, spd: 0.85 },
  glasscannon: { hp: 0.35, atk: 0.85, def: 0.3, spd: 0.7 },
  support: { hp: 0.5, atk: 0.3, def: 0.4, spd: 0.6 },
}

export function getArchetypeWeights(
  archetypeId: string | null | undefined,
): ArchetypeWeights | null {
  if (!archetypeId) return null
  const key = archetypeId.replace(/\s+/g, "").toLowerCase()
  return ARCHETYPE_MAP[key] || null
}

export const GROWTH_TIERS: Array<{ key: string; min: number; max: number }> = [
  { key: "F", min: 0.35, max: 0.44 },
  { key: "E", min: 0.45, max: 0.54 },
  { key: "D", min: 0.55, max: 0.64 },
  { key: "C", min: 0.65, max: 0.74 },
  { key: "B", min: 0.75, max: 0.84 },
  { key: "A", min: 0.85, max: 0.94 },
  { key: "S", min: 0.95, max: 1.0 },
]

const TYPE_CHART: Record<string, TypeChartEntry> = {
  dragon: {
    resists: ["ice", "psychic", "rock", "wind", "fire"],
    strongAgainst: ["fire", "dark", "wind"],
  },
  water: { resists: ["fire", "bug", "normal"], strongAgainst: ["fire", "rock", "psychic"] },
  grass: {
    resists: ["rock", "wind", "water"],
    strongAgainst: ["spirit", "water", "dragon", "rock"],
  },
  fire: { resists: ["wind", "spirit", "grass"], strongAgainst: ["grass", "rock", "ice"] },
  rock: { resists: ["bug", "electric"], strongAgainst: ["fire", "ice", "electric"] },
  wind: { resists: ["psychic", "bug", "ice"], strongAgainst: ["rock", "bug"] },
  electric: { resists: ["water", "wind", "dragon"], strongAgainst: ["dark", "wind", "water"] },
  dark: {
    resists: ["grass", "spirit", "psychic"],
    strongAgainst: ["psychic", "electric", "spirit"],
  },
  psychic: { resists: ["spirit", "fire", "rock"], strongAgainst: ["bug", "spirit"] },
  spirit: { resists: ["normal", "ice", "dragon"], strongAgainst: ["normal", "grass", "ice"] },
  normal: { resists: ["water", "dragon", "grass"], strongAgainst: ["dragon", "dark"] },
  ice: { resists: ["bug", "water", "electric"], strongAgainst: ["bug", "water", "normal"] },
  bug: { resists: ["electric", "grass", "dark"], strongAgainst: ["electric", "grass"] },
}

const HUNTS_BY_TYPE: Record<string, string[]> = {
  normal: ["normal", "grass", "water"],
  grass: ["grass", "normal", "bug"],
  water: ["water", "normal", "grass"],
  fire: ["fire", "normal", "rock"],
  rock: ["rock", "fire", "normal"],
  wind: ["wind", "normal", "bug"],
  electric: ["electric", "normal", "water"],
  bug: ["bug", "grass", "normal"],
  ice: ["ice", "water", "normal"],
  dark: ["dark", "psychic", "normal"],
  psychic: ["psychic", "dark", "spirit"],
  spirit: ["spirit", "psychic", "dark"],
  dragon: ["dragon", "fire", "wind"],
}

const BASIC_ATTACK_MAP: Record<string, { name: string; power: number; element: string }> = {
  normal: { name: "Tackle", power: 36, element: "normal" },
  fire: { name: "Ember", power: 36, element: "fire" },
  water: { name: "Water Jet", power: 24, element: "water" },
  grass: { name: "Razor Leaf", power: 36, element: "grass" },
  flying: { name: "Gust", power: 36, element: "wind" },
  electric: { name: "Spark", power: 26, element: "electric" },
  bug: { name: "Sting", power: 36, element: "bug" },
}

const BASIC_ELEMENT_BY_TYPE: Record<string, string> = {
  normal: "normal",
  grass: "grass",
  water: "water",
  fire: "fire",
  rock: "normal",
  wind: "flying",
  electric: "electric",
  bug: "bug",
  ice: "water",
  dark: "normal",
  psychic: "normal",
  spirit: "normal",
  dragon: "fire",
}

const FARM_JOBS_BY_TYPE: Record<
  string,
  Array<{
    id: "jobHaul" | "jobCook" | "jobRegen" | "jobDig" | "nodeRock" | "nodeWater"
    unlockLv: number
  }>
> = {
  normal: [{ id: "jobHaul", unlockLv: 3 }],
  fire: [{ id: "jobCook", unlockLv: 3 }],
  grass: [{ id: "jobRegen", unlockLv: 3 }],
  rock: [
    { id: "nodeRock", unlockLv: 1 },
    { id: "jobDig", unlockLv: 3 },
  ],
  bug: [{ id: "jobDig", unlockLv: 3 }],
  water: [{ id: "nodeWater", unlockLv: 1 }],
}

export function getStaminaBreakdown(rawStamina: number): StaminaBreakdown {
  const total = Math.max(0, Math.floor(rawStamina))
  const chunks = Math.floor(total / STAMINA_PER_CHUNK)
  const remainder = total % STAMINA_PER_CHUNK
  const remainderPct = Math.round((remainder / STAMINA_PER_CHUNK) * 100)
  return { total, chunks, remainder, remainderPct }
}

export function getCombatMilestonePct(lv: number): number {
  let pct = 0
  if (lv >= 10) pct += 10
  if (lv >= 20) pct += 10
  return pct
}

/** Fórmula oficial `f3e(speed)` del motor de combate: cap 3 atk/s con smoothing 200 */
export function calcActionsPerSec(speed: number): number {
  const spd = Math.max(0, speed)
  return 3 - 2 * Math.exp(-spd / 200)
}

export function getTypeMatchups(rawType: string | null): TypeMatchupSummary | null {
  if (!rawType) return null
  const t = rawType.trim().toLowerCase()
  const entry = TYPE_CHART[t]
  if (!entry) return null

  const weakTo = Object.keys(TYPE_CHART).filter((other) =>
    TYPE_CHART[other].strongAgainst.includes(t),
  )
  const basicSlot = BASIC_ELEMENT_BY_TYPE[t] || "normal"
  const basicAttack = BASIC_ATTACK_MAP[basicSlot] || BASIC_ATTACK_MAP.normal

  return {
    strongVs: entry.strongAgainst,
    resists: entry.resists,
    weakTo,
    basicAttack,
  }
}

export function getMonsterHunts(rawType: string | null): string[] {
  if (!rawType) return []
  return HUNTS_BY_TYPE[rawType.trim().toLowerCase()] || []
}

export function getFarmPerks(rawType: string | null, farmLevel: number): FarmPerkItem[] {
  const lv = Math.max(1, farmLevel)
  const typeKey = rawType?.trim().toLowerCase() || ""
  const specific = FARM_JOBS_BY_TYPE[typeKey] || []

  const items: FarmPerkItem[] = specific.map((item) => ({
    id: item.id,
    unlockLv: item.unlockLv,
    unlocked: lv >= item.unlockLv,
  }))

  items.push({
    id: "perkSpeedLv5",
    unlockLv: 5,
    unlocked: lv >= 5,
  })

  return items
}
