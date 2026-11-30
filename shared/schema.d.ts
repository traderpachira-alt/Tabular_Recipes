export type UnitType = 'mass' | 'volume' | 'count' | 'free'
export interface UnitDef {
  label: string
  short?: string
  type: UnitType
  factor?: number
  fraction?: boolean
  defaultGrams?: number
}
export declare const UNITS: Record<string, UnitDef>
export declare const INGREDIENT_CATEGORIES: string[]
export declare const TECHNIQUE_KINDS: Record<string, { label: string }>
export declare const TECHNIQUE_PARAMS: string[]
export interface NutrientDef { label: string; unit: string; max: number; ri?: number; parent?: string }
export declare const NUTRIENTS: Record<'kcal' | 'fat' | 'satFat' | 'carb' | 'sugar' | 'fiber' | 'protein' | 'sodium' | 'cholesterol', NutrientDef>
export declare function kindGroup(kind: string | undefined | null): 'hazirlik' | 'pisirme'
export declare const HEAT_LEVELS: Record<string, string>
export declare const RECIPE_CATEGORIES: string[]
export declare const CUISINES: { id: string; label: string; flag: string }[]
export declare const TURKISH_REGIONS: { id: string; label: string }[]
export declare function normalizeTr(text: string): string
export declare function slugify(text: string): string
export declare function validateIngredient(item: unknown): string[]
export declare function approvalIssues(item: unknown): string[]
export declare function validateTechnique(item: unknown): string[]
export declare function validateRecipe(
  r: unknown,
  catalog?: { ingredients: Set<string>; techniques: Set<string> },
): string[]
export declare const BASE_CATEGORY: string
export declare const BASE_PREFIX: string
export declare function baseIngredientId(recipeId: string): string
export declare function baseRecipeIdOf(ingredientId: string): string | null
export declare function baseIngredientIds(recipes: { id: string; category?: string; yield?: unknown; cookedWeightG?: number }[]): string[]
