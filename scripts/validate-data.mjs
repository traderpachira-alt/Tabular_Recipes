// Depodaki genel veriyi (arşiv + galeri) doğrular. CI'da çalışır.
import { baseIngredientIds, validateIngredient, validateTechnique, validateRecipe, normalizeTr } from '../shared/schema.js'
import { readData } from './lib/data.mjs'

const errors = []
const check = (label, list, fn) => {
  const ids = new Set()
  const names = new Set()
  for (const item of list) {
    for (const e of fn(item)) errors.push(`${label} ${item?.id}: ${e}`)
    if (ids.has(item.id)) errors.push(`${label}: tekrarlanan id ${item.id}`)
    ids.add(item.id)
    const n = normalizeTr(item.name ?? item.title)
    if (names.has(n)) errors.push(`${label}: tekrarlanan ad ${item.name ?? item.title}`)
    names.add(n)
  }
  return ids
}

const ingredients = check('Malzeme', readData('ingredients'), validateIngredient)
const techniques = check('Teknik', readData('techniques'), validateTechnique)
const recipes = readData('recipes')
const collections = new Set(readData('collections').map((c) => c.id))
for (const r of recipes) if (r.collection && !collections.has(r.collection)) errors.push(`Tarif ${r.id}: bilinmeyen koleksiyon ${r.collection}`)
const withBase = new Set([...ingredients, ...baseIngredientIds(recipes)])
check('Tarif', recipes, (r) => validateRecipe(r, { ingredients: withBase, techniques }))

// Uyarılar: besin hesabını eksik bırakan malzemeler (hata değil)
const { UNITS } = await import('../shared/schema.js')
const warnings = []
for (const i of readData('ingredients')) {
  if (!i.nutrition) warnings.push(`${i.name}: besin değeri yok`)
  const t = UNITS[i.defaultUnit]?.type
  if (t === 'volume' && !i.density) warnings.push(`${i.name}: hacimle ölçülüyor ama yoğunluğu yok`)
  if (t === 'count' && !i.unitWeights?.[i.defaultUnit] && !UNITS[i.defaultUnit].defaultGrams) warnings.push(`${i.name}: 1 ${UNITS[i.defaultUnit].label} ağırlığı yok`)
}
if (warnings.length) console.warn(`Uyarı (${warnings.length}):\n  ` + warnings.join('\n  '))

if (errors.length) {
  console.error(errors.join('\n'))
  process.exit(1)
}
console.log(`Veri geçerli: ${ingredients.size} malzeme, ${techniques.size} teknik, ${recipes.length} tarif.`)
