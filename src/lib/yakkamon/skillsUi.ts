// ============================================================================
// src/lib/yakkamon/skillsUi.ts
// Renderizado de tarjetas de Skills fiel al estilo de Yakkamon + 0xLeñador
// ============================================================================

import { createElementPill } from "./elements"
import {
  localizeSkillAim,
  localizeSkillClass,
  localizeSkillCondition,
  localizeSkillRange,
  type YakkaLang,
} from "./terms"

export interface YakkaSkillCatalogEntry {
  id: string
  dexId: string
  name: string
  description: string
  nameEn?: string
  descriptionEn?: string
  conditionEn?: string
  i18nStale?: boolean
  usage: "battle" | "work"
  type: string
  rarity: string
  pool: string
  classes: string[]
  power?: number | string
  levelBand?: [number, number]
  condition?: string
  range?: string
  aim?: string
  echo?: boolean
  auto?: boolean
  pending?: boolean
}

export interface YakkaSkillTranslationEntry {
  sourceEn?: {
    name?: string
    condition?: string
    description?: string
  }
  name?: string
  condition?: string
  description?: string
  stale?: boolean
}

export interface YakkaSkillTranslationOverlay {
  locale: string
  version?: number
  sourceTotal?: number
  entries: Record<string, YakkaSkillTranslationEntry>
}

export interface SkillSectionI18n {
  lang?: YakkaLang
  levelPrefix: string
  modalPower: string
  modalSignatureTag: string
  modalSkillUnlockedAt: string
  modalSkillActive: string
  modalBandPrefix: string
  modalPendingTag: string
  modalAimPrefix: string
  rarityCommon: string
  rarityUncommon: string
  rarityRare: string
  rarityLegendary: string
  rarityGuaranteed: string
}

/** Fusiona una habilidad base EN con su entrada del overlay respetando la huella sourceEn. */
export function applySkillLocalization(
  skill: YakkaSkillCatalogEntry,
  overlayEntry: YakkaSkillTranslationEntry | undefined,
  lang: YakkaLang,
): YakkaSkillCatalogEntry {
  const baseName = skill.nameEn ?? skill.name
  const baseDesc = skill.descriptionEn ?? skill.description
  const baseCond = skill.conditionEn ?? skill.condition

  if (lang === "en") {
    return {
      ...skill,
      name: baseName,
      description: baseDesc,
      ...(baseCond ? { condition: baseCond } : {}),
      nameEn: baseName,
      descriptionEn: baseDesc,
      ...(baseCond ? { conditionEn: baseCond } : {}),
    }
  }

  const localizedCondDefault = baseCond ? localizeSkillCondition(baseCond, lang) : undefined
  if (!overlayEntry || overlayEntry.stale) {
    return {
      ...skill,
      name: baseName,
      description: baseDesc,
      ...(localizedCondDefault ? { condition: localizedCondDefault } : {}),
      nameEn: baseName,
      descriptionEn: baseDesc,
      ...(baseCond ? { conditionEn: baseCond } : {}),
      i18nStale: Boolean(overlayEntry?.stale),
    }
  }

  const src = overlayEntry.sourceEn
  const nameFresh = !src?.name || src.name === baseName
  const descFresh = !src?.description || src.description === baseDesc
  const condFresh = !baseCond || !src?.condition || src.condition === baseCond

  return {
    ...skill,
    name: nameFresh && overlayEntry.name ? overlayEntry.name : baseName,
    description: descFresh && overlayEntry.description ? overlayEntry.description : baseDesc,
    ...(baseCond
      ? {
          condition:
            condFresh && overlayEntry.condition ? overlayEntry.condition : localizedCondDefault,
        }
      : {}),
    nameEn: baseName,
    descriptionEn: baseDesc,
    ...(baseCond ? { conditionEn: baseCond } : {}),
    i18nStale: !(nameFresh && descFresh && condFresh),
  }
}

/** Aplica localización en bloque al catálogo de habilidades para SSG o cliente. */
export function localizeSkillsList(
  skills: YakkaSkillCatalogEntry[],
  overlay: YakkaSkillTranslationOverlay | null | undefined,
  lang: YakkaLang,
): YakkaSkillCatalogEntry[] {
  const entries = overlay?.entries || {}
  return skills.map((skill) => applySkillLocalization(skill, entries[skill.id], lang))
}

function getSourceDescription(skill: YakkaSkillCatalogEntry): string {
  return skill.descriptionEn || skill.description || ""
}

export type ActionKind = "area" | "hit" | "buff" | "debuff" | "heal" | "stun" | "move"

interface RarityTheme {
  card: string
  pill: string
}

export const RARITY_THEMES: Record<string, RarityTheme> = {
  common: {
    card: "border-white/15 bg-black/35",
    pill: "bg-[#716a61] text-white border border-black/30 shadow-[inset_0_1px_0_rgba(255,255,255,0.22)] [text-shadow:0_1px_1px_rgba(0,0,0,0.65)]",
  },
  uncommon: {
    card: "border-[#46bb48]/75 ring-1 ring-[#46bb48]/35 bg-[#46bb48]/[0.06]",
    pill: "bg-[#389b3b] text-white border border-black/30 shadow-[inset_0_1px_0_rgba(255,255,255,0.22)] [text-shadow:0_1px_1px_rgba(0,0,0,0.65)]",
  },
  rare: {
    card: "border-[#45a9e2]/80 ring-1 ring-[#45a9e2]/45 bg-[#45a9e2]/[0.07] shadow-[0_0_12px_rgba(69,169,226,0.16)]",
    pill: "bg-[#2b8bc4] text-white border border-black/30 shadow-[inset_0_1px_0_rgba(255,255,255,0.22)] [text-shadow:0_1px_1px_rgba(0,0,0,0.65)]",
  },
  legendary: {
    card: "border-[#e2b93b]/90 ring-1 ring-[#e2b93b]/55 bg-[#e2b93b]/[0.08] shadow-[0_0_16px_rgba(226,185,59,0.22)]",
    pill: "bg-[#c9921a] text-white border border-black/30 shadow-[inset_0_1px_0_rgba(255,255,255,0.25)] [text-shadow:0_1px_1px_rgba(0,0,0,0.75)]",
  },
  guaranteed: {
    card: "border-white/15 bg-black/35",
    pill: "bg-[#6b6660] text-white border border-black/30 shadow-[inset_0_1px_0_rgba(255,255,255,0.22)] [text-shadow:0_1px_1px_rgba(0,0,0,0.65)]",
  },
}

const SVG_NS = "http://www.w3.org/2000/svg"

