// Depodaki genel veriyi (arşiv + galeri) doğrular. CI'da çalışır.
import { validateIngredient, validateTechnique, validateRecipe, normalizeTr } from '../shared/schema.js'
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
check('Tarif', recipes, (r) => validateRecipe(r, { ingredients, techniques }))

if (errors.length) {
  console.error(errors.join('\n'))
  process.exit(1)
}
console.log(`Veri geçerli: ${ingredients.size} malzeme, ${techniques.size} teknik, ${recipes.length} tarif.`)
