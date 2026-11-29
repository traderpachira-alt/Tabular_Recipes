import { describe, expect, it } from 'vitest'
import { convertUnit, displayQuantity, formatAmount, formatQuantity, toGrams } from '../src/lib/units'
import { computeCost, computeNutrition, per100g, scaleRecipe } from '../src/lib/calc'
import { parseAmount } from '../src/components/EditorForms'
import type { Catalog, Ingredient, Recipe } from '../src/lib/types'
import ingredients from '../public/data/ingredients.json'
import techniques from '../public/data/techniques.json'
import recipes from '../public/data/recipes.json'

const catalog: Catalog = {
  ingredients: new Map((ingredients as Ingredient[]).map((i) => [i.id, i])),
  techniques: new Map(techniques.map((t) => [t.id, t as never])),
}
const un = catalog.ingredients.get('bugday-unu')!
const yumurta = catalog.ingredients.get('yumurta')!

describe('birimler', () => {
  it('hacimden ağırlığa yoğunlukla çevirir', () => {
    expect(toGrams(1, 'su-bardagi', un)).toBeCloseTo(114)
    expect(convertUnit(2, 'su-bardagi', 'ml')).toBe(400)
    expect(convertUnit(1, 'l', 'su-bardagi')).toBe(5)
    expect(convertUnit(3, 'yemek-kasigi', 'cay-kasigi')).toBe(9)
  })
  it('adeti malzemeye göre grama çevirir', () => {
    expect(toGrams(3, 'adet', yumurta)).toBe(150)
    expect(convertUnit(100, 'g', 'adet', yumurta)).toBe(2)
    expect(toGrams(1, 'adet')).toBeNull()
  })
  it('görüntüleme modları', () => {
    expect(displayQuantity(2, 'su-bardagi', 'metrik', un)).toEqual({ amount: 400, unit: 'ml' })
    expect(displayQuantity(6, 'su-bardagi', 'metrik')).toEqual({ amount: 1.2, unit: 'l' })
    expect(displayQuantity(3, 'adet', 'metrik', yumurta)).toEqual({ amount: 3, unit: 'adet' })
    expect(displayQuantity(3, 'adet', 'gram', yumurta)).toEqual({ amount: 150, unit: 'g' })
    expect(displayQuantity(2, 'su-bardagi', 'orijinal', un)).toEqual({ amount: 2, unit: 'su-bardagi' })
  })
  it('Türkçe ve kesirli biçimlendirme', () => {
    expect(formatAmount(1.5, 'su-bardagi')).toBe('1½')
    expect(formatAmount(0.25, 'cay-kasigi')).toBe('¼')
    expect(formatAmount(2.5, 'g')).toBe('2,5')
    expect(formatAmount(228, 'g')).toBe('230')
    expect(formatQuantity(1, 'yemek-kasigi')).toBe('1 yemek kaşığı')
  })
  it('miktar ayrıştırma', () => {
    expect(parseAmount('1 1/2')).toBe(1.5)
    expect(parseAmount('1½')).toBe(1.5)
    expect(parseAmount('0,25')).toBe(0.25)
    expect(parseAmount('')).toBeNull()
    expect(parseAmount('abc')).toBeNaN()
  })
})

describe('hesaplamalar', () => {
  const kek = (recipes as Recipe[]).find((r) => r.id === 'sade-kek')!
  it('porsiyona göre ölçekler', () => {
    const s = scaleRecipe(kek, 4)
    expect(s.servings).toBe(4)
    expect(s.ingredients.find((i) => i.ingredientId === 'bugday-unu')!.amount).toBe(1.25)
    expect(s.ingredients.find((i) => i.ingredientId === 'yumurta')!.amount).toBe(1.5)
  })
  it('besin değerini hesaplar', () => {
    const n = computeNutrition(kek, catalog)
    expect(n.missing).toEqual([])
    expect(n.perServing.kcal).toBeGreaterThan(250)
    expect(n.perServing.kcal).toBeLessThan(500)
  })
  it('maliyeti hesaplar', () => {
    const c = computeCost(kek, catalog, { 'bugday-unu': { price: 40, per: 'kg' }, yumurta: { price: 5, per: 'adet' } })
    // un: 2.5 su bardağı = 500 ml * 0.57 = 285 g → 11,4 ₺; yumurta: 3 × 5 = 15 ₺
    expect(c.total).toBeCloseTo(26.4)
    expect(c.missing).toContain('Süt')
  })
})

describe('genişletilmiş besin hesabı', () => {
  const frit: Recipe = {
    id: 'f', title: 'Patates kızartması', servings: 2, createdAt: '', updatedAt: '',
    ingredients: [
      { id: 'i1', ingredientId: 'patates', amount: 2, unit: 'adet' }, // 340 g
      { id: 'i2', ingredientId: 'aycicek-yagi', amount: 500, unit: 'ml', eatenPct: 10 }, // 460 g yağın %10'u
      { id: 'i3', ingredientId: 'tuz', amount: 1, unit: 'cay-kasigi' },
    ],
    steps: [],
  }
  it('yenen kısım oranı uygulanır', () => {
    const n = computeNutrition(frit, catalog)
    const oil = 500 * 0.92 * 0.1
    expect(n.totalGrams).toBeCloseTo(340 + oil + 6, 0)
    expect(n.total.fat).toBeCloseTo(oil + 340 * 0.0009, 0)
    expect(n.missing).toEqual([])
    expect(n.coverage).toBe(1)
  })
  it('sodyum ve diğer yeni alanlar toplanır; tuz eksik sayılmaz', () => {
    const n = computeNutrition(frit, catalog)
    expect(n.total.sodium).toBeGreaterThan(2000) // 6 g tuz ≈ 2328 mg sodyum
    expect(n.total.fiber).toBeGreaterThan(5)
  })
  it('kapsama: ağırlığı bilinmeyen satır kapsamayı düşürür', () => {
    const r = { ...frit, ingredients: [...frit.ingredients, { id: 'i4', ingredientId: 'yok', amount: 1, unit: 'adet' }] }
    const n = computeNutrition(r, catalog)
    expect(n.coverage).toBeLessThan(1)
    expect(n.missing).toContain('yok')
  })
  it('100 g başına: pişmiş ağırlık varsa ona göre', () => {
    const n = computeNutrition(frit, catalog)
    expect(per100g(n, 400)!.basis).toBe('pismis')
    expect(per100g(n, 400)!.values.kcal).toBeCloseTo((n.total.kcal * 100) / 400)
    expect(per100g(n)!.basis).toBe('cig')
  })
  it('ölçekleme pişmiş ağırlığı da ölçekler', () => {
    expect(scaleRecipe({ ...frit, cookedWeightG: 400 }, 4).cookedWeightG).toBe(800)
  })
})
