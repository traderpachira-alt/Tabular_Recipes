import { describe, expect, it } from 'vitest'
import { validateRecipe } from '../shared/schema.js'
import { baseIngredients, usedBaseRecipes } from '../src/lib/base'
import { computeCost, computeNutrition } from '../src/lib/calc'
import type { Catalog, Ingredient, Recipe } from '../src/lib/types'

const now = '2026-11-30T00:00:00Z'
const ing = (id: string, kcal: number, extra: Partial<Ingredient> = {}): Ingredient => ({
  id, name: id, category: 'x', defaultUnit: 'g', nutrition: { kcal, protein: 1 }, nutritionSource: { db: 'usda-fdc' }, ...extra,
})
const archive = new Map([
  ['sut', ing('sut', 60, { density: 1.03 })],
  ['un', ing('un', 360)],
  ['tereyagi', ing('tereyagi', 720)],
  ['makarna', ing('makarna', 370)],
].map(([k, v]) => [k as string, v as Ingredient]))

// 1 l beşamel: 1 l süt (1030 g) + 50 g un + 50 g tereyağı → 1050 g pişmiş
const besamel: Recipe = {
  id: 'besamel', title: 'Beşamel sos', servings: 4, category: 'Temel Tarif', yield: { amount: 1, unit: 'l' }, cookedWeightG: 1050,
  ingredients: [
    { id: 'i1', ingredientId: 'tereyagi', amount: 50, unit: 'g' },
    { id: 'i2', ingredientId: 'un', amount: 50, unit: 'g' },
    { id: 'i3', ingredientId: 'sut', amount: 1, unit: 'l' },
  ],
  steps: [{ id: 's1', inputs: ['i1', 'i2'], techniqueId: 'kavur' }, { id: 's2', inputs: ['s1', 'i3'], techniqueId: 'kaynat' }],
  createdAt: now, updatedAt: now,
}
const firinMakarna: Recipe = {
  id: 'firin-makarna', title: 'Fırın makarna', servings: 4,
  ingredients: [
    { id: 'i1', ingredientId: 'makarna', amount: 400, unit: 'g' },
    { id: 'i2', ingredientId: 'tarif--besamel', amount: 500, unit: 'ml' },
  ],
  steps: [{ id: 's1', inputs: ['i1', 'i2'], techniqueId: 'firinda-pisir' }],
  createdAt: now, updatedAt: now,
}

describe('temel tarifler', () => {
  const items = baseIngredients([besamel, firinMakarna], archive)
  const catalog: Catalog = { ingredients: new Map([...archive, ...items.map((i) => [i.id, i] as const)]), techniques: new Map(), recipes: new Map([['besamel', besamel]]) }

  it('galerideki temel tarif sanal malzeme olur (100 g başına besin, yoğunluk)', () => {
    expect(items.map((i) => i.id)).toEqual(['tarif--besamel'])
    const b = items[0]
    expect(b.density).toBeCloseTo(1.05)
    const total = 1030 * 0.6 + 50 * 3.6 + 50 * 7.2
    expect(b.nutrition!.kcal).toBeCloseTo((total * 100) / 1050, 1)
  })

  it('kullanan tarifin besin hesabına kullanılan oranda girer', () => {
    const n = computeNutrition(firinMakarna, catalog)
    const besamelKcal = 1030 * 0.6 + 50 * 3.6 + 50 * 7.2
    expect(n.total.kcal).toBeCloseTo(400 * 3.7 + besamelKcal / 2, 0)
    expect(n.coverage).toBe(1)
  })

  it('maliyet temel tarifin malzemelerinden gelir', () => {
    const c = computeCost(firinMakarna, catalog, { makarna: { price: 40, per: 'kg' }, sut: { price: 30, per: 'l' }, un: { price: 20, per: 'kg' }, tereyagi: { price: 400, per: 'kg' } })
    expect(c.missing).toEqual([])
    expect(c.total).toBeCloseTo(16 + (30 + 1 + 20) / 2, 5)
  })

  it('kullanılan miktara ölçeklenmiş temel tarif', () => {
    const [u] = usedBaseRecipes(firinMakarna, catalog)
    expect(u.scaled.ingredients.find((l) => l.ingredientId === 'sut')!.amount).toBeCloseTo(0.5)
    expect(u.scaled.yield!.amount).toBeCloseTo(0.5)
  })

  it('doğrulama: verimsiz temel tarif, kendine referans ve galeride olmayan temel tarif', () => {
    const sets = { ingredients: new Set([...archive.keys(), 'tarif--besamel']), techniques: new Set(['kavur', 'kaynat', 'firinda-pisir']) }
    expect(validateRecipe(besamel, sets)).toEqual([])
    expect(validateRecipe({ ...besamel, yield: undefined }, sets).join()).toContain('verim')
    expect(validateRecipe({ ...besamel, ingredients: [...besamel.ingredients, { id: 'i4', ingredientId: 'tarif--besamel', amount: 1, unit: 'ml' }], steps: [...besamel.steps, { id: 's3', inputs: ['s2', 'i4'], techniqueId: 'kaynat' }] }, sets).join()).toContain('kendini')
    expect(validateRecipe({ ...firinMakarna, ingredients: [...firinMakarna.ingredients.slice(0, 1), { id: 'i2', ingredientId: 'tarif--yok', amount: 1, unit: 'ml' }] }, sets).join()).toContain('Galeride olmayan temel tarif')
  })

  it('döngüde sonsuza girmez', () => {
    const a: Recipe = { ...besamel, id: 'a', ingredients: [...besamel.ingredients, { id: 'i4', ingredientId: 'tarif--b', amount: 10, unit: 'g' }], steps: [...besamel.steps, { id: 's3', inputs: ['s2', 'i4'], techniqueId: 'kaynat' }] }
    const b: Recipe = { ...besamel, id: 'b', ingredients: [...besamel.ingredients, { id: 'i4', ingredientId: 'tarif--a', amount: 10, unit: 'g' }], steps: [...besamel.steps, { id: 's3', inputs: ['s2', 'i4'], techniqueId: 'kaynat' }] }
    expect(baseIngredients([a, b], archive)).toHaveLength(2)
  })
})
