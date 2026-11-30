import { readFileSync, readdirSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { baseIngredients } from '../src/lib/base'
import { computeNutrition } from '../src/lib/calc'
import type { Catalog, Ingredient, Recipe, Technique } from '../src/lib/types'

// Tohum tarifler (scripts/seed/*.json): besin kapsaması tam, porsiyon kalorileri makul aralıkta.
// Temel tarifler kataloğa sanal malzeme olarak eklenir (galerideki gibi).
const read = (p: string) => JSON.parse(readFileSync(p, 'utf8'))
const files = readdirSync('scripts/seed').filter((f) => f.endsWith('.json') && f !== 'temel-tarifler.json')
const bases: Recipe[] = read('scripts/seed/temel-tarifler.json')
const archive: Ingredient[] = read('public/data/ingredients.json')
const techniques: Technique[] = read('public/data/techniques.json')
const allSeeds: Recipe[] = [...bases, ...files.flatMap((f) => read(`scripts/seed/${f}`))]
const ingMap = new Map([...archive, ...allSeeds.flatMap((r) => r.customIngredients ?? [])].map((i) => [i.id, i]))
const baseItems = baseIngredients(bases, ingMap)
const catalog: Catalog = {
  ingredients: new Map([...ingMap, ...baseItems.map((i) => [i.id, i] as const)]),
  techniques: new Map(techniques.map((t) => [t.id, t])),
  recipes: new Map(bases.map((r) => [r.id, r])),
}

for (const f of files)
  describe(f, () => {
    for (const r of read(`scripts/seed/${f}`) as Recipe[])
      it(r.title, () => {
        const n = computeNutrition(r, catalog)
        console.log(`${r.title.padEnd(32)} ${String(Math.round(n.perServing.kcal)).padStart(5)} kcal  kapsama %${Math.round(n.coverage * 100)}`)
        expect(n.coverage).toBeGreaterThan(0.97)
        expect(n.perServing.kcal).toBeGreaterThan(40)
        expect(n.perServing.kcal).toBeLessThan(1000)
      })
  })
