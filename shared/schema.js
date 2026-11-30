// Uygulama (tarayıcı) ve GitHub Action betikleri (Node) tarafından ortak kullanılan
// sabitler ve doğrulama kuralları. Bağımlılıksız, saf ESM JavaScript.

/** Ölçü birimleri. factor: temel birime (g veya ml) çarpan. count birimleri malzemeye göre grama çevrilir. */
export const UNITS = {
  g: { label: 'g', type: 'mass', factor: 1 },
  kg: { label: 'kg', type: 'mass', factor: 1000 },
  ml: { label: 'ml', type: 'volume', factor: 1 },
  l: { label: 'litre', short: 'l', type: 'volume', factor: 1000 },
  'su-bardagi': { label: 'su bardağı', type: 'volume', factor: 200, fraction: true },
  'cay-bardagi': { label: 'çay bardağı', type: 'volume', factor: 100, fraction: true },
  'yemek-kasigi': { label: 'yemek kaşığı', type: 'volume', factor: 15, fraction: true },
  'tatli-kasigi': { label: 'tatlı kaşığı', type: 'volume', factor: 10, fraction: true },
  'cay-kasigi': { label: 'çay kaşığı', type: 'volume', factor: 5, fraction: true },
  cup: { label: 'cup (ABD)', short: 'cup', type: 'volume', factor: 240, fraction: true },
  adet: { label: 'adet', type: 'count', fraction: true },
  dis: { label: 'diş', type: 'count', fraction: true },
  dilim: { label: 'dilim', type: 'count', fraction: true },
  demet: { label: 'demet', type: 'count', fraction: true },
  paket: { label: 'paket', type: 'count', fraction: true },
  tutam: { label: 'tutam', type: 'count', fraction: true, defaultGrams: 0.5 },
  'goz-karari': { label: 'göz kararı', type: 'free' },
}

export const INGREDIENT_CATEGORIES = [
  'Sebze',
  'Meyve',
  'Et & Tavuk',
  'Balık & Deniz Ürünleri',
  'Süt Ürünleri',
  'Yumurta',
  'Tahıl & Un',
  'Bakliyat',
  'Yağ',
  'Şeker & Tatlandırıcı',
  'Baharat & Ot',
  'Sos & Çeşni',
  'Kuruyemiş & Tohum',
  'Sıvı',
  'Hamur İşi Malzemesi',
  'Diğer',
]

/** Adım türleri: ısıl işlem (pişirme) ve geri kalan her şey (hazırlık). */
export const TECHNIQUE_KINDS = {
  hazirlik: { label: 'Hazırlık' },
  pisirme: { label: 'Pişirme' },
}

/** Eski verilerdeki türler (birleştirme, bekletme) hazırlık sayılır */
export function kindGroup(kind) {
  return kind === 'pisirme' ? 'pisirme' : 'hazirlik'
}
const LEGACY_KINDS = ['hazirlik', 'pisirme', 'birlestirme', 'bekletme']

/**
 * Besin alanları (100 g başına). Enerji kcal, sodyum ve kolesterol mg, diğerleri g.
 * ri: Türk Gıda Kodeksi / AB referans alım değerleri (yetişkin, günlük); lif için yaygın öneri.
 */
export const NUTRIENTS = {
  kcal: { label: 'Enerji', unit: 'kcal', max: 1000, ri: 2000 },
  fat: { label: 'Yağ', unit: 'g', max: 100, ri: 70 },
  satFat: { label: 'Doymuş yağ', unit: 'g', max: 100, ri: 20, parent: 'fat' },
  carb: { label: 'Karbonhidrat', unit: 'g', max: 100, ri: 260 },
  sugar: { label: 'Şeker', unit: 'g', max: 100, ri: 90, parent: 'carb' },
  fiber: { label: 'Lif', unit: 'g', max: 100, ri: 25 },
  protein: { label: 'Protein', unit: 'g', max: 100, ri: 50 },
  sodium: { label: 'Sodyum', unit: 'mg', max: 40000 },
  cholesterol: { label: 'Kolesterol', unit: 'mg', max: 4000, ri: 300 },
}

export const TECHNIQUE_PARAMS = ['temp', 'duration', 'heat']
export const HEAT_LEVELS = { kisik: 'kısık ateş', orta: 'orta ateş', yuksek: 'yüksek ateş' }

