import { describe, expect, it } from 'vitest'
import { addStep, computeLayout, getRoots, isComplete, layoutRows, removeIngredient, removeStep } from '../src/lib/tree'
import type { Recipe } from '../src/lib/types'
import recipes from '../public/data/recipes.json'

const base = (): Recipe => ({
  id: 't', title: 'T', servings: 2, createdAt: '', updatedAt: '',
  ingredients: [
    { id: 'a', ingredientId: 'yumurta', amount: 2, unit: 'adet' },
    { id: 'b', ingredientId: 'toz-seker', amount: 1, unit: 'su-bardagi' },
    { id: 'c', ingredientId: 'bugday-unu', amount: 2, unit: 'su-bardagi' },
  ],
  steps: [],
})

describe('ağaç işlemleri', () => {
  it('kökleri ve tamamlanmayı hesaplar', () => {
    let r = base()
    expect(getRoots(r)).toEqual(['a', 'b', 'c'])
    r = addStep(r, { techniqueId: 'cirp', inputs: ['b', 'a'] })
    const s1 = r.steps[0].id
    expect(r.steps[0].inputs).toEqual(['a', 'b']) // satır sırasına göre dizilir
    expect(getRoots(r)).toEqual([s1, 'c'])
    expect(isComplete(r)).toBe(false)
    r = addStep(r, { techniqueId: 'karistir', inputs: [s1, 'c'] })
    expect(isComplete(r)).toBe(true)
  })

  it('kullanılmış düğüm tekrar birleştirilemez', () => {
    const r = addStep(base(), { techniqueId: 'cirp', inputs: ['a'] })
    expect(() => addStep(r, { techniqueId: 'karistir', inputs: ['a', 'b'] })).toThrow()
  })

  it('adım silinince girdileri üst adıma aktarılır', () => {
    let r = addStep(base(), { techniqueId: 'cirp', inputs: ['a', 'b'] })
    const s1 = r.steps[0].id
    r = addStep(r, { techniqueId: 'karistir', inputs: [s1, 'c'] })
    const s2 = r.steps[1].id
    r = removeStep(r, s1)
    expect(r.steps).toHaveLength(1)
    expect(r.steps[0].id).toBe(s2)
    expect(r.steps[0].inputs).toEqual(['a', 'b', 'c'])
  })

  it('malzeme silinince boşalan adımlar da silinir', () => {
    let r = addStep(base(), { techniqueId: 'cirp', inputs: ['a'] })
    const s1 = r.steps[0].id
    r = addStep(r, { techniqueId: 'karistir', inputs: [s1] })
    r = removeIngredient(r, 'a')
    expect(r.steps).toHaveLength(0)
    expect(r.ingredients.map((i) => i.id)).toEqual(['b', 'c'])
  })
})

describe('tabular yerleşim', () => {
  it('her satırı soldan sağa boşluksuz kaplar', () => {
    for (const r of recipes as Recipe[]) {
      const layout = computeLayout(r)
      expect(layout.rows).toBe(r.ingredients.length)
      const rows = layoutRows(layout)
      const cover = Array.from({ length: layout.rows }, () => new Array(layout.cols).fill(0))
      for (const c of layout.cells)
        for (let y = c.row; y < c.row + c.rowSpan; y++) for (let x = c.col; x < c.col + c.colSpan; x++) cover[y][x]++
      expect(cover.flat().every((v) => v === 1)).toBe(true)
      expect(rows.every((cells) => cells.length > 0)).toBe(true)
    }
  })

  it('mercimek çorbası düzeni: son adım tüm satırları kaplar', () => {
    const r = (recipes as Recipe[]).find((x) => x.id === 'mercimek-corbasi')!
    const layout = computeLayout(r)
    const last = layout.cells.find((c) => c.nodeId === 's9')!
    expect(last).toMatchObject({ row: 0, rowSpan: 12, isRoot: true, col: layout.cols - 1 })
    // soğan (i2) "küp doğra" ile işlenir; tereyağı (i1) doğrudan kavurmaya kadar uzar
    const butter = layout.cells.find((c) => c.nodeId === 'i1')!
    const onion = layout.cells.find((c) => c.nodeId === 'i2')!
    expect(onion.colSpan).toBe(1)
    expect(butter.colSpan).toBe(2)
  })

  it('tamamlanmamış taslakta açık uçlar son sütuna uzar', () => {
    const r = addStep(base(), { techniqueId: 'cirp', inputs: ['a', 'b'] })
    const layout = computeLayout(r)
    expect(layout.cols).toBe(2)
    const c = layout.cells.find((x) => x.nodeId === 'c')!
    expect(c).toMatchObject({ col: 0, colSpan: 2, isRoot: true })
  })
})
