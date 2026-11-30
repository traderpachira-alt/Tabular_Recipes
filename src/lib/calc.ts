import { convertUnit, toGrams } from './units'
import { NUTRIENTS } from '../../shared/schema.js'
import type { Catalog, Price, Recipe } from './types'

/** Tarifi hedef porsiyona ölçekler (miktarlar orantılı çarpılır). */
export function scaleRecipe(recipe: Recipe, servings: number): Recipe {
  if (!servings || servings === recipe.servings) return recipe
  return { ...scaleBy(recipe, servings / recipe.servings), servings }
}

/** Tüm miktarları f ile çarpar (porsiyon sayısı aynı kalır; temel tarifin kullanılan kısmı için) */
export function scaleBy(recipe: Recipe, f: number): Recipe {
  if (f === 1) return recipe
  return {
    ...recipe,
    ingredients: recipe.ingredients.map((i) => ({ ...i, amount: i.amount === null ? null : i.amount * f })),
    ...(recipe.cookedWeightG ? { cookedWeightG: recipe.cookedWeightG * f } : {}),
    ...(recipe.yield ? { yield: { ...recipe.yield, amount: recipe.yield.amount * f } } : {}),
  }
}

export type NutrientKey = keyof typeof NUTRIENTS
export type NutrientValues = Record<NutrientKey, number>

export interface NutritionSummary {
  total: NutrientValues
  perServing: NutrientValues
  /** Yenen kısım dikkate alınarak hesaba katılan ağırlık (g) */
  totalGrams: number
  /** Kapsama: ağırlığı ve besin değeri bilinen satırların tüm ağırlığa oranı (0–1) */
  coverage: number
  /** hesaba katılamayan malzeme adları */
  missing: string[]
  /** değeri tahmini olan (kaynaksız) malzemeler */
  estimated: string[]
}

const zero = (): NutrientValues => Object.fromEntries(Object.keys(NUTRIENTS).map((k) => [k, 0])) as NutrientValues

/** Kalorisi olmayan, eksik sayılmaması gereken malzemeler */
const NO_ENERGY = new Set(['su', 'sicak-su', 'tuz', 'soda'])

export function computeNutrition(recipe: Recipe, catalog: Catalog): NutritionSummary {
  const total = zero()
  let totalGrams = 0
  let knownGrams = 0
  let unknownLines = 0
  const missing: string[] = []
  const estimated: string[] = []
  for (const line of recipe.ingredients) {
    const ing = catalog.ingredients.get(line.ingredientId)
    const name = ing?.name ?? line.ingredientId
    if (line.amount === null) continue
    const raw = toGrams(line.amount, line.unit, ing)
    if (raw === null) {
      missing.push(name)
      unknownLines++
      continue
    }
    const g = raw * ((line.eatenPct ?? 100) / 100)
    totalGrams += g
    if (!ing?.nutrition || ing.nutrition.kcal === undefined) {
      if (g > 0 && !NO_ENERGY.has(line.ingredientId)) missing.push(name)
      else knownGrams += g
      continue
    }
    knownGrams += g
    if (ing.nutritionSource?.db === 'tahmini' || ing.nutritionSource?.db === 'kullanici' || !ing.nutritionSource) estimated.push(name)
    for (const k of Object.keys(total) as NutrientKey[]) total[k] += ((ing.nutrition[k] ?? 0) * g) / 100
  }
  const n = recipe.servings || 1
  const perServing = Object.fromEntries(Object.entries(total).map(([k, v]) => [k, v / n])) as NutrientValues
  // Ağırlığı bilinmeyen satırlar kapsamayı ortalama satır ağırlığı kadar düşürür
  const avg = recipe.ingredients.length ? totalGrams / Math.max(1, recipe.ingredients.length - unknownLines) : 0
  const denom = totalGrams + unknownLines * avg
  return {
    total,
    perServing,
    totalGrams,
    coverage: denom > 0 ? Math.min(1, knownGrams / denom) : 0,
    missing: [...new Set(missing)],
    estimated: [...new Set(estimated)],
  }
}

/** 100 g başına değerler: pişmiş ağırlık verilmişse ona, yoksa yenen çiğ malzeme ağırlığına göre */
export function per100g(summary: NutritionSummary, cookedWeightG?: number): { values: NutrientValues; basis: 'pismis' | 'cig' } | null {
  const w = cookedWeightG && cookedWeightG > 0 ? cookedWeightG : summary.totalGrams
  if (!w) return null
  const values = Object.fromEntries(Object.entries(summary.total).map(([k, v]) => [k, (v * 100) / w])) as NutrientValues
  return { values, basis: cookedWeightG ? 'pismis' : 'cig' }
}

/** Etiketlerdeki "tuz" değeri (g) = sodyum (mg) × 2,5 / 1000 */
export const saltFromSodium = (mg: number) => (mg * 2.5) / 1000

export interface CostSummary {
  total: number
  perServing: number
  lines: { name: string; cost: number }[]
  missing: string[]
}

export function computeCost(recipe: Recipe, catalog: Catalog, prices: Record<string, Price>, depth = 0): CostSummary {
  let total = 0
  const lines: { name: string; cost: number }[] = []
  const missing: string[] = []
  for (const line of recipe.ingredients) {
    const ing = catalog.ingredients.get(line.ingredientId)
    const name = ing?.name ?? line.ingredientId
    const p = prices[line.ingredientId]
    if (line.amount === null) continue
    const base = ing?.baseRecipeId ? catalog.recipes?.get(ing.baseRecipeId) : undefined
    if (base && !p) {
      // Temel tarif: kullanılan kısmın malzeme maliyeti
      const g = toGrams(line.amount, line.unit, ing)
      if (g === null || depth > 3) { missing.push(name); continue }
      const sub = computeCost(base, catalog, prices, depth + 1)
      missing.push(...sub.missing.map((m) => `${m} (${name})`))
      if (!sub.lines.length) continue
      const cost = (sub.total * g) / base.cookedWeightG!
      total += cost
      lines.push({ name, cost })
      continue
    }
    if (!p) { missing.push(name); continue }
    const q = convertUnit(line.amount, line.unit, p.per, ing)
    if (q === null) { missing.push(name); continue }
    const cost = q * p.price
    total += cost
    lines.push({ name, cost })
  }
  return { total, perServing: total / (recipe.servings || 1), lines, missing: [...new Set(missing)] }
}

export function formatMoney(v: number): string {
  return v.toLocaleString('tr-TR', { style: 'currency', currency: 'TRY', maximumFractionDigits: 2 })
}