export const ACTION_ICON_SVG: Record<ActionKind, { color: string; inner: string }> = {
  area: {
    color: "#cbd5e1",
    inner:
      '<path d="M13.5 2.5L9 7l-1.5-1.5L12 1l1.5 1.5zM2.5 2.5L7 7 8.5 5.5 4 1 2.5 2.5z" fill="currentColor"/><path d="M2.2 12.2l1.6 1.6L8 9.6l4.2 4.2 1.6-1.6L9.6 8l3-3-1.4-1.4-3.2 3.2-3.2-3.2L3.4 5l3 3-4.2 4.2z" fill="currentColor"/><path d="M2 13.5l2.5-2.5M14 13.5l-2.5-2.5" stroke="#f59e0b" stroke-width="1.5" stroke-linecap="round"/>',
  },
  hit: {
    color: "#cbd5e1",
    inner:
      '<path d="M13.5 2.5l-1.4 3.6-5.2 5.2-1.8-1.8 5.2-5.2L13.5 2.5z" fill="currentColor"/><path d="M4.2 8.6l3.2 3.2-1.1 1.1-1-1-1.9 1.9-1.2-1.2 1.9-1.9-1-1 1.1-1.1z" fill="#f59e0b"/>',
  },
  buff: {
    color: "#38bdf8",
    inner: '<path d="M8 1.6L2.4 7.6h3.4v6.8h4.4V7.6h3.4L8 1.6z" fill="currentColor"/>',
  },
  debuff: {
    color: "#fb7185",
    inner: '<path d="M8 14.4l5.6-6h-3.4V1.6H5.8v6.8H2.4L8 14.4z" fill="currentColor"/>',
  },
  heal: {
    color: "#34d399",
    inner:
      '<path d="M8 13.8S2.2 9.8 2.2 5.7A3.2 3.2 0 0 1 8 3.9a3.2 3.2 0 0 1 5.8 1.8c0 4.1-5.8 8.1-5.8 8.1z" fill="currentColor"/>',
  },
  stun: {
    color: "#fbbf24",
    inner:
      '<polygon points="9.6,1.3 3.4,8.9 7.6,8.9 6.4,14.7 12.6,7.1 8.4,7.1" fill="currentColor"/>',
  },
  move: {
    color: "#c084fc",
    inner:
      '<path d="M13.5 2.5C9.4 2.5 5.4 5.4 4.2 10.6L2.4 13.8l3.2-1.8c5.2-1.2 7.9-5.2 7.9-9.5z" fill="currentColor"/><path d="M4.5 11.5L10.8 5.2" stroke="#141414" stroke-opacity="0.5" stroke-width="1.3" stroke-linecap="round"/>',
  },
}

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className = "",
  text?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag)
  if (className) node.className = className
  if (text !== undefined) node.textContent = text
  return node
}

export function resolveActionKind(
  info: YakkaSkillCatalogEntry | undefined,
  tone: string,
): ActionKind {
  if (!info) return tone === "farm" ? "buff" : "hit"
  if (info.usage === "work") return "buff"
  const classes = info.classes || []
  const desc = getSourceDescription(info).toLowerCase()
  if (classes.includes("aoe") && classes.includes("attack")) return "area"
  if (classes.includes("attack")) return "hit"
  if (desc.includes("heal") || desc.includes("regen") || desc.includes("restore hp")) return "heal"
  if (desc.includes("stun")) return "stun"
  if (classes.includes("reposition")) return "move"
  if (classes.includes("debuff")) return "debuff"
  return "buff"
}

function createActionIcon(kind: ActionKind): SVGSVGElement {
  const def = ACTION_ICON_SVG[kind]
  const svg = document.createElementNS(SVG_NS, "svg")
  svg.setAttribute("viewBox", "0 0 16 16")
  svg.setAttribute("width", "15")
  svg.setAttribute("height", "15")
  svg.setAttribute("aria-hidden", "true")
  svg.style.color = def.color
  svg.style.flexShrink = "0"
  svg.innerHTML = def.inner
  return svg
}

function createStarIcon(): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, "svg")
  svg.setAttribute("viewBox", "0 0 16 16")
  svg.setAttribute("width", "11")
  svg.setAttribute("height", "11")
  svg.setAttribute("aria-hidden", "true")
  svg.style.flexShrink = "0"
  svg.innerHTML =
    '<polygon points="8,1.2 10.1,5.5 14.8,6.2 11.4,9.5 12.2,14.2 8,12 3.8,14.2 4.6,9.5 1.2,6.2 5.9,5.5" fill="#fbbf24"/>'
  return svg
}

export function resolveRarityLabel(rarity: string | undefined, i18n: SkillSectionI18n): string {
  switch ((rarity || "common").trim().toLowerCase()) {
    case "uncommon":
      return i18n.rarityUncommon
    case "rare":
      return i18n.rarityRare
    case "legendary":
      return i18n.rarityLegendary
    case "guaranteed":
      return i18n.rarityGuaranteed
    default:
      return i18n.rarityCommon
  }
}

export function formatSkillPower(power: unknown): string | null {
  if (power === undefined || power === null) return null
  const text = String(power).trim()
  if (!text || text === "0") return null
  return text
}

function createSkillLevelHexagon(level: number): HTMLElement {
  const outer = el("div", "w-7 h-8 shrink-0 flex items-center justify-center p-[2px] bg-black/90")
  outer.style.clipPath = "polygon(50% 0%, 96% 25%, 96% 75%, 50% 100%, 4% 75%, 4% 25%)"

  const inner = el(
    "div",
    "w-full h-full flex items-center justify-center bg-gradient-to-b from-[#fde047] to-[#eab308] text-black font-mono font-black text-[11px] leading-none",
    String(level),
  )
  inner.style.clipPath = "polygon(50% 0%, 96% 25%, 96% 75%, 50% 100%, 4% 75%, 4% 25%)"
  outer.appendChild(inner)
  return outer
}

