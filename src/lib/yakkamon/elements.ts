// ============================================================================
// src/lib/yakkamon/elements.ts
// Iconos SVG, estilos de badges y diagrama visual de efectividad elemental
// ============================================================================

import type { TypeMatchupSummary } from "./mechanics"
import { localizeElementType, type YakkaLang } from "./terms"

export interface MatchupDiagramI18n {
  lang?: YakkaLang
  matchupTitle: string
  matchupStrong: string
  matchupResists: string
  matchupWeak: string
  matchupMultStrong: string
  matchupMultResists: string
  matchupMultWeak: string
}

export interface ElementStyleDef {
  badge: string
  iconHex: string
  svgInner: string
}

export const ELEMENT_DEFS: Record<string, ElementStyleDef> = {
  fire: {
    badge: "bg-orange-500/15 text-orange-200 border-orange-400/35",
    iconHex: "#fb923c",
    svgInner:
      '<path d="M8.5 1.5C8.5 1.5 12.8 5 12.8 9.2a4.8 4.8 0 0 1-9.6 0c0-2.2 1.2-4 2.4-5.2-.2 1.4.4 2.2 1.2 2.4-.5-1.7.3-3.6 1.7-4.9z" fill="currentColor"/><path d="M8 8.3c-.9 1-1.3 1.9-1.3 2.7a1.5 1.5 0 0 0 3 0c0-1-.7-1.9-1.7-2.7z" fill="#141414" fill-opacity="0.55"/>',
  },
  water: {
    badge: "bg-sky-500/15 text-sky-200 border-sky-400/35",
    iconHex: "#38bdf8",
    svgInner:
      '<path d="M8 1.5S3.2 7 3.2 10.3a4.8 4.8 0 0 0 9.6 0C12.8 7 8 1.5 8 1.5z" fill="currentColor"/><path d="M5.7 10.2c0 1.3.9 2.3 2.1 2.5" fill="none" stroke="#141414" stroke-opacity="0.5" stroke-width="1.3" stroke-linecap="round"/>',
  },
  grass: {
    badge: "bg-emerald-500/15 text-emerald-200 border-emerald-400/35",
    iconHex: "#34d399",
    svgInner:
      '<path d="M13.5 2.5C8 2.5 3.6 5.8 3.6 11.1L2.2 13.8l2.7-1.4C10.2 12.4 13.5 8 13.5 2.5z" fill="currentColor"/><path d="M4.8 11.2L10.8 5.2" stroke="#141414" stroke-opacity="0.55" stroke-width="1.4" stroke-linecap="round"/>',
  },
  rock: {
    badge: "bg-stone-500/20 text-stone-200 border-stone-400/35",
    iconHex: "#d6d3d1",
    svgInner:
      '<polygon points="5.5,2.2 11.8,3.2 14,8.2 11.2,13.5 4.2,13.2 2,8" fill="currentColor"/><path d="M5.5 2.2L7 7.8l7 .4M7 7.8L4.2 13.2" fill="none" stroke="#141414" stroke-opacity="0.55" stroke-width="1.2" stroke-linejoin="round"/>',
  },
  ice: {
    badge: "bg-cyan-500/15 text-cyan-200 border-cyan-400/35",
    iconHex: "#22d3ee",
    svgInner:
      '<path d="M8 1.5v13M2.4 4.75l11.2 6.5M13.6 4.75l-11.2 6.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/><polygon points="8,5.4 10.2,6.7 10.2,9.3 8,10.6 5.8,9.3 5.8,6.7" fill="currentColor"/>',
  },
  wind: {
    badge: "bg-teal-500/15 text-teal-200 border-teal-400/35",
    iconHex: "#2dd4bf",
    svgInner:
      '<path d="M2 6h8.2a1.9 1.9 0 1 0-1.9-1.9M2 9.2h10.5a2 2 0 1 1-2 2M2 12.2h5.2" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>',
  },
  electric: {
    badge: "bg-amber-400/15 text-amber-200 border-amber-400/35",
    iconHex: "#fbbf24",
    svgInner:
      '<polygon points="9.6,1.3 3.4,8.9 7.6,8.9 6.4,14.7 12.6,7.1 8.4,7.1" fill="currentColor"/>',
  },
  bug: {
    badge: "bg-lime-500/15 text-lime-200 border-lime-400/35",
    iconHex: "#a3e635",
    svgInner:
      '<ellipse cx="8" cy="9.2" rx="3.8" ry="4.6" fill="currentColor"/><path d="M5.5 3.8L3.8 2M10.5 3.8L12.2 2M8 5v8.8M4.2 7.5H2M11.8 7.5H14M4 10.8H2.2M12 10.8H13.8" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/><path d="M8 5.2v8.4" stroke="#141414" stroke-opacity="0.55" stroke-width="1.1"/>',
  },
  dark: {
    badge: "bg-zinc-600/25 text-zinc-200 border-zinc-400/35",
    iconHex: "#a1a1aa",
    svgInner:
      '<path d="M10.8 1.8a5.8 5.8 0 1 0 3.4 9.9A4.8 4.8 0 0 1 10.8 1.8z" fill="currentColor"/><circle cx="12.2" cy="4.2" r="1.1" fill="currentColor"/>',
  },
  psychic: {
    badge: "bg-fuchsia-500/15 text-fuchsia-200 border-fuchsia-400/35",
    iconHex: "#e879f9",
    svgInner:
      '<path d="M1.6 8s2.5-4.3 6.4-4.3S14.4 8 14.4 8s-2.5 4.3-6.4 4.3S1.6 8 1.6 8z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><circle cx="8" cy="8" r="2.2" fill="currentColor"/>',
  },
  spirit: {
    badge: "bg-indigo-500/15 text-indigo-200 border-indigo-400/35",
    iconHex: "#818cf8",
    svgInner:
      '<path d="M8 1.8A4.8 4.8 0 0 0 3.2 6.6v6.8l2-1.4 1.8 1.4 1-1.1 1 1.1 1.8-1.4 2 1.4V6.6A4.8 4.8 0 0 0 8 1.8z" fill="currentColor"/><circle cx="6.2" cy="6.8" r="0.95" fill="#141414"/><circle cx="9.8" cy="6.8" r="0.95" fill="#141414"/>',
  },
  dragon: {
    badge: "bg-purple-500/15 text-purple-200 border-purple-400/35",
    iconHex: "#c084fc",
    svgInner:
      '<path d="M3.2 2.4L6.4 6.2 8 3.2l1.6 3L12.8 2.4l.7 6.8L8 14.2 2.5 9.2z" fill="currentColor"/><polygon points="8,7 9.6,9.5 8,11.6 6.4,9.5" fill="#141414" fill-opacity="0.5"/>',
  },
  normal: {
    badge: "bg-white/10 text-white/80 border-white/20",
    iconHex: "#d4d4d8",
    svgInner:
      '<circle cx="8" cy="8" r="5.5" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="8" cy="8" r="2.3" fill="currentColor"/>',
  },
}

