// Tohum tarif dosyaları için ortak yardımcılar: yeni malzeme (USDA'dan), kısaltmalar ve doğrulama.
import { readFileSync, writeFileSync } from 'node:fs'
import { approvalIssues, baseIngredientIds, validateIngredient, validateRecipe } from '../../shared/schema.js'

const root = new URL('../../', import.meta.url)
const read = (p) => JSON.parse(readFileSync(new URL(p, root)))
export const archive = read('public/data/ingredients.json')
const techniques = read('public/data/techniques.json')
const gallery = read('public/data/recipes.json')
const usda = read('public/data/usda-index.json')
const byFdc = new Map(usda.foods.map((r) => [r[0], r]))

/** Yeni malzeme: besin değerleri USDA kaydından (fdcId) ya da elle verilen tahminden */
export function newIngredient(base, fdcId, note) {
  let nutrition, nutritionSource
  if (typeof fdcId === 'number') {
    const r = byFdc.get(fdcId)
    if (!r) throw new Error(`USDA kaydı yok: ${fdcId}`)
    const keys = usda.fields.slice(2, 11)
    nutrition = Object.fromEntries(keys.map((k, i) => [k, r[2 + i]]).filter(([, v]) => v !== null && v !== undefined))
    nutritionSource = { db: 'usda-fdc', fdcId, description: r[1], ...(note ? { note } : {}) }
  } else {
    nutrition = fdcId
    nutritionSource = { db: 'tahmini', note }
  }
  const item = { ...base, nutrition, nutritionSource }
  const errs = [...validateIngredient(item), ...approvalIssues(item)]
  if (errs.length) throw new Error(`${base.id}: ${errs.join('; ')}`)
  return item
}

export const L = (id, ingredientId, amount, unit, extra = {}) => ({ id, ingredientId, amount, unit, ...extra })
export const S = (id, inputs, what, extra = {}) => ({ id, inputs, ...(what.startsWith('=') ? { label: what.slice(1) } : { techniqueId: what }), ...extra })
const now = new Date().toISOString().slice(0, 10) + 'T12:00:00.000Z'
export const recipe = (o) => ({ servings: 4, author: 'tabular-tarifler', createdAt: now, updatedAt: now, ...o })

/**
 * Tarifleri doğrular, kullandıkları yeni malzemeleri gömer ve JSON'a yazar.
 * extraBaseIds: henüz galeride olmayan ama aynı partide onaylanacak temel tarifler.
 */
export function finish(file, recipes, NEW, extraBaseIds = []) {
  const catalog = {
    ingredients: new Set([...archive.map((i) => i.id), ...Object.keys(NEW), ...baseIngredientIds([...gallery, ...recipes]), ...extraBaseIds]),
    techniques: new Set(techniques.map((t) => t.id)),
  }
  for (const r of recipes) {
    const used = new Set(r.ingredients.map((l) => l.ingredientId))
    const customs = Object.values(NEW).filter((i) => used.has(i.id))
    if (customs.length) r.customIngredients = customs
    const errs = validateRecipe(r, catalog)
    if (errs.length) throw new Error(`${r.id}: ${errs.join('; ')}`)
    const consumed = new Set(r.steps.flatMap((s) => s.inputs))
    const roots = [...r.ingredients.map((l) => l.id), ...r.steps.map((s) => s.id)].filter((id) => !consumed.has(id))
    if (roots.length !== 1) throw new Error(`${r.id}: tablo tek sonuçta birleşmiyor (${roots.join(', ')})`)
    if (gallery.some((g) => g.id === r.id)) throw new Error(`${r.id}: bu id galeride zaten var`)
  }
  writeFileSync(new URL(file, import.meta.url), JSON.stringify(recipes, null, 2) + '\n')
  console.log(`${file}: ${recipes.length} tarif, ${Object.keys(NEW).length} yeni malzeme`)
}