export const RECIPE_CATEGORIES = [
  'Çorba',
  'Ana Yemek',
  'Zeytinyağlı',
  'Kahvaltılık',
  'Salata & Meze',
  'Hamur İşi',
  'Tatlı',
  'İçecek',
  'Sos',
  'Temel Tarif',
  'Diğer',
]

/** Temel tarif (ara ürün): galeride onaylanınca diğer tariflerde malzeme gibi seçilebilir */
export const BASE_CATEGORY = 'Temel Tarif'
export const BASE_PREFIX = 'tarif--'
/** Temel tarifin malzeme olarak kullanıldığı kimlik, ör. tarif--besamel */
export const baseIngredientId = (recipeId) => `${BASE_PREFIX}${recipeId}`
export const baseRecipeIdOf = (ingredientId) => (typeof ingredientId === 'string' && ingredientId.startsWith(BASE_PREFIX) ? ingredientId.slice(BASE_PREFIX.length) : null)
/** Galerideki temel tariflerin malzeme kimlikleri (doğrulama için) */
export const baseIngredientIds = (recipes) => recipes.filter((r) => r.category === BASE_CATEGORY && r.yield && r.cookedWeightG).map((r) => baseIngredientId(r.id))

/** Mutfaklar (ülke/bölge). id kalıcıdır, etiket değişebilir. */
export const CUISINES = [
  { id: 'turk', label: 'Türk', flag: '🇹🇷' },
  { id: 'italyan', label: 'İtalyan', flag: '🇮🇹' },
  { id: 'fransiz', label: 'Fransız', flag: '🇫🇷' },
  { id: 'ispanyol', label: 'İspanyol', flag: '🇪🇸' },
  { id: 'yunan', label: 'Yunan', flag: '🇬🇷' },
  { id: 'ortadogu', label: 'Orta Doğu', flag: '🫓' },
  { id: 'hint', label: 'Hint', flag: '🇮🇳' },
  { id: 'cin', label: 'Çin', flag: '🇨🇳' },
  { id: 'japon', label: 'Japon', flag: '🇯🇵' },
  { id: 'kore', label: 'Kore', flag: '🇰🇷' },
  { id: 'tay', label: 'Tay', flag: '🇹🇭' },
  { id: 'vietnam', label: 'Vietnam', flag: '🇻🇳' },
  { id: 'meksika', label: 'Meksika', flag: '🇲🇽' },
  { id: 'amerikan', label: 'Amerikan', flag: '🇺🇸' },
  { id: 'dunya', label: 'Dünya / Füzyon', flag: '🌍' },
]

/** Türk mutfağı için yöreler */
export const TURKISH_REGIONS = [
  { id: 'marmara', label: 'Marmara' },
  { id: 'ege', label: 'Ege' },
  { id: 'akdeniz', label: 'Akdeniz' },
  { id: 'karadeniz', label: 'Karadeniz' },
  { id: 'ic-anadolu', label: 'İç Anadolu' },
  { id: 'dogu-anadolu', label: 'Doğu Anadolu' },
  { id: 'guneydogu-anadolu', label: 'Güneydoğu Anadolu' },
]

const TR_MAP = { ç: 'c', ğ: 'g', ı: 'i', i: 'i', ö: 'o', ş: 's', ü: 'u', â: 'a', î: 'i', û: 'u' }

/** Türkçe harfleri sadeleştirip küçük harfe çevirir (arama için). */
export function normalizeTr(text) {
  return String(text ?? '')
    .replace(/İ/g, 'i')
    .replace(/I/g, 'ı')
    .toLowerCase()
    .replace(/[çğıöşüâîû]/g, (ch) => TR_MAP[ch] ?? ch)
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .trim()
}

/** "Kırmızı Mercimek" -> "kirmizi-mercimek" */
export function slugify(text) {
  return normalizeTr(text)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
}

const ID_RE = /^[a-z0-9][a-z0-9-]{0,79}$/
const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v)
const isNum = (v) => typeof v === 'number' && Number.isFinite(v)
const isStr = (v, max = 200) => typeof v === 'string' && v.trim().length > 0 && v.length <= max
const optStr = (v, max = 500) => v === undefined || (typeof v === 'string' && v.length <= max)
const optNum = (v, min, max) => v === undefined || v === null || (isNum(v) && v >= min && v <= max)

