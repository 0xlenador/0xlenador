import fs from "node:fs"
import path from "node:path"
import type { Lang, UiKey } from "../i18n/ui"
import { getLocalizedPath, useTranslations } from "../i18n/utils"
import {
  localizeSkillsList,
  type YakkaSkillCatalogEntry,
  type YakkaSkillTranslationOverlay,
} from "../lib/yakkamon/skillsUi"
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
  freeMint: number
  airdrop: number
  mintAndAirdrop: number
  leaderboard: number
  event: number
  circulating: number
  abilityKey: UiKey
  img: string
  monsterImg: string
  color: "purple" | "blue" | "emerald"
}

export interface YakkamonGenesisBadEggs {
  id: string
  dexNumber: string
  nameKey: UiKey
  tagKey: UiKey
  count: number
  prob: string
  originRange: string
  abilityKey: UiKey
  img: string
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
  earlyAccess: {
    status: string
    wave1StartedAt: string
    wave1Limit: number
    wave2Limit: number
    wave3Limit?: number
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
}

export const TOTAL_GENESIS_SUPPLY = genesisJson.totalSupply
export const REVEALED_GENESIS_COUNT = genesisJson.revealedCount
export const YAKKAMON_GENESIS_CONTRACT = genesisJson.roninContract
export const YAKKAMON_MINT_URL = genesisJson.mintUrl
export const YAKKAPEDIA_URL = genesisJson.yakkapediaUrl

function formatProb(supply: number): string {
  return `${((supply / TOTAL_GENESIS_SUPPLY) * 100).toFixed(1)}%`
}

export const yakkamonGenesisBadEggs: YakkamonGenesisBadEggs = {
  id: genesisJson.badEggs.id,
  dexNumber: genesisJson.badEggs.dexNumber,
  nameKey: genesisJson.badEggs.nameKey as UiKey,
  tagKey: genesisJson.badEggs.tagKey as UiKey,
  count: genesisJson.badEggs.count,
  prob: formatProb(genesisJson.badEggs.count),
  originRange: genesisJson.badEggs.originRange,
  abilityKey: genesisJson.badEggs.abilityKey as UiKey,
  img: genesisJson.badEggs.img,
}

export const yakkamonGenesisMonsters: YakkamonGenesisMonster[] = genesisJson.monsters.map((m) => ({
  id: m.id,
  dexNumber: m.dexNumber,
  nameKey: m.nameKey as UiKey,
  tagKey: m.tagKey as UiKey,
  typeKey: m.typeKey as UiKey,
  prob: formatProb(m.supply),
  supply: m.supply,
  freeMint: m.freeMint,
  airdrop: m.airdrop,
  mintAndAirdrop: m.freeMint + m.airdrop,
  leaderboard: m.leaderboard,
  event: m.event,
  circulating: m.freeMint + m.airdrop + m.leaderboard,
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
    earlyAccess: {
      status: "wave-3-live",
      wave1StartedAt: "2026-11-30T00:00:00Z",
      wave1Limit: 1000,
      wave2Limit: 5000,
      wave3Limit: 20000,
      wave2Start: "2026-12-07T00:00:00Z",
      wave2End: "2026-12-21T00:00:00Z",
      totalRanked: 128426,
      admittedCount: 12403,
    },
    signups: {
      claimed: 177258,
      remaining: 322742,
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
      }
    }
  } catch (e) {
    console.error("Error leyendo public/api/yakka/yakka_data.json en build:", e)
  }

  return fallback
}

export interface YakkaSkillsCatalogData {
  total: number
  battleCount: number
  workCount: number
  skills: YakkaSkillCatalogEntry[]
}

export function getYakkaSkillsCatalog(lang: Lang = "en"): YakkaSkillsCatalogData {
  const fallback: YakkaSkillsCatalogData = {
    total: 0,
    battleCount: 0,
    workCount: 0,
    skills: [],
  }

  try {
    const filePath = path.resolve(process.cwd(), "public/api/yakka/skills.json")
    if (fs.existsSync(filePath)) {
      const parsed = JSON.parse(fs.readFileSync(filePath, "utf8"))
      const rawSkills = Array.isArray(parsed?.skills)
        ? (parsed.skills as YakkaSkillCatalogEntry[])
        : []

      let overlay: YakkaSkillTranslationOverlay | null = null
      if (lang === "es") {
        const overlayPath = path.resolve(process.cwd(), "public/api/yakka/skills.es.json")
        if (fs.existsSync(overlayPath)) {
          overlay = JSON.parse(fs.readFileSync(overlayPath, "utf8")) as YakkaSkillTranslationOverlay
        }
      }

      const skills = localizeSkillsList(rawSkills, overlay, lang)
      return {
        total: typeof parsed?.total === "number" ? parsed.total : rawSkills.length,
        battleCount:
          typeof parsed?.battleCount === "number"
            ? parsed.battleCount
            : rawSkills.filter((s) => s.usage === "battle").length,
        workCount:
          typeof parsed?.workCount === "number"
            ? parsed.workCount
            : rawSkills.filter((s) => s.usage === "work").length,
        skills,
      }
    }
  } catch (e) {
    console.error("Error leyendo public/api/yakka/skills.json en build:", e)
  }

  return fallback
}

function buildPageSchemaGraph(params: {
  pageUrl: string
  title: string
  description: string
  articleBody: string
  breadcrumbs: Array<{ name: string; item: string }>
}) {
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        "@id": params.pageUrl,
        url: params.pageUrl,
        name: params.title,
        description: params.description,
        mainEntity: {
          "@type": "Article",
          headline: params.title,
          description: params.description,
          articleBody: params.articleBody,
          author: {
            "@type": "Organization",
            name: "0x Leñador",
          },
        },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: params.breadcrumbs.map((crumb, idx) => ({
          "@type": "ListItem",
          position: idx + 1,
          name: crumb.name,
          item: crumb.item,
        })),
      },
    ],
  }
}

export function buildYakkamonPageSchema(lang: Lang, site: URL | undefined) {
  const t = useTranslations(lang)
  const pageUrl = new URL(getLocalizedPath("/yakkamon", lang), site).href
  const directoryUrl = new URL(getLocalizedPath("/directorio", lang), site).href

  return buildPageSchemaGraph({
    pageUrl,
    title: t("yakkamon.seo.title"),
    description: t("yakkamon.seo.description"),
    articleBody: `${t("yakkamon.hero.tagline")} ${t("yakkamon.basics.p1")}`,
    breadcrumbs: [
      { name: t("yakkamon.breadcrumb.root"), item: directoryUrl },
      { name: t("yakkamon.breadcrumb.current"), item: pageUrl },
    ],
  })
}

export function buildYakkaSkillsPageSchema(lang: Lang, site: URL | undefined) {
  const t = useTranslations(lang)
  const pageUrl = new URL(getLocalizedPath("/yakka-skills", lang), site).href
  const yakkamonUrl = new URL(getLocalizedPath("/yakkamon", lang), site).href
  const directoryUrl = new URL(getLocalizedPath("/directorio", lang), site).href

  return buildPageSchemaGraph({
    pageUrl,
    title: t("yakkamon.skills.seo.title"),
    description: t("yakkamon.skills.seo.description"),
    articleBody: t("yakkamon.skills.seo.description"),
    breadcrumbs: [
      { name: t("yakkamon.breadcrumb.root"), item: directoryUrl },
      { name: t("yakkamon.breadcrumb.current"), item: yakkamonUrl },
      { name: t("yakkamon.skills.breadcrumb.current"), item: pageUrl },
    ],
  })
}
