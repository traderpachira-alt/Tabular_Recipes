import { convertUnit, toGrams } from './units'
import type { Catalog, Price, Recipe } from './types'

/** Tarifi hedef porsiyona ölçekler (miktarlar orantılı çarpılır). */
export function scaleRecipe(recipe: Recipe, servings: number): Recipe {
  if (!servings || servings === recipe.servings) return recipe
  const f = servings / recipe.servings
  return {
    ...recipe,
    servings,
    ingredients: recipe.ingredients.map((i) => ({ ...i, amount: i.amount === null ? null : i.amount * f })),
  }
}

export interface NutritionSummary {
  total: { kcal: number; protein: number; carb: number; fat: number }
  perServing: { kcal: number; protein: number; carb: number; fat: number }
  totalGrams: number
  /** hesaba katılamayan malzeme adları */
  missing: string[]
}

export function computeNutrition(recipe: Recipe, catalog: Catalog): NutritionSummary {
  const total = { kcal: 0, protein: 0, carb: 0, fat: 0 }
  let totalGrams = 0
  const missing: string[] = []
  for (const line of recipe.ingredients) {
    const ing = catalog.ingredients.get(line.ingredientId)
    const name = ing?.name ?? line.ingredientId
    if (line.amount === null) continue
    const g = toGrams(line.amount, line.unit, ing)
    if (g === null) { missing.push(name); continue }
    totalGrams += g
    if (!ing?.nutrition) { if (g > 0 && ing?.id !== 'su' && ing?.id !== 'tuz') missing.push(name); continue }
    total.kcal += ((ing.nutrition.kcal ?? 0) * g) / 100
    total.protein += ((ing.nutrition.protein ?? 0) * g) / 100
    total.carb += ((ing.nutrition.carb ?? 0) * g) / 100
    total.fat += ((ing.nutrition.fat ?? 0) * g) / 100
  }
  const n = recipe.servings || 1
  return {
    total,
    perServing: { kcal: total.kcal / n, protein: total.protein / n, carb: total.carb / n, fat: total.fat / n },
    totalGrams,
    missing,
  }
}

export interface CostSummary {
  total: number
  perServing: number
  lines: { name: string; cost: number }[]
  missing: string[]
}

export function computeCost(recipe: Recipe, catalog: Catalog, prices: Record<string, Price>): CostSummary {
  let total = 0
  const lines: { name: string; cost: number }[] = []
  const missing: string[] = []
  for (const line of recipe.ingredients) {
    const ing = catalog.ingredients.get(line.ingredientId)
    const name = ing?.name ?? line.ingredientId
    const p = prices[line.ingredientId]
    if (line.amount === null) continue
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