/** Malzeme kaydını doğrular. Hata mesajları dizisi döner (boşsa geçerli). */
export function validateIngredient(item) {
  const e = []
  if (!isObj(item)) return ['Malzeme bir nesne olmalı']
  if (!ID_RE.test(item.id ?? '')) e.push(`Geçersiz malzeme id: ${item.id}`)
  if (!isStr(item.name, 80)) e.push('Malzeme adı zorunlu (en fazla 80 karakter)')
  if (!INGREDIENT_CATEGORIES.includes(item.category)) e.push(`Geçersiz kategori: ${item.category}`)
  if (!(item.defaultUnit in UNITS)) e.push(`Geçersiz varsayılan birim: ${item.defaultUnit}`)
  if (!optNum(item.density, 0.05, 5)) e.push('Yoğunluk (g/ml) 0.05–5 arasında olmalı')
  if (item.unitWeights !== undefined) {
    if (!isObj(item.unitWeights)) e.push('unitWeights nesne olmalı')
    else
      for (const [u, w] of Object.entries(item.unitWeights)) {
        if (!(u in UNITS) || UNITS[u].type !== 'count') e.push(`unitWeights için geçersiz birim: ${u}`)
        if (!isNum(w) || w <= 0 || w > 10000) e.push(`unitWeights.${u} pozitif sayı olmalı`)
      }
  }
  if (item.nutrition !== undefined) {
    if (!isObj(item.nutrition)) e.push('nutrition nesne olmalı')
    else
      for (const [k, def] of Object.entries(NUTRIENTS)) {
        if (!optNum(item.nutrition[k], 0, def.max)) e.push(`nutrition.${k} 0–${def.max} arasında olmalı`)
      }
  }
  if (item.nutritionSource !== undefined) {
    const s = item.nutritionSource
    if (!isObj(s) || !['usda-fdc', 'tahmini', 'kullanici'].includes(s.db)) e.push('nutritionSource.db geçersiz')
    else if (s.db === 'usda-fdc' && !(Number.isInteger(s.fdcId) && s.fdcId > 0)) e.push('nutritionSource.fdcId geçersiz')
    if (isObj(s) && !optStr(s.note, 200)) e.push('nutritionSource.note en fazla 200 karakter')
  }
  if (item.aliases !== undefined && (!Array.isArray(item.aliases) || !item.aliases.every((a) => isStr(a, 80))))
    e.push('aliases metin dizisi olmalı')
  return e
}

/**
 * Ortak arşive onaylanmadan önce malzemede bulunması gereken bilgiler:
 * temel besin değerleri ve tarif ölçüsünü grama çevirmek için gereken yoğunluk / adet ağırlığı.
 * Eksikleri açıklayan mesajlar döner (boşsa onaylanabilir).
 */
export function approvalIssues(item) {
  const e = []
  const n = isObj(item?.nutrition) ? item.nutrition : {}
  const missing = ['kcal', 'protein', 'carb', 'fat'].filter((k) => !isNum(n[k])).map((k) => NUTRIENTS[k].label.toLowerCase())
  if (missing.length) e.push(`Besin değerleri eksik: ${missing.join(', ')}`)
  const unit = UNITS[item?.defaultUnit]
  if (unit?.type === 'volume' && !isNum(item.density)) e.push(`"${unit.label}" grama çevrilebilsin diye yoğunluk (g/ml) gerekli`)
  if (unit?.type === 'count' && !unit.defaultGrams && !isNum(item?.unitWeights?.[item.defaultUnit]))
    e.push(`1 ${unit.label} kaç gram, girilmeli`)
  return e
}

/** Teknik (işlem/pişirme yöntemi) kaydını doğrular. */
export function validateTechnique(item) {
  const e = []
  if (!isObj(item)) return ['Teknik bir nesne olmalı']
  if (!ID_RE.test(item.id ?? '')) e.push(`Geçersiz teknik id: ${item.id}`)
  if (!isStr(item.name, 60)) e.push('Teknik adı zorunlu (en fazla 60 karakter)')
  if (!LEGACY_KINDS.includes(item.kind)) e.push(`Geçersiz teknik türü: ${item.kind}`)
  if (!Array.isArray(item.params) || !item.params.every((p) => TECHNIQUE_PARAMS.includes(p)))
    e.push('params yalnızca temp, duration, heat içerebilir')
  if (!optStr(item.description, 300)) e.push('Açıklama en fazla 300 karakter')
  return e
}

