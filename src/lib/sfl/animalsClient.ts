// ============================================================
// src/lib/sfl/animalsClient.ts
// Controlador cliente reactivo para /sfl-animales/ y /en/sfl-animals/.
// Responsabilidad única: conectar el DOM modular con el motor SSOT
// SflAnimals (animals.ts), SflUserState (state.ts) y SflMarket (market.ts).
// ============================================================

import {
  ORDERED_ANIMAL_IDS,
  ANIMAL_MAX_QUANTITIES,
  ANIMAL_CONSUMABLES,
  BEETLES_LIST,
  clampAnimalQuantity,
  computeTimeScaledProfit,
  formatCompactSignedFlower,
  formatCompactSignedUsd,
  formatCycleDaysLabel,
  calculateAnimalProgression,
  solveOptimalCarePlan,
  getTreatDurationCycles,
  getTreatUnitPrices,
  formatSflCompactCount,
  type AnimalId,
  type AnimalProgressionResult,
  type AppliedAnimalTreat,
  type OptimalCareObjective,
  type OptimalCarePlanResult,
} from "./animals"
import {
  SflUserState,
  type AnimalTreatApplication,
  type AnimalTreatType,
  type AnimalKillMode,
  type AnimalUserConfig,
} from "./state"
import * as SflMarket from "./market"

interface AnimalsBootPayload {
  marketPrices: Record<string, number>
  flowerUsd: number
  bettyRatio: number
  tabLabels: Record<AnimalId, string>
  labels: {
    resLabel: string
    affecLabel: string
    foodLabel: string
    surplusLabel: string
    totalProfitLabel: string
    avgProfitLabel: string
    levelPrefix: string
    dropdownFoodLabel: string
    levelLabel: string
    selectLabel: string
    optimalLabel: string
    honeyTreatPickLevel: string
    honeyTreatNoLvl1: string
    honeyShort: string
    treatHoneyLabel: string
    treatSaltLabel: string
    treatTruffleLabel: string
    treatSaltShort: string
    treatTruffleShort: string
    noBoostsActive: string
    roiLabel: string
    feedsUnit: string
    honeyTreatBtn: string
    mudBtn: string
    mudShort: string
    optimalFoodTooltipActive: string
    resetOptimalFoodTooltip: string
    optimalCareTooltipActive: string
    optimalCareTooltipApply: string
    optimalCareTooltipReset: string
    optimalCareDailyTooltipActive: string
    optimalCareDailyTooltipApply: string
    optimalCareDailyTooltipReset: string
    optimalCareNone: string
    treatMultiActive: string
    treatClickToRemove: string
    treatOverlapBlocked: string
    treatActiveTag: string
    killCoinsTooltip: string
    killGemsTooltip: string
    killTicketsTooltip: string
    killBristlesTooltip: string
    killMissingData: string
    timeProfitTooltip: string
    timeProfitInstantTooltip: string
    cyclePrefix: string
    daySingular: string
    dayPlural: string
    levelSingular: string
    levelPlural: string
    avgPerLevelTooltip: string
    purchaseCostTooltip: string
    purchaseTotalTooltip: string
    sleepTruffleTooltip: string
    sleepBaseTooltip: string
    speciesSingular: Record<AnimalId, string>
    speciesPlural: Record<AnimalId, string>
  }
}

const ALL_MARKET_NAMES_EXTRA = [
  "Egg",
  "Feather",
  "Wool",
  "Merino Wool",
  "Milk",
  "Leather",
  "Truffle",
  "Pig Bristles",
  "Corn",
  "Wheat",
  "Barley",
  "Kale",
  "Salt",
  "Honey",
  "Gem",
  "Wild Mushroom",
  "Magic Mushroom",
  "Stone",
  "Wood",
  "Iron",
  "Green Beetle",
  "Blue Beetle",
  "Pink Beetle",
  "Amber Beetle",
]

function escapeHtml(str: string): string {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
}

function formatFoodUnitsPrefix(units: number, isFree: boolean): string {
  if (isFree || units === 0) return "0x "
  if (units === 1) return ""
  return `${units}x `
}

function formatSignedNumber(val: number): string {
  return `${val >= 0 ? "+" : ""}${val.toFixed(4)}`
}

function formatSignedFlowerText(val: number): string {
  return `${formatSignedNumber(val)} $FLOWER`
}

function formatSignedUsd(val: number): string {
  return `${val >= 0 ? "+" : "-"}$${Math.abs(val).toFixed(4)} USD`
}