const SVG_NS = "http://www.w3.org/2000/svg"
const DIAGRAM_ROW_H = 26
const DIAGRAM_SVG_W = 86

export function getElementDef(rawElem: string): ElementStyleDef {
  return ELEMENT_DEFS[rawElem.trim().toLowerCase()] || ELEMENT_DEFS.normal
}

export function getOfficialTypeIcon(rawElem: string): string {
  const normalized = (rawElem || "normal").trim().toLowerCase()
  const key = normalized === "flying" ? "wind" : normalized
  return ELEMENT_DEFS[key]
    ? `/img/yakkamon/types/type_${key}.svg`
    : "/img/yakkamon/types/type_normal.svg"
}

export function createElementIcon(rawElem: string, sizePx = 12): SVGSVGElement {
  const def = getElementDef(rawElem)
  const svg = document.createElementNS(SVG_NS, "svg")
  svg.setAttribute("viewBox", "0 0 16 16")
  svg.setAttribute("width", String(sizePx))
  svg.setAttribute("height", String(sizePx))
  svg.setAttribute("aria-hidden", "true")
  svg.style.color = def.iconHex
  svg.style.flexShrink = "0"
  svg.innerHTML = def.svgInner
  return svg
}

export function createElementPill(
  rawElem: string,
  options?: {
    size?: "xs" | "sm" | "md"
    rounded?: "pill" | "tag"
    fixedWidth?: boolean
    highlight?: boolean
    uppercase?: boolean
    lang?: YakkaLang
  },
): HTMLSpanElement {
  const def = getElementDef(rawElem)
  const size = options?.size ?? "sm"
  const rounded = options?.rounded ?? "tag"
  const lang: YakkaLang =
    options?.lang ??
    (typeof document !== "undefined" && document.documentElement.lang?.startsWith("es")
      ? "es"
      : "en")

  const sizeClass =
    size === "xs"
      ? "px-1.5 py-0.5 text-[9px] gap-1"
      : size === "md"
        ? "px-2 py-0.5 text-[11px] gap-1.5"
        : "px-2 py-0.5 text-[10px] gap-1"
  const roundClass = rounded === "pill" ? "rounded-full" : "rounded-md"
  const widthClass = options?.fixedWidth ? "w-[86px] justify-center" : ""
  const caseClass = options?.uppercase ? "uppercase" : "capitalize"
  const ringClass = options?.highlight ? "ring-1 ring-white/25 shadow-sm" : ""

  const pill = document.createElement("span")
  pill.className = `inline-flex items-center font-mono font-semibold border shrink-0 ${roundClass} ${sizeClass} ${widthClass} ${caseClass} ${def.badge} ${ringClass}`
  pill.appendChild(createElementIcon(rawElem, size === "xs" ? 10 : size === "md" ? 13 : 11))

  const label = document.createElement("span")
  label.textContent = localizeElementType(rawElem, lang)
  pill.appendChild(label)
  return pill
}