function createSkillCard(
  skillName: string,
  monsterData: { learnLevels: Map<string, number>; signatureSet: Set<string> },
  skillsMap: Map<string, YakkaSkillCatalogEntry> | null,
  i18n: SkillSectionI18n,
  tone: "combat" | "farm" | "learn",
  activeCombatLv: number,
  activeFarmLv: number,
): HTMLElement {
  const key = skillName.trim().toLowerCase()
  const info = skillsMap?.get(key)
  const unlockLevel = monsterData.learnLevels.get(key)
  const isSignature = monsterData.signatureSet.has(key)
  const compareLv = info?.usage === "work" ? activeFarmLv : activeCombatLv
  const unlockedAtSimLv = Boolean(unlockLevel && compareLv >= unlockLevel)
  const isLearnedOrUnlocked = tone === "combat" || tone === "farm" || unlockedAtSimLv

  const rarityKey = (info?.rarity || "common").trim().toLowerCase()
  const theme = RARITY_THEMES[rarityKey] || RARITY_THEMES.common

  const sigSurface = isSignature
    ? "relative overflow-hidden pl-3.5 bg-[linear-gradient(125deg,rgba(245,158,11,0.14)_0%,rgba(168,85,247,0.08)_55%,transparent_100%)]"
    : ""

  const card = el(
    "div",
    `rounded-xl border px-3 py-2.5 transition-colors ${theme.card} ${sigSurface}`,
  )
  if (isSignature) {
    card.appendChild(
      el(
        "span",
        "pointer-events-none absolute inset-y-0 left-0 w-[3px] bg-gradient-to-b from-amber-300 via-amber-400 to-purple-500",
      ),
    )
  }

  // Fila superior: [Icono] [Nombre] [Pill Rareza] [★ Signature opcional]  <-->  [Active / ✓ Nv.X / Hexágono Nivel]
  const topRow = el("div", "flex items-start justify-between gap-2.5")
  const titleGroup = el(
    "div",
    `flex items-center gap-1.5 flex-wrap min-w-0 ${isLearnedOrUnlocked ? "" : "opacity-85"}`,
  )

  const cardLang: YakkaLang = i18n.lang || "en"
  const displayTitle = info?.name || skillName
  const titleSpan = el(
    "span",
    `text-xs sm:text-[13px] font-mono font-bold tracking-tight ${
      isLearnedOrUnlocked ? "text-white" : "text-white/85"
    }`,
    displayTitle,
  )
  if (info?.nameEn && displayTitle !== info.nameEn) {
    titleSpan.title = info.nameEn
  }

  titleGroup.appendChild(createActionIcon(resolveActionKind(info, tone)))
  titleGroup.appendChild(titleSpan)

  if (info?.rarity) {
    const rarityBadge = el(
      "span",
      `px-1.5 py-0.5 rounded-full text-[9px] font-mono font-bold leading-none tracking-wide ${theme.pill}`,
      resolveRarityLabel(info.rarity, i18n),
    )
    titleGroup.appendChild(rarityBadge)
  }

  if (isSignature) {
    const sigPill = el(
      "span",
      "inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[9px] font-mono font-bold leading-none bg-gradient-to-r from-amber-500/25 to-purple-500/25 text-amber-200 border border-amber-400/55 shadow-[0_0_10px_rgba(251,191,36,0.2)]",
    )
    sigPill.append(createStarIcon(), el("span", "", i18n.modalSignatureTag))
    titleGroup.appendChild(sigPill)
  }

  if (info?.pending) {
    titleGroup.appendChild(
      el(
        "span",
        "px-1.5 py-0.5 rounded text-[9px] font-mono bg-zinc-500/25 text-zinc-300 border border-zinc-400/35",
        i18n.modalPendingTag,
      ),
    )
  }

  const statusSlot = el("div", "shrink-0 flex items-center")
  if (tone === "combat" || tone === "farm") {
    statusSlot.appendChild(
      el("span", "text-[11px] font-mono font-bold text-[#46bb48]", i18n.modalSkillActive),
    )
  } else if (unlockedAtSimLv && unlockLevel) {
    statusSlot.appendChild(
      el(
        "span",
        "px-1.5 py-0.5 rounded-md text-[10px] font-mono font-bold bg-[#46bb48]/20 text-emerald-300 border border-[#46bb48]/50",
        i18n.modalSkillUnlockedAt.replace("{lv}", String(unlockLevel)),
      ),
    )
  } else if (unlockLevel) {
    statusSlot.appendChild(createSkillLevelHexagon(unlockLevel))
  }

  topRow.append(titleGroup, statusSlot)
  card.appendChild(topRow)

  // Cuerpo: Descripción (resaltando Condition en negrita igual que el juego)
  if (info?.description) {
    const descP = el("p", "font-sans text-xs text-white/75 leading-snug mt-1.5")
    if (info.condition) {
      descP.appendChild(el("span", "font-semibold text-white/95", `${info.condition}: `))
    }
    descP.appendChild(document.createTextNode(info.description))
    card.appendChild(descP)
  }

  // Pie de datos operativos clave (Elemento, PWR, Alcance, #dexId, Clases, Banda Nv)
  const powerLabel = formatSkillPower(info?.power)

  const techMeta: string[] = []
  if (info?.dexId) techMeta.push(info.dexId)
  if (info?.range) techMeta.push(localizeSkillRange(info.range, cardLang))
  if (info?.classes?.length) {
    techMeta.push(info.classes.map((c) => localizeSkillClass(c, cardLang)).join("·"))
  }
  if (info?.aim) techMeta.push(`${i18n.modalAimPrefix}: ${localizeSkillAim(info.aim, cardLang)}`)
  if (info?.echo) techMeta.push(cardLang === "es" ? "Eco" : "Echo")
  if (info?.auto) techMeta.push("Auto")
  if (info?.levelBand?.length === 2) {
    techMeta.push(`${i18n.modalBandPrefix} ${info.levelBand[0]}–${info.levelBand[1]}`)
  }

  if (info?.type || powerLabel || techMeta.length > 0) {
    const footer = el(
      "div",
      "flex items-center justify-between gap-2 flex-wrap border-t border-white/[0.06] pt-1.5 mt-2",
    )

    const leftChips = el("div", "flex items-center gap-1.5 flex-wrap")
    if (info?.type) {
      leftChips.appendChild(
        createElementPill(info.type, {
          size: "xs",
          rounded: "tag",
          uppercase: true,
          lang: cardLang,
        }),
      )
    }
    if (powerLabel) {
      leftChips.appendChild(
        el(
          "span",
          "px-1.5 py-0.5 rounded text-[9px] font-mono font-bold bg-rose-500/15 text-rose-200 border border-rose-400/35",
          `${i18n.modalPower} ${powerLabel}`,
        ),
      )
    }
    footer.appendChild(leftChips)

    if (techMeta.length > 0) {
      footer.appendChild(el("span", "text-[10px] font-mono text-white/45", techMeta.join(" · ")))
    }
    card.appendChild(footer)
  }

  return card
}

export function renderDexSkillCard(
  skill: YakkaSkillCatalogEntry,
  i18n: SkillSectionI18n,
  isSignature = false,
): HTMLElement {
  const key = skill.name.trim().toLowerCase()
  return createSkillCard(
    skill.name,
    {
      learnLevels: new Map(),
      signatureSet: isSignature ? new Set([key]) : new Set(),
    },
    new Map([[key, skill]]),
    i18n,
    skill.usage === "work" ? "farm" : "combat",
    60,
    10,
  )
}

