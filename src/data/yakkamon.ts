import fs from "node:fs"
import path from "node:path"
import type { Lang, UiKey } from "../i18n/ui"
import { getLocalizedPath, useTranslations } from "../i18n/utils"
import genesisJson from "../content/data/yakka/genesis.json"
import expansionsJson from "../content/data/yakka/expansions.json"

export interface YakkamonGenesisMonster {
  id: string
  dexNumber: string
  nameKey: UiKey
  tagKey: UiKey
  typeKey: UiKey
  prob: string
  supply: number
  circulating: number
  airdrop: number
  abilityKey: UiKey
  img: string
  monsterImg: string
  color: "purple" | "blue" | "emerald"
}

export interface YakkamonExpansionLevel {
  level: number
  tilesAdded: number
  cost: Record<string, number>
  durationSeconds: number
  trainerXp: number
  gym: string | null
  unlocks: string[]
}

export interface YakkaBuildSnapshot {
  lastUpdated: string
  ronin: {
    genesisContract: string
    genesisTotalSupply: number
    metadataBaseUrl: string
  }
  flowerPrice: number | null
  earlyAccess: {
    status: string
    wave1StartedAt: string
    wave1Limit: number
    wave2Limit: number
    wave2Start: string
    wave2End: string
    totalRanked: number
    admittedCount: number
  }
  signups: {
    claimed: number
    remaining: number
    total: number
    tier: string
  }
  catalogCounts: {
    speciesActive: number
    skillsTotal: number
    landMaxLevel: number
    gymsTotal: number
    safariZones: number
  }
  announcements: Array<{
    id: string
    url: string
    createdAt: number
    author: string
    excerpt: string
  }>
}

export const TOTAL_GENESIS_SUPPLY = genesisJson.totalPlannedSupply
export const YAKKAMON_GENESIS_CONTRACT = genesisJson.roninContract
export const YAKKAMON_MINT_URL = genesisJson.mintUrl
export const YAKKAPEDIA_URL = genesisJson.yakkapediaUrl

function formatProb(supply: number): string {
  return `${((supply / TOTAL_GENESIS_SUPPLY) * 100).toFixed(1)}%`
}

export const yakkamonGenesisMonsters: YakkamonGenesisMonster[] = genesisJson.monsters.map((m) => ({
  id: m.id,
  dexNumber: m.dexNumber,
  nameKey: m.nameKey as UiKey,
  tagKey: m.tagKey as UiKey,
  typeKey: m.typeKey as UiKey,
  prob: formatProb(m.supply),
  supply: m.supply,
  circulating: m.circulating,
  airdrop: m.airdrop,
  abilityKey: m.abilityKey as UiKey,
  img: m.img,
  monsterImg: m.monsterImg,
  color: m.color as "purple" | "blue" | "emerald",
}))

export const yakkamonExpansions = {
  maxLevel: expansionsJson.maxLevel,
  gymsCount: expansionsJson.gymsCount,
  safariZones: expansionsJson.safariZones,
  biomes: expansionsJson.biomes,
  levels: expansionsJson.levels as YakkamonExpansionLevel[],
}

export function formatExpansionDuration(seconds: number): string {
  if (!seconds || seconds <= 0) return "—"
  if (seconds < 60) return `${seconds}s`
  const totalMinutes = Math.round(seconds / 60)
  if (totalMinutes < 60) return `${totalMinutes}m`
  const hours = Math.floor(totalMinutes / 60)
  const mins = totalMinutes % 60
  return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`
}

export function getYakkaBuildSnapshot(): YakkaBuildSnapshot {
  const fallback: YakkaBuildSnapshot = {
    lastUpdated: "",
    ronin: {
      genesisContract: YAKKAMON_GENESIS_CONTRACT,
      genesisTotalSupply: 22000,
      metadataBaseUrl: "https://api.yakkamon.com/metadata/",
    },
    flowerPrice: null,
    earlyAccess: {
      status: "wave-1-live",
      wave1StartedAt: "2026-11-30T00:00:00Z",
      wave1Limit: 1000,
      wave2Limit: 5000,
      wave2Start: "2026-12-07T00:00:00Z",
      wave2End: "2026-12-21T00:00:00Z",
      totalRanked: 119375,
      admittedCount: 1028,
    },
    signups: {
      claimed: 168199,
      remaining: 331801,
      total: 500000,
      tier: "BASIC",
    },
    catalogCounts: {
      speciesActive: 39,
      skillsTotal: 375,
      landMaxLevel: expansionsJson.maxLevel,
      gymsTotal: expansionsJson.gymsCount.total,
      safariZones: expansionsJson.safariZones.length,
    },
    announcements: [],
  }

  try {
    const filePath = path.resolve(process.cwd(), "public/api/yakka/yakka_data.json")
    if (fs.existsSync(filePath)) {
      const parsed = JSON.parse(fs.readFileSync(filePath, "utf8"))
      return {
        ...fallback,
        ...parsed,
        ronin: { ...fallback.ronin, ...(parsed.ronin || {}) },
        earlyAccess: { ...fallback.earlyAccess, ...(parsed.earlyAccess || {}) },
        signups: { ...fallback.signups, ...(parsed.signups || {}) },
        catalogCounts: { ...fallback.catalogCounts, ...(parsed.catalogCounts || {}) },
        announcements: Array.isArray(parsed.announcements) ? parsed.announcements : [],
      }
    }
  } catch (e) {
    console.error("Error leyendo public/api/yakka/yakka_data.json en build:", e)
  }

  return fallback
}

export function buildYakkamonPageSchema(lang: Lang, site: URL | undefined) {
  const t = useTranslations(lang)
  const pageUrl = new URL(getLocalizedPath("/yakkamon", lang), site).href
  const directoryUrl = new URL(getLocalizedPath("/directorio", lang), site).href
  const title = t("yakkamon.seo.title")
  const description = t("yakkamon.seo.description")

  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        "@id": pageUrl,
        url: pageUrl,
        name: title,
        description,
        mainEntity: {
          "@type": "Article",
          headline: title,
          description,
          articleBody: `${t("yakkamon.hero.tagline")} ${t("yakkamon.basics.p1")}`,
          author: {
            "@type": "Organization",
            name: "0x Leñador",
          },
        },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: t("yakkamon.breadcrumb.root"),
            item: directoryUrl,
          },
          {
            "@type": "ListItem",
            position: 2,
            name: t("yakkamon.breadcrumb.current"),
            item: pageUrl,
          },
        ],
      },
    ],
  }
}