function createBranchConnectorSvg(params: {
  count: number
  direction: "out" | "in"
  strokeColor: string
  textColor: string
  multText: string
}): SVGSVGElement {
  const n = Math.max(1, params.count)
  const h = n * DIAGRAM_ROW_H
  const midY = h / 2

  const svg = document.createElementNS(SVG_NS, "svg")
  svg.setAttribute("viewBox", `0 0 ${DIAGRAM_SVG_W} ${h}`)
  svg.setAttribute("width", String(DIAGRAM_SVG_W))
  svg.setAttribute("height", String(h))
  svg.setAttribute("aria-hidden", "true")
  svg.className.baseVal = "shrink-0 block"

  const pillW = 34
  const pillH = 16

  if (params.direction === "out") {
    const lineIn = document.createElementNS(SVG_NS, "line")
    lineIn.setAttribute("x1", "1")
    lineIn.setAttribute("y1", String(midY))
    lineIn.setAttribute("x2", "7")
    lineIn.setAttribute("y2", String(midY))
    lineIn.setAttribute("stroke", params.strokeColor)
    lineIn.setAttribute("stroke-width", "1.75")
    svg.appendChild(lineIn)

    for (let i = 0; i < n; i++) {
      const ty = (i + 0.5) * DIAGRAM_ROW_H
      const path = document.createElementNS(SVG_NS, "path")
      path.setAttribute("d", `M 41 ${midY} C 56 ${midY}, 56 ${ty}, 76 ${ty}`)
      path.setAttribute("fill", "none")
      path.setAttribute("stroke", params.strokeColor)
      path.setAttribute("stroke-width", "1.6")
      path.setAttribute("stroke-opacity", "0.85")
      path.setAttribute("stroke-linecap", "round")
      svg.appendChild(path)

      const arrow = document.createElementNS(SVG_NS, "polygon")
      arrow.setAttribute("points", `75,${ty - 3.5} 83,${ty} 75,${ty + 3.5}`)
      arrow.setAttribute("fill", params.strokeColor)
      svg.appendChild(arrow)
    }

    appendMultiplierPill(
      svg,
      7,
      midY,
      pillW,
      pillH,
      params.strokeColor,
      params.textColor,
      params.multText,
    )
  } else {
    for (let i = 0; i < n; i++) {
      const ty = (i + 0.5) * DIAGRAM_ROW_H
      const path = document.createElementNS(SVG_NS, "path")
      path.setAttribute("d", `M 3 ${ty} C 20 ${ty}, 22 ${midY}, 39 ${midY}`)
      path.setAttribute("fill", "none")
      path.setAttribute("stroke", params.strokeColor)
      path.setAttribute("stroke-width", "1.6")
      path.setAttribute("stroke-opacity", "0.85")
      path.setAttribute("stroke-linecap", "round")
      svg.appendChild(path)
    }

    const lineOut = document.createElementNS(SVG_NS, "line")
    lineOut.setAttribute("x1", "73")
    lineOut.setAttribute("y1", String(midY))
    lineOut.setAttribute("x2", "78")
    lineOut.setAttribute("y2", String(midY))
    lineOut.setAttribute("stroke", params.strokeColor)
    lineOut.setAttribute("stroke-width", "1.75")
    svg.appendChild(lineOut)

    const arrow = document.createElementNS(SVG_NS, "polygon")
    arrow.setAttribute("points", `77,${midY - 3.5} 85,${midY} 77,${midY + 3.5}`)
    arrow.setAttribute("fill", params.strokeColor)
    svg.appendChild(arrow)

    appendMultiplierPill(
      svg,
      39,
      midY,
      pillW,
      pillH,
      params.strokeColor,
      params.textColor,
      params.multText,
    )
  }

  return svg
}

