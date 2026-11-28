import type { Lang, UiKey } from "../i18n/ui"
import { getLocalizedPath, useTranslations } from "../i18n/utils"

export interface YakkamonSubEvent {
  name: string
  dateKey: UiKey
  targetDate: string
  icon: string
}

export interface YakkamonTableEvent {
  id: string
  dateKey: UiKey
  nameKey: UiKey
  statusKey?: UiKey
  statusType: "closed" | "upcoming" | "highlight"
  targetDate: string | null
  activeWindowMs?: number
  subEvents?: YakkamonSubEvent[]
}

export interface YakkamonGenesisMonster {
  id: string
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

export interface YakkamonUpcomingCard {
  titleKey: UiKey
  descKey: UiKey
  icon: string
}

export const TOTAL_GENESIS_SUPPLY = 21750
export const YAKKAMON_MINT_URL = "https://marketplace.roninchain.com/launchpads/mints/yakkamon"
export const YAKKAPEDIA_URL = "https://docs.yakkamon.com/content/yakkapedia"

const ONE_HOUR_MS = 3_600_000
const ONE_DAY_MS = 86_400_000

function formatProb(supply: number): string {
  return `${((supply / TOTAL_GENESIS_SUPPLY) * 100).toFixed(1)}%`
}

export const yakkamonTableEvents: YakkamonTableEvent[] = [
  {
    id: "event-1",
    dateKey: "yakkamon.table.e1.date",
    nameKey: "yakkamon.table.e1.name",
    statusType: "closed",
    targetDate: "2026-09-10T00:00:00Z",
    activeWindowMs: ONE_HOUR_MS,
  },
  {
    id: "event-2",
    dateKey: "yakkamon.table.e2.date",
    nameKey: "yakkamon.table.e2.name",
    statusType: "closed",
    targetDate: "2026-09-14T00:00:00Z",
    activeWindowMs: ONE_HOUR_MS,
    subEvents: [
      {
        name: "Top Trainers",
        dateKey: "yakkamon.table.e2.sub1.date",
        targetDate: "2026-09-14T00:00:00Z",
        icon: "🏆",
      },
      {
        name: "OG Trainers",
        dateKey: "yakkamon.table.e2.sub2.date",
        targetDate: "2026-09-15T00:00:00Z",
        icon: "🏅",
      },
      {
        name: "Ronin Wave",
        dateKey: "yakkamon.table.e2.sub3.date",
        targetDate: "2026-09-16T08:00:00Z",
        icon: "🌊",
      },
      {
        name: "Yakkamon Hunters",
        dateKey: "yakkamon.table.e2.sub4.date",
        targetDate: "2026-09-17T08:00:00Z",
        icon: "🏹",
      },
      {
        name: "Public Trainers",
        dateKey: "yakkamon.table.e2.sub5.date",
        targetDate: "2026-09-18T00:00:00Z",
        icon: "🌍",
      },
      {
        name: "Public Stage",
        dateKey: "yakkamon.table.e2.sub6.date",
        targetDate: "2026-09-19T00:00:00Z",
        icon: "🎪",
      },
    ],
  },
  {
    id: "event-3",
    dateKey: "yakkamon.table.e3.date",
    nameKey: "yakkamon.table.e3.name",
    statusType: "closed",
    targetDate: "2026-10-14T00:00:00Z",
    activeWindowMs: ONE_HOUR_MS,
  },
  {
    id: "event-4",
    dateKey: "yakkamon.table.e4.date",
    nameKey: "yakkamon.table.e4.name",
    statusType: "closed",
    targetDate: "2026-11-26T00:00:00Z",
    activeWindowMs: ONE_DAY_MS,
  },
  {
    id: "event-5",
    dateKey: "yakkamon.table.e5.date",
    nameKey: "yakkamon.table.e5.name",
    statusType: "closed",
    targetDate: "2026-11-27T00:00:00Z",
    activeWindowMs: ONE_DAY_MS,
  },
  {
    id: "event-6",
    dateKey: "yakkamon.table.e6.date",
    nameKey: "yakkamon.table.e6.name",
    statusType: "highlight",
    targetDate: "2026-11-30T00:00:00Z",
    activeWindowMs: ONE_DAY_MS,
  },
  {
    id: "event-7",
    dateKey: "yakkamon.table.e7.date",
    nameKey: "yakkamon.table.e7.name",
    statusType: "upcoming",
    targetDate: "2026-12-02T00:00:00Z",
    activeWindowMs: ONE_DAY_MS,
  },
  {
    id: "event-8",
    dateKey: "yakkamon.table.e8.date",
    nameKey: "yakkamon.table.e8.name",
    statusKey: "yakkamon.table.e8.status",
    statusType: "upcoming",
    targetDate: null,
  },
]

export const yakkamonGenesisMonsters: YakkamonGenesisMonster[] = [
  {
    id: "storm",
    nameKey: "yakkamon.genesis.storm.name",
    tagKey: "yakkamon.genesis.tag.legendary",
    typeKey: "yakkamon.genesis.type.dragon",
    prob: formatProb(75),
    supply: 75,
    circulating: 3,
    airdrop: 50, // Ranks 1-3 (3) + 4-10 (7) + 11-50 (40)
    abilityKey: "yakkamon.genesis.storm.ability",
    img: "/img/yakkamon/genesis/storm.webp",
    monsterImg: "/img/yakkamon/genesis/raigo.webp",
    color: "purple",
  },
  {
    id: "echo",
    nameKey: "yakkamon.genesis.echo.name",
    tagKey: "yakkamon.genesis.tag.legendary",
    typeKey: "yakkamon.genesis.type.dragon",
    prob: formatProb(275),
    supply: 275,
    circulating: 5,
    airdrop: 203, // Ranks 1-3 (3) + 51-250 (200)
    abilityKey: "yakkamon.genesis.echo.ability",
    img: "/img/yakkamon/genesis/echo.webp",
    monsterImg: "/img/yakkamon/genesis/ondi.webp",
    color: "purple",
  },
  {
    id: "ghost",
    nameKey: "yakkamon.genesis.ghost.name",
    tagKey: "yakkamon.genesis.tag.legendary",
    typeKey: "yakkamon.genesis.type.dragon",
    prob: formatProb(400),
    supply: 400,
    circulating: 10,
    airdrop: 257, // Ranks 4-10 (7) + 251-500 (250)
    abilityKey: "yakkamon.genesis.ghost.ability",
    img: "/img/yakkamon/genesis/ghost.webp",
    monsterImg: "/img/yakkamon/genesis/kova.webp",
    color: "purple",
  },
  {
    id: "bloom",
    nameKey: "yakkamon.genesis.bloom.name",
    tagKey: "yakkamon.genesis.tag.legendary",
    typeKey: "yakkamon.genesis.type.dragon",
    prob: formatProb(2000),
    supply: 2000,
    circulating: 50,
    airdrop: 1500, // Ranks 501-2,000 (1,500)
    abilityKey: "yakkamon.genesis.bloom.ability",
    img: "/img/yakkamon/genesis/bloom.webp",
    monsterImg: "/img/yakkamon/genesis/salu.webp",
    color: "purple",
  },
  {
    id: "rare",
    nameKey: "yakkamon.genesis.rare.name",
    tagKey: "yakkamon.genesis.tag.rare",
    typeKey: "yakkamon.genesis.type.psychic",
    prob: formatProb(4000),
    supply: 4000,
    circulating: 50,
    airdrop: 3000, // Ranks 2,001-5,000 (3,000)
    abilityKey: "yakkamon.genesis.rare.ability",
    img: "/img/yakkamon/genesis/rare.webp",
    monsterImg: "/img/yakkamon/genesis/malandrix.webp",
    color: "blue",
  },
  {
    id: "uncommon",
    nameKey: "yakkamon.genesis.uncommon.name",
    tagKey: "yakkamon.genesis.tag.uncommon",
    typeKey: "yakkamon.genesis.type.fire",
    prob: formatProb(15000),
    supply: 15000,
    circulating: 10316,
    airdrop: 0, // Ranks 5,001+ Not Eligible
    abilityKey: "yakkamon.genesis.uncommon.ability",
    img: "/img/yakkamon/genesis/uncommon.webp",
    monsterImg: "/img/yakkamon/genesis/brazito.webp",
    color: "emerald",
  },
]

export const yakkamonUpcomingCards: YakkamonUpcomingCard[] = [
  {
    titleKey: "yakkamon.upcoming.card1.title",
    descKey: "yakkamon.upcoming.card1.desc",
    icon: "🚀",
  },
  {
    titleKey: "yakkamon.upcoming.card2.title",
    descKey: "yakkamon.upcoming.card2.desc",
    icon: "🌸",
  },
  {
    titleKey: "yakkamon.upcoming.card3.title",
    descKey: "yakkamon.upcoming.card3.desc",
    icon: "⚔️",
  },
]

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
          articleBody: `${t("yakkamon.intro")} ${t("yakkamon.intro.more")}`,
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
