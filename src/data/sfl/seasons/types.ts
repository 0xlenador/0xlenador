import type { ImageMetadata } from "astro"

export type LocalizedText = {
  es: string
  en: string
}

export type ChapterImage = ImageMetadata | string

export type CurrencyType = "ticket" | "flower" | "coins" | "gems" | "clover"

export type StoreCategory = "wearable" | "collectible" | "hourglass" | "other"

export interface ChapterStoreItem {
  id: string
  name: string
  category: StoreCategory
  image: ChapterImage
  cost: string
  currency: CurrencyType
  boost: LocalizedText | null
  vipDiscount?: boolean
  note?: LocalizedText
}

export interface ChapterTrackHighlight {
  id: string
  name: string
  track: "free" | "vip"
  type: "wearable" | "collectible" | "structure" | "other"
  milestone?: LocalizedText
  image: ChapterImage | null
  boost: LocalizedText | null
  note?: LocalizedText
}

export interface ChapterMutant {
  id: string
  name: string
  kind: "animal" | "flower"
  image: ChapterImage
  source: LocalizedText
  boost: LocalizedText | null
}

export interface ChapterCraftingItem {
  id: string
  name: string
  image: ChapterImage | null
  boost: LocalizedText | null
  note?: LocalizedText
}

export interface AuctionRound {
  currency: "flower" | "gems" | "ticket"
  date: LocalizedText | null
}

export interface ChapterAuctionItem {
  id: string
  name: string
  itemType: "collectible" | "wearable"
  image: ChapterImage | null
  lots: number | null
  boostLines: LocalizedText[]
  rounds: AuctionRound[]
  note?: LocalizedText
}

export interface RaffleEntryWeight {
  id: string
  name: string
  image: ChapterImage
  entries: number
  source: LocalizedText
}

export interface ChapterRaffleData {
  frequency: LocalizedText
  location: LocalizedText
  summary: LocalizedText
  entryWeights: RaffleEntryWeight[]
  rules: LocalizedText[]
}

export interface SflSeasonData {
  number: number
  slug: string
  name: string
  dates: {
    start: string
    end: string
  }
  ticket: {
    name: string
    legacyName?: string
    image: ChapterImage
  }
  permanentFeatures: LocalizedText[]
  temporaryFeatures: LocalizedText[]
  store: {
    vipFlowerDiscount: boolean
    vipBonusTickets: number
    items: ChapterStoreItem[]
  }
  track: {
    totalMilestones: number
    howToEarn: LocalizedText
    freeSummary: LocalizedText
    vipSummary: LocalizedText
    highlights: ChapterTrackHighlight[]
  }
  mutants: {
    note: LocalizedText
    items: ChapterMutant[]
  }
  /** Nombre exacto del campo `chapter` en src/content/data/sfl/fishing/marine_marvels.json */
  marvelsChapter: string
  craftingBox?: {
    note: LocalizedText
    items: ChapterCraftingItem[]
  }
  auctions: {
    note?: LocalizedText
    items: ChapterAuctionItem[]
  }
  raffles: ChapterRaffleData
}