function appendMultiplierPill(
  svg: SVGSVGElement,
  x: number,
  midY: number,
  w: number,
  h: number,
  strokeColor: string,
  textColor: string,
  text: string,
) {
  const rect = document.createElementNS(SVG_NS, "rect")
  rect.setAttribute("x", String(x))
  rect.setAttribute("y", String(midY - h / 2))
  rect.setAttribute("width", String(w))
  rect.setAttribute("height", String(h))
  rect.setAttribute("rx", String(h / 2))
  rect.setAttribute("fill", "#0b0e12")
  rect.setAttribute("stroke", strokeColor)
  rect.setAttribute("stroke-width", "1.2")
  svg.appendChild(rect)

  const label = document.createElementNS(SVG_NS, "text")
  label.setAttribute("x", String(x + w / 2))
  label.setAttribute("y", String(midY + 3))
  label.setAttribute("text-anchor", "middle")
  label.setAttribute("fill", textColor)
  label.setAttribute("font-size", "9")
  label.setAttribute("font-weight", "700")
  label.setAttribute("font-family", "ui-monospace, SFMono-Regular, Menlo, monospace")
  label.textContent = text
  svg.appendChild(label)
}

export function createMatchupDiagramSection(
  rawType: string,
  summary: TypeMatchupSummary,
  i18n: MatchupDiagramI18n,
): HTMLElement {
  const wrapper = document.createElement("div")
  wrapper.className = "space-y-2 pt-1"

  const heading = document.createElement("div")
  heading.className = "text-[10px] font-mono uppercase tracking-wider text-terminal-muted"
  heading.textContent = i18n.matchupTitle
  wrapper.appendChild(heading)

  const cards: Array<{
    title: string
    multDetail: string
    multShort: string
    types: string[]
    direction: "out" | "in"
    titleClass: string
    badgeClass: string
    strokeColor: string
    textColor: string
  }> = [
    {
      title: i18n.matchupStrong,
      multDetail: i18n.matchupMultStrong,
      multShort: "125%",
      types: summary.strongVs,
      direction: "out",
      titleClass: "text-emerald-300",
      badgeClass: "bg-emerald-500/15 text-emerald-200 border-emerald-400/30",
      strokeColor: "#34d399",
      textColor: "#6ee7b7",
    },
    {
      title: i18n.matchupResists,
      multDetail: i18n.matchupMultResists,
      multShort: "75%",
      types: summary.resists,
      direction: "in",
      titleClass: "text-sky-300",
      badgeClass: "bg-sky-500/15 text-sky-200 border-sky-400/30",
      strokeColor: "#38bdf8",
      textColor: "#7dd3fc",
    },
    {
      title: i18n.matchupWeak,
      multDetail: i18n.matchupMultWeak,
      multShort: "125%",
      types: summary.weakTo,
      direction: "in",
      titleClass: "text-rose-300",
      badgeClass: "bg-rose-500/15 text-rose-200 border-rose-400/30",
      strokeColor: "#fb7185",
      textColor: "#fda4af",
    },
  ]

  for (const c of cards) {
    if (c.types.length === 0) continue

    const card = document.createElement("div")
    card.className =
      "bg-black/35 border border-white/[0.07] rounded-xl px-3 py-2 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5"

    const meta = document.createElement("div")
    meta.className =
      "flex flex-row sm:flex-col items-center sm:items-start justify-between sm:justify-center gap-1.5 shrink-0"

    const titleEl = document.createElement("div")
    titleEl.className = `text-[11px] font-mono font-bold uppercase tracking-wider ${c.titleClass}`
    titleEl.textContent = c.title
    meta.appendChild(titleEl)

    const multEl = document.createElement("span")
    multEl.className = `px-2 py-0.5 rounded-md text-[10px] font-mono font-semibold border whitespace-nowrap ${c.badgeClass}`
    multEl.textContent = c.multDetail
    meta.appendChild(multEl)

    card.appendChild(meta)

    const diagram = document.createElement("div")
    diagram.className = "flex items-center justify-center sm:justify-end shrink-0"

    const selfPill = createElementPill(rawType, {
      size: "sm",
      fixedWidth: true,
      highlight: true,
      lang: i18n.lang,
    })

    const targetCol = document.createElement("div")
    targetCol.className = "flex flex-col shrink-0"
    for (const elem of c.types) {
      const row = document.createElement("div")
      row.className = "h-[26px] flex items-center"
      row.appendChild(createElementPill(elem, { size: "sm", fixedWidth: true, lang: i18n.lang }))
      targetCol.appendChild(row)
    }

    const connector = createBranchConnectorSvg({
      count: c.types.length,
      direction: c.direction,
      strokeColor: c.strokeColor,
      textColor: c.textColor,
      multText: c.multShort,
    })

    if (c.direction === "out") {
      diagram.append(selfPill, connector, targetCol)
    } else {
      diagram.append(targetCol, connector, selfPill)
    }

    card.appendChild(diagram)
    wrapper.appendChild(card)
  }

  return wrapper
}
