import type { APIRoute, GetStaticPaths } from "astro"
import { getEcosystemCatalog, type EcosystemCatalogItem } from "../data/ecosystem"
import type { Lang } from "../i18n/ui"
import type { SearchIndexItem } from "../lib/navbarSearch"

export const getStaticPaths: GetStaticPaths = () => {
  return [{ params: { lang: "es" } }, { params: { lang: "en" } }]
}

function findTranslatedCounterpart(
  item: EcosystemCatalogItem,
  otherItems: EcosystemCatalogItem[],
  byId: Map<string, EcosystemCatalogItem>,
): EcosystemCatalogItem | undefined {
  const directById = byId.get(item.id)
  if (directById) return directById

  if (item.id.startsWith("blog-")) {
    const ownSlug = item.id.replace(/^blog-/, "")
    if (item.translationSlug) {
      const translated = byId.get(`blog-${item.translationSlug}`)
      if (translated) return translated
    }
    return otherItems.find(
      (candidate) => candidate.id.startsWith("blog-") && candidate.translationSlug === ownSlug,
    )
  }

  if (item.id.startsWith("guia-")) {
    const ownSlug = item.id.replace(/^guia-/, "")
    if (item.translationSlug) {
      const translated = byId.get(`guia-${item.translationSlug}`)
      if (translated) return translated
    }
    return otherItems.find(
      (candidate) => candidate.id.startsWith("guia-") && candidate.translationSlug === ownSlug,
    )
  }

  return undefined
}

export const GET: APIRoute = async ({ params }) => {
  const lang: Lang = params.lang === "en" ? "en" : "es"
  const otherLang: Lang = lang === "en" ? "es" : "en"

  const [primaryItems, otherItems] = await Promise.all([
    getEcosystemCatalog(lang),
    getEcosystemCatalog(otherLang),
  ])

  const otherById = new Map<string, EcosystemCatalogItem>(otherItems.map((item) => [item.id, item]))

  const payload: SearchIndexItem[] = primaryItems.map((item) => {
    const counterpart = findTranslatedCounterpart(item, otherItems, otherById)
    const ownTagSet = new Set((item.tags || []).map((t) => t.toLowerCase()))
    const altTags = counterpart
      ? Array.from(
          new Set((counterpart.tags || []).filter((tag) => !ownTagSet.has(tag.toLowerCase()))),
        )
      : undefined

    return {
      id: item.id,
      name: item.name,
      h1: item.h1 || item.name,
      description: item.description,
      url: item.url,
      category: item.category,
      categoryLabel: item.categoryLabel,
      ecosystem: item.ecosystem,
      ecosystemLabel: item.ecosystemLabel,
      tags: item.tags,
      altName: counterpart && counterpart.name !== item.name ? counterpart.name : undefined,
      altH1:
        counterpart && (counterpart.h1 || counterpart.name) !== (item.h1 || item.name)
          ? counterpart.h1 || counterpart.name
          : undefined,
      altTags: altTags && altTags.length > 0 ? altTags : undefined,
      icon: item.icon,
      iconName: item.iconName,
      featured: item.featured ?? false,
    }
  })

  return new Response(JSON.stringify(payload), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  })
}