export function initAnimalsView(): void {
  const dataScript = document.getElementById("sflAnimalsBootData")
  if (!dataScript) return
  if ((dataScript as any).__animalsBooted) return
  ;(dataScript as any).__animalsBooted = true

  let boot: AnimalsBootPayload
  try {
    boot = JSON.parse(dataScript.textContent || "{}")
  } catch (err) {
    console.error("[SflAnimals] Failed to parse boot payload:", err)
    return
  }

  // Cargar preferencias locales de SflUserState (con migración automática de treatMode legacy)
  const loadConfig = (): AnimalUserConfig => {
    const prefs = SflUserState.getPreferences()
    const rawSchedules = prefs.animalConfig?.treatSchedules || {}
    const treatSchedules: Record<string, AnimalTreatApplication[]> = {}
    Object.entries(rawSchedules).forEach(([id, list]) => {
      if (Array.isArray(list)) {
        treatSchedules[id] = list
          .filter((item) => item && typeof item.startLevel === "number")
          .map((item) => ({ type: item.type, startLevel: Number(item.startLevel) }))
      }
    })

    const treatMode = JSON.parse(JSON.stringify(prefs.animalConfig?.treatMode || {}))
    ORDERED_ANIMAL_IDS.forEach((id) => {
      if (!treatSchedules[id] && typeof treatMode[id]?.startLevel === "number") {
        treatSchedules[id] = [
          {
            type: treatMode[id].type || "honey_treat",
            startLevel: Number(treatMode[id].startLevel),
          },
        ]
      }
    })

    const rawQuantities = prefs.animalConfig?.quantities || {}
    const quantities: Record<string, number> = {}
    ORDERED_ANIMAL_IDS.forEach((id) => {
      quantities[id] = clampAnimalQuantity(id, rawQuantities[id])
    })

    return {
      activeSpecies: prefs.animalConfig?.activeSpecies || "chicken",
      targetLevels: { ...(prefs.animalConfig?.targetLevels || {}) },
      selectedFoods: JSON.parse(JSON.stringify(prefs.animalConfig?.selectedFoods || {})),
      treatMode,
      treatSchedules,
      mudPigLevel:
        typeof prefs.animalConfig?.mudPigLevel === "number" ? prefs.animalConfig.mudPigLevel : null,
      killModes: { ...(prefs.animalConfig?.killModes || {}) },
      profitDisplayMode: prefs.animalConfig?.profitDisplayMode === "avg" ? "avg" : "total",
      quantities,
      manualBoosts: JSON.parse(JSON.stringify(prefs.animalConfig?.manualBoosts || {})),
    }
  }

  let animalConfig = loadConfig()
  const getAnimalQuantity = (animalId: AnimalId): number =>
    clampAnimalQuantity(animalId, animalConfig.quantities?.[animalId])
  const treatPickerActive: Record<string, boolean> = {}
  let mudPickerActive = false
  const progressionsCache: Partial<Record<AnimalId, AnimalProgressionResult>> = {}
  const optimalCareCache: Partial<Record<AnimalId, OptimalCarePlanResult>> = {}

  const saveConfig = () => {
    SflUserState.setPreferences({ animalConfig })
  }

  // Construcción de diccionario de precios vivo mezclando snapshot SSR + SflMarket KV
  const knownMarketKeys = new Set<string>([
    ...Object.keys(boot.marketPrices || {}),
    ...ALL_MARKET_NAMES_EXTRA,
  ])
  Object.values(ANIMAL_CONSUMABLES).forEach((c) => {
    c.options?.forEach((o) => knownMarketKeys.add(o.name))
    c.craftingIngredients?.forEach((i) => knownMarketKeys.add(i.name))
  })
  BEETLES_LIST.forEach((b) => knownMarketKeys.add(b.name))

  const getLiveMarketSnapshot = () => {
    const merged: Record<string, number> = { ...(boot.marketPrices || {}) }
    const hasRaw = Boolean(SflMarket.getRawData?.())
    if (hasRaw) {
      knownMarketKeys.forEach((name) => {
        const p = SflMarket.getItemPrice?.(name)
        if (typeof p === "number" && p > 0) {
          merged[name] = p
        }
      })
    }
    const flowerUsd =
      hasRaw && SflMarket.getFlowerPrice?.() > 0 ? SflMarket.getFlowerPrice() : boot.flowerUsd
    const bettyRatio =
      hasRaw && SflMarket.getBettyRatio?.() > 0 ? SflMarket.getBettyRatio() : boot.bettyRatio
    return { marketPrices: merged, flowerUsd, bettyRatio }
  }

  // Estado del dropdown flotante de alimentos (consultado fresco para soportar View Transitions)
  const getDropdown = () => document.getElementById("sflFoodDropdown")
  let activeTrigger: HTMLElement | null = null

  const closeDropdown = () => {
    const dropdown = getDropdown()
    if (dropdown) {
      dropdown.classList.add("hidden")
      dropdown.innerHTML = ""
    }
    activeTrigger = null
  }

  const switchActiveTab = (animalId: AnimalId, persist = true) => {
    if (!ORDERED_ANIMAL_IDS.includes(animalId)) return
    animalConfig.activeSpecies = animalId

    document.querySelectorAll<HTMLElement>(".animal-tab-btn").forEach((b) => {
      const isMatch = b.dataset.animalId === animalId
      b.classList.toggle("active", isMatch)
      b.classList.toggle("bg-emerald-500/20", isMatch)
      b.classList.toggle("text-emerald-400", isMatch)
      b.classList.toggle("border-emerald-500/40", isMatch)
      b.classList.toggle("bg-white/5", !isMatch)
      b.classList.toggle("text-white/50", !isMatch)
      b.classList.toggle("border-white/10", !isMatch)
    })

    document.querySelectorAll<HTMLElement>(".animal-panel").forEach((p) => {
      p.classList.toggle("hidden", p.dataset.animalId !== animalId)
    })

    document.querySelectorAll<HTMLElement>(".dash-species-card").forEach((card) => {
      const isMatch = card.dataset.animalId === animalId
      card.classList.toggle("bg-emerald-500/10", isMatch)
      card.classList.toggle("border-emerald-500/40", isMatch)
      card.classList.toggle("bg-black/30", !isMatch)
      card.classList.toggle("border-white/5", !isMatch)
    })

    if (persist) saveConfig()
    renderDashboard()
  }

  // Renderizado del Hero Dashboard en vivo
  const renderDashboard = () => {
    const snap = getLiveMarketSnapshot()
    const userState = SflUserState.getState()
    const allProgs = ORDERED_ANIMAL_IDS.map((id) => progressionsCache[id]).filter(
      Boolean,
    ) as AnimalProgressionResult[]
    if (!allProgs.length) return

    const best = [...allProgs].sort(
      (a, b) => b.totals.totalProfitFlower - a.totals.totalProfitFlower,
    )[0]
    const activeId = (animalConfig.activeSpecies as AnimalId) || "chicken"
    const active = progressionsCache[activeId] || allProgs[0]

    const bestImg = document.getElementById("dashBestAnimalImg") as HTMLImageElement | null
    const bestName = document.getElementById("dashBestAnimalName")
    const bestTarget = document.getElementById("dashBestAnimalTarget")
    const bestRoi = document.getElementById("dashBestAnimalRoi")
    const bestProfitFl = document.getElementById("dashBestProfitFlower")
    const bestProfitUsd = document.getElementById("dashBestProfitUsd")

    if (bestImg) {
      bestImg.src = best.icon
      bestImg.alt = best.name
    }
    if (bestName) bestName.textContent = boot.tabLabels[best.animalId] || best.name
    if (bestTarget) bestTarget.textContent = `1 → ${best.targetLevel}`
    if (bestRoi) bestRoi.textContent = `${boot.labels.roiLabel}: ${best.totals.roiPercent}%`
    if (bestProfitFl) {
      bestProfitFl.textContent = formatSignedFlowerText(best.totals.totalProfitFlower)
      bestProfitFl.classList.toggle("text-emerald-400", best.totals.totalProfitFlower >= 0)
      bestProfitFl.classList.toggle("text-rose-400", best.totals.totalProfitFlower < 0)
    }
    if (bestProfitUsd) bestProfitUsd.textContent = formatSignedUsd(best.totals.totalProfitUsd)

    const boostsCountEl = document.getElementById("dashActiveBoostsCount")
    if (boostsCountEl) {
      const count = active.modifiers.activeBoosts.length
      boostsCountEl.textContent = count > 0 ? String(count) : boot.labels.noBoostsActive
    }

    allProgs.forEach((prog) => {
      const card = document.querySelector<HTMLElement>(
        `.dash-species-card[data-animal-id="${prog.animalId}"]`,
      )
      if (!card) return
      const tEl = card.querySelector(".dash-card-target")
      const pEl = card.querySelector(".dash-card-profit")
      const mEl = card.querySelector(".dash-card-meta")
      if (tEl) tEl.textContent = `→${prog.targetLevel}`
      if (pEl) {
        pEl.textContent = formatSignedNumber(prog.totals.totalProfitFlower)
        pEl.classList.toggle("text-emerald-400", prog.totals.totalProfitFlower >= 0)
        pEl.classList.toggle("text-rose-400", prog.totals.totalProfitFlower < 0)
      }
      if (mEl) {
        mEl.textContent = `${prog.effectiveSleepHours}h · ${prog.totals.totalFeeds} ${boot.labels.feedsUnit}`
      }
    })

    const bettyEl = document.getElementById("dashBettyRatioVal")
    const flowerEl = document.getElementById("dashFlowerPriceVal")
    const treatEl = document.getElementById("dashTreatPricesVal")
    if (bettyEl) bettyEl.textContent = `1 : ${Math.round(snap.bettyRatio)}`
    if (flowerEl) flowerEl.textContent = `$${snap.flowerUsd.toFixed(4)} USD`
    if (treatEl) {
      const tp = getTreatUnitPrices(snap.marketPrices, snap.flowerUsd, snap.bettyRatio, userState)
      treatEl.textContent = `${tp.honeyTreatFlower.toFixed(4)} / ${tp.saltLickFlower.toFixed(4)} / ${tp.truffleSeasoningFlower.toFixed(4)}`
    }

    const activeBadge = document.getElementById("dashActiveBadge")
    const activeProfitFl = document.getElementById("dashActiveProfitFlower")
    const activeProfitUsd = document.getElementById("dashActiveProfitUsd")
    const activeCostFl = document.getElementById("dashActiveCostFlower")
    const activeCostUsd = document.getElementById("dashActiveCostUsd")
    const activeRevFl = document.getElementById("dashActiveRevenueFlower")
    const activeTimeFeeds = document.getElementById("dashActiveTimeFeeds")

    if (activeBadge) {
      activeBadge.textContent = `${boot.tabLabels[active.animalId] || active.name} · 1 → ${active.targetLevel}`
    }
    if (activeProfitFl) {
      activeProfitFl.textContent = formatSignedNumber(active.totals.totalProfitFlower)
      activeProfitFl.classList.toggle("text-emerald-400", active.totals.totalProfitFlower >= 0)
      activeProfitFl.classList.toggle("text-rose-400", active.totals.totalProfitFlower < 0)
    }
    if (activeProfitUsd) activeProfitUsd.textContent = formatSignedUsd(active.totals.totalProfitUsd)
    if (activeCostFl) activeCostFl.textContent = active.totals.totalCostFlower.toFixed(4)
    if (activeCostUsd) activeCostUsd.textContent = `$${active.totals.totalCostUsd.toFixed(4)} USD`
    if (activeRevFl) activeRevFl.textContent = `+${active.totals.totalRevenueFlower.toFixed(4)}`
    if (activeTimeFeeds) {
      activeTimeFeeds.textContent = `${active.totals.totalHours}h · ${active.totals.totalFeeds} ${boot.labels.feedsUnit}`
    }
  }

  const getTreatUiMeta = (type: AnimalTreatType) => {
    if (type === "salt_lick") {
      return {
        img: "/img/sunflowerland/animals/salt_lick.webp",
        name: boot.labels.treatSaltLabel,
        short: boot.labels.treatSaltShort,
        colorText: "text-cyan-400",
        borderActive: "border-cyan-400",
        bgActive: "bg-cyan-500/15",
        dotBg: "bg-cyan-400",
        switchActive: ["bg-cyan-500/20", "text-cyan-300"],
        dotGradStart:
          "from-cyan-300 via-cyan-400 to-cyan-500 border-cyan-100 ring-cyan-400/80 shadow-[0_0_14px_rgba(34,211,238,0.85)]",
        dotGradTail:
          "from-cyan-300/90 via-cyan-400/90 to-cyan-500/90 border-cyan-200/75 ring-cyan-400/60 shadow-[0_0_10px_rgba(34,211,238,0.6)]",
      }
    }
    if (type === "truffle_seasoning") {
      return {
        img: "/img/sunflowerland/animals/truffle_seasoning.webp",
        name: boot.labels.treatTruffleLabel,
        short: boot.labels.treatTruffleShort,
        colorText: "text-purple-400",
        borderActive: "border-purple-400",
        bgActive: "bg-purple-500/15",
        dotBg: "bg-purple-400",
        switchActive: ["bg-purple-500/20", "text-purple-300"],
        dotGradStart:
          "from-purple-300 via-purple-400 to-purple-500 border-purple-100 ring-purple-400/80 shadow-[0_0_14px_rgba(192,132,252,0.85)]",
        dotGradTail:
          "from-purple-300/90 via-purple-400/90 to-purple-500/90 border-purple-200/75 ring-purple-400/60 shadow-[0_0_10px_rgba(192,132,252,0.6)]",
      }
    }
    return {
      img: "/img/sunflowerland/animals/honey_treat.webp",
      name: boot.labels.treatHoneyLabel,
      short: boot.labels.honeyShort,
      colorText: "text-amber-400",
      borderActive: "border-amber-400",
      bgActive: "bg-amber-500/15",
      dotBg: "bg-amber-400",
      switchActive: ["bg-amber-500/20", "text-amber-300"],
      dotGradStart:
        "from-amber-300 via-amber-400 to-amber-500 border-amber-100 ring-amber-400/80 shadow-[0_0_14px_rgba(251,191,36,0.85)]",
      dotGradTail:
        "from-amber-300/90 via-amber-400/90 to-amber-500/90 border-amber-200/75 ring-amber-400/60 shadow-[0_0_10px_rgba(251,191,36,0.6)]",
    }
  }

  const formatTreatRange = (app: AppliedAnimalTreat): string =>
    app.endLevel > app.startLevel ? `${app.startLevel}-${app.endLevel}` : `${app.startLevel}`

  const KILL_MODE_ACTIVE_CLASSES: Record<AnimalKillMode, string[]> = {
    coins: [
      "bg-amber-500/15",
      "border-amber-400/55",
      "text-amber-300",
      "shadow-[0_0_8px_rgba(251,191,36,0.18)]",
    ],
    gems: [
      "bg-cyan-500/15",
      "border-cyan-400/55",
      "text-cyan-300",
      "shadow-[0_0_8px_rgba(34,211,238,0.18)]",
    ],
    tickets: [
      "bg-emerald-500/15",
      "border-emerald-400/55",
      "text-emerald-300",
      "shadow-[0_0_8px_rgba(16,185,129,0.18)]",
    ],
  }
  const KILL_MODE_INACTIVE_CLASSES = [
    "bg-black/50",
    "border-white/10",
    "text-white/50",
    "hover:text-white",
    "hover:border-white/25",
  ]

  const updateKillControlsUI = (prog: AnimalProgressionResult) => {
    const animalId = prog.animalId
    const kill = prog.kill

    const bristlesBadge = document.querySelector<HTMLElement>(
      `.kill-bristles-badge[data-animal="${animalId}"]`,
    )
    if (bristlesBadge && kill.bristles.available) {
      const bristlesValEl = bristlesBadge.querySelector<HTMLElement>(".kill-bristles-val")
      const effAmt = kill.bristles.effectiveAmount
      if (bristlesValEl) {
        bristlesValEl.textContent = effAmt > 0 ? String(effAmt) : "—"
        bristlesValEl.classList.toggle("text-purple-200", effAmt > 0)
        bristlesValEl.classList.toggle("text-white/30", effAmt <= 0)
      }
      bristlesBadge.title = boot.labels.killBristlesTooltip
        .replace("{lvl}", String(prog.targetLevel))
        .replace("{amt}", String(effAmt))
        .replace("{flower}", kill.bristles.flowerValue.toFixed(4))
    }

    document
      .querySelectorAll<HTMLButtonElement>(`.kill-mode-btn[data-animal="${animalId}"]`)
      .forEach((btn) => {
        const mode = (btn.dataset.killMode || "coins") as AnimalKillMode
        const isActive = kill.mode === mode
        btn.classList.toggle("active", isActive)
        btn.setAttribute("aria-pressed", isActive ? "true" : "false")

        Object.values(KILL_MODE_ACTIVE_CLASSES).forEach((clsList) =>
          btn.classList.remove(...clsList),
        )
        btn.classList.remove(...KILL_MODE_INACTIVE_CLASSES)
        if (isActive) {
          btn.classList.add(...KILL_MODE_ACTIVE_CLASSES[mode])
        } else {
          btn.classList.add(...KILL_MODE_INACTIVE_CLASSES)
        }

        const valEl = btn.querySelector<HTMLElement>(".kill-mode-val")
        const boltEl = btn.querySelector<HTMLElement>(".kill-coins-boost-bolt")
        let hasData = false

        if (mode === "coins") {
          hasData = kill.coins.effective !== null
          if (valEl) {
            valEl.textContent = hasData ? formatSflCompactCount(kill.coins.effective!) : "—"
          }
          if (boltEl) {
            boltEl.classList.toggle("hidden", !(hasData && kill.coins.multiplier > 1))
          }
          btn.title = hasData
            ? boot.labels.killCoinsTooltip
                .replace("{lvl}", String(prog.targetLevel))
                .replace("{amt}", formatSflCompactCount(kill.coins.effective!))
                .replace("{flower}", kill.coins.flowerValue.toFixed(4))
            : boot.labels.killMissingData.replace("{lvl}", String(prog.targetLevel))
        } else if (mode === "gems") {
          hasData = kill.gems.base !== null
          if (valEl) {
            valEl.textContent = hasData ? formatSflCompactCount(kill.gems.base!) : "—"
          }
          btn.title = hasData
            ? boot.labels.killGemsTooltip
                .replace("{lvl}", String(prog.targetLevel))
                .replace("{amt}", String(kill.gems.base))
                .replace("{flower}", kill.gems.flowerValue.toFixed(4))
            : boot.labels.killMissingData.replace("{lvl}", String(prog.targetLevel))
        } else {
          hasData = kill.tickets.base !== null
          if (valEl) {
            valEl.textContent = hasData ? formatSflCompactCount(kill.tickets.base!) : "—"
          }
          btn.title = hasData
            ? boot.labels.killTicketsTooltip
                .replace("{lvl}", String(prog.targetLevel))
                .replace("{amt}", String(kill.tickets.base))
            : boot.labels.killMissingData.replace("{lvl}", String(prog.targetLevel))
        }

        if (valEl) {
          valEl.classList.toggle("opacity-45", !hasData)
        }
      })
  }

  const updateTreatControlsUI = (prog: AnimalProgressionResult) => {
    const animalId = prog.animalId
    const treatType = prog.treatType
    const isPicking = Boolean(treatPickerActive[animalId])
    const appliedTreats = prog.appliedTreats || []
    const activeTypeApps = appliedTreats.filter((a) => a.type === treatType)
    const meta = getTreatUiMeta(treatType)
    const pickerDuration = getTreatDurationCycles(
      treatType,
      prog.modifiers.effective.vibraphoneMultiplier,
    )

    // Switch buttons (Honey / Salt Lick / Truffle) + dots indicadores de tipos activos
    document
      .querySelectorAll<HTMLElement>(`.treat-type-btn[data-animal="${animalId}"]`)
      .forEach((btn) => {
        const btnType = (btn.dataset.treatType || "honey_treat") as AnimalTreatType
        const isCurrent = btnType === treatType
        const btnMeta = getTreatUiMeta(btnType)
        btn.classList.toggle("active", isCurrent)
        btn.classList.remove(
          "bg-amber-500/20",
          "text-amber-300",
          "bg-cyan-500/20",
          "text-cyan-300",
          "bg-purple-500/20",
          "text-purple-300",
          "text-white/40",
        )
        if (isCurrent) {
          btn.classList.add(...btnMeta.switchActive)
        } else {
          btn.classList.add("text-white/40")
        }

        const hasTypeApplied = appliedTreats.some((a) => a.type === btnType)
        const switchDot = btn.querySelector<HTMLElement>(".treat-switch-dot")
        if (switchDot) {
          switchDot.classList.toggle("hidden", !hasTypeApplied)
        }
      })

    const clearTreatsBtn = document.querySelector<HTMLElement>(
      `.clear-treats-btn[data-animal="${animalId}"]`,
    )
    if (clearTreatsBtn) {
      clearTreatsBtn.classList.toggle("hidden", appliedTreats.length === 0)
    }

    const btn = document.querySelector<HTMLElement>(
      `.honey-treat-toggle-btn[data-animal="${animalId}"]`,
    )
    if (btn) {
      const iconEl = btn.querySelector<HTMLImageElement>(".treat-active-icon")
      const nameEl = btn.querySelector<HTMLElement>(".treat-active-name")
      const indicatorEl = btn.querySelector<HTMLElement>(".honey-treat-indicator")
      const badgeEl = btn.querySelector<HTMLElement>(".honey-treat-badge")
      const defaultTooltip = btn.dataset.defaultTooltip || btn.getAttribute("title") || ""
      if (!btn.dataset.defaultTooltip && defaultTooltip) {
        btn.dataset.defaultTooltip = defaultTooltip
      }

      if (iconEl) iconEl.src = meta.img
      if (nameEl) {
        nameEl.textContent = meta.name
        nameEl.className = `treat-active-name text-[10px] font-mono font-bold ${meta.colorText}`
      }

      btn.classList.remove(
        "bg-amber-500/20",
        "bg-amber-500/15",
        "bg-cyan-500/15",
        "bg-purple-500/15",
        "border-amber-400",
        "border-cyan-400",
        "border-purple-400",
        "ring-2",
        "ring-amber-400/50",
        "shadow-[0_0_10px_rgba(251,191,36,0.4)]",
      )
      btn.classList.add("bg-terminal-bg")

      if (isPicking) {
        btn.classList.add(
          meta.bgActive,
          meta.borderActive,
          "ring-2",
          "ring-amber-400/50",
          "shadow-[0_0_10px_rgba(251,191,36,0.4)]",
        )
        btn.classList.remove("bg-terminal-bg")
        if (badgeEl)
          badgeEl.className = `honey-treat-badge ml-0.5 w-2 h-2 rounded-full ${meta.dotBg} animate-ping`
        if (indicatorEl) {
          indicatorEl.textContent = boot.labels.honeyTreatPickLevel
          indicatorEl.className = `honey-treat-indicator text-[9px] font-mono font-bold ${meta.colorText} hidden sm:inline`
        }
        btn.title = btn.dataset.defaultTooltip || defaultTooltip
      } else if (activeTypeApps.length > 0) {
        const rangesJoined = activeTypeApps.map(formatTreatRange).join(", ")
        btn.classList.add(meta.bgActive, meta.borderActive)
        btn.classList.remove("bg-terminal-bg")
        if (badgeEl)
          badgeEl.className = `honey-treat-badge ml-0.5 w-2 h-2 rounded-full ${meta.dotBg}`
        if (indicatorEl) {
          if (activeTypeApps.length === 1) {
            indicatorEl.textContent = `${boot.labels.levelPrefix} ${rangesJoined} ${meta.short}`
          } else if (activeTypeApps.length === 2) {
            indicatorEl.textContent = `${boot.labels.levelPrefix} ${rangesJoined}`
          } else {
            indicatorEl.textContent = boot.labels.treatMultiActive.replace(
              "{count}",
              String(activeTypeApps.length),
            )
          }
          indicatorEl.className = `honey-treat-indicator text-[9px] font-mono ${meta.colorText} hidden sm:inline`
        }
        btn.title = `${meta.name}: ${boot.labels.levelPrefix} ${rangesJoined} ${meta.short}`
      } else {
        if (badgeEl)
          badgeEl.className = "honey-treat-badge ml-0.5 w-1.5 h-1.5 rounded-full bg-white/25"
        if (indicatorEl) {
          indicatorEl.textContent = meta.short
          indicatorEl.className =
            "honey-treat-indicator text-[9px] font-mono text-white/50 hidden sm:inline"
        }
        btn.title = btn.dataset.defaultTooltip || defaultTooltip
      }
    }

    // Bloque independiente de Mud (solo Cerdo, acumulable con treats, 1 nivel sin Vibraphone)
    if (animalId === "pig") {
      const mudBtn = document.querySelector<HTMLElement>(`.mud-picker-btn[data-animal="pig"]`)
      if (mudBtn) {
        const indicatorEl = mudBtn.querySelector<HTMLElement>(".mud-level-indicator")
        const dotEl = mudBtn.querySelector<HTMLElement>(".mud-status-dot")
        const mudLvl = prog.mudLevel

        mudBtn.classList.remove(
          "bg-amber-700/30",
          "bg-amber-700/20",
          "border-amber-400",
          "border-orange-400",
          "ring-2",
          "ring-orange-400/50",
          "shadow-[0_0_10px_rgba(234,88,12,0.4)]",
          "border-amber-700/40",
        )
        mudBtn.classList.add("bg-terminal-bg")

        if (mudPickerActive) {
          mudBtn.classList.add(
            "bg-amber-700/30",
            "border-orange-400",
            "ring-2",
            "ring-orange-400/50",
            "shadow-[0_0_10px_rgba(234,88,12,0.4)]",
          )
          mudBtn.classList.remove("bg-terminal-bg")
          if (dotEl) {
            dotEl.className =
              "mud-status-dot ml-0.5 w-2 h-2 rounded-full bg-orange-400 animate-ping"
          }
          if (indicatorEl) {
            indicatorEl.textContent = boot.labels.honeyTreatPickLevel
            indicatorEl.className =
              "mud-level-indicator text-[9px] font-mono font-bold text-orange-300 hidden sm:inline"
          }
        } else if (mudLvl !== null) {
          mudBtn.classList.add("bg-amber-700/20", "border-orange-400")
          mudBtn.classList.remove("bg-terminal-bg")
          if (dotEl) {
            dotEl.className = "mud-status-dot ml-0.5 w-2 h-2 rounded-full bg-orange-400"
          }
          if (indicatorEl) {
            indicatorEl.textContent = `${boot.labels.levelPrefix} ${mudLvl} ${boot.labels.mudShort}`
            indicatorEl.className =
              "mud-level-indicator text-[9px] font-mono text-amber-300 hidden sm:inline"
          }
        } else {
          mudBtn.classList.add("border-amber-700/40")
          if (dotEl) {
            dotEl.className = "mud-status-dot ml-0.5 w-1.5 h-1.5 rounded-full bg-white/25"
          }
          if (indicatorEl) {
            indicatorEl.textContent = boot.labels.mudShort
            indicatorEl.className =
              "mud-level-indicator text-[9px] font-mono text-white/50 hidden sm:inline"
          }
        }
      }
    }

    // Timeline Dots 1..15
    document
      .querySelectorAll<HTMLElement>(`.target-level-dot[data-animal="${animalId}"]`)
      .forEach((dot) => {
        const dLvl = Number(dot.dataset.targetLevel)
        const defaultTitle = dot.dataset.defaultTitle || ""
        const isMudModeHere = animalId === "pig" && mudPickerActive
        const isTarget = dLvl === prog.targetLevel
        const isBeforeTarget = dLvl < prog.targetLevel
        const hasMudHere = animalId === "pig" && prog.mudLevel !== null && dLvl === prog.mudLevel

        const appHere = appliedTreats.find((a) => dLvl >= a.startLevel && dLvl <= a.endLevel)
        const appMeta = appHere ? getTreatUiMeta(appHere.type) : null

        // En modo picker de treat, detectar niveles bloqueados por 0>1 o solapamiento
        let blockedTitle: string | null = null
        if (!isMudModeHere && isPicking) {
          if (appHere) {
            if (appHere.type !== treatType && appMeta) {
              blockedTitle = boot.labels.treatOverlapBlocked
                .replace("{treat}", appMeta.name)
                .replace("{range}", formatTreatRange(appHere))
            }
          } else if (
            treatType === "honey_treat" &&
            (dLvl === 1 || prog.modifiers.effective.isFreeFeed)
          ) {
            blockedTitle = boot.labels.honeyTreatNoLvl1
          } else {
            const candidateEnd = Math.min(15, dLvl + pickerDuration - 1)
            const overlap = appliedTreats.find(
              (a) => a.startLevel <= candidateEnd && a.endLevel >= dLvl,
            )
            if (overlap) {
              const overlapMeta = getTreatUiMeta(overlap.type)
              blockedTitle = boot.labels.treatOverlapBlocked
                .replace("{treat}", overlapMeta.name)
                .replace("{range}", formatTreatRange(overlap))
            }
          }
        }

        if (blockedTitle) {
          dot.title = blockedTitle
          dot.setAttribute("aria-disabled", "true")
          if (appMeta) {
            dot.className = isTarget
              ? `target-level-dot relative z-20 w-6 h-6 sm:w-6.5 sm:h-6.5 rounded-full flex items-center justify-center font-mono text-[10px] font-black select-none cursor-not-allowed opacity-45 transition-all duration-150 focus:outline-none bg-gradient-to-b text-black border-2 ${appMeta.dotGradTail}`
              : `target-level-dot relative z-10 w-5.5 h-5.5 sm:w-6 sm:h-6 rounded-full flex items-center justify-center font-mono text-[9px] font-black select-none cursor-not-allowed opacity-45 transition-all duration-150 focus:outline-none bg-gradient-to-b text-black border-2 ${appMeta.dotGradTail}`
          } else {
            dot.className = isTarget
              ? "target-level-dot relative z-20 w-6 h-6 sm:w-6.5 sm:h-6.5 rounded-full flex items-center justify-center font-mono text-[10px] font-black select-none cursor-not-allowed opacity-35 transition-all duration-150 focus:outline-none bg-emerald-400 text-black border-2 border-emerald-200"
              : "target-level-dot relative z-10 w-5 h-5 rounded-full flex items-center justify-center font-mono text-[9px] font-semibold select-none cursor-not-allowed opacity-35 transition-all duration-150 focus:outline-none bg-terminal-bg text-white/30 border border-white/10"
          }
          return
        }

        dot.removeAttribute("aria-disabled")

        if (appHere && appMeta) {
          const rangeStr = formatTreatRange(appHere)
          if (!isMudModeHere && isPicking && appHere.type === treatType) {
            dot.title = boot.labels.treatClickToRemove
              .replace("{treat}", appMeta.name)
              .replace("{range}", rangeStr)
          } else {
            const activeTag = boot.labels.treatActiveTag
              .replace("{treat}", appMeta.name)
              .replace("{range}", rangeStr)
            const extraTags = [activeTag, hasMudHere ? "Mud (+25% XP)" : ""]
              .filter(Boolean)
              .join(" · ")
            dot.title = defaultTitle ? `${defaultTitle} · ${extraTags}` : extraTags
          }

          const isBlockStart = dLvl === appHere.startLevel
          const grad = isBlockStart ? appMeta.dotGradStart : appMeta.dotGradTail
          const mudComboOutline = hasMudHere
            ? " outline outline-2 outline-orange-500 outline-offset-1"
            : ""

          dot.className = isTarget
            ? `target-level-dot relative z-20 w-6 h-6 sm:w-6.5 sm:h-6.5 rounded-full flex items-center justify-center font-mono text-[10px] font-black select-none cursor-pointer transition-all duration-150 focus:outline-none bg-gradient-to-b text-black border-2 ring-2 scale-115 ${grad}${mudComboOutline}`
            : `target-level-dot relative z-10 w-5.5 h-5.5 sm:w-6 sm:h-6 rounded-full flex items-center justify-center font-mono text-[9px] font-black select-none cursor-pointer transition-all duration-150 focus:outline-none bg-gradient-to-b text-black border-2 ring-2 scale-105 ${grad}${mudComboOutline}`
          return
        }

        if (defaultTitle) {
          dot.title = hasMudHere ? `${defaultTitle} · Mud (+25% XP)` : defaultTitle
        }

        if (hasMudHere) {
          const mudGrad =
            "from-orange-300 via-amber-600 to-amber-700 border-amber-200 ring-orange-500/85 shadow-[0_0_12px_rgba(234,88,12,0.8)]"
          dot.className = isTarget
            ? `target-level-dot relative z-20 w-6 h-6 sm:w-6.5 sm:h-6.5 rounded-full flex items-center justify-center font-mono text-[10px] font-black select-none cursor-pointer transition-all duration-150 focus:outline-none bg-gradient-to-b text-white border-2 ring-2 scale-115 ${mudGrad}`
            : `target-level-dot relative z-10 w-5.5 h-5.5 sm:w-6 sm:h-6 rounded-full flex items-center justify-center font-mono text-[9px] font-black select-none cursor-pointer transition-all duration-150 focus:outline-none bg-gradient-to-b text-white border-2 ring-2 scale-105 ${mudGrad}`
        } else if (isTarget) {
          dot.className =
            "target-level-dot relative z-20 w-6 h-6 sm:w-6.5 sm:h-6.5 rounded-full flex items-center justify-center font-mono text-[10px] font-black select-none cursor-pointer transition-all duration-150 focus:outline-none bg-emerald-400 text-black border-2 border-emerald-200 ring-2 ring-emerald-400/40 scale-110 shadow-[0_0_12px_rgba(52,211,153,0.65)]"
        } else if (isBeforeTarget) {
          dot.className =
            "target-level-dot relative z-10 w-5 h-5 rounded-full flex items-center justify-center font-mono text-[9px] font-semibold select-none cursor-pointer transition-all duration-150 focus:outline-none bg-terminal-surface text-emerald-400/90 border border-emerald-500/40 hover:border-emerald-400 hover:scale-110 hover:text-emerald-300"
        } else {
          dot.className =
            "target-level-dot relative z-10 w-5 h-5 rounded-full flex items-center justify-center font-mono text-[9px] font-medium select-none cursor-pointer transition-all duration-150 focus:outline-none bg-terminal-bg text-white/20 border border-white/[0.06] hover:bg-white/10 hover:text-white/60 hover:border-white/20"
        }
      })
  }

  // Renderizado completo de una especie en tarjeta + tabla
  const recalculateAnimal = (animalId: AnimalId) => {
    const snap = getLiveMarketSnapshot()
    const userState = SflUserState.getState()
    const selectedFoodsRaw = animalConfig.selectedFoods?.[animalId] || {}
    const selectedFoods: Record<number, string> = {}
    Object.entries(selectedFoodsRaw).forEach(([k, v]) => {
      selectedFoods[Number(k)] = v
    })
    const treat = animalConfig.treatMode?.[animalId]
    const treatApplications = animalConfig.treatSchedules?.[animalId] || []
    const rawKillMode = (animalConfig.killModes?.[animalId] || "coins") as AnimalKillMode
    const killMode: AnimalKillMode =
      animalId === "pig" && rawKillMode === "tickets" ? "coins" : rawKillMode
    const prog = calculateAnimalProgression(animalId, {
      marketPrices: snap.marketPrices,
      flowerPriceUsd: snap.flowerUsd,
      coinsPerFlower: snap.bettyRatio,
      userState,
      targetLevel: animalConfig.targetLevels?.[animalId] || 15,
      selectedFoods,
      treatType: treat?.type || "honey_treat",
      treatApplications,
      mudPigLevel: animalId === "pig" ? (animalConfig.mudPigLevel ?? null) : null,
      killMode,
      manualBoosts: animalConfig.manualBoosts?.[animalId] || null,
    })

    progressionsCache[animalId] = prog

    // 1. Header Card stats + manual inputs + reset buttons
    const quantity = getAnimalQuantity(animalId)
    const sleepHeader = document.querySelector<HTMLElement>(
      `.animal-sleep-hours-val[data-animal="${animalId}"]`,
    )
    if (sleepHeader) sleepHeader.textContent = `${prog.effectiveSleepHours}h`

    const savedTruffleHours = prog.totals.truffleSavedHours || 0
    const sleepDeltaEl = document.querySelector<HTMLElement>(
      `.animal-sleep-truffle-delta[data-animal="${animalId}"]`,
    )
    if (sleepDeltaEl) {
      sleepDeltaEl.classList.toggle("hidden", savedTruffleHours <= 0)
      sleepDeltaEl.textContent = `(-${savedTruffleHours}h)`
    }
    const sleepWrap = document.querySelector<HTMLElement>(
      `.animal-sleep-wrap[data-animal="${animalId}"]`,
    )
    if (sleepWrap) {
      sleepWrap.title =
        savedTruffleHours > 0
          ? boot.labels.sleepTruffleTooltip
              .replace("{base}", String(prog.effectiveSleepHours))
              .replace("{lvl}", String(prog.targetLevel))
              .replace("{total}", String(prog.totals.totalHours))
              .replace("{saved}", String(savedTruffleHours))
          : boot.labels.sleepBaseTooltip
              .replace("{base}", String(prog.effectiveSleepHours))
              .replace("{lvl}", String(prog.targetLevel))
              .replace("{total}", String(prog.totals.totalHours))
    }

    const totalCoinsScaled = prog.costCoins * quantity
    const purchaseCoinsEl = document.querySelector<HTMLElement>(
      `.animal-purchase-coins-val[data-animal="${animalId}"]`,
    )
    if (purchaseCoinsEl) {
      purchaseCoinsEl.textContent = formatSflCompactCount(totalCoinsScaled)
    }
    const purchaseWrap = document.querySelector<HTMLElement>(
      `.animal-purchase-cost-wrap[data-animal="${animalId}"]`,
    )
    if (purchaseWrap) {
      purchaseWrap.title = boot.labels.purchaseTotalTooltip
        .replace("{unitCoins}", String(prog.costCoins))
        .replace("{qty}", String(quantity))
        .replace("{totalCoins}", totalCoinsScaled.toLocaleString())
        .replace("{flower}", (prog.purchaseCostFlower * quantity).toFixed(4))
    }

    const freeBadge = document.querySelector<HTMLElement>(
      `.animal-free-feed-badge[data-animal="${animalId}"]`,
    )
    if (freeBadge) freeBadge.classList.toggle("hidden", !prog.modifiers.effective.isFreeFeed)

    const qtyInput = document.querySelector<HTMLInputElement>(
      `.animal-quantity-input[data-animal="${animalId}"]`,
    )
    if (qtyInput && document.activeElement !== qtyInput) {
      qtyInput.value = String(quantity)
    }

    // Sincronizar inputs numéricos (respetando overrides y foco actual)
    const fieldValues: Record<string, { val: number; isOverride: boolean }> = {
      food: {
        val: prog.modifiers.effective.foodMultiplier,
        isOverride: prog.modifiers.hasOverrides.food,
      },
      foodXp: {
        val: prog.modifiers.effective.foodXpMultiplier,
        isOverride: prog.modifiers.hasOverrides.foodXp,
      },
      careMultiplier: {
        val: prog.modifiers.effective.affectionMultiplier,
        isOverride: prog.modifiers.hasOverrides.careMultiplier,
      },
      primaryDrop: {
        val: prog.modifiers.effective.primaryFlatBonus,
        isOverride: prog.modifiers.hasOverrides.primaryDrop,
      },
      secondaryDrop: {
        val: prog.modifiers.effective.secondaryFlatBonus,
        isOverride: prog.modifiers.hasOverrides.secondaryDrop,
      },
    }

    Object.entries(fieldValues).forEach(([type, meta]) => {
      const input = document.querySelector<HTMLInputElement>(
        `.animal-boost-input[data-animal="${animalId}"][data-boost-type="${type}"]`,
      )
      if (input && document.activeElement !== input) {
        input.value = String(meta.val)
      }
      const box = input?.closest(".animal-boost-box")
      if (box) {
        box.classList.toggle("border-amber-400/70", meta.isOverride)
        box.classList.toggle("border-white/10", !meta.isOverride)
      }
      const resetBtn = document.querySelector<HTMLElement>(
        `.animal-boost-reset-btn[data-animal="${animalId}"][data-boost-type="${type}"]`,
      )
      if (resetBtn) {
        resetBtn.classList.toggle("hidden", !meta.isOverride)
      }
    })

    // Actualizar tooltips de careTools
    const sampleCareLvl = prog.levels.find((l) => l.affectionTools.length > 0)
    if (sampleCareLvl) {
      document
        .querySelectorAll<HTMLImageElement>(`.care-tool-icon[data-animal="${animalId}"]`)
        .forEach((icon) => {
          const toolId = icon.dataset.toolId
          const toolName = icon.dataset.toolName || ""
          const matched = sampleCareLvl.affectionTools.find((t) => t.id === toolId)
          if (matched) icon.title = `${matched.name} (+${matched.xp} XP)`
          else if (toolName) icon.title = toolName
        })
    }

    // 2. Actualizar filas 1..15 de la tabla
    prog.levels.forEach((lvl) => {
      const rows = document.querySelectorAll<HTMLElement>(
        `.animal-level-row[data-animal="${animalId}"][data-level="${lvl.toLevel}"]`,
      )
      rows.forEach((row) => {
        row.classList.toggle("opacity-35", lvl.toLevel > prog.targetLevel)

        const sleepEl = row.querySelector(".row-sleep-hours")
        if (sleepEl) sleepEl.textContent = `${lvl.sleepHours}h`

        row.querySelectorAll(".row-affection-xp").forEach((el) => {
          el.textContent = `+${lvl.affectionXp} XP`
        })
        row
          .querySelectorAll<HTMLImageElement>(".row-affection-tools-wrap img")
          .forEach((img, idx) => {
            const tData = lvl.affectionTools[idx]
            if (tData) img.title = `${tData.name} (${tData.percent}% · +${tData.xp} XP)`
          })

        row.querySelectorAll<HTMLImageElement>(".row-food-img").forEach((img) => {
          img.src = lvl.food.image
          img.alt = lvl.food.name
        })

        row.querySelectorAll<HTMLElement>(".row-food-overlay-wrap").forEach((wrap) => {
          if (lvl.food.ingredientImage) {
            wrap.innerHTML = `<img src="${escapeHtml(lvl.food.ingredientImage)}" alt="${escapeHtml(
              lvl.food.ingredientName || "",
            )}" title="${escapeHtml(
              lvl.food.ingredient,
            )}" class="absolute -bottom-1 -right-1 w-3 h-3 object-contain drop-shadow z-10" loading="lazy" />`
            wrap.classList.remove("hidden")
          } else {
            wrap.innerHTML = ""
            wrap.classList.add("hidden")
          }
        })

        const unitsPrefix = formatFoodUnitsPrefix(lvl.food.units, lvl.food.isFree)
        row.querySelectorAll<HTMLElement>(".row-food-name").forEach((el) => {
          el.textContent = `${unitsPrefix}${lvl.food.name}`
          el.title = lvl.food.ingredient
            ? `${lvl.food.name} (${lvl.food.ingredient})`
            : lvl.food.name
        })

        row.querySelectorAll<HTMLElement>(".row-honey-badge").forEach((b) => {
          const on = lvl.treatApplied === "honey_treat" && !lvl.food.isBeetle && !lvl.food.isFree
          b.classList.toggle("hidden", !on)
          b.classList.toggle("inline-flex", on)
        })
        row.querySelectorAll<HTMLElement>(".row-salt-badge").forEach((b) => {
          const on = lvl.treatApplied === "salt_lick"
          b.classList.toggle("hidden", !on)
          b.classList.toggle("inline-flex", on)
        })
        row.querySelectorAll<HTMLElement>(".row-truffle-badge").forEach((b) => {
          const on = lvl.treatApplied === "truffle_seasoning" && !lvl.isInstant
          b.classList.toggle("hidden", !on)
          b.classList.toggle("inline-flex", on)
        })
        row.querySelectorAll<HTMLElement>(".row-mud-badge").forEach((b) => {
          const on = Boolean(lvl.mudActive)
          b.classList.toggle("hidden", !on)
          b.classList.toggle("inline-flex", on)
        })
        if (lvl.isInstant) {
          const purchaseTitle = boot.labels.purchaseCostTooltip
            .replace("{coins}", String(prog.costCoins))
            .replace("{flower}", prog.purchaseCostFlower.toFixed(4))
          row.querySelectorAll<HTMLElement>(".row-purchase-badge").forEach((b) => {
            b.title = purchaseTitle
          })
        }

        row.querySelectorAll(".row-food-flower").forEach((el) => {
          el.textContent = lvl.food.costFlower.toFixed(4)
        })
        row.querySelectorAll(".row-food-usd").forEach((el) => {
          el.textContent = `$${lvl.food.costUsd.toFixed(4)} USD`
        })

        row.querySelectorAll(".row-xp-total").forEach((el) => {
          el.textContent = `+${lvl.totalAvailable} XP`
        })

        const breakdownText = `${lvl.residualXp} ${boot.labels.resLabel} + ${lvl.affectionXp} ${boot.labels.affecLabel} + ${lvl.totalFoodXp} ${boot.labels.foodLabel}`
        row.querySelectorAll<HTMLElement>(".row-xp-breakdown").forEach((el) => {
          el.textContent = breakdownText
          el.title = breakdownText
        })
        row.querySelectorAll(".row-xp-surplus").forEach((el) => {
          el.textContent = `(${boot.labels.surplusLabel} +${lvl.residualGenerated} XP)`
        })

        row.querySelectorAll<HTMLElement>(".row-resources-wrap").forEach((wrap) => {
          wrap.innerHTML = lvl.resources
            .map((r) => {
              const titleText = `${r.name} · ${(r.amount * r.unitPrice).toFixed(4)} $FLOWER`
              return `
              <div class="flex items-center gap-1 bg-white/5 px-1.5 py-0.5 rounded-md border border-white/5" title="${escapeHtml(titleText)}">
                <img src="${escapeHtml(r.image)}" alt="${escapeHtml(r.name)}" class="w-3.5 h-3.5 object-contain" />
                <span class="text-[11px] font-mono font-bold text-white">${r.amount}x</span>
              </div>
            `
            })
            .join("")
        })

        row.querySelectorAll(".row-yield-flower").forEach((el) => {
          el.textContent = `+${lvl.revenueFlower.toFixed(4)}`
        })
        row.querySelectorAll(".row-yield-usd").forEach((el) => {
          el.textContent = `+$${lvl.revenueUsd.toFixed(4)} USD`
        })

        const pfStr = formatSignedNumber(lvl.profitFlower)
        const puStr = `${formatSignedUsd(lvl.profitUsd)}`
        row.querySelectorAll(".row-profit-flower").forEach((el) => {
          el.textContent = pfStr
          el.classList.toggle("text-emerald-400", lvl.profitFlower >= 0)
          el.classList.toggle("text-rose-400", lvl.profitFlower < 0)
        })
        row.querySelectorAll(".row-profit-usd").forEach((el) => {
          el.textContent = puStr
          el.classList.toggle("text-emerald-400/80", lvl.profitUsd >= 0)
          el.classList.toggle("text-rose-400/80", lvl.profitUsd < 0)
        })
        row.querySelectorAll(".row-profit-badge").forEach((badge) => {
          badge.classList.toggle("bg-emerald-500/10", lvl.profitFlower >= 0)
          badge.classList.toggle("border-emerald-500/20", lvl.profitFlower >= 0)
          badge.classList.toggle("text-emerald-400", lvl.profitFlower >= 0)
          badge.classList.toggle("bg-rose-500/10", lvl.profitFlower < 0)
          badge.classList.toggle("border-rose-500/20", lvl.profitFlower < 0)
          badge.classList.toggle("text-rose-400", lvl.profitFlower < 0)
        })
      })
    })

    // 3. Profit acumulado / promedio por nivel de la tarjeta (multiplicado por cantidad de animales)
    const isAvgMode = animalConfig.profitDisplayMode === "avg"
    const totalScaledFlower = prog.totals.totalProfitFlower * quantity
    const totalScaledUsd = prog.totals.totalProfitUsd * quantity
    const avgLevelFlower = totalScaledFlower / Math.max(1, prog.targetLevel)
    const avgLevelUsd = totalScaledUsd / Math.max(1, prog.targetLevel)
    const speciesWord =
      quantity === 1
        ? boot.labels.speciesSingular?.[animalId] || animalId
        : boot.labels.speciesPlural?.[animalId] || animalId
    const qtyCountText = `${quantity} ${speciesWord}`

    const timeProfit = computeTimeScaledProfit(
      prog.totals.totalProfitFlower,
      prog.totals.totalProfitUsd,
      prog.totals.totalHours,
      quantity,
    )

    const totalBadgeEl = document.querySelector(
      `.animal-total-profit-badge[data-animal="${animalId}"]`,
    )
    const badgeTotalView = document.querySelector<HTMLElement>(
      `.profit-badge-total-view[data-animal="${animalId}"]`,
    )
    const badgeDailyView = document.querySelector<HTMLElement>(
      `.profit-badge-daily-view[data-animal="${animalId}"]`,
    )
    if (badgeTotalView) badgeTotalView.classList.toggle("hidden", isAvgMode)
    if (badgeDailyView) {
      badgeDailyView.classList.toggle("hidden", !isAvgMode)
      badgeDailyView.title =
        timeProfit.dailyFlower !== null && timeProfit.monthlyFlower !== null
          ? boot.labels.timeProfitTooltip
              .replace("{hours}", String(timeProfit.totalHours))
              .replace("{days}", String(timeProfit.totalDays))
              .replace("{dailyFlower}", formatSignedNumber(timeProfit.dailyFlower))
              .replace("{dailyUsd}", formatSignedUsd(timeProfit.dailyUsd || 0))
              .replace("{monthlyFlower}", formatSignedNumber(timeProfit.monthlyFlower))
              .replace("{monthlyUsd}", formatSignedUsd(timeProfit.monthlyUsd || 0))
          : boot.labels.timeProfitInstantTooltip
    }

    const totalFlEl = document.querySelector(
      `.animal-total-profit-flower[data-animal="${animalId}"]`,
    )
    const totalUsdEl = document.querySelector(`.animal-total-profit-usd[data-animal="${animalId}"]`)
    const cardBtnEl = document.querySelector(`.animal-profit-card-btn[data-animal="${animalId}"]`)
    const modeIconEl = cardBtnEl?.querySelector<HTMLElement>(".animal-profit-mode-icon")
    if (totalFlEl) totalFlEl.textContent = formatSignedNumber(totalScaledFlower)
    if (totalUsdEl) totalUsdEl.textContent = formatSignedUsd(totalScaledUsd)

    const badgePositive = isAvgMode
      ? (timeProfit.dailyFlower ?? totalScaledFlower) >= 0
      : totalScaledFlower >= 0
    if (totalBadgeEl) {
      totalBadgeEl.classList.toggle("bg-emerald-500/10", badgePositive)
      totalBadgeEl.classList.toggle("border-emerald-500/20", badgePositive)
      totalBadgeEl.classList.toggle("text-emerald-400", badgePositive)
      totalBadgeEl.classList.toggle("bg-rose-500/10", !badgePositive)
      totalBadgeEl.classList.toggle("border-rose-500/20", !badgePositive)
      totalBadgeEl.classList.toggle("text-rose-400", !badgePositive)
    }
    if (modeIconEl) {
      modeIconEl.classList.toggle("text-emerald-400", isAvgMode)
      modeIconEl.classList.toggle("text-white/40", !isAvgMode)
    }

    const titleEl = document.querySelector(`.animal-total-profit-title[data-animal="${animalId}"]`)
    if (titleEl) {
      titleEl.textContent = isAvgMode ? boot.labels.avgProfitLabel : boot.labels.totalProfitLabel
    }

    const totalContextBar = document.querySelector<HTMLElement>(
      `.animal-total-context-bar[data-animal="${animalId}"]`,
    )
    if (totalContextBar) totalContextBar.classList.toggle("hidden", isAvgMode)

    const cycleRangeEl = document.querySelector<HTMLElement>(
      `.animal-cycle-range-label[data-animal="${animalId}"]`,
    )
    if (cycleRangeEl) {
      cycleRangeEl.textContent = `${boot.labels.cyclePrefix} 1 → ${prog.targetLevel}`
    }
    const cycleDaysEl = document.querySelector<HTMLElement>(
      `.animal-cycle-days-label[data-animal="${animalId}"]`,
    )
    if (cycleDaysEl) {
      cycleDaysEl.textContent = formatCycleDaysLabel(
        prog.totals.totalHours,
        boot.labels.daySingular,
        boot.labels.dayPlural,
      )
      cycleDaysEl.title = `${prog.totals.totalHours}h`
    }

    const updateTimeVal = (selector: string, val: number | null) => {
      const el = document.querySelector<HTMLElement>(`${selector}[data-animal="${animalId}"]`)
      if (!el) return
      el.textContent = formatCompactSignedFlower(val)
      el.classList.toggle("text-white/40", val === null)
    }
    const updateTimeUsd = (selector: string, val: number | null) => {
      const el = document.querySelector<HTMLElement>(`${selector}[data-animal="${animalId}"]`)
      if (!el) return
      el.textContent = formatCompactSignedUsd(val)
    }
    updateTimeVal(".animal-daily-profit", timeProfit.dailyFlower)
    updateTimeUsd(".animal-daily-usd", timeProfit.dailyUsd)
    updateTimeVal(".animal-monthly-profit", timeProfit.monthlyFlower)
    updateTimeUsd(".animal-monthly-usd", timeProfit.monthlyUsd)

    const levelWord = prog.targetLevel === 1 ? boot.labels.levelSingular : boot.labels.levelPlural
    const avgContextBar = document.querySelector<HTMLElement>(
      `.animal-avg-context-bar[data-animal="${animalId}"]`,
    )
    if (avgContextBar) avgContextBar.classList.toggle("hidden", !isAvgMode)
    const avgQtyLevelsEl = document.querySelector<HTMLElement>(
      `.animal-avg-qty-levels-label[data-animal="${animalId}"]`,
    )
    if (avgQtyLevelsEl) {
      avgQtyLevelsEl.textContent = `${qtyCountText} / ${prog.targetLevel} ${levelWord}`
      avgQtyLevelsEl.classList.toggle("text-emerald-300", quantity > 1)
      avgQtyLevelsEl.classList.toggle("text-emerald-300/90", quantity <= 1)
    }

    const totalFooterEl = document.querySelector<HTMLElement>(
      `.animal-total-profit-footer[data-animal="${animalId}"]`,
    )
    const avgFooterEl = document.querySelector<HTMLElement>(
      `.animal-avg-profit-footer[data-animal="${animalId}"]`,
    )
    if (totalFooterEl) totalFooterEl.classList.toggle("hidden", isAvgMode)
    if (avgFooterEl) {
      avgFooterEl.classList.toggle("hidden", !isAvgMode)
      avgFooterEl.title = boot.labels.avgPerLevelTooltip
        .replace("{flower}", formatSignedFlowerText(avgLevelFlower))
        .replace("{usd}", formatSignedUsd(avgLevelUsd))
    }

    const avgFlEl = document.querySelector<HTMLElement>(
      `.animal-avg-profit-flower[data-animal="${animalId}"]`,
    )
    if (avgFlEl) {
      avgFlEl.textContent = formatSignedNumber(avgLevelFlower)
      avgFlEl.classList.toggle("text-emerald-400", avgLevelFlower >= 0)
      avgFlEl.classList.toggle("text-rose-400", avgLevelFlower < 0)
    }
    const avgUsdEl = document.querySelector<HTMLElement>(
      `.animal-avg-profit-usd[data-animal="${animalId}"]`,
    )
    if (avgUsdEl) {
      avgUsdEl.textContent = `${avgLevelUsd >= 0 ? "+" : "-"}$${Math.abs(avgLevelUsd).toFixed(4)}`
    }

    const footerLeftEl = document.querySelector<HTMLElement>(
      `.animal-profit-footer-left[data-animal="${animalId}"]`,
    )
    const footerRightEl = document.querySelector<HTMLElement>(
      `.animal-profit-footer-right[data-animal="${animalId}"]`,
    )
    if (footerLeftEl) {
      footerLeftEl.textContent = qtyCountText
      footerLeftEl.classList.toggle("text-emerald-300", quantity > 1)
      footerLeftEl.classList.toggle("text-emerald-300/90", quantity <= 1)
    }
    if (footerRightEl) {
      const roi = prog.totals.roiPercent
      footerRightEl.textContent = `ROI ${roi >= 0 ? "+" : ""}${roi}%`
      footerRightEl.classList.toggle("text-emerald-400/90", roi >= 0)
      footerRightEl.classList.toggle("text-rose-400/90", roi < 0)
    }
    const targetNumEl = document.querySelector(`.target-level-number[data-animal="${animalId}"]`)
    if (targetNumEl) {
      targetNumEl.textContent = `${boot.labels.levelPrefix} ${prog.targetLevel}`
    }
    const progressBar = document.querySelector<HTMLElement>(
      `.target-level-progress-bar[data-animal="${animalId}"]`,
    )
    if (progressBar) {
      const pct = Math.max(0, Math.min(100, ((prog.targetLevel - 1) / 14) * 100))
      progressBar.style.width = `${pct}%`
    }

    updateTreatControlsUI(prog)
    updateKillControlsUI(prog)

    // Botón "Alimento óptimo" si el usuario cambió comida manualmente
    const customFoodCount = Object.keys(selectedFoods).length
    const hasFoodOverrides = customFoodCount > 0
    document
      .querySelectorAll<HTMLButtonElement>(`.reset-optimal-food-btn[data-animal="${animalId}"]`)
      .forEach((btn) => {
        btn.disabled = !hasFoodOverrides
        btn.title = hasFoodOverrides
          ? boot.labels.resetOptimalFoodTooltip
          : boot.labels.optimalFoodTooltipActive

        btn.classList.toggle("bg-amber-500/15", hasFoodOverrides)
        btn.classList.toggle("hover:bg-amber-500/25", hasFoodOverrides)
        btn.classList.toggle("border-amber-400/50", hasFoodOverrides)
        btn.classList.toggle("hover:border-amber-400", hasFoodOverrides)
        btn.classList.toggle("text-amber-300", hasFoodOverrides)
        btn.classList.toggle("shadow-[0_0_12px_rgba(251,191,36,0.16)]", hasFoodOverrides)
        btn.classList.toggle("cursor-pointer", hasFoodOverrides)

        btn.classList.toggle("bg-terminal-bg/60", !hasFoodOverrides)
        btn.classList.toggle("border-white/10", !hasFoodOverrides)
        btn.classList.toggle("text-white/40", !hasFoodOverrides)
        btn.classList.toggle("cursor-default", !hasFoodOverrides)

        const iconEl = btn.querySelector<SVGElement>(".reset-optimal-food-icon")
        if (iconEl) {
          iconEl.classList.toggle("text-amber-300", hasFoodOverrides)
          iconEl.classList.toggle("group-hover:-rotate-45", hasFoodOverrides)
          iconEl.classList.toggle("text-emerald-400/60", !hasFoodOverrides)
        }

        const countEl = btn.querySelector<HTMLElement>(".reset-optimal-food-count")
        if (countEl) {
          countEl.textContent = String(customFoodCount)
          countEl.classList.toggle("hidden", !hasFoodOverrides)
        }
      })

    // Botón "Cuidado óptimo" (según modo de la tarjeta: Profit Total $/ciclo vs Profit Promedio $/día)
    const careObjective: OptimalCareObjective = isAvgMode ? "daily" : "total"
    const hasCustomCare =
      prog.appliedTreats.length > 0 || (animalId === "pig" && prog.mudLevel !== null)
    const optimalCare = solveOptimalCarePlan(animalId, {
      marketPrices: snap.marketPrices,
      flowerPriceUsd: snap.flowerUsd,
      coinsPerFlower: snap.bettyRatio,
      userState,
      targetLevel: animalConfig.targetLevels?.[animalId] || 15,
      selectedFoods,
      killMode,
      manualBoosts: animalConfig.manualBoosts?.[animalId] || null,
      precomputedBaseProgression: hasCustomCare ? undefined : prog,
      optimalCareObjective: careObjective,
    })
    optimalCareCache[animalId] = optimalCare

    const sameMud = animalId !== "pig" || (prog.mudLevel ?? null) === (optimalCare.mudLevel ?? null)
    const sameTreats =
      prog.appliedTreats.length === optimalCare.appliedTreats.length &&
      prog.appliedTreats.every((a, i) => {
        const b = optimalCare.appliedTreats[i]
        return b && a.type === b.type && a.startLevel === b.startLevel
      })
    const isOptimalCareActive = sameMud && sameTreats

    const optCareCount = optimalCare.appliedTreats.length + (optimalCare.mudLevel !== null ? 1 : 0)
    const curCareCount =
      prog.appliedTreats.length + (animalId === "pig" && prog.mudLevel !== null ? 1 : 0)
    const isPureUpgrade = !isOptimalCareActive && curCareCount === 0 && optCareCount > 0
    const isCareOverrideReset = !isOptimalCareActive && !isPureUpgrade

    const careParts = optimalCare.appliedTreats.map(
      (a) => `${getTreatUiMeta(a.type).name} ${boot.labels.levelPrefix} ${formatTreatRange(a)}`,
    )
    if (animalId === "pig" && optimalCare.mudLevel !== null) {
      careParts.push(`${boot.labels.mudBtn} ${boot.labels.levelPrefix} ${optimalCare.mudLevel}`)
    }
    const careSummaryText =
      careParts.length > 0 ? careParts.join(", ") : boot.labels.optimalCareNone

    const careTooltipDelta =
      careObjective === "daily" && optimalCare.dailyDeltaFlower !== null
        ? formatSignedFlowerText(optimalCare.dailyDeltaFlower * quantity)
        : formatSignedFlowerText(optimalCare.profitDeltaFlower * quantity)

    document
      .querySelectorAll<HTMLButtonElement>(`.apply-optimal-care-btn[data-animal="${animalId}"]`)
      .forEach((btn) => {
        btn.disabled = isOptimalCareActive
        btn.title = isOptimalCareActive
          ? careObjective === "daily"
            ? boot.labels.optimalCareDailyTooltipActive
            : boot.labels.optimalCareTooltipActive
          : isPureUpgrade
            ? (careObjective === "daily"
                ? boot.labels.optimalCareDailyTooltipApply
                : boot.labels.optimalCareTooltipApply
              )
                .replace("{summary}", careSummaryText)
                .replace("{delta}", careTooltipDelta)
            : (careObjective === "daily"
                ? boot.labels.optimalCareDailyTooltipReset
                : boot.labels.optimalCareTooltipReset
              )
                .replace("{summary}", careSummaryText)
                .replace("{delta}", careTooltipDelta)

        btn.classList.toggle("bg-emerald-500/15", isPureUpgrade)
        btn.classList.toggle("hover:bg-emerald-500/25", isPureUpgrade)
        btn.classList.toggle("border-emerald-400/50", isPureUpgrade)
        btn.classList.toggle("hover:border-emerald-400", isPureUpgrade)
        btn.classList.toggle("text-emerald-300", isPureUpgrade)
        btn.classList.toggle("shadow-[0_0_12px_rgba(52,211,153,0.16)]", isPureUpgrade)

        btn.classList.toggle("bg-amber-500/15", isCareOverrideReset)
        btn.classList.toggle("hover:bg-amber-500/25", isCareOverrideReset)
        btn.classList.toggle("border-amber-400/50", isCareOverrideReset)
        btn.classList.toggle("hover:border-amber-400", isCareOverrideReset)
        btn.classList.toggle("text-amber-300", isCareOverrideReset)
        btn.classList.toggle("shadow-[0_0_12px_rgba(251,191,36,0.16)]", isCareOverrideReset)

        btn.classList.toggle("cursor-pointer", !isOptimalCareActive)
        btn.classList.toggle("bg-terminal-bg/60", isOptimalCareActive)
        btn.classList.toggle("border-white/10", isOptimalCareActive)
        btn.classList.toggle("text-white/40", isOptimalCareActive)
        btn.classList.toggle("cursor-default", isOptimalCareActive)

        const iconEl = btn.querySelector<SVGElement>(".apply-optimal-care-icon")
        if (iconEl) {
          iconEl.classList.toggle("text-emerald-300", isPureUpgrade)
          iconEl.classList.toggle("text-amber-300", isCareOverrideReset)
          iconEl.classList.toggle("text-emerald-400/60", isOptimalCareActive)
          iconEl.classList.toggle("group-hover:scale-110", !isOptimalCareActive)
        }

        const countEl = btn.querySelector<HTMLElement>(".apply-optimal-care-count")
        if (countEl) {
          const showBadge = !isOptimalCareActive && optCareCount > 0
          countEl.textContent = String(optCareCount)
          countEl.classList.toggle("hidden", !showBadge)
          countEl.classList.toggle("bg-emerald-500/25", isPureUpgrade)
          countEl.classList.toggle("text-emerald-200", isPureUpgrade)
          countEl.classList.toggle("border-emerald-400/40", isPureUpgrade)
          countEl.classList.toggle("bg-amber-500/25", isCareOverrideReset)
          countEl.classList.toggle("text-amber-200", isCareOverrideReset)
          countEl.classList.toggle("border-amber-400/40", isCareOverrideReset)
        }
      })
  }

  const recalculateAll = () => {
    ORDERED_ANIMAL_IDS.forEach((id) => recalculateAnimal(id))
    renderDashboard()
    if (activeTrigger) closeDropdown()
  }

  // Dropdown flotante de selección de alimento
  const openDropdown = (trigger: HTMLElement, animalId: AnimalId, level: number) => {
    const dropdown = getDropdown()
    if (!dropdown) return
    if (activeTrigger === trigger) {
      closeDropdown()
      return
    }
    activeTrigger = trigger

    const prog = progressionsCache[animalId]
    const lvlObj = prog?.levels.find((l) => l.level === level)
    if (!lvlObj || !lvlObj.options.length) return

    dropdown.innerHTML = `
      <div class="px-2 py-1 text-[10px] font-mono text-white/40 uppercase tracking-wider border-b border-white/5 flex justify-between">
        <span>${escapeHtml(boot.labels.dropdownFoodLabel)} (${escapeHtml(boot.labels.levelLabel)} ${level - 1} &gt; ${level})</span>
        <span>${escapeHtml(boot.labels.selectLabel)}</span>
      </div>
      <div class="flex flex-col gap-1 mt-1">
        ${lvlObj.options
          .map((opt) => {
            const isSelected = opt.id === lvlObj.selectedFoodId
            const unitsDisplay = opt.isFree
              ? "0x"
              : opt.effectivePerFeed !== 1
                ? `${opt.effectivePerFeed}x`
                : "1x"
            return `
            <button
              type="button"
              class="food-option-btn w-full text-left flex items-center justify-between gap-2 p-2 rounded-xl border transition-all cursor-pointer ${
                isSelected
                  ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-300"
                  : "bg-white/[0.02] border-white/5 hover:bg-white/[0.06] text-white"
              }"
              data-animal="${animalId}"
              data-level="${level}"
              data-food-id="${escapeHtml(opt.id)}"
            >
              <div class="flex items-center gap-2 min-w-0">
                <div class="relative shrink-0">
                  <img src="${escapeHtml(opt.image)}" class="w-6 h-6 object-contain" alt="${escapeHtml(opt.name)}" />
                  ${
                    opt.ingredientImage
                      ? `<img src="${escapeHtml(opt.ingredientImage)}" class="absolute -bottom-1 -right-1 w-3.5 h-3.5 object-contain" alt="" />`
                      : ""
                  }
                </div>
                <div class="flex flex-col min-w-0">
                  <div class="flex items-center gap-1.5">
                    <span class="text-xs font-semibold truncate">${escapeHtml(unitsDisplay)} ${escapeHtml(opt.name)}</span>
                    ${
                      opt.isOptimal
                        ? `<span class="text-[8px] font-mono font-bold px-1 py-0.2 rounded bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">${escapeHtml(
                            boot.labels.optimalLabel,
                          )}</span>`
                        : ""
                    }
                  </div>
                  <span class="text-[10px] font-mono text-white/40 truncate">${escapeHtml(opt.ingredient)} · ${opt.effectiveXp} XP</span>
                </div>
              </div>
              <div class="flex flex-col items-end shrink-0 font-mono text-[10px]">
                <span class="text-emerald-400 font-bold">${opt.costPerFeed.toFixed(4)} $FLOWER</span>
                <span class="text-white/40">${
                  opt.effectiveXp > 0 ? opt.costPerXp.toFixed(5) : "0"
                }/XP</span>
              </div>
            </button>
          `
          })
          .join("")}
      </div>
    `

    dropdown.classList.remove("hidden")
    const rect = trigger.getBoundingClientRect()
    const ddWidth = 288
    let left = rect.left
    let top = rect.bottom + 6
    if (left + ddWidth > window.innerWidth - 12) left = window.innerWidth - ddWidth - 12
    if (left < 12) left = 12
    if (top + 320 > window.innerHeight) {
      top = Math.max(12, rect.top - Math.min(320, dropdown.scrollHeight || 280) - 6)
    }
    dropdown.style.left = `${left}px`
    dropdown.style.top = `${top}px`
  }

  // Registrar handlers delegados activos para soportar navegaciones SPA / View Transitions
  const controller = {
    handleInput(e: Event) {
      const target = e.target as HTMLElement | null
      if (!target) return

      const qtyInput = target.closest<HTMLInputElement>(".animal-quantity-input")
      if (qtyInput) {
        const animalId = qtyInput.dataset.animal as AnimalId | undefined
        if (!animalId) return
        const maxQty = ANIMAL_MAX_QUANTITIES[animalId] || 35
        const rawStr = qtyInput.value.trim()
        if (!animalConfig.quantities) animalConfig.quantities = {}
        if (rawStr === "") {
          animalConfig.quantities[animalId] = 1
          saveConfig()
          recalculateAnimal(animalId)
          return
        }
        const parsed = Math.floor(Number(rawStr))
        if (!Number.isFinite(parsed)) return
        const clamped = clampAnimalQuantity(animalId, parsed)
        if (parsed > maxQty) {
          qtyInput.value = String(maxQty)
        }
        animalConfig.quantities[animalId] = clamped
        saveConfig()
        recalculateAnimal(animalId)
        return
      }

      const input = target.closest<HTMLInputElement>(".animal-boost-input")
      if (!input) return
      const animalId = input.dataset.animal as AnimalId | undefined
      const boostType = input.dataset.boostType
      if (!animalId || !boostType) return

      const rawStr = input.value.trim()
      const parsed = rawStr === "" ? NaN : parseFloat(rawStr)
      if (!animalConfig.manualBoosts) animalConfig.manualBoosts = {}
      if (!animalConfig.manualBoosts[animalId]) animalConfig.manualBoosts[animalId] = {}

      if (isNaN(parsed)) {
        ;(animalConfig.manualBoosts[animalId] as any)[boostType] = null
      } else {
        ;(animalConfig.manualBoosts[animalId] as any)[boostType] = parsed
      }

      saveConfig()
      recalculateAnimal(animalId)
      renderDashboard()
    },
    handleClick(e: Event) {
      const target = e.target as HTMLElement | null
      if (!target) return

      const tabBtn = target.closest<HTMLElement>(".animal-tab-btn, .dash-species-card")
      if (tabBtn && tabBtn.dataset.animalId) {
        switchActiveTab(tabBtn.dataset.animalId as AnimalId)
        return
      }

      const resetBtn = target.closest<HTMLElement>(".animal-boost-reset-btn")
      if (resetBtn) {
        e.stopPropagation()
        const animalId = resetBtn.dataset.animal as AnimalId | undefined
        const boostType = resetBtn.dataset.boostType
        if (!animalId || !boostType) return
        if (animalConfig.manualBoosts?.[animalId]) {
          ;(animalConfig.manualBoosts[animalId] as any)[boostType] = null
          saveConfig()
        }
        recalculateAnimal(animalId)
        renderDashboard()
        return
      }

      const mudPickerBtn = target.closest<HTMLElement>(".mud-picker-btn")
      if (mudPickerBtn) {
        e.stopPropagation()
        mudPickerActive = !mudPickerActive
        if (mudPickerActive) treatPickerActive.pig = false
        const prog = progressionsCache.pig
        if (prog) updateTreatControlsUI(prog)
        return
      }

      const resetOptimalBtn = target.closest<HTMLButtonElement>(".reset-optimal-food-btn")
      if (resetOptimalBtn) {
        e.stopPropagation()
        if (resetOptimalBtn.disabled) return
        const animalId = resetOptimalBtn.dataset.animal as AnimalId | undefined
        if (!animalId) return
        if (animalConfig.selectedFoods?.[animalId]) {
          delete animalConfig.selectedFoods[animalId]
          saveConfig()
          recalculateAnimal(animalId)
          renderDashboard()
        }
        return
      }

      const optimalCareBtn = target.closest<HTMLButtonElement>(".apply-optimal-care-btn")
      if (optimalCareBtn) {
        e.stopPropagation()
        if (optimalCareBtn.disabled) return
        const animalId = optimalCareBtn.dataset.animal as AnimalId | undefined
        if (!animalId) return
        const plan = optimalCareCache[animalId]
        if (!plan) return

        if (!animalConfig.treatSchedules) animalConfig.treatSchedules = {}
        if (plan.treatApplications.length > 0) {
          animalConfig.treatSchedules[animalId] = plan.treatApplications.map((a) => ({
            type: a.type,
            startLevel: a.startLevel,
          }))
        } else {
          delete animalConfig.treatSchedules[animalId]
        }

        if (animalId === "pig") {
          animalConfig.mudPigLevel = plan.mudLevel
          mudPickerActive = false
        }

        if (!animalConfig.treatMode) animalConfig.treatMode = {}
        animalConfig.treatMode[animalId] = {
          type:
            plan.treatApplications[0]?.type ||
            animalConfig.treatMode[animalId]?.type ||
            "honey_treat",
          startLevel: null,
        }
        treatPickerActive[animalId] = false

        saveConfig()
        recalculateAnimal(animalId)
        renderDashboard()
        return
      }

      const killModeBtn = target.closest<HTMLElement>(".kill-mode-btn")
      if (killModeBtn) {
        e.stopPropagation()
        const animalId = killModeBtn.dataset.animal as AnimalId | undefined
        const mode = killModeBtn.dataset.killMode as AnimalKillMode | undefined
        if (!animalId || !mode) return
        if (animalId === "pig" && mode === "tickets") return
        if (!animalConfig.killModes) animalConfig.killModes = {}
        animalConfig.killModes[animalId] = mode
        saveConfig()
        recalculateAnimal(animalId)
        renderDashboard()
        return
      }

      const profitToggleBadge = target.closest<HTMLElement>(".animal-profit-card-btn")
      if (profitToggleBadge) {
        e.stopPropagation()
        animalConfig.profitDisplayMode = animalConfig.profitDisplayMode === "avg" ? "total" : "avg"
        saveConfig()
        ORDERED_ANIMAL_IDS.forEach((id) => recalculateAnimal(id))
        return
      }

      const treatTypeBtn = target.closest<HTMLElement>(".treat-type-btn")
      if (treatTypeBtn) {
        e.stopPropagation()
        const animalId = treatTypeBtn.dataset.animal as AnimalId | undefined
        const treatType = treatTypeBtn.dataset.treatType as AnimalTreatType | undefined
        if (!animalId || !treatType) return
        if (!animalConfig.treatMode) animalConfig.treatMode = {}
        animalConfig.treatMode[animalId] = {
          type: treatType,
          startLevel: null,
        }
        saveConfig()
        recalculateAnimal(animalId)
        renderDashboard()
        return
      }

      const clearTreatsBtn = target.closest<HTMLElement>(".clear-treats-btn")
      if (clearTreatsBtn) {
        e.stopPropagation()
        const animalId = clearTreatsBtn.dataset.animal as AnimalId | undefined
        if (!animalId) return
        if (animalConfig.treatSchedules?.[animalId]) {
          delete animalConfig.treatSchedules[animalId]
        }
        if (animalConfig.treatMode?.[animalId]) {
          animalConfig.treatMode[animalId].startLevel = null
        }
        treatPickerActive[animalId] = false
        saveConfig()
        recalculateAnimal(animalId)
        renderDashboard()
        return
      }

      const treatToggleBtn = target.closest<HTMLElement>(".honey-treat-toggle-btn")
      if (treatToggleBtn) {
        e.stopPropagation()
        const animalId = treatToggleBtn.dataset.animal as AnimalId | undefined
        if (!animalId) return
        treatPickerActive[animalId] = !treatPickerActive[animalId]
        if (animalId === "pig" && treatPickerActive[animalId]) mudPickerActive = false
        const prog = progressionsCache[animalId]
        if (prog) updateTreatControlsUI(prog)
        return
      }

      const dotBtn = target.closest<HTMLElement>(".target-level-dot")
      if (dotBtn) {
        e.stopPropagation()
        const animalId = dotBtn.dataset.animal as AnimalId | undefined
        const clickedLvl = Number(dotBtn.dataset.targetLevel)
        if (!animalId || clickedLvl < 1 || clickedLvl > 15) return
        const prog = progressionsCache[animalId]

        if (animalId === "pig" && mudPickerActive) {
          const curMud = animalConfig.mudPigLevel ?? null
          animalConfig.mudPigLevel = curMud === clickedLvl ? null : clickedLvl
          mudPickerActive = false
          saveConfig()
          recalculateAnimal("pig")
          renderDashboard()
          return
        }

        if (treatPickerActive[animalId]) {
          const treatType = animalConfig.treatMode?.[animalId]?.type || "honey_treat"
          const appliedTreats = prog?.appliedTreats || []
          const appHere = appliedTreats.find(
            (a) => clickedLvl >= a.startLevel && clickedLvl <= a.endLevel,
          )

          if (!animalConfig.treatSchedules) animalConfig.treatSchedules = {}
          const currentSchedule = [...(animalConfig.treatSchedules[animalId] || [])]

          if (appHere) {
            // Clic en un bloque ya cubierto del mismo tipo lo elimina; de otro tipo se ignora
            if (appHere.type !== treatType) return
            animalConfig.treatSchedules[animalId] = currentSchedule.filter(
              (item) => !(item.type === appHere.type && item.startLevel === appHere.startLevel),
            )
          } else {
            if (
              treatType === "honey_treat" &&
              (clickedLvl <= 1 || prog?.modifiers.effective.isFreeFeed)
            ) {
              return
            }
            const dur = getTreatDurationCycles(
              treatType,
              prog?.modifiers.effective.vibraphoneMultiplier || 1,
            )
            const candidateEnd = Math.min(15, clickedLvl + dur - 1)
            const overlaps = appliedTreats.some(
              (a) => a.startLevel <= candidateEnd && a.endLevel >= clickedLvl,
            )
            if (overlaps) return

            currentSchedule.push({ type: treatType, startLevel: clickedLvl })
            currentSchedule.sort((a, b) => a.startLevel - b.startLevel)
            animalConfig.treatSchedules[animalId] = currentSchedule
          }

          // Limpiar startLevel legacy si existía para evitar desfases
          if (animalConfig.treatMode?.[animalId]) {
            animalConfig.treatMode[animalId].startLevel = null
          }

          treatPickerActive[animalId] = false
          saveConfig()
          recalculateAnimal(animalId)
          renderDashboard()
          return
        }

        if (!animalConfig.targetLevels) animalConfig.targetLevels = {}
        animalConfig.targetLevels[animalId] = clickedLvl
        saveConfig()
        recalculateAnimal(animalId)
        renderDashboard()
        return
      }

      const trigger = target.closest<HTMLElement>(".food-selector-trigger")
      if (trigger) {
        e.stopPropagation()
        const animalId = trigger.dataset.animal as AnimalId | undefined
        const level = Number(trigger.dataset.level)
        if (animalId && level) openDropdown(trigger, animalId, level)
        return
      }

      const optionBtn = target.closest<HTMLElement>(".food-option-btn")
      if (optionBtn) {
        e.stopPropagation()
        const animalId = optionBtn.dataset.animal as AnimalId | undefined
        const level = Number(optionBtn.dataset.level)
        const foodId = optionBtn.dataset.foodId
        if (animalId && level && foodId) {
          if (!animalConfig.selectedFoods) animalConfig.selectedFoods = {}
          if (!animalConfig.selectedFoods[animalId]) animalConfig.selectedFoods[animalId] = {}
          const prog = progressionsCache[animalId]
          const lvlObj = prog?.levels.find((l) => l.level === level)
          if (lvlObj && foodId === lvlObj.optimalFoodId) {
            delete animalConfig.selectedFoods[animalId][level]
          } else {
            animalConfig.selectedFoods[animalId][level] = foodId
          }
          saveConfig()
          recalculateAnimal(animalId)
          renderDashboard()
        }
        closeDropdown()
        return
      }

      const dropdown = getDropdown()
      if (dropdown && !dropdown.contains(target)) {
        closeDropdown()
      }
    },
    handleRefresh() {
      if (!document.getElementById("sflAnimalsBootData")) return
      animalConfig = loadConfig()
      recalculateAll()
    },
    handleQuantityCommit(e: Event) {
      const target = e.target as HTMLElement | null
      const qtyInput = target?.closest<HTMLInputElement>(".animal-quantity-input")
      if (!qtyInput) return
      const animalId = qtyInput.dataset.animal as AnimalId | undefined
      if (!animalId) return
      const clamped = clampAnimalQuantity(animalId, qtyInput.value.trim())
      const prev = getAnimalQuantity(animalId)
      if (qtyInput.value.trim() !== String(clamped)) {
        qtyInput.value = String(clamped)
      }
      if (prev !== clamped) {
        if (!animalConfig.quantities) animalConfig.quantities = {}
        animalConfig.quantities[animalId] = clamped
        saveConfig()
        recalculateAnimal(animalId)
      }
    },
    handleClose() {
      closeDropdown()
    },
    handleEscape() {
      closeDropdown()
      let pickerChanged = false
      ORDERED_ANIMAL_IDS.forEach((id) => {
        if (treatPickerActive[id]) {
          treatPickerActive[id] = false
          pickerChanged = true
        }
      })
      if (mudPickerActive) {
        mudPickerActive = false
        pickerChanged = true
      }
      if (pickerChanged) {
        ORDERED_ANIMAL_IDS.forEach((id) => {
          const prog = progressionsCache[id]
          if (prog) updateTreatControlsUI(prog)
        })
      }
    },
  }

  ;(window as any).__animalsController = controller

  if (!(window as any).__animalsUiListenersBound) {
    ;(window as any).__animalsUiListenersBound = true
    document.addEventListener("input", (e) => (window as any).__animalsController?.handleInput(e))
    document.addEventListener("change", (e) =>
      (window as any).__animalsController?.handleQuantityCommit(e),
    )
    document.addEventListener("focusout", (e) =>
      (window as any).__animalsController?.handleQuantityCommit(e),
    )
    document.addEventListener("click", (e) => (window as any).__animalsController?.handleClick(e))
    window.addEventListener("keydown", (e) => {
      if (e.key === "Escape") (window as any).__animalsController?.handleEscape()
    })
    window.addEventListener("scroll", () => (window as any).__animalsController?.handleClose(), {
      passive: true,
    })
    window.addEventListener("resize", () => (window as any).__animalsController?.handleClose(), {
      passive: true,
    })
    window.addEventListener("sfl:stateUpdated", () =>
      (window as any).__animalsController?.handleRefresh(),
    )
    SflUserState.subscribe(() => (window as any).__animalsController?.handleRefresh())
    if (SflMarket.onUpdate) {
      SflMarket.onUpdate(() => (window as any).__animalsController?.handleRefresh())
    }
    window.addEventListener("sfl:marketUpdated", () =>
      (window as any).__animalsController?.handleRefresh(),
    )
  }

  // Hidratar estado inicial y disparar carga de mercado en vivo
  recalculateAll()
  switchActiveTab((animalConfig.activeSpecies as AnimalId) || "chicken", false)
  SflMarket.fetchMarketData()
}
