import { describe, expect, it } from 'vitest'
import { availableSteps, formatClock, nextStep, stepInputs } from '../src/lib/cook'
import type { Recipe } from '../src/lib/types'
import recipes from '../public/data/recipes.json'

const kek = (recipes as Recipe[]).find((r) => r.id === 'sade-kek')!
// s1 köpürt(yumurta,şeker) s2 ekle(s1,süt,yağ) s3 ele(un,kabartma,vanilin) s4 katla(s2,s3) s5 kalıba dök s6 fırın s7 dinlendir

describe('pişirme modu', () => {
  it('başta girdisi adım olmayan adımlar yapılabilir (paralel işler)', () => {
    expect(availableSteps(kek, []).map((s) => s.id)).toEqual(['s1', 's3'])
  })
  it('bir adım, girdisindeki adımlar bitince açılır', () => {
    expect(availableSteps(kek, ['s1']).map((s) => s.id)).toEqual(['s2', 's3'])
    expect(availableSteps(kek, ['s1', 's2']).map((s) => s.id)).toEqual(['s3'])
    expect(availableSteps(kek, ['s1', 's2', 's3']).map((s) => s.id)).toEqual(['s4'])
  })
  it('sıradaki adım: tercih yapılabilirse o, değilse ilk yapılabilir', () => {
    expect(nextStep(kek, ['s1'], 's3')).toBe('s3')
    expect(nextStep(kek, ['s1'], 's6')).toBe('s2')
    expect(nextStep(kek, kek.steps.map((s) => s.id))).toBeNull()
  })
  it('adım girdilerini malzeme ve ara ürün olarak ayırır', () => {
    const s2 = kek.steps.find((s) => s.id === 's2')!
    const r = stepInputs(kek, s2)
    expect(r.ingredients.map((i) => i.ingredientId)).toEqual(['sut', 'aycicek-yagi'])
    expect(r.intermediates.map((s) => s.id)).toEqual(['s1'])
  })
  it('saat biçimi', () => {
    expect(formatClock(65_000)).toBe('1:05')
    expect(formatClock(40 * 60_000)).toBe('40:00')
    expect(formatClock(3_725_000)).toBe('1:02:05')
    expect(formatClock(-5)).toBe('0:00')
  })
})
