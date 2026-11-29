import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { computeNutrition } from '../src/lib/calc'
import type { Catalog, Ingredient, Recipe, Technique } from '../src/lib/types'

// Galeri tohum tarifleri: besin kapsaması tam, porsiyon kalorileri makul aralıkta
const recipes: Recipe[] = JSON.parse(readFileSync('scripts/seed/klasik-tarifler.json', 'utf8'))
const ingredients: Ingredient[] = JSON.parse(readFileSync('public/data/ingredients.json', 'utf8'))
const techniques: Technique[] = JSON.parse(readFileSync('public/data/techniques.json', 'utf8'))

describe('klasik tarifler', () => {
  for (const r of recipes) {
    it(r.title, () => {
      const catalog: Catalog = {
        ingredients: new Map([...ingredients, ...(r.customIngredients ?? [])].map((i) => [i.id, i])),
        techniques: new Map(techniques.map((t) => [t.id, t])),
      }
      const n = computeNutrition(r, catalog)
      console.log(`${r.title.padEnd(32)} ${String(Math.round(n.perServing.kcal)).padStart(5)} kcal  kapsama %${Math.round(n.coverage * 100)}`)
      expect(n.coverage).toBeGreaterThan(0.97)
      expect(n.perServing.kcal).toBeGreaterThan(40)
      expect(n.perServing.kcal).toBeLessThan(900)
    })
  }
})