/**
 * Bir işlem ya arşivdeki bir tekniğe bağlıdır (techniqueId) ya da serbestçe yazılmıştır (label).
 * Serbest işlemler onay gerektirmez; türü (hazırlık/pişirme) isteğe bağlıdır.
 */
function validateAction(a, where, catalog) {
  const e = []
  if (!isObj(a)) return [`${where}: geçersiz işlem`]
  const hasId = a.techniqueId !== undefined && a.techniqueId !== null
  if (hasId) {
    if (!ID_RE.test(a.techniqueId)) e.push(`${where}: geçersiz teknik referansı (${a.techniqueId})`)
    else if (catalog && !catalog.techniques.has(a.techniqueId)) e.push(`Arşivde olmayan teknik: ${a.techniqueId}`)
  } else if (!isStr(a.label, 80)) e.push(`${where}: işlem adı yazılmalı (en fazla 80 karakter)`)
  if (a.kind !== undefined && a.kind !== null && !(a.kind in TECHNIQUE_KINDS)) e.push(`${where}: geçersiz tür`)
  if (!optNum(a.tempC, -50, 400)) e.push(`${where}: sıcaklık -50–400 °C olmalı`)
  if (!optNum(a.durationMin, 0, 100000)) e.push(`${where}: süre geçersiz`)
  if (a.heat !== undefined && a.heat !== null && !(a.heat in HEAT_LEVELS)) e.push(`${where}: geçersiz ateş seviyesi`)
  if (!optStr(a.note, 200)) e.push(`${where}: not en fazla 200 karakter`)
  return e
}

/**
 * Tarif yapısını ve ağaç bütünlüğünü doğrular.
 * catalog verilirse malzeme/teknik referanslarının var olduğu da kontrol edilir.
 * @param {any} r
 * @param {{ingredients: Set<string>, techniques: Set<string>}} [catalog]
 */
