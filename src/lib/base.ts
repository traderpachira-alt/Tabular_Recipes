import { BASE_CATEGORY, UNITS, baseIngredientId, baseRecipeIdOf } from '../../shared/schema.js'
import { computeNutrition, scaleBy } from './calc'
import { toGrams } from './units'
import type { Catalog, Ingredient, Recipe, RecipeIngredient } from './types'

export const isBaseRecipe = (r: Recipe) => r.category === BASE_CATEGORY && !!r.yield && !!r.cookedWeightG

/**
 * Galerideki temel tarifleri malzeme gibi kullanılabilir sanal kayıtlara çevirir.
 * Besin değeri tarifin kendisinden (100 g başına) hesaplanır; temel tarif başka bir temel
 * tarifi kullanıyorsa birkaç turda çözülür (döngüde besin değeri boş kalır).
 */
export function baseIngredients(gallery: Recipe[], archive: Map<string, Ingredient>): Ingredient[] {
  const bases = gallery.filter(isBaseRecipe)
  if (!bases.length) return []
  const recipes = new Map(bases.map((r) => [r.id, r]))
  let current = new Map<string, Ingredient>()
  for (let pass = 0; pass < 4; pass++) {
    const catalog: Catalog = { ingredients: new Map([...archive, ...current]), techniques: new Map(), recipes }
    const next = new Map<string, Ingredient>()
    for (const r of bases) {
      const n = computeNutrition(r, catalog)
      const W = r.cookedWeightG!
      const y = r.yield!
      const u = UNITS[y.unit]
      const item: Ingredient = {
        id: baseIngredientId(r.id),
        name: r.title,
        category: BASE_CATEGORY,
        defaultUnit: y.unit,
        status: 'approved',
        baseRecipeId: r.id,
        nutritionSource: { db: 'tarif', description: `${r.title} tarifinden hesaplandı` },
      }
      if (u?.type === 'volume') item.density = W / (y.amount * (u.factor ?? 1))
      else if (u?.type !== 'mass') item.unitWeights = { [y.unit]: W / y.amount }
      if (n.coverage > 0.9) item.nutrition = Object.fromEntries(Object.entries(n.total).map(([k, v]) => [k, Math.round(((v * 100) / W) * 100) / 100]))
      next.set(item.id, item)
    }
    current = next
  }
  return [...current.values()]
}

/** Tarifte kullanılan temel tarifler, kullanılan miktara ölçeklenmiş olarak */
export function usedBaseRecipes(recipe: Recipe, catalog: Catalog): { line: RecipeIngredient; base: Recipe; scaled: Recipe }[] {
  const out: { line: RecipeIngredient; base: Recipe; scaled: Recipe }[] = []
  for (const line of recipe.ingredients) {
    const id = baseRecipeIdOf(line.ingredientId)
    const base = id ? catalog.recipes?.get(id) : undefined
    if (!base || line.amount === null) continue
    const g = toGrams(line.amount, line.unit, catalog.ingredients.get(line.ingredientId))
    out.push({ line, base, scaled: g ? scaleBy(base, g / base.cookedWeightG!) : base })
  }
  return out
}
