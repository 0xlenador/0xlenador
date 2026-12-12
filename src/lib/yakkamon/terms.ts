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
  grass: { es: "Hierba", en: "Grass" },
  rock: { es: "Roca", en: "Rock" },
  ice: { es: "Hielo", en: "Ice" },
  wind: { es: "Viento", en: "Wind" },
  flying: { es: "Viento", en: "Wind" },
  electric: { es: "Rayo", en: "Electric" },
  bug: { es: "Bicho", en: "Bug" },
  dark: { es: "Oscuro", en: "Dark" },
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
  "glass cannon": { es: "Cañón de Cristal", en: "Glass Cannon" },
  tank: { es: "Tanque", en: "Tank" },
  support: { es: "Soporte", en: "Support" },
  bruiser: { es: "Matón", en: "Bruiser" },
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
  ranged: { es: "Distancia", en: "Ranged" },
  magic: { es: "Mágico", en: "Magic" },
}

const SKILL_AIM_TERMS: Record<string, BilingualTerm> = {
  enemy: { es: "Enemigo", en: "Enemy" },
  ally: { es: "Aliado", en: "Ally" },
  any: { es: "Cualquiera", en: "Any" },
}

const SKILL_CONDITION_TERMS: Record<string, BilingualTerm> = {
  gathering: { es: "Recolectando", en: "Gathering" },
  "stone mining": { es: "Minando piedra", en: "Stone Mining" },
  "clay gathering": { es: "Recogiendo arcilla", en: "Clay Gathering" },
  "night-time": { es: "De noche", en: "Night-time" },
  working: { es: "Trabajando", en: "Working" },
  "gathering wood": { es: "Talando madera", en: "Gathering Wood" },
  daytime: { es: "De día", en: "Daytime" },
  irrigating: { es: "Regando", en: "Irrigating" },
  "gathering water": { es: "Recogiendo agua", en: "Gathering Water" },
  farming: { es: "Cultivando", en: "Farming" },
  "farming grass": { es: "Cultivando hierba", en: "Farming Grass" },
  sleeping: { es: "Durmiendo", en: "Sleeping" },
  "gathering berries": { es: "Recogiendo bayas", en: "Gathering Berries" },
  "farming fire fruits": { es: "Cultivando frutos ígneos", en: "Farming Fire Fruits" },
  idling: { es: "En espera", en: "Idling" },
  resting: { es: "Descansando", en: "Resting" },
  "making chargrass": { es: "Haciendo hierba ígnea", en: "Making Chargrass" },
  "farming rock fruit": { es: "Cultivando fruto pétreo", en: "Farming Rock Fruit" },
  "farming psycrops": { es: "Cultivando psicocultivos", en: "Farming Psycrops" },
  training: { es: "Entrenando", en: "Training" },
}

const BASIC_ATTACK_TERMS: Record<string, BilingualTerm> = {
  tackle: { es: "Placaje", en: "Tackle" },
  ember: { es: "Brasas", en: "Ember" },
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
