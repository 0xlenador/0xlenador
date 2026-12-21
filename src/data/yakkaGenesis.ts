// ============================================================================
// src/data/yakkaGenesis.ts
// Cargador SSR para /yakka-genesis y /en/yakka-genesis + builder i18n compartido
// ============================================================================

import fs from "node:fs"
import path from "node:path"
import type { Lang } from "../i18n/ui"
import { getLocalizedPath, useTranslations } from "../i18n/utils"
import type { ViewerI18n } from "../lib/yakkamon/genesisViewer"
import { YAKKAMON_GENESIS_CONTRACT } from "./yakkamon"

export interface YakkaGenesisSummary {
  updatedAt: string
  contract: string
  totalSupply: number
  revealedCount: number
  badEggsCount: number
  hiddenCount: number
  byTier: Record<string, number>
  bySpecies: Record<string, number>
  bySpeciesOrigin: Record<string, Record<string, number>>
  byOrigin: Record<string, number>
  byRole: Record<string, number>
  byBuild: Record<string, number>
  byGrowthTier: Record<string, number>
  files: {
    badEggs: string
    uncommon: string
    rare: string
    legendary: string
  }
}

export interface YakkaGenesisBadEggsData {
  updatedAt: string
  contract: string
  totalSupply: number
  status: string
  originRange: string
  count: number
  ids: number[]
}

export function getYakkaGenesisSummary(): YakkaGenesisSummary {
  const filePath = path.resolve(process.cwd(), "public/api/yakka/genesis/summary.json")
  return JSON.parse(fs.readFileSync(filePath, "utf-8")) as YakkaGenesisSummary
}

export function getYakkaGenesisBadEggs(): YakkaGenesisBadEggsData {
  const filePath = path.resolve(process.cwd(), "public/api/yakka/genesis/bad_eggs.json")
  return JSON.parse(fs.readFileSync(filePath, "utf-8")) as YakkaGenesisBadEggsData
}

/**
 * Construye el diccionario `ViewerI18n` compartido entre Mi Yakkamon (/yakkamon)
 * y el Explorador Genesis (/yakka-genesis), evitando duplicar claves entre vistas.
 */