export function createRichSkillSection(
  title: string,
  skills: string[],
  monsterData: { learnLevels: Map<string, number>; signatureSet: Set<string> },
  skillsMap: Map<string, YakkaSkillCatalogEntry> | null,
  i18n: SkillSectionI18n,
  tone: "combat" | "farm" | "learn",
  activeCombatLv: number,
  activeFarmLv: number,
): HTMLElement {
  const wrap = el("div", "bg-white/[0.02] border border-white/[0.06] rounded-xl p-3.5 space-y-2.5")
  wrap.appendChild(
    el(
      "div",
      "text-[10px] font-mono font-bold uppercase tracking-wider text-terminal-muted",
      title,
    ),
  )

  if (skills.length === 0) {
    wrap.appendChild(el("div", "text-xs font-mono text-white/40", "—"))
    return wrap
  }

  const list = el("div", "space-y-2")
  for (const skill of skills) {
    list.appendChild(
      createSkillCard(skill, monsterData, skillsMap, i18n, tone, activeCombatLv, activeFarmLv),
    )
  }
  wrap.appendChild(list)
  return wrap
}

export type SkillEffectTone =
  | "damage"
  | "shield"
  | "heal"
  | "buff"
  | "debuff"
  | "workSpeed"
  | "loot"
  | "special"

export interface SkillEffectBadge {
  text: string
  tone: SkillEffectTone
}

export const EFFECT_TONE_CLASSES: Record<SkillEffectTone, string> = {
  damage: "bg-rose-500/15 text-rose-200 border-rose-400/35",
  shield: "bg-cyan-500/15 text-cyan-200 border-cyan-400/35",
  heal: "bg-emerald-500/15 text-emerald-200 border-emerald-400/35",
  buff: "bg-sky-500/15 text-sky-200 border-sky-400/35",
  debuff: "bg-amber-500/15 text-amber-200 border-amber-400/35",
  workSpeed: "bg-teal-500/15 text-teal-200 border-teal-400/35",
  loot: "bg-purple-500/15 text-purple-200 border-purple-400/35",
  special: "bg-white/10 text-white/85 border-white/20",
}

const STAT_LABEL_ES: Record<string, string> = {
  ATK: "ATQ",
  DEF: "DEF",
  SPD: "VEL",
}

interface EffectOverrideEntry {
  tone: SkillEffectTone
  es: string
  en: string
}

