// ============================================================
// src/lib/schemas.ts
// Schemas Zod centralizados para los datos de directory.json y faucets.json
// Proporciona validación en build-time y tipado TypeScript automático.
// ============================================================

import { z } from "astro:content"

// ---------------------------------------------------------------------------
// Schema para directory.json
// Campos: id, name, url, tag, sponsored, logo, alt_logo
// ---------------------------------------------------------------------------
export const directoryItemSchema = z.object({
  id: z.string(),
  name: z.string(),
  url: z.string().url(),
  category: z.string(),
  tags: z.array(z.string()).default([]),
  sponsored: z.boolean().default(false),
  logo: z.string(),
  alt_logo: z.string().optional(),
  // Campos extendidos usados en ToolingGrid (objetos inline en watchlist JSONs)
  image: z.string().optional(),
  subtitle: z.string().optional(),
  partner: z.boolean().optional(),
})

export const directorySchema = z.array(directoryItemSchema)
export type DirectoryItem = z.infer<typeof directoryItemSchema>

// ---------------------------------------------------------------------------
// Schema para faucets.json
// Campos: name, url, img, type, tags
// (No tienen campo id — el name actúa como identificador único)
// ---------------------------------------------------------------------------
export const faucetItemSchema = z.object({
  name: z.string(),
  url: z.string().url(),
  img: z.string(),
  type: z.enum(["testnet", "mainnet"]),
  tags: z.array(z.string()),
})

export const faucetsSchema = z.array(faucetItemSchema)
export type FaucetItem = z.infer<typeof faucetItemSchema>

// ---------------------------------------------------------------------------
// Schema para ecosystems.json (definición manual de ecosistemas por rutas)
// ---------------------------------------------------------------------------
export const ecosystemDefinitionSchema = z.object({
  nombre: z.string(),
  incluyeSubrutas: z.boolean().optional().default(false),
  rutas: z.array(z.string()).default([]),
})

export const ecosystemsConfigSchema = z.record(z.string(), ecosystemDefinitionSchema)
export type EcosystemDefinition = z.infer<typeof ecosystemDefinitionSchema>
export type EcosystemsConfig = z.infer<typeof ecosystemsConfigSchema>

// ---------------------------------------------------------------------------
// Schema para tags.json (mapa centralizado de tags editoriales por ruta ES)
// ---------------------------------------------------------------------------
export const tagsConfigSchema = z.record(z.string(), z.array(z.string()))
export type TagsConfig = z.infer<typeof tagsConfigSchema>

// ---------------------------------------------------------------------------
// Schema para ads.json (generado desde 0xL-ads.tsv y 0xL-links-ref.tsv)
// ---------------------------------------------------------------------------
export const adItemSchema = z.object({
  id: z.string(),
  nombre: z.string(),
  simple: z.string().default(""),
  clase: z.string(),
  sponsor: z.string().default(""),
  inicio: z.string().nullable().default(null),
  final: z.string().nullable().default(null),
  visibilidad: z.array(z.string()).default(["global"]),
  link: z.string().url(),
  estado: z.string(),
  idioma: z.array(z.string()).default(["es"]),
  imagen: z.string().default(""),
  ubicacion: z.array(z.string()).default([]),
  ecosistema: z.array(z.string()).default([]),
  tags: z.array(z.string()).default([]),
  excluir: z.array(z.string()).default([]),
  textoEs: z.string().default(""),
  textoEn: z.string().default(""),
})

export const adFallbackItemSchema = z.object({
  id: z.string(),
  nombre: z.string(),
  simple: z.string().default(""),
  categoria: z.string().default(""),
  tags: z.array(z.string()).default([]),
  textoEs: z.string().default(""),
  link: z.string().url(),
  imagen: z.string().default(""),
})

export const adsDataSchema = z.object({
  generatedAt: z.string(),
  ads: z.array(adItemSchema).default([]),
  fallbackAffiliates: z.array(adFallbackItemSchema).default([]),
})

export type AdItem = z.infer<typeof adItemSchema>
export type AdFallbackItem = z.infer<typeof adFallbackItemSchema>
export type AdsData = z.infer<typeof adsDataSchema>
