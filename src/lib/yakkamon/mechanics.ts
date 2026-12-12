// ============================================================================
// src/lib/yakkamon/mechanics.ts
// Fórmulas verificadas del motor oficial de Yakkamon (combate, stamina y granja)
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

export interface StaminaPrediction {
  stamina: number
  min: number
  max: number
  calibrated: boolean
}

export interface FighterStatsSnapshot {
  hp: number
  atk: number
  def: number
  spd: number
}

export interface FighterStatsPrediction extends FighterStatsSnapshot {
  level: number
  milestoneBonusPct: number
  reachLv60: FighterStatsSnapshot
  ceiling: FighterStatsSnapshot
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

interface SpeciesBase {
  rarity: string
  hp: number
  atk: number
  def: number
  spd: number
}

interface ArchetypeWeights {
  hp: number
  atk: number
  def: number
  spd: number
}

const SPECIES_BASE_MAP: Record<string, SpeciesBase> = {
  pudge: { rarity: "common", hp: 500, atk: 270, def: 160, spd: 90 },
  conkar: { rarity: "common", hp: 417, atk: 160, def: 200, spd: 60 },
  pipclaw: { rarity: "common", hp: 600, atk: 250, def: 220, spd: 80 },
  moogma: { rarity: "common", hp: 650, atk: 200, def: 220, spd: 70 },
  arok: { rarity: "common", hp: 690, atk: 150, def: 300, spd: 50 },
  woogett: { rarity: "exotic", hp: 700, atk: 200, def: 100, spd: 100 },
  melpaw: { rarity: "exotic", hp: 500, atk: 260, def: 220, spd: 80 },
  kidna: { rarity: "exotic", hp: 450, atk: 250, def: 300, spd: 70 },
  slowth: { rarity: "common", hp: 400, atk: 300, def: 220, spd: 50 },
  soggle: { rarity: "exotic", hp: 450, atk: 200, def: 300, spd: 100 },
  fumafox: { rarity: "uncommon", hp: 500, atk: 220, def: 250, spd: 80 },
  pebbler: { rarity: "common", hp: 450, atk: 280, def: 220, spd: 60 },
  aratapata: { rarity: "common", hp: 650, atk: 90, def: 260, spd: 70 },
  calamar: { rarity: "exotic", hp: 500, atk: 300, def: 150, spd: 80 },
  orodoron: { rarity: "uncommon", hp: 500, atk: 270, def: 160, spd: 120 },
  wakamol: { rarity: "uncommon", hp: 650, atk: 100, def: 200, spd: 100 },
  malandrix: { rarity: "rare", hp: 650, atk: 350, def: 200, spd: 100 },
  raigo: { rarity: "legendary", hp: 550, atk: 500, def: 300, spd: 150 },
  salu: { rarity: "legendary", hp: 760, atk: 200, def: 390, spd: 60 },
  catuccino: { rarity: "uncommon", hp: 580, atk: 200, def: 170, spd: 120 },
  aratabota: { rarity: "uncommon", hp: 700, atk: 150, def: 150, spd: 100 },
  bambu: { rarity: "exotic", hp: 450, atk: 270, def: 280, spd: 70 },
  bambore: { rarity: "uncommon", hp: 500, atk: 280, def: 150, spd: 90 },
  chompin: { rarity: "uncommon", hp: 590, atk: 200, def: 180, spd: 110 },
  zapig: { rarity: "exotic", hp: 550, atk: 250, def: 180, spd: 90 },
  mudsnap: { rarity: "exotic", hp: 500, atk: 250, def: 250, spd: 90 },
  lunasaw: { rarity: "rare", hp: 700, atk: 300, def: 280, spd: 160 },
  araknit: { rarity: "exotic", hp: 400, atk: 330, def: 170, spd: 70 },
  kodikub: { rarity: "common", hp: 500, atk: 200, def: 230, spd: 60 },
  brazito: { rarity: "rare", hp: 625, atk: 380, def: 200, spd: 130 },
  treesail: { rarity: "exotic", hp: 540, atk: 380, def: 260, spd: 140 },
  casgator: { rarity: "exotic", hp: 750, atk: 250, def: 200, spd: 60 },
  bugabuzz: { rarity: "exotic", hp: 600, atk: 300, def: 280, spd: 150 },
  follish: { rarity: "common", hp: 520, atk: 400, def: 230, spd: 200 },
  capamori: { rarity: "exotic", hp: 820, atk: 200, def: 180, spd: 120 },
  insomnowl: { rarity: "exotic", hp: 720, atk: 200, def: 280, spd: 90 },
  sassoon: { rarity: "legendary", hp: 720, atk: 250, def: 300, spd: 270 },
  kova: { rarity: "legendary", hp: 720, atk: 280, def: 350, spd: 90 },
  ondi: { rarity: "legendary", hp: 620, atk: 450, def: 280, spd: 110 },
}

const ARCHETYPE_MAP: Record<string, ArchetypeWeights> = {
  balanced: { hp: 0.5, atk: 0.5, def: 0.5, spd: 0.5 },
  bruiser: { hp: 0.6, atk: 0.7, def: 0.45, spd: 0.4 },
  tank: { hp: 0.75, atk: 0.35, def: 0.75, spd: 0.35 },
  swift: { hp: 0.35, atk: 0.75, def: 0.35, spd: 0.85 },
  glasscannon: { hp: 0.35, atk: 0.85, def: 0.3, spd: 0.7 },
  support: { hp: 0.5, atk: 0.3, def: 0.4, spd: 0.6 },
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

const RARITY_RANK: Record<string, number> = {
  common: 0,
  uncommon: 1,
  exotic: 2,
  rare: 3,
  legendary: 4,
}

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

/** Curva oficial `U(base, mappedLevel)` para HP / Stamina */
function evalHpCurve(base: number, mappedLv: number): number {
  const q = 0.5 + (0.35 * (mappedLv - 1)) / 98
  return Math.max(1, Math.round(base * (4 / 7) * (q / (1 - q))))
}

function evalLogStat(k: number, base: number, mappedLv: number): number {
  const z = Math.log((mappedLv + k) / (1 + k)) / Math.log((99 + k) / (1 + k))
  return Math.floor(base * (0.05 + 0.95 * z))
}

function mapLevel(lv: number, maxLv: number): number {
  const clamped = Math.min(maxLv, Math.max(1, Math.round(lv)))
  return 1 + (98 * (clamped - 1)) / (maxLv - 1)
}

function getCombatMilestonePct(lv: number): number {
  let pct = 0
  if (lv >= 10) pct += 10
  if (lv >= 20) pct += 10
  return pct
}

function evalCombatStat(
  kind: "hp" | "atk" | "def" | "spd",
  base: number,
  combatLv: number,
): number {
  const clamped = Math.min(FIGHTER_MAX_LEVEL, Math.max(1, Math.round(combatLv)))
  const mult = 1 + getCombatMilestonePct(clamped) / 100
  const mapped = mapLevel(clamped, FIGHTER_MAX_LEVEL)
  if (kind === "hp") return Math.round(evalHpCurve(base, mapped) * mult)
  const k = kind === "atk" ? 8 : kind === "def" ? 6 : 7
  return Math.round(evalLogStat(k, base, mapped) * mult)
}

function evalSr(baseLv1Hp: number, hpMult: number, farmLevel: number): number {
  const clampedLv = Math.min(FARM_MAX_LEVEL, Math.max(1, Math.round(farmLevel)))
  const baseLv1 = evalHpCurve(baseLv1Hp, 1)
  if (clampedLv <= 1) return baseLv1
  const gain = evalHpCurve(hpMult, mapLevel(clampedLv, FARM_MAX_LEVEL)) - evalHpCurve(hpMult, 1)
  const floorMin = (Math.floor(baseLv1 / STAMINA_PER_CHUNK) + (clampedLv - 1)) * STAMINA_PER_CHUNK
  return Math.max(baseLv1 + gain, floorMin)
}

function resolveTierPercent(species: SpeciesBase, arch: ArchetypeWeights, tierPct: number): number {
  if (species.rarity !== "rare" && species.rarity !== "legendary") return tierPct
  const rounded = Math.round(tierPct * 100) / 100
  let tierIdx = GROWTH_TIERS.findIndex((t) => rounded <= t.max)
  if (tierIdx === -1) tierIdx = GROWTH_TIERS.length - 1
  const tierDef = GROWTH_TIERS[tierIdx]
  const clamped = Math.min(tierDef.max, Math.max(tierDef.min, rounded))
  const score =
    2 * (RARITY_RANK[species.rarity] ?? 0) +
    tierIdx +
    (clamped - tierDef.min) / (tierDef.max - tierDef.min + 0.01)
  const weightedSum =
    species.hp * arch.hp + species.atk * arch.atk + species.def * arch.def + species.spd * arch.spd
  return Math.round(((278.7 * 1.1 ** score) / weightedSum) * 1000) / 1000
}

/**
 * Invierte `evalCombatStat` para hallar el rango `[lo, hi]` de base individual que produce el stat real observado,
 * y elige dentro de ese intervalo el valor más cercano al prior teórico de Especie + Build + Tier.
 */
function solveCombatBase(
  kind: "hp" | "atk" | "def" | "spd",
  observedVal: number,
  currentLv: number,
  priorBase: number,
): number {
  const target = Math.max(1, Math.round(observedVal))
  const maxSearch = Math.max(5000, target * 60)

  // Buscar cota inferior (primer punto >= target) y superior (último punto <= target)
  let lo = 1
  let hi = maxSearch
  for (let i = 0; i < 45; i++) {
    const mid = (lo + hi) / 2
    if (evalCombatStat(kind, mid, currentLv) < target) lo = mid
    else hi = mid
  }
  const minBase = hi

  lo = minBase
  hi = maxSearch
  for (let i = 0; i < 45; i++) {
    const mid = (lo + hi) / 2
    if (evalCombatStat(kind, mid, currentLv) <= target) lo = mid
    else hi = mid
  }
  const maxBase = lo

  if (priorBase >= minBase && priorBase <= maxBase) return priorBase
  if (priorBase < minBase) return minBase
  return maxBase
}

/**
 * Encuentra el `%` entero del Growth Tier compartido por los 4 stats de combate (`HP`, `ATK`, `DEF`, `SPD`).
 * Al calibrar `HP` + stats juntos, `SPD`/`ATK`/`DEF` desde `Nv. 1` dejan de depender de enteros pequeños aislados.
 */
function solveSharedCombatTierPct(
  sp: SpeciesBase,
  arch: ArchetypeWeights,
  tierDef: { key: string; min: number; max: number },
  combatLv: number,
  stats: FighterStatsSnapshot,
): number {
  const minPct = Math.round(tierDef.min * 100)
  const maxPct = Math.round(tierDef.max * 100)
  let bestErr = Infinity
  let candidates: number[] = []

  for (let pct = minPct; pct <= maxPct; pct++) {
    const effTp = resolveTierPercent(sp, arch, pct / 100)
    const err =
      Math.abs(evalCombatStat("hp", sp.hp * arch.hp * effTp, combatLv) - stats.hp) * 4 +
      Math.abs(evalCombatStat("atk", sp.atk * arch.atk * effTp, combatLv) - stats.atk) +
      Math.abs(evalCombatStat("def", sp.def * arch.def * effTp, combatLv) - stats.def) +
      Math.abs(evalCombatStat("spd", sp.spd * arch.spd * effTp, combatLv) - stats.spd)
    if (err < bestErr) {
      bestErr = err
      candidates = [pct]
    } else if (err === bestErr) {
      candidates.push(pct)
    }
  }

  if (bestErr > 8 || candidates.length === 0) {
    return (tierDef.min + tierDef.max) / 2
  }
  const avgPct = candidates.reduce((a, b) => a + b, 0) / candidates.length
  return Math.round(avgPct) / 100
}

/**
 * Calcula HP, Attack, Defence y Speed reales de un Yakkamon en cualquier Nivel de Combate `1..60`,
 * calibrando cada stat con el `%` compartido del Tier del NFT + hitos Nv.10/Nv.20.
 */
export function predictFighterStats(params: {
  speciesName: string | null
  buildName: string | null
  growthTier: string | null
  currentCombatLevel: number
  currentStats: FighterStatsSnapshot
  targetLevel: number
}): FighterStatsPrediction {
  const curLv = Math.min(FIGHTER_MAX_LEVEL, Math.max(1, Math.round(params.currentCombatLevel)))
  const targetLv = Math.min(FIGHTER_MAX_LEVEL, Math.max(1, Math.round(params.targetLevel)))

  const sp = SPECIES_BASE_MAP[(params.speciesName || "").trim().toLowerCase()]
  const archKey = (params.buildName || "balanced").replace(/\s+/g, "").toLowerCase()
  const arch = ARCHETYPE_MAP[archKey] || ARCHETYPE_MAP.balanced
  const tierKey = (params.growthTier || "B").trim().toUpperCase()
  const tierDef = GROWTH_TIERS.find((t) => t.key === tierKey) || GROWTH_TIERS[4]
  const calibratedTp = sp
    ? solveSharedCombatTierPct(sp, arch, tierDef, curLv, params.currentStats)
    : (tierDef.min + tierDef.max) / 2
  const effTp = sp ? resolveTierPercent(sp, arch, calibratedTp) : calibratedTp
  const maxTp = sp ? resolveTierPercent(sp, arch, 1.0) : 1.0

  const priorHp = sp ? sp.hp * arch.hp * effTp : params.currentStats.hp * 1.5
  const priorAtk = sp ? sp.atk * arch.atk * effTp : params.currentStats.atk * 10
  const priorDef = sp ? sp.def * arch.def * effTp : params.currentStats.def * 10
  const priorSpd = sp ? sp.spd * arch.spd * effTp : params.currentStats.spd * 10

  const baseHp = solveCombatBase("hp", params.currentStats.hp, curLv, priorHp)
  const baseAtk = solveCombatBase("atk", params.currentStats.atk, curLv, priorAtk)
  const baseDef = solveCombatBase("def", params.currentStats.def, curLv, priorDef)
  const baseSpd = solveCombatBase("spd", params.currentStats.spd, curLv, priorSpd)

  const reachLv60: FighterStatsSnapshot = {
    hp: evalCombatStat("hp", baseHp, FIGHTER_MAX_LEVEL),
    atk: evalCombatStat("atk", baseAtk, FIGHTER_MAX_LEVEL),
    def: evalCombatStat("def", baseDef, FIGHTER_MAX_LEVEL),
    spd: evalCombatStat("spd", baseSpd, FIGHTER_MAX_LEVEL),
  }

  const ceiling: FighterStatsSnapshot = {
    hp: Math.max(
      Math.round(reachLv60.hp * 1.15),
      sp ? evalCombatStat("hp", sp.hp * arch.hp * maxTp * 1.25, FIGHTER_MAX_LEVEL) : reachLv60.hp,
    ),
    atk: Math.max(
      Math.round(reachLv60.atk * 1.15),
      sp
        ? evalCombatStat("atk", sp.atk * arch.atk * maxTp * 1.25, FIGHTER_MAX_LEVEL)
        : reachLv60.atk,
    ),
    def: Math.max(
      Math.round(reachLv60.def * 1.15),
      sp
        ? evalCombatStat("def", sp.def * arch.def * maxTp * 1.25, FIGHTER_MAX_LEVEL)
        : reachLv60.def,
    ),
    spd: Math.max(
      Math.round(reachLv60.spd * 1.15),
      sp
        ? evalCombatStat("spd", sp.spd * arch.spd * maxTp * 1.25, FIGHTER_MAX_LEVEL)
        : reachLv60.spd,
    ),
  }

  if (targetLv === curLv) {
    return {
      level: targetLv,
      milestoneBonusPct: getCombatMilestonePct(targetLv),
      hp: params.currentStats.hp,
      atk: params.currentStats.atk,
      def: params.currentStats.def,
      spd: params.currentStats.spd,
      reachLv60,
      ceiling,
    }
  }

  return {
    level: targetLv,
    milestoneBonusPct: getCombatMilestonePct(targetLv),
    hp: evalCombatStat("hp", baseHp, targetLv),
    atk: evalCombatStat("atk", baseAtk, targetLv),
    def: evalCombatStat("def", baseDef, targetLv),
    spd: evalCombatStat("spd", baseSpd, targetLv),
    reachLv60,
    ceiling,
  }
}

/**
 * Predice la Stamina de granja del Yakkamon en cualquier nivel `1..10`.
 */
export function predictFarmerStamina(params: {
  speciesName: string | null
  buildName: string | null
  growthTier: string | null
  currentFarmLevel: number
  currentStamina: number
  targetLevel: number
}): StaminaPrediction {
  const targetLv = Math.min(FARM_MAX_LEVEL, Math.max(1, Math.round(params.targetLevel)))
  const baseLv = Math.min(FARM_MAX_LEVEL, Math.max(1, Math.round(params.currentFarmLevel)))
  const curStamina = Math.max(1, Math.round(params.currentStamina))

  if (targetLv === baseLv) {
    return {
      stamina: curStamina,
      min: curStamina,
      max: curStamina,
      calibrated: baseLv >= 2,
    }
  }

  const sp = SPECIES_BASE_MAP[(params.speciesName || "").trim().toLowerCase()]
  const archKey = (params.buildName || "balanced").replace(/\s+/g, "").toLowerCase()
  const arch = ARCHETYPE_MAP[archKey] || ARCHETYPE_MAP.balanced
  const tierKey = (params.growthTier || "B").trim().toUpperCase()
  const tierDef = GROWTH_TIERS.find((t) => t.key === tierKey) || GROWTH_TIERS[4]

  const hpNorm = sp ? Math.max(1, 0.5 / arch.hp) : 1
  const lv1BaseHp = sp ? sp.hp * arch.hp * 0.7 * hpNorm : curStamina / (4 / 7)

  if (baseLv >= 2) {
    if (sp) {
      const minPct = Math.round(tierDef.min * 100)
      const maxPct = Math.round(tierDef.max * 100)
      let bestErr = Infinity
      let bestMults: number[] = []
      for (let pct = minPct; pct <= maxPct; pct++) {
        const effTp = resolveTierPercent(sp, arch, pct / 100)
        const hpMult = sp.hp * arch.hp * effTp * hpNorm
        const err = Math.abs(evalSr(lv1BaseHp, hpMult, baseLv) - curStamina)
        if (err < bestErr) {
          bestErr = err
          bestMults = [hpMult]
        } else if (err === bestErr) {
          bestMults.push(hpMult)
        }
      }
      if (bestErr <= 1 && bestMults.length > 0) {
        const avgMult = bestMults.reduce((a, b) => a + b, 0) / bestMults.length
        const predicted = evalSr(lv1BaseHp, avgMult, targetLv)
        return {
          stamina: predicted,
          min: predicted,
          max: predicted,
          calibrated: true,
        }
      }
    }

    let lo = 1
    let hi = Math.max(10000, curStamina * 12)
    for (let iter = 0; iter < 50; iter++) {
      const mid = (lo + hi) / 2
      if (evalSr(lv1BaseHp, mid, baseLv) < curStamina) lo = mid
      else hi = mid
    }
    const solvedHpMult = (lo + hi) / 2
    const predicted = evalSr(lv1BaseHp, solvedHpMult, targetLv)
    return {
      stamina: predicted,
      min: predicted,
      max: predicted,
      calibrated: true,
    }
  }

  const expectedLv1 = evalSr(lv1BaseHp, 0, 1)
  const anchorRatio = expectedLv1 > 0 ? curStamina / expectedLv1 : 1
  const calibratedLv1Hp = lv1BaseHp * anchorRatio

  const calcAtTierPct = (tp: number): number => {
    const effTp = sp ? resolveTierPercent(sp, arch, tp) : tp
    const hpMult = sp
      ? sp.hp * arch.hp * effTp * hpNorm * anchorRatio
      : calibratedLv1Hp * (effTp / 0.7)
    return evalSr(calibratedLv1Hp, hpMult, targetLv)
  }

  const min = calcAtTierPct(tierDef.min)
  const max = calcAtTierPct(tierDef.max)
  const mid = calcAtTierPct((tierDef.min + tierDef.max) / 2)

  return {
    stamina: mid,
    min: Math.min(min, max),
    max: Math.max(min, max),
    calibrated: false,
  }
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

export interface TheoreticalSpeciesProjection {
  combatLevel: number
  farmLevel: number
  milestoneBonusPct: number
  tierKey: string
  tierPctRange: [number, number]
  hp: number
  atk: number
  def: number
  spd: number
  atkPerSec: number
  farmStamina: number
  farmStaminaRange: [number, number]
  farmChunks: number
}

/**
 * Proyecta stats teóricos de combate (`1..60`) y stamina de granja (`1..10`)
 * directamente desde los stats base de una especie, arquetipo y Growth Tier oficial.
 */
export function projectSpeciesTheoreticalStats(params: {
  speciesId: string
  archetypeId?: string | null
  tierKey?: string | null
  tierPct?: number | null
  combatLevel?: number
  farmLevel?: number
  baseOverride?: { hp: number; atk: number; def: number; spd: number; rarity: string }
}): TheoreticalSpeciesProjection | null {
  const slug = (params.speciesId || "").trim().toLowerCase()
  const sp = SPECIES_BASE_MAP[slug] || params.baseOverride
  if (!sp) return null

  const archKey = (params.archetypeId || "balanced").replace(/\s+/g, "").toLowerCase()
  const arch = ARCHETYPE_MAP[archKey] || ARCHETYPE_MAP.balanced
  const tierKey = (params.tierKey || "B").trim().toUpperCase()
  const tierDef = GROWTH_TIERS.find((t) => t.key === tierKey) || GROWTH_TIERS[4]
  const rawPct =
    params.tierPct !== undefined && params.tierPct !== null
      ? params.tierPct
      : (tierDef.min + tierDef.max) / 2

  const effTp = resolveTierPercent(sp, arch, rawPct)
  const combatLevel = Math.min(
    FIGHTER_MAX_LEVEL,
    Math.max(1, Math.round(params.combatLevel ?? FIGHTER_MAX_LEVEL)),
  )
  const farmLevel = Math.min(
    FARM_MAX_LEVEL,
    Math.max(1, Math.round(params.farmLevel ?? FARM_MAX_LEVEL)),
  )

  const hp = evalCombatStat("hp", sp.hp * arch.hp * effTp, combatLevel)
  const atk = evalCombatStat("atk", sp.atk * arch.atk * effTp, combatLevel)
  const def = evalCombatStat("def", sp.def * arch.def * effTp, combatLevel)
  const spd = evalCombatStat("spd", sp.spd * arch.spd * effTp, combatLevel)

  const hpNorm = sp.rarity === "rare" || sp.rarity === "legendary" ? Math.max(1, 0.5 / arch.hp) : 1
  const lv1BaseHp = sp.hp * arch.hp * 0.7 * hpNorm
  const calcFarmAt = (pct: number): number => {
    const farmEff = resolveTierPercent(sp, arch, pct)
    return evalSr(lv1BaseHp, sp.hp * arch.hp * farmEff * hpNorm, farmLevel)
  }

  const farmMin = calcFarmAt(tierDef.min)
  const farmMax = calcFarmAt(tierDef.max)
  const farmMid = calcFarmAt(rawPct)

  return {
    combatLevel,
    farmLevel,
    milestoneBonusPct: getCombatMilestonePct(combatLevel),
    tierKey: tierDef.key,
    tierPctRange: [Math.round(tierDef.min * 100), Math.round(tierDef.max * 100)],
    hp,
    atk,
    def,
    spd,
    atkPerSec: calcActionsPerSec(spd),
    farmStamina: farmMid,
    farmStaminaRange: [Math.min(farmMin, farmMax), Math.max(farmMin, farmMax)],
    farmChunks: Math.floor(farmMid / STAMINA_PER_CHUNK),
  }
}