const SKILL_EFFECT_OVERRIDES: Record<string, EffectOverrideEntry> = {
  "acid-spit": { tone: "damage", es: "25 DMG + Veneno", en: "25 DMG + Poison" },
  aggravate: { tone: "debuff", es: "Provoca 10s", en: "Taunt 10s" },
  ambush: { tone: "damage", es: "40 / 40×3 DMG", en: "40 / 40×3 DMG" },
  arrogance: { tone: "shield", es: "+20 Escudo /100 HP", en: "+20 Shield /100 HP" },
  baiting: { tone: "debuff", es: "Provoca 6s", en: "Taunt 6s" },
  banish: { tone: "debuff", es: "Retira rival", en: "Retreat Enemy" },
  bask: { tone: "buff", es: "Inmune Fuego 8s", en: "Fire Immune 8s" },
  "bear-hug": { tone: "damage", es: "60 DMG + Tensión", en: "60 DMG + Strain" },
  "between-two-worlds": { tone: "loot", es: "2× Loot · 2× Coste", en: "2× Loot · 2× Cost" },
  "bird-berries": { tone: "loot", es: "+1 Baya c/3", en: "+1 Berry /3" },
  "blaze-up": { tone: "buff", es: "+20% ATQ (+5%/hit)", en: "+20% ATK (+5%/hit)" },
  "blazing-fur": { tone: "debuff", es: "+1 Quemadura /hit", en: "+1 Burn /hit" },
  "bountiful-bloom": { tone: "loot", es: "+1 Cultivo /cosecha", en: "+1 Crop /harvest" },
  "bramble-snare": { tone: "damage", es: "25 DMG al moverse", en: "25 DMG on Move" },
  buoyant: { tone: "buff", es: "+20 VEL /aliado Agua", en: "+20 SPD /Water ally" },
  burrow: { tone: "buff", es: "Excava 12s", en: "Dig 12s" },
  carcinise: { tone: "debuff", es: "-50 ATQ / +50 DEF", en: "-50 ATK / +50 DEF" },
  "chase-me": { tone: "debuff", es: "Provoca", en: "Taunt" },
  cheerleader: { tone: "heal", es: "+5% HP /skill 12s", en: "+5% HP /skill 12s" },
  chillax: { tone: "heal", es: "+1 seg. Energ. (1h)", en: "+1 Sta. chunk (1h)" },
  chipper: { tone: "heal", es: "Socializar (+1 seg.)", en: "Socialise (+1 chunk)" },
  chitanic: { tone: "buff", es: "+120 DEF (decae)", en: "+120 DEF (decays)" },
  "chop-off": { tone: "special", es: "-50% HP · Clona", en: "-50% HP · Clone" },
  "circle-up": { tone: "buff", es: "+100 DEF (sin auto)", en: "+100 DEF (no auto)" },
  "clay-collector": { tone: "loot", es: "25% +1 Arcilla", en: "25% +1 Clay" },
  concentrate: { tone: "buff", es: "+3 ATQ/s", en: "+3 ATK/s" },
  connoisseur: { tone: "special", es: "3× Bien alimentado", en: "3× Well Fed" },
  "corrosive-maw": { tone: "damage", es: "25 DMG + Veneno", en: "25 DMG + Poison" },
  "critter-union": { tone: "buff", es: "+20% Barra /Bicho", en: "+20% Gauge /Bug" },
  decay: { tone: "damage", es: "20% HP máx. DMG", en: "20% max HP DMG" },
  decoy: { tone: "buff", es: "+100 DEF relevo", en: "+100 DEF Swap-In" },
  decree: { tone: "buff", es: "±10 ATQ/DEF", en: "±10 ATK/DEF" },
  "dig-in": { tone: "buff", es: "Excava 8s", en: "Dig 8s" },
  "divers-dance": { tone: "buff", es: "100% Barra Agua", en: "Fill Water Gauges" },
  downpour: { tone: "buff", es: "+30 Poder Agua", en: "+30 Water PWR" },
  "draconic-roar": { tone: "debuff", es: "-200 ATQ (6s decae)", en: "-200 ATK (6s decay)" },
  "dragon-duel": { tone: "debuff", es: "Provoca · +30 ATQ riv.", en: "Taunt · +30 enemy ATK" },
  "dragon-mark": { tone: "debuff", es: "+50% daño Dragón", en: "+50% Dragon dmg" },
  "dream-dust": { tone: "damage", es: "+10 Espíritu /auto", en: "+10 Spirit /auto" },
  drench: { tone: "special", es: "+Tipo Agua", en: "+Water Type" },
  drought: { tone: "debuff", es: "-20% HP · 2 Quemad.", en: "-20% HP · 2 Burn" },
  "dumpster-dive": { tone: "buff", es: "+Poción aleatoria", en: "Random Potion" },
  "earthy-friend": { tone: "workSpeed", es: "+10% Vel. Roca", en: "+10% Rock Speed" },
  entangle: { tone: "damage", es: "10 DMG /Agua", en: "10 DMG /Water hit" },
  erosion: { tone: "damage", es: "25×1 / 25×5 Roca", en: "25×1 / 25×5 vs Rock" },
  exothermic: { tone: "heal", es: "Aura +1 seg. (1h)", en: "Aura +1 chunk (1h)" },
  "feather-rain": { tone: "damage", es: "15 × 1–5 DMG", en: "15 × 1–5 DMG" },
  "feline-grace": { tone: "heal", es: "-25% uso Energía", en: "-25% Stamina use" },
  "final-blossom": { tone: "buff", es: "DEF → ATQ", en: "DEF → ATK" },
  "fire-strike": { tone: "damage", es: "10 DMG + 1 Quemad.", en: "10 DMG + 1 Burn" },
  "flabby-armour": { tone: "buff", es: "DEF = 50% HP act.", en: "DEF = 50% cur. HP" },
  "forced-link": { tone: "damage", es: "20% daño vinc.", en: "20% linked dmg" },
  friendly: { tone: "workSpeed", es: "+100% Vel. (comp.)", en: "+100% Speed (shared)" },
  fright: { tone: "debuff", es: "Retira / Aturde 4s", en: "Retreat / Stun 4s" },
  gambit: { tone: "special", es: "Intercambia HP", en: "Swap HP" },
  "gang-up": { tone: "buff", es: "Autos → Objetivo", en: "Allies Focus Target" },
  gardener: { tone: "heal", es: "+1 seg. c/5 ciclos", en: "+1 chunk /5 cycles" },
  geologist: { tone: "loot", es: "+1 Piedra c/3", en: "+1 Stone /3" },
  "ghost-sleeper": { tone: "heal", es: "Llena Energ. en 1h", en: "Refills Sta. in 1h" },
  glare: { tone: "debuff", es: "Bloquea curación", en: "Anti-Heal" },
  "goo-spit": { tone: "damage", es: "40+40 DMG", en: "40+40 DMG" },
  gooey: { tone: "debuff", es: "-10% ATQ al golpear", en: "-10% ATK on hit" },
  "grassy-takeover": { tone: "buff", es: "Skills → Planta", en: "Skills → Grass" },
  grazing: { tone: "heal", es: "+2 seg. comida", en: "+2 chunks Plant Feed" },
  "growth-surge": { tone: "special", es: "2× Buffs/Debuffs", en: "2× Buffs/Debuffs" },
  gust: { tone: "debuff", es: "-100 VEL · Empuja 1", en: "-100 SPD · Shove 1" },
  hangry: { tone: "buff", es: "ATQ = HP perdido", en: "ATK = Missing HP" },
  harmonize: { tone: "buff", es: "Iguala ATQ/DEF/VEL", en: "Equalize Stats" },
  headwind: { tone: "debuff", es: "Retira + Agota 6s", en: "Retreat + Exhaust 6s" },
  "healthy-balance": { tone: "heal", es: "+1 seg. Energ. (2h)", en: "+1 Sta. chunk (2h)" },
  "heroic-entry": { tone: "buff", es: "Relevo · +100 DEF", en: "Swap · +100 DEF" },
  hex: { tone: "damage", es: "1% HP/s (15s)", en: "1% HP/s (15s)" },
  "hide-away": { tone: "buff", es: "Retirada", en: "Retreat" },
  hopalong: { tone: "buff", es: "+30 VEL · 50% Evas.", en: "+30 SPD · 50% Dodge" },
  huddle: { tone: "buff", es: "+50% DEF / -50% VEL", en: "+50% DEF / -50% SPD" },
  illuminate: { tone: "buff", es: "+30 Poder Eléctrico", en: "+30 Electric PWR" },
  implicate: { tone: "debuff", es: "Aturde 12s al salir", en: "Stun 12s on Exit" },
  infestation: { tone: "debuff", es: "Veneno + contagio", en: "Poison + Spread" },
  insomniac: { tone: "heal", es: "+4 seg. Energ. (30m)", en: "+4 Sta. chunks (30m)" },
  invigorate: { tone: "buff", es: "-50% HP · +50% Barra", en: "-50% HP · +50% Gauge" },
  kleptomania: { tone: "buff", es: "Roba 5 ATQ/auto", en: "Steal 5 ATK/auto" },
  "lazy-cat": { tone: "heal", es: "+3 seg. máx. (4h)", en: "+3 max chunks (4h)" },
  legion: { tone: "buff", es: "+20% ATQ /Brazito", en: "+20% ATK /Brazito" },
  "life-link": { tone: "debuff", es: "KO mutuo (12s)", en: "Mutual KO (12s)" },
  lightshow: { tone: "heal", es: "+1 seg. global /10m", en: "+1 Team chunk /10m" },
  loyal: { tone: "buff", es: "Cambio · +20 ATQ", en: "Swap · +20 ATK" },
  lurk: { tone: "buff", es: "2× Próx. daño", en: "2× Next Damage" },
  machiavellic: { tone: "heal", es: "+2 seg. / -1 pareja", en: "+2 chunks / -1 partner" },
  "magnet-pulse": { tone: "debuff", es: "Avanza 2 · Provoca", en: "Shift +2 · Taunt" },
  mimic: { tone: "special", es: "Copia última skill", en: "Copy Last Skill" },
  "mind-shuffle": { tone: "debuff", es: "Confunde 12s", en: "Confuse 12s" },
  molting: { tone: "special", es: "Limpia efectos", en: "Clear Buffs/Debuffs" },
  monomania: { tone: "workSpeed", es: "+10%/h hasta +100%", en: "+10%/h up to +100%" },
  "motivational-leader": {
    tone: "workSpeed",
    es: "+20% Vel. (Aura 5%)",
    en: "+20% Speed (5% Aura)",
  },
  narcissism: { tone: "damage", es: "20 + 10×N DMG", en: "20 + 10×N DMG" },
  "natural-seed": { tone: "loot", es: "25% +1 Hierba", en: "25% +1 Grass" },
  nester: { tone: "loot", es: "+1 Madera/Hierba/Baya", en: "+1 Wood/Grass/Berry" },
  nibble: { tone: "damage", es: "1% HP (+1%/uso)", en: "1% HP (+1%/use)" },
  obfuscate: { tone: "buff", es: "50% Evasión autos", en: "50% Auto Dodge" },
  "overcharged-core": { tone: "buff", es: "+10% Barra /Eléctrico", en: "+10% Gauge /Elec." },
  "phase-through": { tone: "buff", es: "Autos en área 12s", en: "AoE Autos 12s" },
  playful: { tone: "heal", es: "100% Energía", en: "Full Stamina" },
  ponder: { tone: "shield", es: "Escudo = DEF", en: "Shield = DEF" },
  presence: { tone: "debuff", es: "Provoca 24s", en: "Taunt 24s" },
  propagate: { tone: "heal", es: "+200% ATQ HP", en: "+200% ATK HP" },
  prowl: { tone: "buff", es: "+60 ATQ (sin autos)", en: "+60 ATK (no autos)" },
  "psionic-leech": { tone: "heal", es: "+10% HP /skill riv.", en: "+10% HP /foe skill" },
  "psycrop-maker": { tone: "loot", es: "+1 Psicultivo c/4", en: "+1 Psycrop /4" },
  "quick-study": { tone: "workSpeed", es: "+100% XP", en: "+100% XP" },
  ransack: { tone: "debuff", es: "Roba poción rival", en: "Steal Potion" },
  rebound: { tone: "buff", es: "Daño recib. → ATQ", en: "Dmg Taken → ATK" },
  reckless: { tone: "buff", es: "+50% ATQ / -50 DEF", en: "+50% ATK / -50 DEF" },
  "reef-stream": { tone: "buff", es: "±20% DEF/VEL", en: "±20% DEF/SPD" },
  reform: { tone: "shield", es: "Escudo = HP perdido", en: "Shield = Missing HP" },
  regal: { tone: "debuff", es: "-5 ATQ/DEF (24s)", en: "-5 ATK/DEF (24s)" },
  relaxer: { tone: "heal", es: "+1 seg. Energ. (1h)", en: "+1 Sta. chunk (1h)" },
  resonance: { tone: "loot", es: "2× Recursos (Aura 25%)", en: "2× Loot (25% Aura)" },
  reversal: { tone: "damage", es: "40 DMG + Aturde 2s/mej.", en: "40 DMG + Stun 2s/buff" },
  "rocky-shell": { tone: "buff", es: "+120 DEF (decae)", en: "+120 DEF (decays)" },
  rollabout: { tone: "damage", es: "20×3 DMG (+10/hit)", en: "20×3 DMG (+10/hit)" },
  "rumbling-earth": { tone: "debuff", es: "-10 VEL /skill Roca", en: "-10 SPD /Rock skill" },
  "sap-strength": { tone: "heal", es: "Disipa · +5% HP/mej.", en: "Purge · +5% HP/buff" },
  scorch: { tone: "damage", es: "25 DMG + Quemad.", en: "25 DMG + Burn" },
  scraps: { tone: "heal", es: "-20% HP · Cura 2×", en: "-20% HP · 2× Heal" },
  "scute-missile": { tone: "damage", es: "DMG = DEF (Área)", en: "DMG = DEF (AoE)" },
  segmented: { tone: "shield", es: "+1 Escudo /10 HP", en: "+1 Shield /10 HP" },
  "self-groom": { tone: "buff", es: "Limpia +10 ATQ/pen.", en: "Cleanse +10 ATK/deb." },
  "shadow-soul": { tone: "workSpeed", es: "+50% Noche / -50% Día", en: "+50% Night / -50% Day" },
  "shell-shattering": { tone: "buff", es: "+50% ATQ / -50% DEF", en: "+50% ATK / -50% DEF" },
  "shell-smash": { tone: "damage", es: "DMG = DEF (-30 DEF)", en: "DMG = DEF (-30 DEF)" },
  shredder: { tone: "loot", es: "2× Recarga nodo", en: "2× Node Recharge" },
  "signal-sense": { tone: "workSpeed", es: "+50% Entreno", en: "+50% Training" },
  "silky-swing": { tone: "special", es: "Mueve al centro", en: "Shift to Middle" },
  "sleep-spore": { tone: "debuff", es: "Agota 12s (+20% HP)", en: "Exhaust 12s (+20% HP)" },
  sleepy: { tone: "heal", es: "+2 seg. Energ. (1h)", en: "+2 Sta. chunks (1h)" },
  smelter: { tone: "loot", es: "+1 Hierba ígnea", en: "+1 Chargrass" },
  "social-bird": { tone: "special", es: "Socializar", en: "Socialise Job" },
  "spa-day": { tone: "heal", es: "+2 seg. Energ. (1h)", en: "+2 Sta. chunks (1h)" },
  "spell-tag": { tone: "heal", es: "10% sin Energía", en: "10% Zero Stamina" },
  "spirit-bond": { tone: "debuff", es: "Comparte daño (2)", en: "Split Dmg (2)" },
  "spirit-guardian": { tone: "buff", es: "+20 Espíritu /auto", en: "+20 Spirit /auto" },
  "spiritual-leader": { tone: "heal", es: "25% +1 seg. /5m", en: "25% +1 chunk /5m" },
  "static-charge": { tone: "workSpeed", es: "Aura +50% Entreno", en: "+50% Training Aura" },
  "static-cloud": { tone: "damage", es: "Pelaje estático (25)", en: "Static Fur (25 DMG)" },
  stockpile: { tone: "heal", es: "100% Energía al 0", en: "Full Sta. at 0" },
  "storage-pouch": { tone: "loot", es: "+1 Baya c/3", en: "+1 Berry /3" },
  "storm-blast": { tone: "debuff", es: "Retira + Agota 6s", en: "Retreat + Exhaust 6s" },
  "storm-charged": {
    tone: "workSpeed",
    es: "2× Vel. · +2 seg. · 2× Nodos",
    en: "2× Spd · +2 chunks · 2× Nodes",
  },
  "storm-conduit": {
    tone: "damage",
    es: "10 Eléctr. + 10 Viento/auto",
    en: "10 Elec + 10 Wind/auto",
  },
  "strong-sniffer": { tone: "loot", es: "2× Recarga bayas", en: "2× Berry Recharge" },
  "super-strike": { tone: "damage", es: "60 / 90 DMG", en: "60 / 90 DMG" },
  swarm: { tone: "damage", es: "2× Autos Bicho", en: "2× Bug Autos" },
  "swift-retreat": { tone: "buff", es: "Retira · +75% Barra", en: "Retreat · +75% Gauge" },
  "switch-up": { tone: "buff", es: "+50% VEL relevo", en: "+50% SPD Swap-In" },
  "tactical-roll": { tone: "damage", es: "Avanza / 40×2 DMG", en: "Shift / 40×2 DMG" },
  tailwind: { tone: "buff", es: "+50% Barra entrada", en: "+50% Entry Gauge" },
  teleport: { tone: "buff", es: "Cambio · +40% Barra", en: "Swap · +40% Gauge" },
  termiteish: { tone: "special", es: "Come Madera", en: "Eats Wood" },
  "thick-skinned": { tone: "buff", es: "Limpia penaliz.", en: "Cleanse Debuffs" },
  "thorned-crown": { tone: "damage", es: "DMG = DEF", en: "DMG = DEF" },
  "thunderous-pace": {
    tone: "workSpeed",
    es: "+200% Vel. · +20% Energ.",
    en: "+200% Spd · +20% Cost",
  },
  "tidal-wave": { tone: "damage", es: "55 / 40 / 25 DMG", en: "55 / 40 / 25 DMG" },
  "torch-giving": { tone: "buff", es: "+30% ATQ relevo", en: "+30% ATK Swap-In" },
  "toxic-blood": { tone: "damage", es: "5 Veneno/s", en: "5 Poison/s" },
  tunnel: { tone: "buff", es: "Excava 6s", en: "Dig 6s" },
  tyranny: { tone: "debuff", es: "Agota 6s / Aturde 6s", en: "Exhaust / Stun 6s" },
  unsleeping: { tone: "heal", es: "0 Energía (Aura 75%)", en: "0 Stamina (75% Aura)" },
  uplift: { tone: "buff", es: "+10 VEL /Viento", en: "+10 SPD /Wind ally" },
  "venomous-bite": { tone: "damage", es: "50 DMG + Veneno", en: "50 DMG + Poison" },
  "venomous-jaws": { tone: "debuff", es: "Aplica Veneno 6s", en: "Apply Poison 6s" },
  "weed-eater": { tone: "heal", es: "5% 100% Energía", en: "5% Full Stamina" },
  wobble: { tone: "debuff", es: "-30 ATQ y DEF", en: "-30 ATK & DEF" },
  "wood-chopper": { tone: "loot", es: "+1 Madera c/3", en: "+1 Wood /3" },
  absorbent: { tone: "loot", es: "+1 Agua c/3", en: "+1 Water /3" },
}

