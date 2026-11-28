import { UNITS } from '../../shared/schema.js'
import type { Ingredient, UnitMode } from './types'

export { UNITS }

export const UNIT_GROUPS: { label: string; units: string[] }[] = [
  { label: 'Mutfak ölçüleri', units: ['su-bardagi', 'cay-bardagi', 'yemek-kasigi', 'tatli-kasigi', 'cay-kasigi', 'cup'] },
  { label: 'Ağırlık', units: ['g', 'kg'] },
  { label: 'Hacim', units: ['ml', 'l'] },
  { label: 'Adet', units: ['adet', 'dis', 'dilim', 'demet', 'paket', 'tutam'] },
  { label: 'Diğer', units: ['goz-karari'] },
]

export function unitLabel(unit: string, short = false): string {
  const u = UNITS[unit]
  if (!u) return unit
  return short && u.short ? u.short : u.label
}

/** Miktarı grama çevirir; mümkün değilse null. */
export function toGrams(amount: number, unit: string, ing?: Ingredient): number | null {
  const u = UNITS[unit]
  if (!u) return null
  if (u.type === 'mass') return amount * (u.factor ?? 1)
  if (u.type === 'volume') return ing?.density ? amount * (u.factor ?? 1) * ing.density : null
  if (u.type === 'count') {
    const w = ing?.unitWeights?.[unit] ?? u.defaultGrams
    return w ? amount * w : null
  }
  return null
}

/** İki birim arasında dönüşüm. Gerekirse malzemenin yoğunluğu / adet ağırlığı üzerinden gider. */
export function convertUnit(amount: number, from: string, to: string, ing?: Ingredient): number | null {
  if (from === to) return amount
  const a = UNITS[from]
  const b = UNITS[to]
  if (!a || !b) return null
  if (a.type === b.type && (a.type === 'mass' || a.type === 'volume')) return (amount * (a.factor ?? 1)) / (b.factor ?? 1)
  const grams = toGrams(amount, from, ing)
  if (grams === null) return null
  if (b.type === 'mass') return grams / (b.factor ?? 1)
  if (b.type === 'volume') return ing?.density ? grams / ing.density / (b.factor ?? 1) : null
  if (b.type === 'count') {
    const w = ing?.unitWeights?.[to] ?? b.defaultGrams
    return w ? grams / w : null
  }
  return null
}

/** Görüntüleme moduna göre miktar ve birim. */
export function displayQuantity(
  amount: number | null,
  unit: string,
  mode: UnitMode,
  ing?: Ingredient,
): { amount: number | null; unit: string } {
  if (amount === null || mode === 'orijinal') return { amount, unit }
  const u = UNITS[unit]
  if (!u || u.type === 'free') return { amount, unit }
  if (mode === 'metrik' && u.type === 'count') return { amount, unit }
  if (mode === 'metrik' && u.type === 'volume') {
    const ml = convertUnit(amount, unit, 'ml')!
    return ml >= 1000 ? { amount: ml / 1000, unit: 'l' } : { amount: ml, unit: 'ml' }
  }
  const g = toGrams(amount, unit, ing)
  if (g === null) {
    if (u.type === 'volume') return displayQuantity(amount, unit, 'metrik', ing)
    return { amount, unit }
  }
  return g >= 1000 ? { amount: g / 1000, unit: 'kg' } : { amount: g, unit: 'g' }
}

const FRACTIONS: [number, string][] = [
  [0.25, '¼'],
  [1 / 3, '⅓'],
  [0.5, '½'],
  [2 / 3, '⅔'],
  [0.75, '¾'],
]

/** Türkçe sayı biçimi; mutfak ölçülerinde kesirli gösterim (1½ su bardağı). */
export function formatAmount(amount: number | null, unit: string): string {
  if (amount === null || amount === undefined) return ''
  const u = UNITS[unit]
  if (u?.fraction) {
    const whole = Math.floor(amount + 1e-9)
    const frac = amount - whole
    if (frac < 0.05) return String(whole)
    if (frac > 0.95) return String(whole + 1)
    for (const [v, s] of FRACTIONS) if (Math.abs(frac - v) < 0.04) return whole ? `${whole}${s}` : s
  }
  let rounded: number
  if (amount >= 100 && (unit === 'g' || unit === 'ml')) rounded = Math.round(amount / 5) * 5
  else if (amount >= 10) rounded = Math.round(amount)
  else if (amount >= 1) rounded = Math.round(amount * 10) / 10
  else rounded = Math.round(amount * 100) / 100
  return rounded.toLocaleString('tr-TR', { maximumFractionDigits: 2 })
}

export function formatQuantity(amount: number | null, unit: string): string {
  if (unit === 'goz-karari') return amount ? `${formatAmount(amount, 'adet')} ${unitLabel(unit)}` : 'göz kararı'
  const a = formatAmount(amount, unit)
  return a ? `${a} ${unitLabel(unit, true)}` : ''
}