export function validateRecipe(r, catalog) {
  const e = []
  if (!isObj(r)) return ['Tarif bir nesne olmalı']
  if (!ID_RE.test(r.id ?? '')) e.push(`Geçersiz tarif id: ${r.id}`)
  if (!isStr(r.title, 120)) e.push('Tarif adı zorunlu (en fazla 120 karakter)')
  if (!optStr(r.description, 2000)) e.push('Açıklama en fazla 2000 karakter')
  if (!isNum(r.servings) || r.servings < 1 || r.servings > 200) e.push('Porsiyon 1–200 arasında olmalı')
  if (r.category !== undefined && !RECIPE_CATEGORIES.includes(r.category)) e.push(`Geçersiz kategori: ${r.category}`)
  if (r.cuisine !== undefined && !CUISINES.some((c) => c.id === r.cuisine)) e.push(`Geçersiz mutfak: ${r.cuisine}`)
  if (r.region !== undefined && (r.cuisine !== 'turk' || !TURKISH_REGIONS.some((x) => x.id === r.region)))
    e.push(`Geçersiz yöre: ${r.region}`)
  if (r.tags !== undefined && (!Array.isArray(r.tags) || r.tags.length > 20 || !r.tags.every((t) => isStr(t, 40))))
    e.push('Etiketler en fazla 20 adet ve 40 karakter olmalı')
  if (!optNum(r.prepMin, 0, 10000) || !optNum(r.cookMin, 0, 10000)) e.push('Süreler 0–10000 dk olmalı')
  if (!optNum(r.cookedWeightG, 1, 100000)) e.push('Pişmiş ağırlık 1–100000 g olmalı')
  if (r.yield !== undefined && !(isObj(r.yield) && isNum(r.yield.amount) && r.yield.amount > 0 && r.yield.amount < 1e5 && r.yield.unit in UNITS))
    e.push('Verim geçersiz (miktar ve birim gerekli)')
  if (r.category === BASE_CATEGORY && (r.yield === undefined || r.cookedWeightG === undefined))
    e.push('Temel tarifte verim (ör. 1 litre) ve toplam ağırlık (g) gerekli')
  if (r.collection !== undefined && !(typeof r.collection === 'string' && ID_RE.test(r.collection))) e.push('Geçersiz koleksiyon')
  if (r.attribution !== undefined) {
    const a = r.attribution
    if (!isObj(a) || !isStr(a.text, 300)) e.push('Kaynak bilgisi (attribution.text) gerekli, en fazla 300 karakter')
    else {
      if (a.url !== undefined && !(typeof a.url === 'string' && /^https:\/\/[^\s]{3,500}$/.test(a.url))) e.push('Kaynak bağlantısı https:// ile başlamalı')
      if (!optStr(a.license, 60)) e.push('Lisans adı en fazla 60 karakter')
      if (a.kind !== undefined && a.kind !== 'uyarlama' && a.kind !== 'esinlenme') e.push('Atıf türü uyarlama ya da esinlenme olmalı')
    }
  }
  if (r.review !== undefined) {
    const v = r.review
    if (!isObj(v) || !isStr(v.by, 60) || !isStr(v.at, 40) || !optStr(v.note, 300)) e.push('Deneme bilgisi (review) geçersiz')
  }
  if (!Array.isArray(r.ingredients) || r.ingredients.length === 0) e.push('En az bir malzeme gerekli')
  if (!Array.isArray(r.steps)) e.push('steps dizi olmalı')
  if (e.length) return e
  if (r.ingredients.length > 200 || r.steps.length > 200) return ['Tarif çok büyük (en fazla 200 malzeme/adım)']

  const known = new Map() // id -> 'ing' | 'step'
  const used = new Set()
  for (const line of r.ingredients) {
    if (!isObj(line) || !ID_RE.test(line.id ?? '')) { e.push('Geçersiz malzeme satırı'); continue }
    if (known.has(line.id)) e.push(`Tekrarlanan düğüm id: ${line.id}`)
    known.set(line.id, 'ing')
    if (!ID_RE.test(line.ingredientId ?? '')) e.push(`Geçersiz malzeme referansı: ${line.ingredientId}`)
    else if (catalog && !catalog.ingredients.has(line.ingredientId))
      e.push(line.ingredientId.startsWith(BASE_PREFIX) ? `Galeride olmayan temel tarif: ${line.ingredientId.slice(BASE_PREFIX.length)}` : `Arşivde olmayan malzeme: ${line.ingredientId}`)
    else if (line.ingredientId === `${BASE_PREFIX}${r.id}`) e.push('Temel tarif kendini malzeme olarak kullanamaz')
    if (!(line.unit in UNITS)) e.push(`Geçersiz birim: ${line.unit}`)
    if (!(line.amount === null || line.amount === undefined || (isNum(line.amount) && line.amount >= 0 && line.amount < 1e6)))
      e.push(`Geçersiz miktar: ${line.amount}`)
    if (!optStr(line.note, 120)) e.push('Malzeme notu en fazla 120 karakter')
    if (!optNum(line.eatenPct, 0, 100)) e.push('Yenen kısım %0–100 olmalı')
  }
  for (const s of r.steps) {
    if (!isObj(s) || !ID_RE.test(s.id ?? '')) { e.push('Geçersiz adım'); continue }
    if (known.has(s.id)) e.push(`Tekrarlanan düğüm id: ${s.id}`)
    e.push(...validateAction(s, `Adım ${s.id}`, catalog))
    if (!Array.isArray(s.inputs) || s.inputs.length === 0) e.push(`Adım ${s.id} en az bir girdi almalı`)
    else
      for (const inp of s.inputs) {
        if (!known.has(inp)) e.push(`Adım ${s.id}: bilinmeyen veya sonraki bir düğüme referans (${inp})`)
        if (used.has(inp)) e.push(`Düğüm ${inp} birden fazla adımda kullanılmış`)
        used.add(inp)
      }
    if (s.then !== undefined) {
      if (!Array.isArray(s.then) || s.then.length > 5) e.push(`Adım ${s.id}: en fazla 5 ek işlem olabilir`)
      else for (const a of s.then) e.push(...validateAction(a, `Adım ${s.id} ek işlem`, catalog))
    }
    known.set(s.id, 'step')
  }
  return e
}