function statLabel(rawStat: string, lang: "es" | "en"): string {
  const upper = rawStat.toUpperCase()
  return lang === "es" ? STAT_LABEL_ES[upper] || upper : upper
}

function resolveWorkEffect(desc: string, lang: "es" | "en"): SkillEffectBadge {
  const isEs = lang === "es"
  const chunkBonusMatch = desc.match(/gain \+(\d+) (?:maximum )?stamina chunks? for (\d+[hm])/i)
  if (chunkBonusMatch) {
    return {
      tone: "heal",
      text: `+${chunkBonusMatch[1]} ${isEs ? "seg. Energ." : "Sta. chunks"} (${chunkBonusMatch[2]})`,
    }
  }

  const sleepMatch = desc.match(/(?:sleep|resting|stamina)(?: recovery)? speed.*?by (\d+%)/i)
  if (sleepMatch) {
    return {
      tone: "heal",
      text: `+${sleepMatch[1]} ${isEs ? "Descanso" : "Rest"}`,
    }
  }

  const workSpeedMatch =
    desc.match(/work speed.*?by (\d+%)/i) ||
    desc.match(/\+(\d+%) work speed/i) ||
    desc.match(/work (\d+%) faster/i)
  if (workSpeedMatch) {
    return {
      tone: "workSpeed",
      text: `+${workSpeedMatch[1]} ${isEs ? "Vel." : "Speed"}`,
    }
  }

  const regenStaMatch = desc.match(/(\d+%) chance to regain (\d+) stamina/i)
  if (regenStaMatch) {
    return {
      tone: "heal",
      text: `${regenStaMatch[1]} +${regenStaMatch[2]} ${isEs ? "seg." : "chunk"}`,
    }
  }

  const resMatch = desc.match(/(\d+%) chance to gain \+(\d+) resource/i)
  if (resMatch) {
    return {
      tone: "loot",
      text: `${resMatch[1]} +${resMatch[2]} ${isEs ? "Recurso" : "Loot"}`,
    }
  }

  return { tone: "special", text: isEs ? "Pasiva" : "Passive" }
}

