// ============================================================================
// src/lib/raffle/client.ts
// Controlador cliente de la Ruleta de Sorteos (Canvas 2D HiDPI, imagen central
// con ajuste cover/contain que gira con la rueda, confeti y modal de ganador).
// ============================================================================

import {
  cryptoRandomFloat,
  cryptoRandomInt,
  deduplicateEntries,
  normalizeHashHex,
  parseEntries,
  pickWinnerByHash,
  shuffleEntries,
  sortEntriesAZ,
} from "./engine"

type PaletteKey = "vibrant" | "arcade" | "emerald" | "image"
type LogoPresetKey = "default" | "yakkamon" | "sfl" | "none" | "custom"
type ImageFitMode = "cover" | "contain"
type HubSizeKey = "sm" | "md" | "lg"
type TabKey = "entries" | "results" | "history"

interface GiveawayHistoryItem {
  id: string
  title: string
  date: string
  hash: string
  logoPreset?: LogoPresetKey
  customLogo?: string
  imageFit?: ImageFitMode
  hubSize?: HubSizeKey
  palette?: PaletteKey
  paletteColors?: string[]
  entries: string[]
  winners: string[]
}

interface ClientConfig {
  lang: string
  logos: {
    default: string
    yakkamon: string
    sfl: string
  }
  history: GiveawayHistoryItem[]
  i18n: Record<string, string>
}

interface PersistedWheelState {
  customTitle: string
  showTitle?: boolean
  showHash?: boolean
  rawEntries: string
  results: string[]
  palette: PaletteKey
  imagePalette?: string[]
  durationSec: number
  soundEnabled: boolean
  logoPreset: LogoPresetKey
  customLogo: string
  imageFit: ImageFitMode
  hubSize: HubSizeKey
  rawHash?: string
}

interface ConfettiParticle {
  x: number
  y: number
  vx: number
  vy: number
  size: number
  color: string
  rotation: number
  vRot: number
  alpha: number
}

const STORAGE_KEY = "0xlenador_wheel_v2"
const LEGACY_HISTORY_STORAGE_KEY = "0xlenador_wheel_history_v1"
const HISTORY_STORAGE_KEY = "0xlenador_wheel_history_v2"
const ONE_TIME_TEST_CLEANUP_KEY = "0xlenador_wheel_cleanup_20261227"
const ADMIN_KEY_STORAGE = "0xlenador_giveaways_admin_key"
const MAX_LOCAL_HISTORY = 30
const MAX_HISTORY_LOGO_CHARS = 200_000
const TWO_PI = Math.PI * 2
const MAX_UPLOAD_BYTES = 2_000_000
const MAX_PERSIST_LOGO_CHARS = 450_000

const DEFAULT_NAMES = ["Gabriel", "Hanna", "Diya", "Fatima", "Eric", "Beatriz", "Charles", "Ali"]

const PALETTES: Record<Exclude<PaletteKey, "image">, string[]> = {
  vibrant: ["#3369E8", "#009925", "#EEB211", "#D50F25", "#0EA5E9", "#8B5CF6", "#10B981", "#F97316"],
  arcade: ["#23303d", "#b8dfb4", "#2f6f8f", "#f29999", "#d84c49", "#29aae1", "#e53935", "#3498db"],
  emerald: ["#059669", "#0891b2", "#10b981", "#334155", "#14b8a6", "#0f766e", "#22d3ee", "#1e293b"],
}

interface RgbColor {
  r: number
  g: number
  b: number
}

function rgbToHex({ r, g, b }: RgbColor): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)))
  return `#${clamp(r).toString(16).padStart(2, "0")}${clamp(g).toString(16).padStart(2, "0")}${clamp(b).toString(16).padStart(2, "0")}`
}

function colorDistance(a: RgbColor, b: RgbColor): number {
  const dr = a.r - b.r
  const dg = a.g - b.g
  const db = a.b - b.b
  // Ponderación perceptual ligera (más sensible al verde/rojo que al azul)
  return Math.sqrt(dr * dr * 0.3 + dg * dg * 0.59 + db * db * 0.11)
}

function rgbSaturation({ r, g, b }: RgbColor): number {
  const max = Math.max(r, g, b) / 255
  const min = Math.min(r, g, b) / 255
  if (max === 0) return 0
  return (max - min) / max
}

function rgbLuminance({ r, g, b }: RgbColor): number {
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255
}

function shiftBrightness({ r, g, b }: RgbColor, factor: number): RgbColor {
  if (factor >= 1) {
    const t = Math.min(0.75, factor - 1)
    return {
      r: r + (255 - r) * t,
      g: g + (255 - g) * t,
      b: b + (255 - b) * t,
    }
  }
  return { r: r * factor, g: g * factor, b: b * factor }
}

/**
 * Extrae hasta 6 colores representativos y bien diferenciados de una imagen
 * usando cuantización RGB en un canvas pequeño (64×64) con impulso a tonos
 * saturados para destacar personajes/logos sobre fondos planos.
 */
function extractPaletteFromImage(img: HTMLImageElement, maxColors = 6): string[] {
  const sampleSize = 64
  const off = document.createElement("canvas")
  off.width = sampleSize
  off.height = sampleSize
  const ctx = off.getContext("2d", { willReadFrequently: true })
  if (!ctx) return []

  let data: Uint8ClampedArray
  try {
    ctx.drawImage(img, 0, 0, sampleSize, sampleSize)
    data = ctx.getImageData(0, 0, sampleSize, sampleSize).data
  } catch {
    return []
  }

  interface Bucket {
    rSum: number
    gSum: number
    bSum: number
    count: number
    score: number
  }

  const buckets = new Map<number, Bucket>()
  for (let i = 0; i < data.length; i += 4) {
    const a = data[i + 3]
    if (a < 140) continue
    const r = data[i]
    const g = data[i + 1]
    const b = data[i + 2]

    // Descartar extremos prácticamente invisibles (blanco/negro puros) solo como baja prioridad
    const sat = rgbSaturation({ r, g, b })
    const lum = rgbLuminance({ r, g, b })
    const nearPureWhite = lum > 0.96 && sat < 0.08
    const nearPureBlack = lum < 0.05 && sat < 0.1
    const pixelWeight = nearPureWhite || nearPureBlack ? 0.18 : 1 + sat * 2.2

    const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4)
    const bucket = buckets.get(key)
    if (bucket) {
      bucket.rSum += r
      bucket.gSum += g
      bucket.bSum += b
      bucket.count += 1
      bucket.score += pixelWeight
    } else {
      buckets.set(key, { rSum: r, gSum: g, bSum: b, count: 1, score: pixelWeight })
    }
  }

  if (buckets.size === 0) return []

  const candidates = [...buckets.values()]
    .map((b) => ({
      color: { r: b.rSum / b.count, g: b.gSum / b.count, b: b.bSum / b.count },
      score: b.score,
    }))
    .sort((a, b) => b.score - a.score)

  const selected: RgbColor[] = []
  const thresholds = [44, 30, 18]
  for (const minDist of thresholds) {
    for (const cand of candidates) {
      if (selected.length >= maxColors) break
      if (selected.every((s) => colorDistance(s, cand.color) >= minDist)) {
        selected.push(cand.color)
      }
    }
    if (selected.length >= 4) break
  }

  // Si la imagen es prácticamente monocromática, generar variaciones armónicas
  if (selected.length === 1) {
    const base = selected[0]
    selected.push(shiftBrightness(base, 1.45), shiftBrightness(base, 0.58))
  } else if (selected.length === 2) {
    selected.push(shiftBrightness(selected[0], 1.38), shiftBrightness(selected[1], 0.62))
  }

  if (selected.length < 2) return []

  // Ordenar maximizando contraste consecutivo entre segmentos vecinos
  const ordered: RgbColor[] = []
  const remaining = [...selected]
  // Arrancar desde un tono oscuro para que contraste bien con tonos claros
  let startIdx = 0
  let minLum = Number.POSITIVE_INFINITY
  remaining.forEach((c, idx) => {
    const lum = rgbLuminance(c)
    if (lum < minLum) {
      minLum = lum
      startIdx = idx
    }
  })
  ordered.push(remaining.splice(startIdx, 1)[0])

  while (remaining.length > 0) {
    const prev = ordered[ordered.length - 1]
    let bestIdx = 0
    let bestScore = -1
    remaining.forEach((c, idx) => {
      const dist = colorDistance(prev, c) + Math.abs(rgbLuminance(prev) - rgbLuminance(c)) * 60
      if (dist > bestScore) {
        bestScore = dist
        bestIdx = idx
      }
    })
    ordered.push(remaining.splice(bestIdx, 1)[0])
  }

  return ordered.map(rgbToHex)
}

const HUB_RATIOS: Record<HubSizeKey, number> = {
  sm: 0.2,
  md: 0.27,
  lg: 0.34,
}

/**
 * Curva física continua C1 para giro realista de ruleta:
 * impulso breve al soltar (0..8% del tiempo) + desaceleración progresiva
 * larga con suspenso real durante toda la duración elegida.
 */
function wheelEase(t: number): number {
  if (t <= 0) return 0
  if (t >= 1) return 1
  const split = 0.1
  const p = 1.6
  const areaAccel = 0.5 * split
  const areaDecel = (1 - split) / (p + 1)
  const totalArea = areaAccel + areaDecel

  if (t <= split) {
    const u = t / split
    return (0.5 * split * u * u) / totalArea
  }
  const u = (t - split) / (1 - split)
  const decelIntegral = areaDecel * (1 - Math.pow(1 - u, p + 1))
  return (areaAccel + decelIntegral) / totalArea
}

function getSliceColor(palette: string[], index: number, total: number): string {
  let colorIdx = index % palette.length
  // Evitar que el último segmento tenga el mismo color que el primero
  if (total > 1 && index === total - 1 && colorIdx === 0) {
    colorIdx = palette.length > 2 ? 2 : 1
  }
  return palette[colorIdx]
}

function getContrastTextColor(hex: string): string {
  const clean = hex.replace("#", "")
  if (clean.length !== 6) return "#ffffff"
  const r = Number.parseInt(clean.slice(0, 2), 16)
  const g = Number.parseInt(clean.slice(2, 4), 16)
  const b = Number.parseInt(clean.slice(4, 6), 16)
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255
  return luminance > 0.6 ? "#111827" : "#ffffff"
}

