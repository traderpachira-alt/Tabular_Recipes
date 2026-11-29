import { describe, expect, it } from 'vitest'
import { addDays, buildLogFile, ingredientEntryNutrition, mergeLogs, newLogId, idMonth, recipeEntryNutrition, sumEntries, type LogEntry } from '../src/lib/log'
import type { Catalog, Ingredient, Recipe } from '../src/lib/types'
import ingredients from '../public/data/ingredients.json'
import recipes from '../public/data/recipes.json'

const catalog: Catalog = { ingredients: new Map((ingredients as Ingredient[]).map((i) => [i.id, i])), techniques: new Map() }
const entry = (date: string, kcal: number, extra: Partial<LogEntry> = {}): LogEntry => ({
  id: newLogId(date), date, meal: 'ogle', createdAt: new Date().toISOString(), kind: 'ingredient', title: 'x', nutrition: { kcal, protein: 1 }, ...extra,
})

describe('günlük', () => {
  it('tarih yardımcıları', () => {
    expect(addDays('2026-11-30', 1)).toBe('2026-12-01')
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28')
    expect(idMonth(newLogId('2026-11-29'))).toBe('2026-11')
  })
  it('tariften yenen porsiyon', () => {
    const kek = (recipes as Recipe[]).find((r) => r.id === 'sade-kek')!
    const one = recipeEntryNutrition(kek, catalog, 1)
    const two = recipeEntryNutrition(kek, catalog, 2)
    expect(one.nutrition.kcal).toBeGreaterThan(300)
    expect(two.nutrition.kcal).toBeCloseTo(one.nutrition.kcal! * 2, 0)
    expect(one.coverage).toBe(1)
  })
  it('tek malzeme: 1 adet elma ≈ 94 kcal; grama çevrilemezse null', () => {
    const elma = catalog.ingredients.get('elma')!
    expect(ingredientEntryNutrition(elma, 1, 'adet')!.nutrition.kcal).toBeCloseTo(93.6, 0)
    expect(ingredientEntryNutrition(elma, 1, 'su-bardagi')).toBeNull()
  })
  it('gün toplamı', () => {
    expect(sumEntries([entry('2026-11-29', 100), entry('2026-11-29', 250)]).kcal).toBe(350)
  })
  it('birleştirme: iki cihazın kayıtları birleşir, silinen her yerde silinir', () => {
    const a = entry('2026-11-29', 100)
    const b = entry('2026-11-29', 200)
    const c = entry('2026-10-05', 300)
    // Uzak: a ve c var; yerel: a ve b var, c'yi yerelde silmişiz
    const remote = { '2026-11': { version: 1 as const, entries: [a], deleted: {} }, '2026-10': { version: 1 as const, entries: [c], deleted: {} } }
    const r = mergeLogs({ [a.id]: a, [b.id]: b }, { [c.id]: 'x' }, remote)
    expect(Object.keys(r.logs).sort()).toEqual([a.id, b.id].sort())
    expect(r.changedMonths.sort()).toEqual(['2026-10', '2026-11'])
    expect(buildLogFile('2026-10', r.logs, r.deleted)).toEqual({ version: 1, entries: [], deleted: { [c.id]: 'x' } })
    // Aynı durumu tekrar birleştirince değişen ay kalmaz
    const files = Object.fromEntries(r.changedMonths.map((m) => [m, buildLogFile(m, r.logs, r.deleted)]))
    expect(mergeLogs(r.logs, r.deleted, { ...remote, ...files }).changedMonths).toEqual([])
  })
})
