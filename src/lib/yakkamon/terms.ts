// ============================================================================
// src/lib/yakkamon/terms.ts
// Vocabulario cerrado bilingüe (ES / EN) compartido entre SSG y cliente
// ============================================================================

export type YakkaLang = "es" | "en"

interface BilingualTerm {
  es: string
  en: string
}

const ELEMENT_TERMS: Record<string, BilingualTerm> = {
  normal: { es: "Normal", en: "Normal" },
  fire: { es: "Fuego", en: "Fire" },
  water: { es: "Agua", en: "Water" },
  grass: { es: "Planta", en: "Grass" },
  rock: { es: "Roca", en: "Rock" },
  ice: { es: "Hielo", en: "Ice" },
  wind: { es: "Viento", en: "Wind" },
  flying: { es: "Viento", en: "Wind" },
  electric: { es: "Eléctrico", en: "Electric" },
  bug: { es: "Bicho", en: "Bug" },
  dark: { es: "Siniestro", en: "Dark" },
  psychic: { es: "Psíquico", en: "Psychic" },
  spirit: { es: "Espíritu", en: "Spirit" },
  dragon: { es: "Dragón", en: "Dragon" },
}

const ROLE_TERMS: Record<string, BilingualTerm> = {
  fighter: { es: "Luchador", en: "Fighter" },
  farmer: { es: "Granjero", en: "Farmer" },
  hybrid: { es: "Híbrido", en: "Hybrid" },
}

const BUILD_TERMS: Record<string, BilingualTerm> = {
  balanced: { es: "Equilibrado", en: "Balanced" },
  swift: { es: "Veloz", en: "Swift" },
  "glass cannon": { es: "Cañón de cristal", en: "Glass Cannon" },
  glasscannon: { es: "Cañón de cristal", en: "Glass Cannon" },
  tank: { es: "Tanque", en: "Tank" },
  support: { es: "Apoyo", en: "Support" },
  bruiser: { es: "Pegador", en: "Bruiser" },
}

const RARITY_TERMS: Record<string, BilingualTerm> = {
  common: { es: "Común", en: "Common" },
  uncommon: { es: "Poco común", en: "Uncommon" },
  rare: { es: "Raro", en: "Rare" },
  epic: { es: "Épico", en: "Epic" },
  legendary: { es: "Legendario", en: "Legendary" },
  exotic: { es: "Exótico", en: "Exotic" },
  guaranteed: { es: "Auto", en: "Guaranteed" },
  "bad egg": { es: "Bad Egg", en: "Bad Egg" },
}

const STATUS_TERMS: Record<string, BilingualTerm> = {
  revealed: { es: "Revelado", en: "Revealed" },
  unrevealed: { es: "Sin revelar", en: "Unrevealed" },
  voided: { es: "Anulado", en: "Voided" },
}

const ORIGIN_TERMS: Record<string, BilingualTerm> = {
  "free mint": { es: "Free Mint", en: "Free Mint" },
  airdrop: { es: "Airdrop", en: "Airdrop" },
  leaderboard: { es: "Leaderboard", en: "Leaderboard" },
  event: { es: "Evento", en: "Event" },
}

const SKILL_CLASS_TERMS: Record<string, BilingualTerm> = {
  aoe: { es: "Área", en: "AoE" },
  buff: { es: "Mejora", en: "Buff" },
  attack: { es: "Ataque", en: "Attack" },
  debuff: { es: "Debuff", en: "Debuff" },
  reposition: { es: "Posición", en: "Reposition" },
  other: { es: "Otro", en: "Other" },
}

const SKILL_RANGE_TERMS: Record<string, BilingualTerm> = {
  melee: { es: "Cuerpo a cuerpo", en: "Melee" },
  ranged: { es: "A distancia", en: "Ranged" },
  magic: { es: "Mágico", en: "Magic" },
}

const SKILL_AIM_TERMS: Record<string, BilingualTerm> = {
  enemy: { es: "Enemigo", en: "Enemy" },
  ally: { es: "Aliado", en: "Ally" },
  any: { es: "Cualquiera", en: "Any" },
}