function resolveBattleEffect(desc: string, lang: "es" | "en"): SkillEffectBadge {
  const isEs = lang === "es"

  const shieldMatch = desc.match(/gains? (\d+) Shield/i)
  if (shieldMatch) {
    return {
      tone: "shield",
      text: `+${shieldMatch[1]} ${isEs ? "Escudo" : "Shield"}`,
    }
  }

  const regenHpMatch = desc.match(
    /Regenerate (\d+%?)(?: of)?(?: max| current)? HP every (\d+s|second)/i,
  )
  if (regenHpMatch) {
    const per = regenHpMatch[2].toLowerCase() === "second" ? "s" : regenHpMatch[2]
    return { tone: "heal", text: `+${regenHpMatch[1]} HP/${per}` }
  }

  const healMatch = desc.match(/Heal\b.*?for (\d+%?)(?: of| current| max| HP)/i)
  if (healMatch) {
    return { tone: "heal", text: `+${healMatch[1]} HP` }
  }

  const gaugeMatch = desc.match(/\+(\d+%) Skill Gauge/i)
  if (gaugeMatch) {
    return {
      tone: "buff",
      text: `+${gaugeMatch[1]} ${isEs ? "Barra" : "Gauge"}`,
    }
  }

  const stealMatch = desc.match(/Steal (?:up to )?(\d+%?) (ATK|DEF|SPD)/i)
  if (stealMatch) {
    return {
      tone: "buff",
      text: `${isEs ? "Roba" : "Steal"} ${stealMatch[1]} ${statLabel(stealMatch[2], lang)}`,
    }
  }

  const reduceMatch = desc.match(/Reduce .*? (ATK|DEF|SPD) by (\d+%?)/i)
  if (reduceMatch) {
    return {
      tone: "debuff",
      text: `-${reduceMatch[2]} ${statLabel(reduceMatch[1], lang)}`,
    }
  }

  const gainMatch = desc.match(/gains? \+(\d+%?) (ATK|DEF|SPD)/i)
  if (gainMatch) {
    return {
      tone: "buff",
      text: `+${gainMatch[1]} ${statLabel(gainMatch[2], lang)}`,
    }
  }

  const stunMatch = desc.match(/Stun .*? for (\d+s)/i)
  if (stunMatch) {
    return {
      tone: "debuff",
      text: `${isEs ? "Aturde" : "Stun"} ${stunMatch[1]}`,
    }
  }

  const exhaustMatch = desc.match(/Exhaust .*? for (\d+s|this battle)/i)
  if (exhaustMatch) {
    const dur = exhaustMatch[1] === "this battle" ? (isEs ? "batalla" : "battle") : exhaustMatch[1]
    return {
      tone: "debuff",
      text: `${isEs ? "Agota" : "Exhaust"} ${dur}`,
    }
  }

  return { tone: "special", text: isEs ? "Efecto" : "Effect" }
}

