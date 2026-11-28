import { describe, expect, it } from 'vitest'
import { addStep, computeLayout, getRoots, insertStepAfter, insertStepBefore, isComplete, layoutRows, removeIngredient, removeStep, updateStep } from '../src/lib/tree'
import { validateRecipe } from '../shared/schema.js'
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

describe('araya adım ekleme', () => {
  const full = () => {
    let r = addStep(base(), { techniqueId: 'karistir', inputs: ['a', 'b', 'c'] })
    r = addStep(r, { techniqueId: 'firinda-pisir', inputs: [r.steps[0].id], tempC: 180 })
    return r
  }

  it('adımın sonrasına ekler (Karıştır → Beklet → Pişir)', () => {
    let r = full()
    const [mix, bake] = r.steps
    r = insertStepAfter(r, mix.id, { techniqueId: 'buzdolabinda-beklet', durationMin: 40 })
    const rest = r.steps.find((s) => s.techniqueId === 'buzdolabinda-beklet')!
    expect(rest.inputs).toEqual([mix.id])
    expect(r.steps.find((s) => s.id === bake.id)!.inputs).toEqual([rest.id])
    expect(r.steps.map((s) => s.techniqueId)).toEqual(['karistir', 'buzdolabinda-beklet', 'firinda-pisir'])
    expect(isComplete(r)).toBe(true)
    expect(validateRecipe(r)).toEqual([])
  })

  it('son adımın sonrasına ekler', () => {
    let r = full()
    r = insertStepAfter(r, r.steps[1].id, { techniqueId: 'dinlendir' })
    expect(getRoots(r)).toEqual([r.steps[2].id])
    expect(validateRecipe(r)).toEqual([])
  })

  it('malzemenin sonrasına ekler (malzeme önce ayrıca işlenir)', () => {
    let r = full()
    r = insertStepAfter(r, 'c', { techniqueId: 'ele' })
    const sift = r.steps.find((s) => s.techniqueId === 'ele')!
    expect(r.steps.find((s) => s.techniqueId === 'karistir')!.inputs).toEqual(['a', 'b', sift.id])
    expect(r.steps.indexOf(sift)).toBeLessThan(r.steps.findIndex((s) => s.techniqueId === 'karistir'))
    expect(validateRecipe(r)).toEqual([])
  })

  it('adımın öncesine, girdilerin bir kısmıyla ekler', () => {
    let r = full()
    const mix = r.steps[0]
    r = insertStepBefore(r, mix.id, ['a', 'b'], { techniqueId: 'cirp' })
    const whisk = r.steps.find((s) => s.techniqueId === 'cirp')!
    expect(whisk.inputs).toEqual(['a', 'b'])
    expect(r.steps.find((s) => s.id === mix.id)!.inputs).toEqual([whisk.id, 'c'])
    expect(validateRecipe(r)).toEqual([])
    // yerleşim hâlâ boşluksuz
    const layout = computeLayout(r)
    expect(layout.cells.reduce((n, c) => n + c.rowSpan * c.colSpan, 0)).toBe(layout.rows * layout.cols)
  })

  it('ek işlemler (then) doğrulanır ve updateStep ile kaldırılabilir', () => {
    let r = full()
    const bake = r.steps[1]
    r = updateStep(r, bake.id, { techniqueId: 'sekil-ver', then: [{ techniqueId: 'firinda-pisir', tempC: 180, durationMin: 20 }] })
    expect(validateRecipe(r)).toEqual([])
    expect(validateRecipe({ ...r, steps: r.steps.map((s) => ({ ...s, then: [{ techniqueId: 'yok' }] })) }, { ingredients: new Set(['yumurta', 'toz-seker', 'bugday-unu']), techniques: new Set(['karistir', 'sekil-ver']) }))
      .toContain('Arşivde olmayan teknik: yok')
    r = updateStep(r, bake.id, { then: undefined })
    expect('then' in r.steps[1]).toBe(false)
  })
})