const SKILL_CONDITION_TERMS: Record<string, BilingualTerm> = {
  "above 75% stamina": { es: "Más del 75% de energía", en: "Above 75% stamina" },
  "after resting": { es: "Después de descansar", en: "After resting" },
  "after socialising": { es: "Después de socializar", en: "After socialising" },
  "alone at a job site": { es: "A solas en un lugar de trabajo", en: "Alone at a job site" },
  daytime: { es: "De día", en: "Daytime" },
  "every 10 minutes": { es: "Cada 10 minutos", en: "Every 10 minutes" },
  farming: { es: "Cultivando", en: "Farming" },
  "farming chargrass": { es: "Cultivando hierba ígnea", en: "Farming Chargrass" },
  "farming fire fruits": { es: "Cultivo de frutas de fuego", en: "Farming Fire Fruits" },
  "farming grass": { es: "Cultivo de hierba", en: "Farming Grass" },
  "farming psycrops": { es: "Cultivo de psicultivos", en: "Farming Psycrops" },
  "farming rock fruit": { es: "Cultivo de fruta de roca", en: "Farming Rock Fruit" },
  gathering: { es: "Recolectando", en: "Gathering" },
  "gathering berries": { es: "Recolección de bayas", en: "Gathering Berries" },
  "gathering clay": { es: "Recolectar arcilla", en: "Gathering Clay" },
  "gathering stone": { es: "Recolectar piedra", en: "Gathering Stone" },
  "gathering water": { es: "Recolección de agua", en: "Gathering Water" },
  "gathering wood": { es: "Recolección de madera", en: "Gathering Wood" },
  idling: { es: "Ocioso", en: "Idling" },
  irrigating: { es: "Regando", en: "Irrigating" },
  "irrigating or gathering water": {
    es: "Regar o recolectar agua",
    en: "Irrigating or Gathering Water",
  },
  "night-time": { es: "De noche", en: "Night-time" },
  "once per completed rest": {
    es: "Una vez por cada descanso completado",
    en: "Once per completed rest",
  },
  "only one on this kind of job": {
    es: "Solo uno en este tipo de tarea",
    en: "Only one on this kind of job",
  },
  resting: { es: "Descansando", en: "Resting" },
  "sharing a job site": { es: "Compartir lugar de trabajo", en: "Sharing a job site" },
  training: { es: "Entrenando", en: "Training" },
  working: { es: "Trabajando", en: "Working" },
}

const BASIC_ATTACK_TERMS: Record<string, BilingualTerm> = {
  tackle: { es: "Placaje", en: "Tackle" },
  ember: { es: "Ascuas", en: "Ember" },
  "water jet": { es: "Chorro de Agua", en: "Water Jet" },
  "razor leaf": { es: "Hoja Afilada", en: "Razor Leaf" },
  gust: { es: "Ráfaga", en: "Gust" },
  spark: { es: "Chispa", en: "Spark" },
  sting: { es: "Aguijón", en: "Sting" },
}

function lookupTerm(
  table: Record<string, BilingualTerm>,
  raw: string | null | undefined,
  lang: YakkaLang,
): string {
  const clean = (raw || "").trim()
  if (!clean) return ""
  const entry = table[clean.toLowerCase()]
  return entry ? entry[lang] : clean
}

/** Traduce un tipo elemental del juego ("fire" → "Fuego" / "Fire"). */
export function localizeElementType(raw: string | null | undefined, lang: YakkaLang): string {
  return lookupTerm(ELEMENT_TERMS, raw, lang)
}

/** Traduce un rol de Yakkamon ("Fighter" → "Luchador"). */
export function localizeRole(raw: string | null | undefined, lang: YakkaLang): string {
  return lookupTerm(ROLE_TERMS, raw, lang)
}

/** Traduce el arquetipo / build ("Balanced" → "Equilibrado"). */
export function localizeBuild(raw: string | null | undefined, lang: YakkaLang): string {
  return lookupTerm(BUILD_TERMS, raw, lang)
}

/** Traduce la rareza ("Rare" → "Raro"). */
export function localizeRarity(raw: string | null | undefined, lang: YakkaLang): string {
  return lookupTerm(RARITY_TERMS, raw, lang)
}

/** Traduce el estado NFT ("Revealed" → "Revelado"). */
export function localizeStatus(raw: string | null | undefined, lang: YakkaLang): string {
  return lookupTerm(STATUS_TERMS, raw, lang)
}

/** Traduce el origen Genesis ("Event" → "Evento"). */
export function localizeOrigin(raw: string | null | undefined, lang: YakkaLang): string {
  return lookupTerm(ORIGIN_TERMS, raw, lang)
}

/** Traduce una clase técnica de habilidad ("aoe" → "Área"). */
export function localizeSkillClass(raw: string | null | undefined, lang: YakkaLang): string {
  return lookupTerm(SKILL_CLASS_TERMS, raw, lang)
}

/** Traduce el alcance de una habilidad ("melee" → "Cuerpo a cuerpo"). */
export function localizeSkillRange(raw: string | null | undefined, lang: YakkaLang): string {
  return lookupTerm(SKILL_RANGE_TERMS, raw, lang)
}

/** Traduce el objetivo directo de una habilidad ("enemy" → "Enemigo"). */
export function localizeSkillAim(raw: string | null | undefined, lang: YakkaLang): string {
  return lookupTerm(SKILL_AIM_TERMS, raw, lang)
}

/** Traduce una condición de trabajo de una habilidad ("Night-time" → "De noche"). */
export function localizeSkillCondition(raw: string | null | undefined, lang: YakkaLang): string {
  return lookupTerm(SKILL_CONDITION_TERMS, raw, lang)
}

/** Traduce el nombre de un ataque básico ("Ember" → "Brasas"). */
export function localizeBasicAttackName(raw: string | null | undefined, lang: YakkaLang): string {
  return lookupTerm(BASIC_ATTACK_TERMS, raw, lang)
}