export function resolveSkillEffectBadge(
  skill: YakkaSkillCatalogEntry,
  lang: "es" | "en",
): SkillEffectBadge {
  const override = SKILL_EFFECT_OVERRIDES[skill.id]
  if (override) {
    return { tone: override.tone, text: override[lang] }
  }

  const powerText = formatSkillPower(skill.power)
  if (powerText) {
    const normalized = powerText.replace(/\s+/g, "")
    if (/^\d+$/.test(powerText) || /^\d+×\d+$/.test(normalized)) {
      return { tone: "damage", text: `${normalized} DMG` }
    }
    return { tone: "damage", text: powerText }
  }

  const sourceDesc = getSourceDescription(skill)
  if (skill.usage === "work") {
    return resolveWorkEffect(sourceDesc, lang)
  }

  return resolveBattleEffect(sourceDesc, lang)
}

export type SkillTargetTone = "enemy" | "ally" | "any" | "aoe" | "self" | "none"

export interface SkillTargetBadge {
  text: string
  tone: SkillTargetTone
}

export const TARGET_TONE_CLASSES: Record<SkillTargetTone, string> = {
  enemy: "bg-rose-500/10 text-rose-200 border-rose-400/25",
  ally: "bg-emerald-500/10 text-emerald-200 border-emerald-400/25",
  any: "bg-purple-500/10 text-purple-200 border-purple-400/25",
  aoe: "bg-amber-500/10 text-amber-200 border-amber-400/25",
  self: "bg-sky-500/10 text-sky-200 border-sky-400/25",
  none: "text-white/30",
}

const TARGET_OVERRIDES: Record<string, { tone: SkillTargetTone; es: string; en: string }> = {
  "arachno-jab": { tone: "aoe", es: "Aleatorio", en: "Random" },
  "blazing-fur": { tone: "enemy", es: "Atacante", en: "Attacker" },
  chomp: { tone: "enemy", es: "Enemigo frontal", en: "Front Enemy" },
  decoy: { tone: "ally", es: "Relevo", en: "Swap-In" },
  decree: { tone: "aoe", es: "Todos", en: "All" },
  earthquake: { tone: "aoe", es: "Todos", en: "All" },
  gooey: { tone: "enemy", es: "Atacante", en: "Attacker" },
  "horn-attack": { tone: "aoe", es: "Aleatorio", en: "Random" },
  "humid-breath": { tone: "aoe", es: "Todos", en: "All" },
  "metal-hide": { tone: "aoe", es: "Enemigos Eléctricos", en: "Electric Foes" },
  "peace-keeper": { tone: "aoe", es: "Todos", en: "All" },
  "phase-through": { tone: "aoe", es: "Enemigos (Área)", en: "Enemies (AoE)" },
  "pitter-patter": { tone: "aoe", es: "Aleatorio", en: "Random" },
  prickle: { tone: "enemy", es: "Atacante", en: "Attacker" },
  "psychic-claws": { tone: "aoe", es: "2 Aleatorios", en: "2 Random" },
  "reef-stream": { tone: "aoe", es: "Todos", en: "All" },
  regal: { tone: "enemy", es: "Atacante", en: "Attacker" },
  rollabout: { tone: "aoe", es: "Aleatorio", en: "Random" },
  snore: { tone: "aoe", es: "Todos", en: "All" },
  "solar-flare": { tone: "aoe", es: "Todos", en: "All" },
  "spiky-shell": { tone: "enemy", es: "Atacante", en: "Attacker" },
  "static-fur": { tone: "enemy", es: "Atacante", en: "Attacker" },
  support: { tone: "ally", es: "Aliado frontal", en: "Front Ally" },
  "switch-up": { tone: "ally", es: "Relevo", en: "Swap-In" },
  "tactical-roll": { tone: "enemy", es: "Enemigo frontal", en: "Front Enemy" },
  tailwind: { tone: "ally", es: "Relevo", en: "Swap-In" },
  "thick-skinned": { tone: "self", es: "Propio", en: "Self" },
  "torch-giving": { tone: "ally", es: "Relevo", en: "Swap-In" },
  uproot: { tone: "enemy", es: "Enemigo frontal", en: "Front Enemy" },
  "vine-wall": { tone: "ally", es: "Aliado frontal", en: "Front Ally" },
  whirlpool: { tone: "enemy", es: "Enemigo trasero", en: "Back Enemy" },
}

export function resolveSkillTargetBadge(
  skill: YakkaSkillCatalogEntry,
  lang: "es" | "en",
): SkillTargetBadge {
  const isEs = lang === "es"
  if (skill.usage === "work") {
    return { tone: "none", text: "—" }
  }

  if (skill.aim === "enemy") {
    return { tone: "enemy", text: isEs ? "Enemigo" : "Enemy" }
  }
  if (skill.aim === "ally") {
    return { tone: "ally", text: isEs ? "Aliado" : "Ally" }
  }
  if (skill.aim === "any") {
    return { tone: "any", text: isEs ? "Cualquiera" : "Any" }
  }

  const override = TARGET_OVERRIDES[skill.id]
  if (override) {
    return { tone: override.tone, text: override[lang] }
  }

  if (skill.classes?.includes("aoe")) {
    const desc = getSourceDescription(skill)
    const hitsEnemies =
      /all enemies|between all enemies|front, middle and back|enemies take|each deals|link all enemies|taunt all enemies/i.test(
        desc,
      )
    return hitsEnemies
      ? { tone: "aoe", text: isEs ? "Enemigos (Área)" : "Enemies (AoE)" }
      : { tone: "aoe", text: isEs ? "Aliados (Área)" : "Allies (AoE)" }
  }

  return { tone: "self", text: isEs ? "Propio" : "Self" }
}
