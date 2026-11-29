// usda-map.json + usda-extract.json → public/data/ingredients.json
// Besin değerlerini (100 g başına) ve kaynak bilgisini yazar; eksik yoğunlukları USDA porsiyonlarından türetir.
// Kullanım: node scripts/nutrition/apply-usda.mjs
import { readFileSync, writeFileSync } from 'node:fs'
import { UNITS, validateIngredient } from '../../shared/schema.js'

const dir = new URL('.', import.meta.url)
const map = JSON.parse(readFileSync(new URL('usda-map.json', dir), 'utf8'))
const extract = JSON.parse(readFileSync(new URL('usda-extract.json', dir), 'utf8'))
const ingPath = new URL('../../public/data/ingredients.json', dir)
const ingredients = JSON.parse(readFileSync(ingPath, 'utf8'))

/** USDA'da karşılığı olmayan, ölçü bilgisi elle girilen değerler */
const MANUAL_UNIT_WEIGHTS = { 'nori-yosun': { adet: 3 } } // 1 yaprak kuru nori ≈ 3 g

const round = (v, d) => Math.round(v * 10 ** d) / 10 ** d
const ML = { cup: 236.6, tbsp: 14.79, tsp: 4.93, 'fl oz': 29.57 }

/** "1.0 cup", "2.0 tbsp" gibi doğrudan hacim ölçüsü olan porsiyondan yoğunluk (g/ml) */
function densityFromPortions(portions) {
  for (const unit of Object.keys(ML))
    for (const [label, g] of portions) {
      const m = label.match(/^([\d.]+)\s+(cup|tbsp|tsp|fl oz)\b/)
      if (m && m[2] === unit) return round(g / (Number(m[1]) * ML[unit]), 2)
    }
  return null
}

const report = { usda: 0, tahmini: 0, yok: 0, density: [], weights: [] }
for (const ing of ingredients) {
  const entry = map[ing.id]
  if (entry) {
    const f = extract[entry.fdcId]
    if (!f) throw new Error(`Çıkarımda yok: ${entry.fdcId} (${ing.id})`)
    const n = f.nutrients
    const val = {
      kcal: n.kcal ?? n.kcal_atw,
      protein: n.protein,
      carb: n.carb,
      fat: n.fat,
      fiber: n.fiber,
      sugar: n.sugar ?? n.sugar_alt,
      satFat: n.satFat,
      sodium: n.sodium,
      cholesterol: n.cholesterol,
    }
    const nutrition = {}
    for (const [k, v] of Object.entries(val)) {
      if (v === undefined || v === null) continue
      nutrition[k] = round(Math.max(0, v), k === 'kcal' || k === 'sodium' || k === 'cholesterol' ? 1 : 2)
    }
    ing.nutrition = nutrition
    ing.nutritionSource = { db: 'usda-fdc', fdcId: entry.fdcId, description: f.description, ...(entry.note ? { note: entry.note } : {}) }
    report.usda++
    // Hacimle ölçülen malzemenin yoğunluğu yoksa USDA porsiyonundan türet
    if (UNITS[ing.defaultUnit]?.type === 'volume' && !ing.density) {
      const d = densityFromPortions(f.portions)
      if (d) { ing.density = d; report.density.push(`${ing.name}: ${d} g/ml`) }
    }
  } else if (entry === null) {
    if (ing.nutrition) { ing.nutritionSource = { db: 'tahmini', note: 'USDA veri tabanında birebir karşılığı yok; yaklaşık değer' }; report.tahmini++ }
    else report.yok++
  } else throw new Error(`usda-map.json'da kayıt yok: ${ing.id}`)

  // Özel durumlar
  if (ing.id === 'soda' && !ing.density) { ing.density = 1; report.density.push('Soda: 1 g/ml') }
  if (MANUAL_UNIT_WEIGHTS[ing.id]) {
    ing.unitWeights = { ...MANUAL_UNIT_WEIGHTS[ing.id], ...(ing.unitWeights ?? {}) }
    report.weights.push(`${ing.name}: ${JSON.stringify(ing.unitWeights)}`)
  }
  const errs = validateIngredient(ing)
  if (errs.length) throw new Error(`${ing.id}: ${errs.join('; ')}`)
}

// Alan sırası: kimlik bilgileri, ölçüler, besin, kaynak
const ORDER = ['id', 'name', 'category', 'defaultUnit', 'density', 'unitWeights', 'nutrition', 'nutritionSource', 'aliases']
const ordered = ingredients.map((i) => Object.fromEntries([...ORDER.filter((k) => k in i).map((k) => [k, i[k]]), ...Object.entries(i).filter(([k]) => !ORDER.includes(k))]))
writeFileSync(ingPath, JSON.stringify(ordered, null, 2) + '\n')
console.log(`USDA: ${report.usda}, tahmini: ${report.tahmini}, besin değeri yok: ${report.yok}`)
console.log('Eklenen yoğunluklar:', report.density.join(', ') || '-')
console.log('Eklenen adet ağırlıkları:', report.weights.join(', ') || '-')
