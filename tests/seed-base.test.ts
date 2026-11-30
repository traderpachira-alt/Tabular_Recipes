import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { baseIngredients } from '../src/lib/base'
import type { Ingredient, Recipe } from '../src/lib/types'

// Temel tarif tohumları: 100 g başına kalori, bilinen aralıklarla uyumlu olmalı
const recipes: Recipe[] = JSON.parse(readFileSync('scripts/seed/temel-tarifler.json', 'utf8'))
const archive: Ingredient[] = JSON.parse(readFileSync('public/data/ingredients.json', 'utf8'))
const customs = recipes.flatMap((r) => r.customIngredients ?? [])
const items = baseIngredients(recipes, new Map([...archive, ...customs].map((i) => [i.id, i])))
const EXPECT: Record<string, [number, number]> = {
  'besamel-sos': [80, 140], 'domates-sosu': [30, 90], 'bolonez-sos': [100, 200], 'pesto-sos': [450, 700], 'tavuk-suyu': [10, 60],
  'sebze-suyu': [3, 25], 'kemik-suyu': [10, 60], dashi: [0, 10], 'mayonez-ev': [600, 800], vinegret: [550, 750], 'hollandez-sos': [450, 650],
  'sarimsakli-yogurt': [45, 80], 'pizza-hamuru': [220, 300], 'tart-hamuru': [380, 480], 'garam-masala': [250, 400],
}
describe('temel tarif tohumları', () => {
  for (const r of recipes)
    it(r.title, () => {
      const it_ = items.find((i) => i.baseRecipeId === r.id)!
      const kcal = it_.nutrition?.kcal ?? -1
      console.log(`${r.title.padEnd(26)} ${String(Math.round(kcal)).padStart(4)} kcal/100 g`)
      const [lo, hi] = EXPECT[r.id]
      expect(kcal).toBeGreaterThanOrEqual(lo)
      expect(kcal).toBeLessThanOrEqual(hi)
    })
})
