// ============================================================================
// src/lib/yakkamon/skillsUi.ts
// Renderizado de tarjetas de Skills fiel al estilo de Yakkamon + 0xLeñador
// ============================================================================

import { createElementPill } from "./elements"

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
  aim?: string
  echo?: boolean
  auto?: boolean
  pending?: boolean
}

export interface SkillSectionI18n {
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

export type ActionKind = "area" | "hit" | "buff" | "debuff" | "heal" | "stun" | "move"

interface RarityTheme {
  card: string
  pill: string
}

export const RARITY_THEMES: Record<string, RarityTheme> = {
  common: {
    card: "border-white/15 bg-black/35",
    pill: "bg-[#8f8578]/85 text-white border border-white/15",
  },
  uncommon: {
    card: "border-[#46bb48]/75 ring-1 ring-[#46bb48]/35 bg-[#46bb48]/[0.06]",
    pill: "bg-[#46bb48] text-white border border-black/25",
  },
  rare: {
    card: "border-[#45a9e2]/80 ring-1 ring-[#45a9e2]/45 bg-[#45a9e2]/[0.07] shadow-[0_0_12px_rgba(69,169,226,0.16)]",
    pill: "bg-[#45a9e2] text-white border border-black/25",
  },
  legendary: {
    card: "border-[#e2b93b]/90 ring-1 ring-[#e2b93b]/55 bg-[#e2b93b]/[0.08] shadow-[0_0_16px_rgba(226,185,59,0.22)]",
    pill: "bg-[#e2b93b] text-white border border-black/25",
  },
  guaranteed: {
    card: "border-white/15 bg-black/35",
    pill: "bg-[#8f8578]/80 text-white border border-white/15",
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
  const desc = (info.description || "").toLowerCase()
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

  titleGroup.appendChild(createActionIcon(resolveActionKind(info, tone)))
  titleGroup.appendChild(
    el(
      "span",
      `text-xs sm:text-[13px] font-mono font-bold tracking-tight ${
        isLearnedOrUnlocked ? "text-white" : "text-white/85"
      }`,
      skillName,
    ),
  )

  if (info?.rarity) {
    const rarityBadge = el(
      "span",
      `px-1.5 py-0.5 rounded-full text-[9px] font-mono font-bold leading-none tracking-wide ${theme.pill}`,
      resolveRarityLabel(info.rarity, i18n),
    )
    rarityBadge.style.textShadow = "0 1px 0 rgba(0, 0, 0, 0.4)"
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

  // Pie de datos operativos clave (Elemento, PWR, Range, #dexId, Classes, Banda Nv)
  const powerLabel = formatSkillPower(info?.power)

  const techMeta: string[] = []
  if (info?.dexId) techMeta.push(info.dexId)
  if (info?.range) techMeta.push(info.range)
  if (info?.classes?.length) techMeta.push(info.classes.join("·"))
  if (info?.aim) techMeta.push(`${i18n.modalAimPrefix}: ${info.aim}`)
  if (info?.echo) techMeta.push("Echo")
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
        createElementPill(info.type, { size: "xs", rounded: "tag", uppercase: true }),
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
      footer.appendChild(
        el("span", "text-[10px] font-mono text-white/45 capitalize", techMeta.join(" · ")),
      )
    }
    card.appendChild(footer)
  }

  return card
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