export function initRaffleApp(): void {
  const configEl = document.getElementById("wheel-config-data")
  if (!configEl?.textContent) return
  const config = JSON.parse(configEl.textContent) as ClientConfig
  const tr = (key: string, vars?: Record<string, string | number>): string => {
    let text = config.i18n[key] ?? key
    if (vars) {
      for (const [k, v] of Object.entries(vars)) {
        text = text.replaceAll(`{${k}}`, String(v))
      }
    }
    return text
  }

  // Referencias DOM
  const titleWrapper = document.getElementById("wheel-title-wrapper")
  const customTitleInput = document.getElementById("wheel-custom-title") as HTMLInputElement | null
  const titleHideBtn = document.getElementById("wheel-title-hide-btn") as HTMLButtonElement | null
  const titleShowBtn = document.getElementById("wheel-title-show-btn") as HTMLButtonElement | null
  const imageToggle = document.getElementById("wheel-image-toggle") as HTMLButtonElement | null
  const imagePopover = document.getElementById("wheel-image-popover")
  const imageUpload = document.getElementById("wheel-image-upload") as HTMLInputElement | null
  const imageError = document.getElementById("wheel-image-error")
  const paletteToggle = document.getElementById("wheel-palette-toggle") as HTMLButtonElement | null
  const paletteDot = document.getElementById("wheel-palette-dot")
  const palettePopover = document.getElementById("wheel-palette-popover")
  const paletteImageBtn = document.getElementById("wheel-palette-image-btn")
  const paletteImageSwatches = document.getElementById("wheel-palette-image-swatches")
  const colorsModal = document.getElementById("wheel-colors-modal")
  const colorsXBtn = document.getElementById("wheel-colors-x-btn")
  const colorsKeepBtn = document.getElementById("wheel-colors-keep-btn")
  const colorsApplyBtn = document.getElementById("wheel-colors-apply-btn")
  const colorsPreviewImg = document.getElementById(
    "wheel-colors-preview-img",
  ) as HTMLImageElement | null
  const colorsPreviewSwatches = document.getElementById("wheel-colors-preview-swatches")
  const durationSelect = document.getElementById(
    "wheel-duration-select",
  ) as HTMLSelectElement | null
  const soundBtn = document.getElementById("wheel-sound-btn")
  const soundOnIcon = document.getElementById("wheel-sound-on")
  const soundOffIcon = document.getElementById("wheel-sound-off")
  const soundLabel = document.getElementById("wheel-sound-label")
  const fsBtn = document.getElementById("wheel-fs-btn")
  const fsLabel = document.getElementById("wheel-fs-label")
  const resetBtn = document.getElementById("wheel-reset-btn")
  const streamExitBtn = document.getElementById("wheel-stream-exit-btn")
  const streamTitleEl = document.getElementById("wheel-stream-title")
  const hashContainer = document.getElementById("wheel-hash-container")
  const hashBar = document.getElementById("wheel-hash-bar")
  const hashShimmer = document.getElementById("wheel-hash-shimmer")
  const hashInput = document.getElementById("wheel-hash-input") as HTMLInputElement | null
  const hashClearBtn = document.getElementById("wheel-hash-clear-btn")
  const hashHideBtn = document.getElementById("wheel-hash-hide-btn")
  const hashShowBtn = document.getElementById("wheel-hash-show-btn")
  const hashVerifiedPill = document.getElementById("wheel-hash-verified-pill")
  const hashShortLabel = document.getElementById("wheel-hash-short-label")
  const hashRoundLabel = document.getElementById("wheel-hash-round-label")
  const hashError = document.getElementById("wheel-hash-error")
  const stageToast = document.getElementById("wheel-stage-toast")
  const entriesLockBanner = document.getElementById("wheel-entries-lock-banner")
  const entriesLockText = document.getElementById("wheel-entries-lock-text")
  const entriesUnlockBtn = document.getElementById("wheel-entries-unlock-btn")
  const entriesRestoreBtn = document.getElementById("wheel-entries-restore-btn")
  const stageContainer = document.getElementById("wheel-stage-container")
  const canvas = document.getElementById("wheel-canvas") as HTMLCanvasElement | null
  const clickOverlay = document.getElementById("wheel-click-overlay")
  const spinBtn = document.getElementById("wheel-spin-btn") as HTMLButtonElement | null
  const entriesCountBadge = document.getElementById("wheel-entries-count")
  const resultsCountBadge = document.getElementById("wheel-results-count")
  const historyCountBadge = document.getElementById("wheel-history-count")
  const historyEmpty = document.getElementById("wheel-history-empty")
  const historyList = document.getElementById("wheel-history-list")
  const historyFocusHashBtn = document.getElementById("wheel-history-focus-hash-btn")
  const historyLocalNote = document.getElementById("wheel-history-local-note")
  const adminToggleBtn = document.getElementById("wheel-admin-toggle-btn")
  const adminBox = document.getElementById("wheel-admin-box") as HTMLFormElement | null
  const adminKeyInput = document.getElementById("wheel-admin-key-input") as HTMLInputElement | null
  const adminCancelBtn = document.getElementById("wheel-admin-cancel-btn")
  const entriesTextarea = document.getElementById(
    "wheel-entries-textarea",
  ) as HTMLTextAreaElement | null
  const shuffleBtn = document.getElementById("wheel-shuffle-btn") as HTMLButtonElement | null
  const sortBtn = document.getElementById("wheel-sort-btn") as HTMLButtonElement | null
  const dedupeBtn = document.getElementById("wheel-dedupe-btn") as HTMLButtonElement | null
  const copyResultsBtn = document.getElementById("wheel-copy-results-btn")
  const clearResultsBtn = document.getElementById(
    "wheel-clear-results-btn",
  ) as HTMLButtonElement | null
  const copyHistoryBtn = document.getElementById("wheel-copy-history-btn")
  const copyHistoryLabel = document.getElementById("wheel-copy-history-label")
  const historyToast = document.getElementById("wheel-history-toast")
  const resultsEmpty = document.getElementById("wheel-results-empty")
  const resultsList = document.getElementById("wheel-results-list")
  const confettiCanvas = document.getElementById(
    "wheel-confetti-canvas",
  ) as HTMLCanvasElement | null
  const winnerModal = document.getElementById("wheel-winner-modal")
  const winnerAccent = document.getElementById("wheel-winner-accent")
  const winnerNameEl = document.getElementById("wheel-winner-name")
  const modalXBtn = document.getElementById("wheel-modal-x-btn")
  const modalCloseBtn = document.getElementById("wheel-modal-close-btn")
  const modalRemoveBtn = document.getElementById("wheel-modal-remove-btn")

  if (!canvas || !entriesTextarea || !spinBtn) return

  // Estado
  let entries: string[] = [...DEFAULT_NAMES]
  let results: string[] = []
  let palette: PaletteKey = "arcade"
  let showTitle = true
  let showHash = true
  let imagePalette: string[] = []
  let pendingImagePalette: string[] = []
  let durationSec = 5
  let soundEnabled = true
  let fullscreen = false
  let logoPreset: LogoPresetKey = "none"
  let customLogo = ""
  let imageFit: ImageFitMode = "cover"
  let hubSize: HubSizeKey = "md"
  let wheelRotation = 0
  let pointerKick = 0
  let lastTickIdx = -1
  let isSpinning = false
  let hasSpunOnce = false
  let lastWinnerEntryIdx: number | null = null
  let activeHash: string | null = null
  let hashRound = 1
  let hashInitialEntries: string[] = []
  let hashWinners: string[] = []
  let localHistory: GiveawayHistoryItem[] = []
  let remoteHistory: GiveawayHistoryItem[] = []
  let adminKey = ""
  let activeSessionId: string | null = null
  let loadedHistoryId: string | null = null
  let loadedHistoryItem: GiveawayHistoryItem | null = null
  let loadedHistoryIsOfficial = false
  let isHistoryLocked = false
  let isTestModeFromHistory = false
  let historyToastTimer: number | null = null
  let stageToastTimer: number | null = null
  let rafId: number | null = null
  let confettiRafId: number | null = null
  let audioCtx: AudioContext | null = null
  let loadedLogoImg: HTMLImageElement | null = null
  let loadedLogoSrc = ""

  const prefersReducedMotion =
    typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches

  // Audio Web Audio API (sin archivos .mp3)
  function ensureAudio(): AudioContext | null {
    if (!soundEnabled) return null
    if (!audioCtx) {
      const Ctor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      if (Ctor) audioCtx = new Ctor()
    }
    if (audioCtx && audioCtx.state === "suspended") {
      void audioCtx.resume()
    }
    return audioCtx
  }

  function playTick(pitch = 620) {
    const ctx = ensureAudio()
    if (!ctx) return
    const now = ctx.currentTime
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = "triangle"
    osc.frequency.setValueAtTime(pitch, now)
    osc.frequency.exponentialRampToValueAtTime(210, now + 0.03)
    gain.gain.setValueAtTime(0.055, now)
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.034)
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start(now)
    osc.stop(now + 0.036)
  }

  function playWinSound() {
    const ctx = ensureAudio()
    if (!ctx) return
    const notes = [523.25, 659.25, 783.99, 1046.5]
    const base = ctx.currentTime
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      const t = base + i * 0.08
      osc.type = "triangle"
      osc.frequency.setValueAtTime(freq, t)
      gain.gain.setValueAtTime(0.0001, t)
      gain.gain.linearRampToValueAtTime(0.09, t + 0.02)
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.5)
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start(t)
      osc.stop(t + 0.52)
    })
  }

  function getActivePaletteColors(): string[] {
    if (palette === "image" && imagePalette.length >= 2) {
      return imagePalette
    }
    return palette === "image" ? PALETTES.arcade : PALETTES[palette]
  }

  function renderImagePaletteOption() {
    if (!paletteImageBtn || !paletteImageSwatches) return
    const hasCustomPalette = imagePalette.length >= 2
    paletteImageBtn.classList.toggle("hidden", !hasCustomPalette)
    paletteImageBtn.classList.toggle("flex", hasCustomPalette)
    paletteImageSwatches.innerHTML = ""
    if (hasCustomPalette) {
      imagePalette.slice(0, 4).forEach((hex) => {
        const dot = document.createElement("span")
        dot.className = "w-3 h-3 rounded-full border border-black/25"
        dot.style.backgroundColor = hex
        paletteImageSwatches.appendChild(dot)
      })
    }
    if (paletteDot) {
      const active = getActivePaletteColors()
      const c1 = active[0] ?? "#3b82f6"
      const c2 = active[1] ?? "#10b981"
      const c3 = active[2] ?? "#fbbf24"
      paletteDot.style.background = `linear-gradient(135deg, ${c1}, ${c2}, ${c3})`
    }
  }

  function closeColorsModal() {
    colorsModal?.classList.add("hidden")
    pendingImagePalette = []
  }

  function openColorsPrompt(imgSrc: string, extracted: string[]) {
    if (!colorsModal || !colorsPreviewSwatches || extracted.length < 2) return
    pendingImagePalette = extracted
    if (colorsPreviewImg) {
      colorsPreviewImg.src = imgSrc
    }
    colorsPreviewSwatches.innerHTML = ""
    extracted.forEach((hex) => {
      const chip = document.createElement("span")
      chip.className = "w-7 h-7 rounded-full border border-white/25 shadow-md"
      chip.style.backgroundColor = hex
      chip.title = hex.toUpperCase()
      colorsPreviewSwatches.appendChild(chip)
    })
    closePopovers()
    colorsModal.classList.remove("hidden")
    colorsApplyBtn?.focus()
  }

  async function copyText(text: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(text)
    } catch {
      const tmp = document.createElement("textarea")
      tmp.value = text
      document.body.appendChild(tmp)
      tmp.select()
      document.execCommand("copy")
      document.body.removeChild(tmp)
    }
  }

  function formatDisplayDate(isoDate: string): string {
    const parsed = new Date(`${isoDate}T12:00:00Z`)
    if (Number.isNaN(parsed.getTime())) return isoDate
    try {
      return new Intl.DateTimeFormat(config.lang || undefined, {
        year: "numeric",
        month: "short",
        day: "numeric",
        timeZone: "UTC",
      }).format(parsed)
    } catch {
      return isoDate
    }
  }

  function showHistoryToast(msg: string) {
    if (!historyToast) return
    historyToast.textContent = msg
    historyToast.classList.remove("hidden")
    if (historyToastTimer !== null) window.clearTimeout(historyToastTimer)
    historyToastTimer = window.setTimeout(() => {
      historyToast.classList.add("hidden")
      historyToastTimer = null
    }, 2400)
  }

  function showStageToast(msg: string) {
    if (!stageToast) return
    stageToast.textContent = msg
    stageToast.classList.remove("hidden")
    if (stageToastTimer !== null) window.clearTimeout(stageToastTimer)
    stageToastTimer = window.setTimeout(() => {
      stageToast.classList.add("hidden")
      stageToastTimer = null
    }, 2800)
  }

  function sanitizeHistoryItem(raw: unknown): GiveawayHistoryItem | null {
    if (!raw || typeof raw !== "object") return null
    const obj = raw as Record<string, unknown>
    if (
      typeof obj.id !== "string" ||
      typeof obj.title !== "string" ||
      typeof obj.date !== "string" ||
      typeof obj.hash !== "string" ||
      !Array.isArray(obj.entries) ||
      !Array.isArray(obj.winners)
    ) {
      return null
    }
    const normalizedHash = normalizeHashHex(obj.hash)
    if (!normalizedHash) return null
    const cleanEntries = obj.entries.filter((x): x is string => typeof x === "string" && Boolean(x))
    const cleanWinners = obj.winners.filter((x): x is string => typeof x === "string" && Boolean(x))
    if (cleanEntries.length === 0) return null

    const item: GiveawayHistoryItem = {
      id: obj.id,
      title: obj.title,
      date: obj.date,
      hash: normalizedHash,
      entries: cleanEntries,
      winners: cleanWinners,
    }
    if (
      obj.logoPreset === "default" ||
      obj.logoPreset === "yakkamon" ||
      obj.logoPreset === "sfl" ||
      obj.logoPreset === "none" ||
      obj.logoPreset === "custom"
    ) {
      item.logoPreset = obj.logoPreset
    }
    if (typeof obj.customLogo === "string" && obj.customLogo.length <= MAX_HISTORY_LOGO_CHARS) {
      item.customLogo = obj.customLogo
    }
    if (obj.imageFit === "cover" || obj.imageFit === "contain") {
      item.imageFit = obj.imageFit
    }
    if (obj.hubSize === "sm" || obj.hubSize === "md" || obj.hubSize === "lg") {
      item.hubSize = obj.hubSize
    }
    if (
      obj.palette === "vibrant" ||
      obj.palette === "arcade" ||
      obj.palette === "emerald" ||
      obj.palette === "image"
    ) {
      item.palette = obj.palette
    }
    if (Array.isArray(obj.paletteColors)) {
      const validColors = obj.paletteColors.filter(
        (c): c is string => typeof c === "string" && /^#[0-9a-f]{6}$/i.test(c),
      )
      if (validColors.length >= 2) item.paletteColors = validColors
    }
    return item
  }

  function loadLocalHistory() {
    try {
      // Eliminar el sorteo de prueba guardado en la clave anterior
      window.localStorage.removeItem(LEGACY_HISTORY_STORAGE_KEY)
      const raw = window.localStorage.getItem(HISTORY_STORAGE_KEY)
      if (!raw) return
      const parsed = JSON.parse(raw)
      if (!Array.isArray(parsed)) return
      localHistory = parsed
        .map((item) => sanitizeHistoryItem(item))
        .filter((x): x is GiveawayHistoryItem => x !== null)
        .slice(0, MAX_LOCAL_HISTORY)
    } catch {
      localHistory = []
    }
  }

  function loadAdminKey() {
    try {
      adminKey = (window.localStorage.getItem(ADMIN_KEY_STORAGE) ?? "").trim()
    } catch {
      adminKey = ""
    }
  }

  function setAdminKey(nextKey: string) {
    adminKey = nextKey.trim()
    try {
      if (adminKey) {
        window.localStorage.setItem(ADMIN_KEY_STORAGE, adminKey)
      } else {
        window.localStorage.removeItem(ADMIN_KEY_STORAGE)
      }
    } catch {
      // Ignorar si storage está bloqueado
    }
    renderHistory()
  }

  async function fetchRemoteHistory() {
    try {
      const res = await window.fetch("/api/giveaways", {
        headers: { Accept: "application/json" },
      })
      if (!res.ok) return
      const data = (await res.json()) as { items?: unknown[] }
      if (!Array.isArray(data.items)) return
      remoteHistory = data.items
        .map((item) => sanitizeHistoryItem(item))
        .filter((x): x is GiveawayHistoryItem => x !== null)
      renderHistory()
    } catch {
      // Modo offline o build estático sin endpoint
    }
  }

  async function publishToOfficialHistory(item: GiveawayHistoryItem, btn: HTMLButtonElement) {
    if (!adminKey) return
    const prevLabel = btn.textContent
    btn.disabled = true
    btn.textContent = tr("historyPublishing")
    try {
      const res = await window.fetch("/api/admin/giveaways", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${adminKey}`,
        },
        body: JSON.stringify(cleanRecordForExport(item)),
      })
      if (res.status === 401) {
        setAdminKey("")
        showHistoryToast(tr("historyAdminInvalid"))
        return
      }
      if (res.status === 503) {
        showHistoryToast(tr("historyAdminMissingSecret"))
        return
      }
      if (!res.ok) {
        showHistoryToast(tr("historyPublishError"))
        return
      }
      const data = (await res.json()) as { items?: unknown[] }
      if (Array.isArray(data.items)) {
        remoteHistory = data.items
          .map((x) => sanitizeHistoryItem(x))
          .filter((x): x is GiveawayHistoryItem => x !== null)
      }
      localHistory = localHistory.filter((h) => h.id !== item.id)
      if (activeSessionId === item.id) activeSessionId = null
      saveLocalHistory()
      renderHistory()
      showHistoryToast(tr("historyPublishedToast"))
    } catch {
      showHistoryToast(tr("historyPublishError"))
    } finally {
      btn.disabled = false
      btn.textContent = prevLabel
    }
  }

  async function deleteFromOfficialHistory(itemId: string) {
    if (!adminKey) return
    try {
      const res = await window.fetch(`/api/admin/giveaways?id=${encodeURIComponent(itemId)}`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${adminKey}`,
        },
      })
      if (res.status === 401) {
        setAdminKey("")
        showHistoryToast(tr("historyAdminInvalid"))
        return
      }
      if (!res.ok) {
        showHistoryToast(tr("historyPublishError"))
        return
      }
      const data = (await res.json()) as { items?: unknown[] }
      if (Array.isArray(data.items)) {
        remoteHistory = data.items
          .map((x) => sanitizeHistoryItem(x))
          .filter((x): x is GiveawayHistoryItem => x !== null)
      }
      if (loadedHistoryId === itemId) loadedHistoryId = null
      renderHistory()
      showHistoryToast(tr("historyDeletedOfficialToast"))
    } catch {
      showHistoryToast(tr("historyPublishError"))
    }
  }

  function saveLocalHistory() {
    const trimmed = localHistory.slice(0, MAX_LOCAL_HISTORY)
    try {
      window.localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(trimmed))
    } catch {
      // Fallback sin logos embebidos si se llena la cuota de localStorage
      try {
        const light = trimmed.map(({ customLogo: _logo, ...rest }) =>
          rest.logoPreset === "custom" ? { ...rest, logoPreset: "none" as const } : rest,
        )
        window.localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(light))
      } catch {
        // Ignorar si el navegador bloquea storage
      }
    }
  }

  function cleanRecordForExport(item: GiveawayHistoryItem): GiveawayHistoryItem {
    const { customLogo: _logo, ...rest } = item
    if (rest.logoPreset === "custom") {
      rest.logoPreset = "none"
    }
    return rest
  }

  function buildRecordFromSession(sessionId: string): GiveawayHistoryItem | null {
    if (!activeHash || hashInitialEntries.length === 0) return null
    const today = new Date().toISOString().slice(0, 10)
    const eventTitle = (customTitleInput?.value ?? "").trim() || tr("historyDefaultTitle")
    const record: GiveawayHistoryItem = {
      id: sessionId,
      title: eventTitle,
      date: today,
      hash: activeHash,
      logoPreset,
      imageFit,
      hubSize,
      palette,
      entries: [...hashInitialEntries],
      winners: hashWinners.filter(Boolean),
    }
    if (
      logoPreset === "custom" &&
      customLogo.length > 0 &&
      customLogo.length <= MAX_HISTORY_LOGO_CHARS
    ) {
      record.customLogo = customLogo
    }
    if (palette === "image" && imagePalette.length >= 2) {
      record.paletteColors = [...imagePalette]
    }
    return record
  }

  function makeSessionId(hash: string): string {
    const today = new Date().toISOString().slice(0, 10)
    const rawTitle = (customTitleInput?.value ?? "").trim() || tr("historyDefaultTitle")
    const slug = rawTitle
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "")
      .slice(0, 28)
    const shortTag = hash.slice(2, 8)
    const suffix = Date.now().toString(36).slice(-4)
    return `${slug || "sorteo"}-${today}-${shortTag}-${suffix}`
  }

  function upsertLocalHistorySession() {
    if (!activeHash || loadedHistoryId) return
    if (!activeSessionId) {
      activeSessionId = makeSessionId(activeHash)
    }
    const record = buildRecordFromSession(activeSessionId)
    if (!record || record.winners.length === 0) return
    const existingIdx = localHistory.findIndex((h) => h.id === activeSessionId)
    if (existingIdx >= 0) {
      localHistory.splice(existingIdx, 1)
    }
    localHistory.unshift(record)
    if (localHistory.length > MAX_LOCAL_HISTORY) {
      localHistory = localHistory.slice(0, MAX_LOCAL_HISTORY)
    }
    saveLocalHistory()
    renderHistory()
  }

  function getMergedHistory(): Array<{
    item: GiveawayHistoryItem
    isLocal: boolean
    isRemote: boolean
  }> {
    const remoteIds = new Set(remoteHistory.map((h) => h.id))
    const staticIds = new Set(config.history.map((h) => h.id))
    const merged: Array<{ item: GiveawayHistoryItem; isLocal: boolean; isRemote: boolean }> = []
    for (const item of localHistory) {
      if (!remoteIds.has(item.id) && !staticIds.has(item.id)) {
        merged.push({ item, isLocal: true, isRemote: false })
      }
    }
    for (const item of remoteHistory) {
      merged.push({ item, isLocal: false, isRemote: true })
    }
    for (const item of config.history) {
      if (!remoteIds.has(item.id)) {
        merged.push({ item, isLocal: false, isRemote: false })
      }
    }
    return merged
  }

  function syncLockUI() {
    const locked = isHistoryLocked
    const showTestWarn = !locked && isTestModeFromHistory && Boolean(loadedHistoryItem)

    if (entriesTextarea) {
      entriesTextarea.readOnly = isSpinning || locked
      entriesTextarea.classList.toggle("opacity-85", locked)
      entriesTextarea.classList.toggle("cursor-not-allowed", locked)
      entriesTextarea.classList.toggle("border-sky-400/35", locked)
      entriesTextarea.classList.toggle("border-white/15", !locked)
    }
    if (shuffleBtn) shuffleBtn.disabled = locked
    if (sortBtn) sortBtn.disabled = locked
    if (dedupeBtn) dedupeBtn.disabled = locked
    if (clearResultsBtn) clearResultsBtn.disabled = locked

    if (hashInput) {
      hashInput.readOnly = locked
      hashInput.classList.toggle("cursor-default", locked)
    }
    if (customTitleInput) {
      customTitleInput.readOnly = locked
      customTitleInput.classList.toggle("cursor-default", locked)
    }
    if (titleHideBtn) {
      titleHideBtn.disabled = locked
      titleHideBtn.classList.toggle("hidden", locked)
    }
    if (titleShowBtn) {
      titleShowBtn.disabled = locked
    }
    if (imageToggle) {
      imageToggle.disabled = locked
      imageToggle.classList.toggle("opacity-45", locked)
      imageToggle.classList.toggle("cursor-not-allowed", locked)
    }
    if (paletteToggle) {
      paletteToggle.disabled = locked
      paletteToggle.classList.toggle("opacity-45", locked)
      paletteToggle.classList.toggle("cursor-not-allowed", locked)
    }
    if (locked) closePopovers()

    if (entriesLockBanner) {
      const showEntriesBanner = locked || showTestWarn
      entriesLockBanner.classList.toggle("hidden", !showEntriesBanner)
      entriesLockBanner.classList.toggle("flex", showEntriesBanner)
      entriesLockBanner.classList.toggle("border-sky-400/30", locked)
      entriesLockBanner.classList.toggle("bg-sky-500/10", locked)
      entriesLockBanner.classList.toggle("text-sky-100", locked)
      entriesLockBanner.classList.toggle("border-amber-400/40", showTestWarn)
      entriesLockBanner.classList.toggle("bg-amber-500/12", showTestWarn)
      entriesLockBanner.classList.toggle("text-amber-100", showTestWarn)
    }

    if (entriesLockText) {
      if (locked) {
        entriesLockText.textContent = loadedHistoryIsOfficial
          ? tr("lockOfficialMsg")
          : tr("lockLocalMsg")
      } else if (showTestWarn) {
        entriesLockText.textContent = tr("lockTestModeMsg")
      } else {
        entriesLockText.textContent = ""
      }
    }
    entriesUnlockBtn?.classList.toggle("hidden", !locked)
    if (entriesRestoreBtn) {
      entriesRestoreBtn.classList.toggle("hidden", !showTestWarn)
      entriesRestoreBtn.textContent = loadedHistoryIsOfficial
        ? tr("lockRestoreBtn")
        : tr("lockRestoreLocalBtn")
    }
  }

  function unlockForTesting() {
    if (!isHistoryLocked) return
    isHistoryLocked = false
    isTestModeFromHistory = true
    loadedHistoryId = null
    syncHashUI(false)
    syncLockUI()
  }

  function resetAllState() {
    if (!window.confirm(tr("resetConfirm"))) return
    if (rafId !== null) {
      window.cancelAnimationFrame(rafId)
      rafId = null
    }
    if (confettiRafId !== null) {
      window.cancelAnimationFrame(confettiRafId)
      confettiRafId = null
      confettiCanvas?.classList.add("hidden")
    }
    isSpinning = false
    hasSpunOnce = false
    wheelRotation = 0
    pointerKick = 0
    lastWinnerEntryIdx = null
    closePopovers()
    closeWinnerModal()
    closeColorsModal()

    if (customTitleInput) customTitleInput.value = ""
    showTitle = !window.matchMedia("(max-width: 639px)").matches
    showHash = true
    if (entriesTextarea) entriesTextarea.value = DEFAULT_NAMES.join("\n")
    results = []
    if (hashInput) hashInput.value = ""
    activeHash = null
    hashRound = 1
    hashInitialEntries = []
    hashWinners = []
    activeSessionId = null
    loadedHistoryId = null
    loadedHistoryItem = null
    loadedHistoryIsOfficial = false
    isHistoryLocked = false
    isTestModeFromHistory = false
    logoPreset = "none"
    customLogo = ""
    imagePalette = []
    pendingImagePalette = []
    palette = "arcade"
    imageFit = "cover"
    hubSize = "md"
    durationSec = 5
    soundEnabled = true

    if (clickOverlay) {
      clickOverlay.textContent = tr("clickHint")
      clickOverlay.classList.remove("opacity-0")
    }

    try {
      window.localStorage.removeItem(STORAGE_KEY)
    } catch {
      // Ignorar si storage está bloqueado
    }

    renderResults()
    syncHashUI(false)
    syncLockUI()
    syncOptionButtons()
    syncLogoImage(false)
    syncEntriesFromTextarea()
    applyTab("entries")
  }

  function loadHistoryItem(item: GiveawayHistoryItem, isOfficial: boolean) {
    if (isSpinning) return
    closePopovers()
    closeWinnerModal()
    if (entriesTextarea) {
      entriesTextarea.value = item.entries.join("\n")
    }
    if (customTitleInput) customTitleInput.value = item.title
    showTitle = Boolean(item.title.trim())

    if (item.logoPreset === "custom" && item.customLogo) {
      logoPreset = "custom"
      customLogo = item.customLogo
    } else if (item.logoPreset && item.logoPreset !== "custom") {
      logoPreset = item.logoPreset
      customLogo = ""
    } else {
      logoPreset = "none"
      customLogo = ""
    }
    imageFit = item.imageFit === "contain" ? "contain" : "cover"
    hubSize = item.hubSize === "sm" || item.hubSize === "lg" ? item.hubSize : "md"

    if (item.paletteColors && item.paletteColors.length >= 2) {
      imagePalette = [...item.paletteColors]
      palette = "image"
    } else if (item.palette) {
      palette = item.palette === "image" ? "arcade" : item.palette
    }

    results = []
    renderResults()
    showHash = true
    if (hashInput) hashInput.value = item.hash
    activeHash = null
    syncHashUI(true)
    resetHashSequence()
    loadedHistoryId = item.id
    loadedHistoryItem = item
    loadedHistoryIsOfficial = isOfficial
    isHistoryLocked = true
    isTestModeFromHistory = false
    syncHashUI(false)
    syncLockUI()
    syncOptionButtons()
    syncLogoImage(false)
    syncEntriesFromTextarea()
    applyTab("entries")

    if (fullscreen && streamTitleEl) {
      const text = (customTitleInput?.value ?? "").trim()
      const show = showTitle && text.length > 0
      streamTitleEl.textContent = show ? text : ""
      streamTitleEl.classList.toggle("hidden", !show)
    }

    showHistoryToast(tr("historyLoadedToast"))
    showStageToast(tr("historyLoadedToast"))
    stageContainer?.scrollIntoView({ behavior: "smooth", block: "center" })
  }

  function renderHistory() {
    const merged = getMergedHistory()
    const hasLocal = merged.some((x) => x.isLocal)
    const isAdmin = Boolean(adminKey)
    if (historyCountBadge) historyCountBadge.textContent = String(merged.length)
    historyEmpty?.classList.toggle("hidden", merged.length > 0)
    historyList?.classList.toggle("hidden", merged.length === 0)

    if (historyLocalNote) {
      if (isAdmin) {
        historyLocalNote.textContent = tr("historyAdminActiveNote")
      } else if (hasLocal) {
        historyLocalNote.textContent = tr("historyLocalNote")
      } else {
        historyLocalNote.textContent = ""
      }
    }
    if (adminToggleBtn) {
      adminToggleBtn.textContent = isAdmin
        ? `🔓 ${tr("historyAdminLogout")}`
        : `🔒 ${tr("historyAdminBtn")}`
    }
    if (!historyList) return

    historyList.innerHTML = ""
    for (const { item, isLocal, isRemote } of merged) {
      const card = document.createElement("article")
      card.className = "rounded-xl border border-white/10 bg-white/[0.03] p-3 space-y-2"

      const topRow = document.createElement("div")
      topRow.className = "flex items-start justify-between gap-2"

      const metaCol = document.createElement("div")
      metaCol.className = "min-w-0 flex-1"

      const titleRow = document.createElement("div")
      titleRow.className = "flex items-center gap-1.5 min-w-0"

      const titleEl = document.createElement("h3")
      titleEl.className = "text-xs font-bold text-white truncate"
      titleEl.textContent = item.title

      const badge = document.createElement("span")
      badge.className = isLocal
        ? "rounded-full bg-sky-500/15 border border-sky-400/30 px-1.5 py-0.5 text-[9px] font-semibold text-sky-200 shrink-0"
        : "rounded-full bg-emerald-500/15 border border-emerald-400/30 px-1.5 py-0.5 text-[9px] font-semibold text-emerald-300 shrink-0"
      badge.textContent = isLocal ? tr("historyBadgeLocal") : tr("historyBadgePublic")

      titleRow.appendChild(titleEl)
      titleRow.appendChild(badge)

      const subEl = document.createElement("p")
      subEl.className = "text-[10px] text-terminal-muted mt-0.5"
      subEl.textContent = `${formatDisplayDate(item.date)} · ${tr("historyParticipants", { count: item.entries.length })}`

      metaCol.appendChild(titleRow)
      metaCol.appendChild(subEl)

      const hashBtn = document.createElement("button")
      hashBtn.type = "button"
      hashBtn.title = item.hash
      hashBtn.className =
        "inline-flex items-center gap-1 rounded-full border border-sky-400/35 bg-sky-500/10 hover:bg-sky-500/20 px-2 py-0.5 text-[9px] font-mono text-sky-300 shrink-0 cursor-pointer transition-colors"
      const hashLogo = document.createElement("img")
      hashLogo.src = "/img/cripto/ronin.webp"
      hashLogo.alt = ""
      hashLogo.width = 11
      hashLogo.height = 11
      hashLogo.className = "w-2.5 h-2.5 object-contain"
      const hashText = document.createElement("span")
      hashText.textContent = formatShortHash(item.hash)
      hashBtn.appendChild(hashLogo)
      hashBtn.appendChild(hashText)
      hashBtn.addEventListener("click", async () => {
        await copyText(item.hash)
        showHistoryToast(tr("historyHashCopied"))
      })

      topRow.appendChild(metaCol)
      topRow.appendChild(hashBtn)
      card.appendChild(topRow)

      if (item.winners.length > 0) {
        const winnersRow = document.createElement("div")
        winnersRow.className = "flex flex-wrap items-center gap-1 text-[10px]"
        const label = document.createElement("span")
        label.className = "text-terminal-subtle mr-0.5"
        label.textContent = `${tr("historyWinners")}:`
        winnersRow.appendChild(label)
        item.winners.forEach((w, idx) => {
          const chip = document.createElement("span")
          chip.className =
            "rounded-md bg-emerald-500/15 border border-emerald-400/30 px-1.5 py-0.5 font-semibold text-emerald-200"
          chip.textContent = `#${idx + 1} ${w}`
          winnersRow.appendChild(chip)
        })
        card.appendChild(winnersRow)
      }

      const actionsRow = document.createElement("div")
      actionsRow.className = "flex items-center gap-1.5"

      const loadBtn = document.createElement("button")
      loadBtn.type = "button"
      loadBtn.className =
        "flex-1 h-8 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/35 text-xs font-semibold text-sky-200 cursor-pointer transition-colors"
      loadBtn.textContent = tr("historyLoadBtn")
      loadBtn.addEventListener("click", () => loadHistoryItem(item, !isLocal))
      actionsRow.appendChild(loadBtn)

      if (isLocal && isAdmin) {
        const pubBtn = document.createElement("button")
        pubBtn.type = "button"
        pubBtn.className =
          "h-8 px-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-[#0f172a] text-xs font-bold cursor-pointer transition-colors shrink-0"
        pubBtn.textContent = tr("historyPublishBtn")
        pubBtn.addEventListener("click", () => void publishToOfficialHistory(item, pubBtn))
        actionsRow.appendChild(pubBtn)
      }

      if (isLocal || (isRemote && isAdmin)) {
        const delBtn = document.createElement("button")
        delBtn.type = "button"
        delBtn.title = tr("historyDelete")
        delBtn.setAttribute("aria-label", tr("historyDelete"))
        delBtn.className =
          "w-8 h-8 rounded-lg bg-white/[0.04] hover:bg-rose-500/20 border border-white/10 hover:border-rose-400/35 text-sm font-bold text-terminal-muted hover:text-rose-200 cursor-pointer transition-colors shrink-0 flex items-center justify-center"
        delBtn.textContent = "×"
        delBtn.addEventListener("click", () => {
          if (isLocal) {
            localHistory = localHistory.filter((h) => h.id !== item.id)
            if (activeSessionId === item.id) activeSessionId = null
            if (loadedHistoryId === item.id) loadedHistoryId = null
            saveLocalHistory()
            renderHistory()
          } else {
            void deleteFromOfficialHistory(item.id)
          }
        })
        actionsRow.appendChild(delBtn)
      }

      card.appendChild(actionsRow)
      historyList.appendChild(card)
    }
  }

  function saveState() {
    try {
      const payload: PersistedWheelState = {
        customTitle: customTitleInput?.value ?? "",
        showTitle,
        showHash,
        rawEntries: entriesTextarea?.value ?? "",
        results,
        palette,
        imagePalette: imagePalette.length >= 2 ? imagePalette : undefined,
        durationSec,
        soundEnabled,
        logoPreset,
        customLogo: customLogo.length <= MAX_PERSIST_LOGO_CHARS ? customLogo : "",
        imageFit,
        hubSize,
        rawHash: (hashInput?.value ?? "").trim(),
      }
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload))
    } catch {
      // Ignorar cuota llena
    }
  }

  function loadState() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY)
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<PersistedWheelState>
        if (typeof parsed.customTitle === "string" && customTitleInput) {
          customTitleInput.value = parsed.customTitle
        }
        if (typeof parsed.showTitle === "boolean") {
          showTitle = parsed.showTitle
        }
        if (typeof parsed.showHash === "boolean") {
          showHash = parsed.showHash
        }
        if (typeof parsed.rawEntries === "string") {
          entriesTextarea!.value = parsed.rawEntries
        } else {
          entriesTextarea!.value = DEFAULT_NAMES.join("\n")
        }
        if (Array.isArray(parsed.results)) {
          results = parsed.results.filter((x): x is string => typeof x === "string")
        }
        if (Array.isArray(parsed.imagePalette)) {
          imagePalette = parsed.imagePalette.filter(
            (c): c is string => typeof c === "string" && /^#[0-9a-f]{6}$/i.test(c),
          )
        }
        if (
          parsed.palette === "vibrant" ||
          parsed.palette === "arcade" ||
          parsed.palette === "emerald" ||
          (parsed.palette === "image" && imagePalette.length >= 2)
        ) {
          palette = parsed.palette
        }
        if (typeof parsed.durationSec === "number" && Number.isFinite(parsed.durationSec)) {
          durationSec = parsed.durationSec
        }
        if (typeof parsed.soundEnabled === "boolean") soundEnabled = parsed.soundEnabled
        if (
          parsed.logoPreset === "default" ||
          parsed.logoPreset === "yakkamon" ||
          parsed.logoPreset === "sfl" ||
          parsed.logoPreset === "none" ||
          parsed.logoPreset === "custom"
        ) {
          logoPreset = parsed.logoPreset
        }
        if (typeof parsed.customLogo === "string") customLogo = parsed.customLogo
        if (parsed.imageFit === "cover" || parsed.imageFit === "contain") {
          imageFit = parsed.imageFit
        }
        if (parsed.hubSize === "sm" || parsed.hubSize === "md" || parsed.hubSize === "lg") {
          hubSize = parsed.hubSize
        }
        if (typeof parsed.rawHash === "string" && hashInput) {
          hashInput.value = parsed.rawHash
        }
      } else {
        entriesTextarea!.value = DEFAULT_NAMES.join("\n")
      }
      if (!window.localStorage.getItem(ONE_TIME_TEST_CLEANUP_KEY)) {
        window.localStorage.setItem(ONE_TIME_TEST_CLEANUP_KEY, "1")
        results = []
        if (hashInput) hashInput.value = ""
      }
    } catch {
      entriesTextarea!.value = DEFAULT_NAMES.join("\n")
    }

    // En móviles (< 640px), iniciar con el título opcional replegado si está vacío
    const isMobileViewport =
      typeof window !== "undefined" && window.matchMedia("(max-width: 639px)").matches
    const hasSavedTitle = (customTitleInput?.value ?? "").trim().length > 0
    if (isMobileViewport && !hasSavedTitle) {
      showTitle = false
    }

    const urlPreset = new URLSearchParams(window.location.search).get("preset")
    if (urlPreset === "yakkamon" || urlPreset === "sfl" || urlPreset === "default") {
      logoPreset = urlPreset
      customLogo = ""
      imageFit = "cover"
      hubSize = "md"
    }
  }

  function getActiveLogoSrc(): string {
    if (logoPreset === "none") return ""
    if (logoPreset === "custom") return customLogo
    if (logoPreset === "yakkamon") return config.logos.yakkamon
    if (logoPreset === "sfl") return config.logos.sfl
    return config.logos.default
  }

  function syncLogoImage(promptColors = false) {
    const src = getActiveLogoSrc()
    if (src === loadedLogoSrc) {
      if (promptColors && loadedLogoImg && loadedLogoImg.naturalWidth > 0) {
        const extracted = extractPaletteFromImage(loadedLogoImg)
        if (extracted.length >= 2) {
          imagePalette = extracted
          renderImagePaletteOption()
          openColorsPrompt(src, extracted)
        }
      }
      return
    }
    loadedLogoSrc = src
    loadedLogoImg = null
    if (!src) {
      drawWheel()
      return
    }
    const img = new Image()
    img.onload = () => {
      if (loadedLogoSrc === src) {
        loadedLogoImg = img
        drawWheel()
        const extracted = extractPaletteFromImage(img)
        if (extracted.length >= 2) {
          imagePalette = extracted
          renderImagePaletteOption()
          saveState()
          if (promptColors) {
            openColorsPrompt(src, extracted)
          }
        }
      }
    }
    img.onerror = () => {
      if (loadedLogoSrc === src) {
        loadedLogoImg = null
        drawWheel()
      }
    }
    img.src = src
  }

  function syncOptionButtons() {
    document.querySelectorAll<HTMLButtonElement>(".wheel-logo-preset").forEach((btn) => {
      const active = btn.dataset.logoPreset === logoPreset
      btn.classList.toggle("border-emerald-400", active)
      btn.classList.toggle("bg-emerald-500/15", active)
      btn.classList.toggle("border-white/10", !active)
    })

    document.querySelectorAll<HTMLButtonElement>(".wheel-fit-btn").forEach((btn) => {
      const active = btn.dataset.fitBtn === imageFit
      btn.classList.toggle("border-emerald-400", active)
      btn.classList.toggle("bg-emerald-500/20", active)
      btn.classList.toggle("text-emerald-200", active)
      btn.classList.toggle("border-white/10", !active)
      btn.classList.toggle("bg-white/[0.04]", !active)
      btn.classList.toggle("text-terminal-secondary", !active)
    })

    document.querySelectorAll<HTMLButtonElement>(".wheel-size-btn").forEach((btn) => {
      const active = btn.dataset.sizeBtn === hubSize
      btn.classList.toggle("border-emerald-400", active)
      btn.classList.toggle("bg-emerald-500/20", active)
      btn.classList.toggle("text-emerald-200", active)
      btn.classList.toggle("border-white/10", !active)
      btn.classList.toggle("bg-white/[0.04]", !active)
      btn.classList.toggle("text-terminal-secondary", !active)
    })

    renderImagePaletteOption()
    document.querySelectorAll<HTMLButtonElement>(".wheel-palette-btn").forEach((btn) => {
      const active = btn.dataset.paletteBtn === palette
      btn.classList.toggle("bg-white/10", active)
      btn.classList.toggle("ring-1", active)
      btn.classList.toggle("ring-emerald-400/60", active)
    })

    if (durationSelect) durationSelect.value = String(durationSec)

    soundBtn?.setAttribute("aria-pressed", soundEnabled ? "true" : "false")
    soundOnIcon?.classList.toggle("hidden", !soundEnabled)
    soundOffIcon?.classList.toggle("hidden", soundEnabled)
    if (soundLabel) soundLabel.textContent = soundEnabled ? tr("soundOn") : tr("soundOff")

    fsBtn?.setAttribute("aria-pressed", fullscreen ? "true" : "false")
    if (fsLabel) fsLabel.textContent = fullscreen ? tr("exitFullscreen") : tr("fullscreen")

    titleWrapper?.classList.toggle("hidden", !showTitle)
    titleWrapper?.classList.toggle("flex", showTitle)
    if (titleShowBtn) {
      titleShowBtn.classList.toggle("hidden", showTitle)
      titleShowBtn.classList.toggle("inline-flex", !showTitle)
    }
    if (hashShowBtn) {
      hashShowBtn.classList.toggle("hidden", showHash)
      hashShowBtn.classList.toggle("inline-flex", !showHash)
    }
  }

  function formatShortHash(h: string): string {
    return h.length <= 14 ? h : `${h.slice(0, 8)}…${h.slice(-4)}`
  }

  function syncCopyHistoryButton() {
    if (!copyHistoryBtn) return
    const show = Boolean(activeHash && hashWinners.length > 0 && hashInitialEntries.length > 0)
    copyHistoryBtn.classList.toggle("hidden", !show)
    copyHistoryBtn.classList.toggle("inline-flex", show)
  }

  function triggerRoninShimmer() {
    if (!hashShimmer) return
    hashShimmer.classList.remove("is-active")
    void hashShimmer.offsetWidth
    hashShimmer.classList.add("is-active")
  }

  function syncHashUI(animate = false) {
    const raw = (hashInput?.value ?? "").trim()
    const normalized = normalizeHashHex(raw)
    const changedToNewValid = Boolean(normalized && normalized !== activeHash)

    if (normalized !== activeHash) {
      activeHash = normalized
      hashRound = 1
      hashInitialEntries = []
      hashWinners = []
      activeSessionId = null
      loadedHistoryId = null
    }

    const isValid = Boolean(activeHash)
    const isInvalid = raw.length > 0 && !isValid

    hashBar?.classList.toggle("is-ronin-verified", isValid)
    hashBar?.classList.toggle("is-ronin-invalid", isInvalid)
    stageContainer?.classList.toggle("is-ronin-verified", isValid)

    if (hashClearBtn) {
      const showClear = raw.length > 0 && !isHistoryLocked
      hashClearBtn.classList.toggle("hidden", !showClear)
      hashClearBtn.classList.toggle("inline-flex", showClear)
    }
    if (hashHideBtn) {
      const showHide = raw.length === 0 && !isHistoryLocked
      hashHideBtn.classList.toggle("hidden", !showHide)
      hashHideBtn.classList.toggle("inline-flex", showHide)
    }
    hashError?.classList.toggle("hidden", !isInvalid)

    if (hashVerifiedPill) {
      hashVerifiedPill.classList.toggle("hidden", !isValid)
      hashVerifiedPill.classList.toggle("flex", isValid)
    }
    if (hashRoundLabel) {
      hashRoundLabel.textContent = tr("hashRound", { round: hashRound })
    }
    if (hashShortLabel && activeHash) {
      hashShortLabel.textContent = formatShortHash(activeHash)
      hashShortLabel.classList.toggle("hidden", !fullscreen)
    }

    // Ocultar el bloque si el usuario lo quitó o en Modo Stream sin hash válido
    hashBar?.classList.toggle("hidden", fullscreen || !showHash)
    hashContainer?.classList.toggle("hidden", !showHash || (fullscreen && !isValid))

    if (animate && changedToNewValid) {
      triggerRoninShimmer()
    }
    syncCopyHistoryButton()
  }

  function resetHashSequence() {
    hashRound = 1
    hashInitialEntries = []
    hashWinners = []
    activeSessionId = null
    loadedHistoryId = null
    if (hashRoundLabel) {
      hashRoundLabel.textContent = tr("hashRound", { round: hashRound })
    }
    syncCopyHistoryButton()
  }

  function setStreamMode(active: boolean) {
    fullscreen = active
    document.querySelectorAll<HTMLElement>("[data-wheel-hide-fs]").forEach((el) => {
      el.classList.toggle("hidden", active)
    })
    stageContainer?.classList.toggle("lg:col-span-8", !active)
    stageContainer?.classList.toggle("lg:col-span-12", active)
    stageContainer?.classList.toggle("max-w-4xl", active)
    stageContainer?.classList.toggle("mx-auto", active)
    stageContainer?.classList.toggle("w-full", active)
    stageContainer?.classList.toggle("min-h-[420px]", !active)
    stageContainer?.classList.toggle("sm:min-h-[580px]", !active)
    stageContainer?.classList.toggle("min-h-[calc(100dvh-16px)]", active)
    stageContainer?.classList.toggle("scroll-mt-2", active)
    const canvasWrap = document.getElementById("wheel-canvas-wrap")
    canvasWrap?.classList.toggle("max-w-[540px]", !active)
    canvasWrap?.classList.toggle("max-w-[min(600px,74dvh)]", active)
    if (streamExitBtn) {
      streamExitBtn.classList.toggle("hidden", !active)
      streamExitBtn.classList.toggle("inline-flex", active)
    }
    if (streamTitleEl) {
      const text = (customTitleInput?.value ?? "").trim()
      const show = active && showTitle && text.length > 0
      streamTitleEl.textContent = show ? text : ""
      streamTitleEl.classList.toggle("hidden", !show)
    }
    syncHashUI(false)
    syncLockUI()
    syncOptionButtons()
    window.requestAnimationFrame(() => {
      resizeCanvas()
      drawWheel()
      if (active && stageContainer) {
        const targetTop = Math.max(
          0,
          Math.round(stageContainer.getBoundingClientRect().top + window.scrollY - 8),
        )
        window.scrollTo({ top: targetTop, behavior: "smooth" })
      } else if (!active) {
        window.scrollTo({ top: 0, behavior: "smooth" })
      }
    })
  }

  function applyTab(tab: TabKey) {
    document.querySelectorAll<HTMLButtonElement>(".wheel-tab-btn").forEach((btn) => {
      const active = btn.dataset.wheelTab === tab
      btn.setAttribute("aria-selected", active ? "true" : "false")
      btn.classList.toggle("border-emerald-400", active)
      btn.classList.toggle("text-white", active)
      btn.classList.toggle("border-transparent", !active)
      btn.classList.toggle("text-terminal-muted", !active)
    })
    document.getElementById("wheel-panel-entries")?.classList.toggle("hidden", tab !== "entries")
    document.getElementById("wheel-panel-results")?.classList.toggle("hidden", tab !== "results")
    document.getElementById("wheel-panel-history")?.classList.toggle("hidden", tab !== "history")
  }

  function closePopovers() {
    imagePopover?.classList.add("hidden")
    imageToggle?.setAttribute("aria-expanded", "false")
    palettePopover?.classList.add("hidden")
    paletteToggle?.setAttribute("aria-expanded", "false")
  }

  function syncEntriesFromTextarea() {
    entries = parseEntries(entriesTextarea?.value ?? "")
    if (entriesCountBadge) entriesCountBadge.textContent = String(entries.length)

    const { removed } = deduplicateEntries(entries)
    if (dedupeBtn) {
      dedupeBtn.textContent = removed > 0 ? tr("dedupeCount", { count: removed }) : tr("dedupe")
      dedupeBtn.classList.toggle("bg-amber-500/20", removed > 0)
      dedupeBtn.classList.toggle("border-amber-400/40", removed > 0)
      dedupeBtn.classList.toggle("text-amber-200", removed > 0)
    }

    if (spinBtn) {
      spinBtn.disabled = isSpinning || entries.length === 0
      spinBtn.textContent = isSpinning ? tr("spinning") : tr("spinBtn")
    }

    if (clickOverlay) {
      if (entries.length === 0) {
        clickOverlay.textContent = tr("empty")
        clickOverlay.classList.remove("opacity-0")
      } else if (hasSpunOnce || isSpinning) {
        clickOverlay.classList.add("opacity-0")
      }
    }

    drawWheel()
    saveState()
  }

  function renderResults() {
    if (resultsCountBadge) resultsCountBadge.textContent = String(results.length)
    if (!resultsList || !resultsEmpty) return
    resultsList.innerHTML = ""
    resultsEmpty.classList.toggle("hidden", results.length > 0)

    results.forEach((winner, idx) => {
      const li = document.createElement("li")
      li.className =
        "flex items-center gap-2.5 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-sm text-white"
      const num = document.createElement("span")
      num.className = "text-xs font-bold text-emerald-400 tabular-nums shrink-0"
      num.textContent = `#${idx + 1}`
      const text = document.createElement("span")
      text.className = "font-semibold truncate"
      text.textContent = winner
      li.appendChild(num)
      li.appendChild(text)
      resultsList.appendChild(li)
    })
  }

  // ─── CANVAS 2D RULETA HiDPI ─────────────────────────────────────────────
  function resizeCanvas() {
    if (!canvas) return
    const rect = canvas.getBoundingClientRect()
    if (rect.width <= 0 || rect.height <= 0) return
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    const w = Math.round(rect.width * dpr)
    const h = Math.round(rect.height * dpr)
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w
      canvas.height = h
    }
  }

  function getPointerIndex(rotation: number, count: number): number {
    if (count <= 0) return -1
    const sliceArc = TWO_PI / count
    const angle = ((-rotation % TWO_PI) + TWO_PI) % TWO_PI
    return Math.floor(angle / sliceArc) % count
  }

  function drawWheel() {
    if (!canvas) return
    const ctx = canvas.getContext("2d")
    if (!ctx) return

    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    const width = canvas.width / dpr
    const height = canvas.height / dpr
    if (width <= 0 || height <= 0) return

    ctx.save()
    ctx.scale(dpr, dpr)
    ctx.clearRect(0, 0, width, height)

    const cx = width / 2
    const cy = height / 2
    const outerR = Math.min(width, height) * 0.455
    const activeColors = getActivePaletteColors()
    const count = entries.length

    // Sombra suave exterior de la rueda
    ctx.save()
    ctx.beginPath()
    ctx.arc(cx, cy, outerR, 0, TWO_PI)
    ctx.shadowColor = "rgba(0, 0, 0, 0.5)"
    ctx.shadowBlur = 24
    ctx.shadowOffsetY = 8
    ctx.fillStyle = "#181c22"
    ctx.fill()
    ctx.restore()

    if (count === 0) {
      ctx.beginPath()
      ctx.arc(cx, cy, outerR, 0, TWO_PI)
      ctx.fillStyle = "#1f252e"
      ctx.fill()
      ctx.strokeStyle = "rgba(255,255,255,0.12)"
      ctx.lineWidth = 3
      ctx.stroke()
    } else {
      const sliceArc = TWO_PI / count
      for (let i = 0; i < count; i += 1) {
        const start = wheelRotation + i * sliceArc
        const end = start + sliceArc
        const fill = getSliceColor(activeColors, i, count)

        ctx.beginPath()
        ctx.moveTo(cx, cy)
        ctx.arc(cx, cy, outerR, start, end)
        ctx.closePath()
        ctx.fillStyle = fill
        ctx.fill()

        if (count <= 140) {
          ctx.strokeStyle = "rgba(0,0,0,0.18)"
          ctx.lineWidth = count > 60 ? 0.6 : 1.2
          ctx.stroke()
        }

        // Texto radial legible
        if (count <= 72) {
          const mid = start + sliceArc / 2
          const raw = entries[i]
          const hasLogo = Boolean(loadedLogoImg && loadedLogoImg.naturalWidth > 0)
          const innerSafe = hasLogo ? outerR * HUB_RATIOS[hubSize] + 14 : outerR * 0.14
          const availW = Math.max(40, outerR - innerSafe - 16)
          const maxFont = count <= 10 ? 22 : count <= 20 ? 17 : count <= 36 ? 13 : 10
          const fontSize = Math.max(8, Math.min(maxFont, sliceArc * outerR * 0.42))

          ctx.save()
          ctx.translate(cx, cy)
          ctx.rotate(mid)
          ctx.textAlign = "right"
          ctx.textBaseline = "middle"
          ctx.font = `700 ${fontSize}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`
          ctx.fillStyle = getContrastTextColor(fill)

          let label = raw
          while (label.length > 2 && ctx.measureText(label).width > availW) {
            label = `${label.slice(0, -2)}…`
          }
          ctx.fillText(label, outerR - 18, 0)
          ctx.restore()
        }
      }

      // Borde sutil exterior
      ctx.beginPath()
      ctx.arc(cx, cy, outerR, 0, TWO_PI)
      ctx.strokeStyle = "rgba(255,255,255,0.16)"
      ctx.lineWidth = 2
      ctx.stroke()
    }

    // Medalla / imagen central que gira físicamente con la ruleta
    const hasLogo = Boolean(loadedLogoImg && loadedLogoImg.naturalWidth > 0)
    const hubR = hasLogo ? outerR * HUB_RATIOS[hubSize] : Math.max(16, outerR * 0.085)

    ctx.save()
    ctx.translate(cx, cy)
    ctx.rotate(wheelRotation)

    ctx.beginPath()
    ctx.arc(0, 0, hubR, 0, TWO_PI)
    ctx.shadowColor = "rgba(0,0,0,0.4)"
    ctx.shadowBlur = 14
    ctx.fillStyle = hasLogo ? "#1e242b" : "#f8fafc"
    ctx.fill()
    ctx.shadowBlur = 0

    if (hasLogo && loadedLogoImg) {
      ctx.save()
      ctx.beginPath()
      ctx.arc(0, 0, hubR, 0, TWO_PI)
      ctx.clip()

      const diameter = hubR * 2
      ctx.imageSmoothingEnabled = true
      ctx.imageSmoothingQuality = "high"

      if (imageFit === "cover") {
        // Rellenar el 100% del círculo sin deformar ni dejar franjas vacías
        const scale = Math.max(
          diameter / loadedLogoImg.naturalWidth,
          diameter / loadedLogoImg.naturalHeight,
        )
        const drawW = loadedLogoImg.naturalWidth * scale
        const drawH = loadedLogoImg.naturalHeight * scale
        ctx.drawImage(loadedLogoImg, -drawW / 2, -drawH / 2, drawW, drawH)
      } else {
        // Ajustar imagen completa dentro del círculo (ideal para iconos transparentes)
        const scale =
          Math.min(diameter / loadedLogoImg.naturalWidth, diameter / loadedLogoImg.naturalHeight) *
          0.84
        const drawW = loadedLogoImg.naturalWidth * scale
        const drawH = loadedLogoImg.naturalHeight * scale
        ctx.drawImage(loadedLogoImg, -drawW / 2, -drawH / 2, drawW, drawH)
      }
      ctx.restore()

      ctx.beginPath()
      ctx.arc(0, 0, hubR, 0, TWO_PI)
      ctx.strokeStyle = "rgba(255,255,255,0.9)"
      ctx.lineWidth = 3
      ctx.stroke()
    } else {
      ctx.beginPath()
      ctx.arc(0, 0, hubR * 0.45, 0, TWO_PI)
      ctx.fillStyle = "#1e293b"
      ctx.fill()
    }
    ctx.restore()

    // Puntero lateral derecho (3 en punto) con rebote suave
    ctx.save()
    ctx.translate(cx + outerR + 18, cy)
    ctx.rotate(-pointerKick)
    ctx.beginPath()
    ctx.moveTo(-32, 0)
    ctx.lineTo(4, -15)
    ctx.lineTo(-2, 0)
    ctx.lineTo(4, 15)
    ctx.closePath()
    ctx.fillStyle = "#f29b9b"
    ctx.shadowColor = "rgba(0,0,0,0.45)"
    ctx.shadowBlur = 10
    ctx.fill()
    ctx.shadowBlur = 0
    ctx.strokeStyle = "#ffffff"
    ctx.lineWidth = 1.5
    ctx.stroke()
    ctx.restore()

    ctx.restore()
  }

  // ─── CONFETI LIGERO EN CANVAS ───────────────────────────────────────────
  function launchConfetti() {
    if (!confettiCanvas || prefersReducedMotion) return
    const ctx = confettiCanvas.getContext("2d")
    if (!ctx) return

    const w = window.innerWidth
    const h = window.innerHeight
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    confettiCanvas.width = Math.round(w * dpr)
    confettiCanvas.height = Math.round(h * dpr)
    confettiCanvas.classList.remove("hidden")

    const colors = getActivePaletteColors()
    const particles: ConfettiParticle[] = []
    for (let i = 0; i < 70; i += 1) {
      particles.push({
        x: w * 0.2 + Math.random() * w * 0.6,
        y: -10 - Math.random() * 140,
        vx: (Math.random() - 0.5) * 6,
        vy: 3 + Math.random() * 4.5,
        size: 6 + Math.random() * 6,
        color: colors[i % colors.length],
        rotation: Math.random() * TWO_PI,
        vRot: (Math.random() - 0.5) * 0.25,
        alpha: 1,
      })
    }

    const start = performance.now()
    const tick = (now: number) => {
      const elapsed = now - start
      ctx.save()
      ctx.scale(dpr, dpr)
      ctx.clearRect(0, 0, w, h)

      let alive = false
      for (const p of particles) {
        p.x += p.vx
        p.y += p.vy
        p.vy += 0.08
        p.rotation += p.vRot
        if (elapsed > 1900) p.alpha = Math.max(0, p.alpha - 0.03)
        if (p.alpha > 0 && p.y < h + 40) alive = true

        ctx.save()
        ctx.translate(p.x, p.y)
        ctx.rotate(p.rotation)
        ctx.globalAlpha = p.alpha
        ctx.fillStyle = p.color
        ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2)
        ctx.restore()
      }
      ctx.restore()

      if (alive && elapsed < 3400) {
        confettiRafId = window.requestAnimationFrame(tick)
      } else {
        confettiCanvas.classList.add("hidden")
        confettiRafId = null
      }
    }

    if (confettiRafId !== null) window.cancelAnimationFrame(confettiRafId)
    confettiRafId = window.requestAnimationFrame(tick)
  }

  function showWinnerModal(winner: string, color: string) {
    if (!winnerModal || !winnerNameEl || !winnerAccent) return
    winnerNameEl.textContent = winner
    winnerAccent.style.backgroundColor = color
    winnerAccent.style.color = getContrastTextColor(color)
    winnerModal.classList.remove("hidden")
    modalRemoveBtn?.focus()
    launchConfetti()
    playWinSound()
  }

  function closeWinnerModal() {
    winnerModal?.classList.add("hidden")
  }

  async function spinWheel() {
    if (isSpinning || entries.length === 0) return
    closePopovers()
    isSpinning = true
    hasSpunOnce = true
    clickOverlay?.classList.add("opacity-0")
    spinBtn!.disabled = true
    spinBtn!.textContent = tr("spinning")
    if (entriesTextarea) entriesTextarea.readOnly = true

    const count = entries.length
    const usedHash = activeHash
    const roundAtSpin = hashRound
    let winnerIdx: number
    if (usedHash) {
      if (roundAtSpin === 1 && hashInitialEntries.length === 0) {
        hashInitialEntries = [...entries]
      }
      winnerIdx = await pickWinnerByHash(usedHash, roundAtSpin, count)
    } else {
      winnerIdx = cryptoRandomInt(count)
    }
    const sliceArc = TWO_PI / count
    const jitter = count > 60 ? 0 : (cryptoRandomFloat() - 0.5) * 0.68
    const desiredMod = (((-(winnerIdx + 0.5 + jitter) * sliceArc) % TWO_PI) + TWO_PI) % TWO_PI
    const currentMod = ((wheelRotation % TWO_PI) + TWO_PI) % TWO_PI
    let delta = desiredMod - currentMod
    if (delta <= 0) delta += TWO_PI

    const startRotation = wheelRotation
    // Respetar siempre la duración elegida por el usuario (3s, 5s, 8s, 10s)
    // y escalar las vueltas para lograr un giro y suspenso realistas.
    const minSpins = Math.max(5, Math.round(durationSec * 1.4))
    const extraSpins = minSpins + cryptoRandomInt(2)
    const targetRotation = startRotation + extraSpins * TWO_PI + delta
    const totalMs = Math.max(1500, durationSec * 1000)
    let startTime: number | null = null
    lastTickIdx = getPointerIndex(wheelRotation, count)

    const step = (now: number) => {
      if (startTime === null) startTime = now
      const progress = Math.min(1, Math.max(0, (now - startTime) / totalMs))
      const eased = wheelEase(progress)
      wheelRotation = startRotation + (targetRotation - startRotation) * eased

      const curIdx = getPointerIndex(wheelRotation, count)
      if (curIdx !== lastTickIdx) {
        lastTickIdx = curIdx
        pointerKick = Math.min(0.42, 0.14 + (1 - progress) * 0.24)
        playTick(520 + (1 - progress) * 280)
      } else {
        pointerKick *= 0.82
      }

      drawWheel()

      if (progress < 1) {
        rafId = window.requestAnimationFrame(step)
      } else {
        rafId = null
        wheelRotation = targetRotation
        pointerKick = 0
        isSpinning = false
        if (entriesTextarea) entriesTextarea.readOnly = isHistoryLocked
        drawWheel()

        const winner = entries[winnerIdx]
        const winColor = getSliceColor(getActivePaletteColors(), winnerIdx, count)
        lastWinnerEntryIdx = winnerIdx
        results.push(winner)
        if (usedHash) {
          hashWinners[roundAtSpin - 1] = winner
          upsertLocalHistorySession()
          syncCopyHistoryButton()
        }
        renderResults()
        syncEntriesFromTextarea()
        showWinnerModal(winner, winColor)
      }
    }

    rafId = window.requestAnimationFrame(step)
  }

  // ─── EVENTOS ────────────────────────────────────────────────────────────
  loadState()
  loadAdminKey()
  loadLocalHistory()
  syncOptionButtons()
  syncLogoImage()
  syncHashUI(false)
  syncLockUI()
  renderResults()
  renderHistory()
  void fetchRemoteHistory()
  resizeCanvas()
  syncEntriesFromTextarea()

  adminToggleBtn?.addEventListener("click", () => {
    if (adminKey) {
      setAdminKey("")
      adminBox?.classList.add("hidden")
      adminBox?.classList.remove("flex")
      return
    }
    const isHidden = adminBox?.classList.contains("hidden")
    adminBox?.classList.toggle("hidden", !isHidden)
    adminBox?.classList.toggle("flex", Boolean(isHidden))
    if (isHidden) adminKeyInput?.focus()
  })

  adminCancelBtn?.addEventListener("click", () => {
    adminBox?.classList.add("hidden")
    adminBox?.classList.remove("flex")
    if (adminKeyInput) adminKeyInput.value = ""
  })

  adminBox?.addEventListener("submit", async (e) => {
    e.preventDefault()
    const candidate = (adminKeyInput?.value ?? "").trim()
    if (!candidate) return
    try {
      const res = await window.fetch("/api/admin/giveaways", {
        method: "GET",
        headers: { Authorization: `Bearer ${candidate}` },
      })
      if (res.status === 401) {
        showHistoryToast(tr("historyAdminInvalid"))
        return
      }
      if (res.status === 503) {
        showHistoryToast(tr("historyAdminMissingSecret"))
        return
      }
      if (!res.ok) {
        showHistoryToast(tr("historyPublishError"))
        return
      }
      if (adminKeyInput) adminKeyInput.value = ""
      adminBox.classList.add("hidden")
      adminBox.classList.remove("flex")
      setAdminKey(candidate)
      showHistoryToast(tr("historyAdminUnlocked"))
    } catch {
      showHistoryToast(tr("historyPublishError"))
    }
  })

  canvas.addEventListener("click", () => void spinWheel())
  spinBtn.addEventListener("click", () => void spinWheel())

  resetBtn?.addEventListener("click", resetAllState)
  entriesUnlockBtn?.addEventListener("click", unlockForTesting)
  entriesRestoreBtn?.addEventListener("click", () => {
    if (loadedHistoryItem) {
      loadHistoryItem(loadedHistoryItem, loadedHistoryIsOfficial)
    }
  })

  hashInput?.addEventListener("input", () => {
    if (isHistoryLocked) return
    syncHashUI(true)
    saveState()
  })

  hashClearBtn?.addEventListener("click", () => {
    if (isHistoryLocked) return
    if (hashInput) hashInput.value = ""
    syncHashUI(false)
    saveState()
  })

  hashHideBtn?.addEventListener("click", () => {
    if (isHistoryLocked) return
    showHash = false
    syncHashUI(false)
    syncOptionButtons()
    saveState()
  })

  hashShowBtn?.addEventListener("click", () => {
    showHash = true
    syncHashUI(false)
    syncOptionButtons()
    hashInput?.focus()
    saveState()
  })

  historyFocusHashBtn?.addEventListener("click", () => {
    if (fullscreen) setStreamMode(false)
    showHash = true
    syncHashUI(false)
    syncOptionButtons()
    saveState()
    hashInput?.scrollIntoView({ behavior: "smooth", block: "center" })
    window.setTimeout(() => hashInput?.focus(), 200)
  })

  entriesTextarea.addEventListener("input", () => {
    if (!isSpinning && !isHistoryLocked) {
      resetHashSequence()
      syncEntriesFromTextarea()
    }
  })

  customTitleInput?.addEventListener("input", () => {
    if (isHistoryLocked) return
    saveState()
    if (activeSessionId && !loadedHistoryId) {
      const idx = localHistory.findIndex((h) => h.id === activeSessionId)
      if (idx >= 0) {
        localHistory[idx].title = (customTitleInput.value ?? "").trim() || tr("historyDefaultTitle")
        saveLocalHistory()
        renderHistory()
      }
    }
  })

  titleHideBtn?.addEventListener("click", () => {
    if (isHistoryLocked) return
    showTitle = false
    syncOptionButtons()
    saveState()
  })

  titleShowBtn?.addEventListener("click", () => {
    if (isHistoryLocked) return
    showTitle = true
    syncOptionButtons()
    customTitleInput?.focus()
    saveState()
  })

  shuffleBtn?.addEventListener("click", () => {
    if (isSpinning || isHistoryLocked) return
    resetHashSequence()
    entriesTextarea.value = shuffleEntries(entries).join("\n")
    syncEntriesFromTextarea()
  })

  sortBtn?.addEventListener("click", () => {
    if (isSpinning || isHistoryLocked) return
    resetHashSequence()
    entriesTextarea.value = sortEntriesAZ(entries).join("\n")
    syncEntriesFromTextarea()
  })

  dedupeBtn?.addEventListener("click", () => {
    if (isSpinning || isHistoryLocked) return
    resetHashSequence()
    const { unique } = deduplicateEntries(entries)
    entriesTextarea.value = unique.join("\n")
    syncEntriesFromTextarea()
  })

  copyResultsBtn?.addEventListener("click", async () => {
    if (results.length === 0) return
    const text = results.map((w, i) => `${i + 1}. ${w}`).join("\n")
    await copyText(text)
    copyResultsBtn.textContent = tr("copied")
    window.setTimeout(() => {
      copyResultsBtn.textContent = tr("copy")
    }, 1800)
  })

  clearResultsBtn?.addEventListener("click", () => {
    if (isHistoryLocked) return
    results = []
    resetHashSequence()
    renderResults()
    saveState()
  })

  copyHistoryBtn?.addEventListener("click", async () => {
    if (!activeHash || hashInitialEntries.length === 0 || hashWinners.length === 0) return
    const sessionId = activeSessionId ?? makeSessionId(activeHash)
    const record = buildRecordFromSession(sessionId)
    if (!record) return
    await copyText(JSON.stringify(cleanRecordForExport(record), null, 2))
    if (copyHistoryLabel) {
      copyHistoryLabel.textContent = tr("hashHistoryCopied")
      window.setTimeout(() => {
        copyHistoryLabel.textContent = tr("hashCopyHistory")
      }, 2000)
    }
  })

  // Tabs
  document.querySelectorAll<HTMLButtonElement>(".wheel-tab-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const tab = btn.dataset.wheelTab as TabKey | undefined
      if (tab) applyTab(tab)
    })
  })

  // Popovers
  imageToggle?.addEventListener("click", (e) => {
    e.stopPropagation()
    if (isHistoryLocked) return
    const isHidden = imagePopover?.classList.contains("hidden")
    closePopovers()
    if (isHidden) {
      imagePopover?.classList.remove("hidden")
      imageToggle.setAttribute("aria-expanded", "true")
    }
  })

  paletteToggle?.addEventListener("click", (e) => {
    e.stopPropagation()
    if (isHistoryLocked) return
    const isHidden = palettePopover?.classList.contains("hidden")
    closePopovers()
    if (isHidden) {
      palettePopover?.classList.remove("hidden")
      paletteToggle.setAttribute("aria-expanded", "true")
    }
  })

  imagePopover?.addEventListener("click", (e) => e.stopPropagation())
  palettePopover?.addEventListener("click", (e) => e.stopPropagation())
  document.addEventListener("click", closePopovers)

  // Presets de imagen central
  document.querySelectorAll<HTMLButtonElement>(".wheel-logo-preset").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (isHistoryLocked) return
      const key = btn.dataset.logoPreset as LogoPresetKey | undefined
      if (!key) return
      logoPreset = key
      if (key !== "custom") customLogo = ""
      if (key === "none") {
        imagePalette = []
        if (palette === "image") palette = "arcade"
      }
      syncOptionButtons()
      syncLogoImage(key !== "none")
      saveState()
    })
  })

  // Subir imagen desde equipo
  imageUpload?.addEventListener("change", () => {
    if (isHistoryLocked) return
    const file = imageUpload.files?.[0]
    if (!file) return
    imageError?.classList.add("hidden")
    if (file.size > MAX_UPLOAD_BYTES) {
      if (imageError) {
        imageError.textContent = tr("sizeError")
        imageError.classList.remove("hidden")
      }
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === "string") {
        customLogo = reader.result
        logoPreset = "custom"
        imageFit = "cover"
        syncOptionButtons()
        syncLogoImage(true)
        saveState()
      }
    }
    reader.readAsDataURL(file)
    // Permitir volver a subir el mismo archivo si el usuario lo desea
    imageUpload.value = ""
  })

  // Encuadre cover / contain
  document.querySelectorAll<HTMLButtonElement>(".wheel-fit-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (isHistoryLocked) return
      const fit = btn.dataset.fitBtn as ImageFitMode | undefined
      if (!fit) return
      imageFit = fit
      syncOptionButtons()
      drawWheel()
      saveState()
    })
  })

  // Tamaño S / M / L
  document.querySelectorAll<HTMLButtonElement>(".wheel-size-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (isHistoryLocked) return
      const size = btn.dataset.sizeBtn as HubSizeKey | undefined
      if (!size) return
      hubSize = size
      syncOptionButtons()
      drawWheel()
      saveState()
    })
  })

  // Paletas
  document.querySelectorAll<HTMLButtonElement>(".wheel-palette-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (isHistoryLocked) return
      const key = btn.dataset.paletteBtn as PaletteKey | undefined
      if (!key) return
      if (key === "image" && imagePalette.length < 2) return
      palette = key
      syncOptionButtons()
      drawWheel()
      closePopovers()
      saveState()
    })
  })

  // Modal de confirmación de colores detectados de la imagen
  colorsXBtn?.addEventListener("click", closeColorsModal)
  colorsKeepBtn?.addEventListener("click", closeColorsModal)
  colorsModal?.addEventListener("click", (e) => {
    if (e.target === colorsModal) closeColorsModal()
  })
  colorsApplyBtn?.addEventListener("click", () => {
    if (pendingImagePalette.length >= 2) {
      imagePalette = [...pendingImagePalette]
      palette = "image"
      syncOptionButtons()
      drawWheel()
      saveState()
    }
    closeColorsModal()
  })

  durationSelect?.addEventListener("change", () => {
    const val = Number.parseInt(durationSelect.value, 10)
    if (Number.isFinite(val)) {
      durationSec = val
      saveState()
    }
  })

  soundBtn?.addEventListener("click", () => {
    soundEnabled = !soundEnabled
    syncOptionButtons()
    saveState()
  })

  fsBtn?.addEventListener("click", () => {
    closePopovers()
    setStreamMode(!fullscreen)
  })

  streamExitBtn?.addEventListener("click", () => setStreamMode(false))

  // Modal ganador
  modalXBtn?.addEventListener("click", closeWinnerModal)
  modalCloseBtn?.addEventListener("click", closeWinnerModal)
  winnerModal?.addEventListener("click", (e) => {
    if (e.target === winnerModal) closeWinnerModal()
  })

  modalRemoveBtn?.addEventListener("click", () => {
    if (
      lastWinnerEntryIdx !== null &&
      lastWinnerEntryIdx >= 0 &&
      lastWinnerEntryIdx < entries.length
    ) {
      entries.splice(lastWinnerEntryIdx, 1)
      entriesTextarea.value = entries.join("\n")
      lastWinnerEntryIdx = null
      if (activeHash) {
        hashRound += 1
        syncHashUI(false)
      }
      syncEntriesFromTextarea()
    }
    closeWinnerModal()
  })

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      const hadPopoverOrModal =
        (imagePopover && !imagePopover.classList.contains("hidden")) ||
        (palettePopover && !palettePopover.classList.contains("hidden")) ||
        (winnerModal && !winnerModal.classList.contains("hidden")) ||
        (colorsModal && !colorsModal.classList.contains("hidden"))
      closePopovers()
      closeWinnerModal()
      closeColorsModal()
      if (!hadPopoverOrModal && fullscreen) {
        setStreamMode(false)
      }
    }
  })

  // ResizeObserver robusto sobre el contenedor del escenario
  if (typeof ResizeObserver !== "undefined" && stageContainer) {
    const ro = new ResizeObserver(() => {
      resizeCanvas()
      drawWheel()
    })
    ro.observe(stageContainer)
  }

  // Cleanup opcional
  window.addEventListener("pagehide", () => {
    if (rafId !== null) window.cancelAnimationFrame(rafId)
    if (confettiRafId !== null) window.cancelAnimationFrame(confettiRafId)
  })
}