export function buildGenesisViewerI18n(lang: Lang): ViewerI18n {
  const t = useTranslations(lang)
  return {
    lang,
    badge: t("yakkamon.viewer.badge"),
    tierPrefix: t("yakkamon.viewer.tierPrefix"),
    levelPrefix: t("yakkamon.viewer.levelPrefix"),
    farmPrefix: t("yakkamon.viewer.farmPrefix"),
    loading: t("yakkamon.viewer.loading"),
    invalidId: t("yakkamon.viewer.invalidId"),
    notFound: t("yakkamon.viewer.notFound"),
    error: t("yakkamon.viewer.error"),
    modalDescription: t("yakkamon.viewer.modal.description"),
    modalAbility: t("yakkamon.viewer.modal.ability"),
    modalCombatStats: t("yakkamon.viewer.modal.combatStats"),
    modalFarmStats: t("yakkamon.viewer.modal.farmStats"),
    modalSignature: t("yakkamon.viewer.modal.signature"),
    modalRole: t("yakkamon.viewer.modal.role"),
    modalBuild: t("yakkamon.viewer.modal.build"),
    modalGrowth: t("yakkamon.viewer.modal.growth"),
    modalFarmLevel: t("yakkamon.viewer.modal.farmLevel"),
    modalStamina: t("yakkamon.viewer.modal.stamina"),
    modalWorkSpeed: t("yakkamon.viewer.modal.workSpeed"),
    modalWorkSpeedLv10: t("yakkamon.viewer.modal.workSpeedLv10"),
    modalWorkSpeedPerLv: t("yakkamon.viewer.modal.workSpeedPerLv"),
    modalFixedBarNote: t("yakkamon.viewer.modal.fixedBarNote"),
    modalCombatSkills: t("yakkamon.viewer.modal.combatSkills"),
    modalCombatSkillsLearn: t("yakkamon.viewer.modal.combatSkillsLearn"),
    modalFarmSkills: t("yakkamon.viewer.modal.farmSkills"),
    modalFarmSkillsLearn: t("yakkamon.viewer.modal.farmSkillsLearn"),
    modalExtraTraits: t("yakkamon.viewer.modal.extraTraits"),
    modalSupply: t("yakkamon.viewer.modal.supply"),
    modalOrigin: t("yakkamon.viewer.modal.origin"),
    modalGeneration: t("yakkamon.viewer.modal.generation"),
    modalStatus: t("yakkamon.viewer.modal.status"),
    statHp: t("yakkamon.viewer.statHp"),
    statAtk: t("yakkamon.viewer.statAtk"),
    statDef: t("yakkamon.viewer.statDef"),
    statSpd: t("yakkamon.viewer.statSpd"),
    statSta: t("yakkamon.viewer.statSta"),
    statWorkSpd: t("yakkamon.viewer.statWorkSpd"),
    statBuild: t("yakkamon.viewer.statBuild"),
    statFarmLv: t("yakkamon.viewer.statFarmLv"),
    statSkill: t("yakkamon.viewer.statSkill"),
    statStatus: t("yakkamon.viewer.statStatus"),
    statOrigin: t("yakkamon.viewer.statOrigin"),
    modeCombat: t("yakkamon.viewer.modeCombat"),
    modeFarm: t("yakkamon.viewer.modeFarm"),
    hybridBadge: t("yakkamon.viewer.hybridBadge"),
    modalPower: t("yakkamon.viewer.modal.power"),
    modalSignatureTag: t("yakkamon.viewer.modal.signatureTag"),
    modalHunts: t("yakkamon.viewer.modal.hunts"),
    modalMilestoneBonus: t("yakkamon.viewer.modal.milestoneBonus"),
    modalAtkStat: t("yakkamon.viewer.modal.atkStat"),
    modalDefStat: t("yakkamon.viewer.modal.defStat"),
    modalSpdStat: t("yakkamon.viewer.modal.spdStat"),
    modalSkillUnlockedAt: t("yakkamon.viewer.modal.skillUnlockedAt"),
    modalSkillActive: t("yakkamon.viewer.modal.skillActive"),
    rarityCommon: t("yakkamon.viewer.modal.rarityCommon"),
    rarityUncommon: t("yakkamon.viewer.modal.rarityUncommon"),
    rarityRare: t("yakkamon.viewer.modal.rarityRare"),
    rarityLegendary: t("yakkamon.viewer.modal.rarityLegendary"),
    rarityGuaranteed: t("yakkamon.viewer.modal.rarityGuaranteed"),
    modalAtkPerSec: t("yakkamon.viewer.modal.atkPerSec"),
    modalBasicAtk: t("yakkamon.viewer.modal.basicAtk"),
    modalMatchupTitle: t("yakkamon.viewer.modal.matchupTitle"),
    modalMatchupStrong: t("yakkamon.viewer.modal.matchupStrong"),
    modalMatchupWeak: t("yakkamon.viewer.modal.matchupWeak"),
    modalMatchupResists: t("yakkamon.viewer.modal.matchupResists"),
    modalMatchupMultStrong: t("yakkamon.viewer.modal.matchupMultStrong"),
    modalMatchupMultResists: t("yakkamon.viewer.modal.matchupMultResists"),
    modalMatchupMultWeak: t("yakkamon.viewer.modal.matchupMultWeak"),
    modalBandPrefix: t("yakkamon.viewer.modal.bandPrefix"),
    modalPendingTag: t("yakkamon.viewer.modal.pendingTag"),
    modalAimPrefix: t("yakkamon.viewer.modal.aimPrefix"),
    modalStaminaChunks: t("yakkamon.viewer.modal.staminaChunks"),
    modalStaminaRem: t("yakkamon.viewer.modal.staminaRem"),
    modalFarmPerks: t("yakkamon.viewer.modal.farmPerks"),
    modalPerkUnlocked: t("yakkamon.viewer.modal.perkUnlocked"),
    modalPerkLvUnlock: t("yakkamon.viewer.modal.perkLvUnlock"),
    modalJobHaul: t("yakkamon.viewer.modal.jobHaul"),
    modalJobCook: t("yakkamon.viewer.modal.jobCook"),
    modalJobRegen: t("yakkamon.viewer.modal.jobRegen"),
    modalJobDig: t("yakkamon.viewer.modal.jobDig"),
    modalNodeRock: t("yakkamon.viewer.modal.nodeRock"),
    modalNodeWater: t("yakkamon.viewer.modal.nodeWater"),
  }
}

export function buildYakkaGenesisPageSchema(lang: Lang, site: URL | undefined) {
  if (!site) return undefined
  const t = useTranslations(lang)
  const loc = (p: string) => getLocalizedPath(p, lang)
  const pageUrl = new URL(loc("/yakka-genesis"), site).href

  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        "@id": `${pageUrl}#webpage`,
        url: pageUrl,
        name: t("yakkamon.genesisPage.seo.title"),
        description: t("yakkamon.genesisPage.seo.description"),
        inLanguage: lang === "en" ? "en-US" : "es-ES",
        isPartOf: { "@id": `${site.origin}/#website` },
        mainEntity: { "@id": `${pageUrl}#dataset` },
      },
      {
        "@type": "Dataset",
        "@id": `${pageUrl}#dataset`,
        name: t("yakkamon.genesisPage.seo.title"),
        description: t("yakkamon.genesisPage.seo.description"),
        url: pageUrl,
        identifier: YAKKAMON_GENESIS_CONTRACT,
        inLanguage: lang === "en" ? "en-US" : "es-ES",
        creator: { "@type": "Organization", name: "0x Leñador", url: site.origin },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: t("yakkamon.breadcrumb.root"),
            item: new URL(loc("/directorio"), site).href,
          },
          {
            "@type": "ListItem",
            position: 2,
            name: t("yakkamon.breadcrumb.current"),
            item: new URL(loc("/yakkamon"), site).href,
          },
          {
            "@type": "ListItem",
            position: 3,
            name: t("yakkamon.tabs.genesis"),
            item: pageUrl,
          },
        ],
      },
    ],
  }
}
