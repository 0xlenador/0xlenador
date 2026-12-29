// ============================================================================
// src/data/yakkadex.ts
// Cargador de servidor para /yakkadex/ y /en/yakkadex/ + Schema.org JSON-LD
// ============================================================================

import fs from "node:fs"
import path from "node:path"
import { getYakkaSkillsCatalog } from "./yakkamon"
import { useTranslations, getLocalizedPath } from "../i18n"
import {
  applyDexCatalogLocalization,
  type YakkaSpeciesCatalogData,
  type YakkaSpeciesEsOverlay,
} from "../lib/yakkamon/dex"
import type { YakkaLang } from "../lib/yakkamon/terms"

function loadSpeciesCatalogRaw(): {
  catalog: YakkaSpeciesCatalogData
  esOverlay: YakkaSpeciesEsOverlay | null
} {
  const apiDir = path.join(process.cwd(), "public", "api", "yakka")
  const rawCatalog = JSON.parse(
    fs.readFileSync(path.join(apiDir, "species.json"), "utf8"),
  ) as YakkaSpeciesCatalogData

  const esPath = path.join(apiDir, "species.es.json")
  const esOverlay = fs.existsSync(esPath)
    ? (JSON.parse(fs.readFileSync(esPath, "utf8")) as YakkaSpeciesEsOverlay)
    : null

  return { catalog: rawCatalog, esOverlay }
}

/**
 * Carga las 39 especies activas de Yakkamon + tipos + snacks + biomas + gimnasios,
 * fusionando nombres/descripciones de habilidades desde `skills.es.json` según el idioma.
 */
export function getYakkaDexCatalog(lang: YakkaLang): YakkaSpeciesCatalogData {
  const { catalog, esOverlay } = loadSpeciesCatalogRaw()
  const skillsCatalog = getYakkaSkillsCatalog(lang)
  const skillsById = new Map(skillsCatalog.skills.map((sk) => [sk.id, sk]))

  return applyDexCatalogLocalization(catalog, esOverlay, skillsById, lang)
}

export function buildYakkaDexPageSchema(
  lang: YakkaLang,
  site: URL = new URL("https://0xlenador.xyz"),
) {
  const t = useTranslations(lang)
  const loc = (p: string) => getLocalizedPath(p, lang)
  const { catalog } = loadSpeciesCatalogRaw()

  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        "@id": `${new URL(loc("/yakkadex/"), site).href}#webpage`,
        url: new URL(loc("/yakkadex/"), site).href,
        name: t("yakkamon.dex.seo.title"),
        description: t("yakkamon.dex.seo.description"),
        inLanguage: lang,
        isPartOf: { "@id": `${site.origin}/#website` },
      },
      {
        "@type": "Dataset",
        "@id": `${new URL(loc("/yakkadex/"), site).href}#dataset`,
        name: t("yakkamon.dex.seo.title"),
        description: t("yakkamon.dex.seo.description"),
        url: new URL(loc("/yakkadex/"), site).href,
        distribution: [
          {
            "@type": "DataDownload",
            encodingFormat: "application/json",
            contentUrl: new URL("/api/yakka/species.json", site).href,
          },
        ],
        variableMeasured: [
          `${catalog.species.length} Active Yakkamon Species`,
          `${catalog.types.length} Elemental Types`,
          `${catalog.snacks.length} Safari Taming Snacks`,
        ],
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: t("yakkamon.breadcrumb.root"),
            item: new URL(loc("/directorio/"), site).href,
          },
          {
            "@type": "ListItem",
            position: 2,
            name: t("yakkamon.breadcrumb.current"),
            item: new URL(loc("/yakkamon/"), site).href,
          },
          {
            "@type": "ListItem",
            position: 3,
            name: t("yakkamon.dex.breadcrumb.current"),
            item: new URL(loc("/yakkadex/"), site).href,
          },
        ],
      },
    ],
  }
}
