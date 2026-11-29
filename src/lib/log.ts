import { NUTRIENTS } from '../../shared/schema.js'
import { computeNutrition, scaleRecipe, type NutrientKey, type NutrientValues } from './calc'
import { toGrams } from './units'
import type { Catalog, Ingredient, Recipe } from './types'

/**
 * Günlük besin takibi. Her kayıt eklendiği andaki besin değerlerini saklar ("donmuş"),
 * böylece tarif ya da arşiv sonradan değişse de geçmiş günlerin toplamları değişmez.
 * Gist'te ay ay ayrı dosyalarda tutulur: log-2026-11.json
 */

export type MealKey = 'kahvalti' | 'ogle' | 'aksam' | 'ara'

export const MEALS: { key: MealKey; label: string; emoji: string }[] = [
  { key: 'kahvalti', label: 'Kahvaltı', emoji: '🍳' },
  { key: 'ogle', label: 'Öğle', emoji: '🥗' },
  { key: 'aksam', label: 'Akşam', emoji: '🍲' },
  { key: 'ara', label: 'Ara öğün', emoji: '🍎' },
]

export interface LogEntry {
  id: string
  /** Yerel tarih: YYYY-MM-DD */
  date: string
  meal: MealKey
  createdAt: string
  kind: 'recipe' | 'ingredient'
  /** Görünen ad (tarif ya da malzeme adı) */
  title: string
  recipeId?: string
  /** Tarifte yenen porsiyon sayısı */
  portions?: number
  ingredientId?: string
  amount?: number
  unit?: string
  /** Eklendiği andaki besin değerleri (bu kaydın tamamı için) */
  nutrition: Partial<NutrientValues>
  /** Tarif kaydında besin hesabının kapsaması (0–1) */
  coverage?: number
}

export type Goals = Partial<Record<NutrientKey, number>>

/** Varsayılan hedefler: yetişkin için günlük referans alım değerleri */
export const DEFAULT_GOALS: Goals = { kcal: 2000, protein: 50, carb: 260, fat: 70, fiber: 25, sugar: 90, satFat: 20, sodium: 2400 }

export interface LogFile {
  version: 1
  entries: LogEntry[]
  /** Silinen kayıtlar: id → silinme zamanı */
  deleted: Record<string, string>
}

const pad = (n: number) => String(n).padStart(2, '0')

/** Cihazın saat dilimine göre bugünün tarihi */
export function localDate(d = new Date()): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export function addDays(date: string, n: number): string {
  const [y, m, d] = date.split('-').map(Number)
  return localDate(new Date(y, m - 1, d + n))
}

export const monthOf = (date: string) => date.slice(0, 7)
export const logFileName = (month: string) => `log-${month}.json`
export const LOG_FILE_RE = /^log-(\d{4}-\d{2})\.json$/

/** Saate göre varsayılan öğün */
export function defaultMeal(d = new Date()): MealKey {
  const h = d.getHours()
  if (h < 11) return 'kahvalti'
  if (h < 16) return 'ogle'
  if (h < 22) return 'aksam'
  return 'ara'
}

export function formatDay(date: string, today = localDate()): string {
  if (date === today) return 'Bugün'
  if (date === addDays(today, -1)) return 'Dün'
  const [y, m, d] = date.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('tr-TR', { weekday: 'long', day: 'numeric', month: 'long' })
}

const round = (v: number) => Math.round(v * 10) / 10

function roundAll(v: Partial<NutrientValues>): Partial<NutrientValues> {
  return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, round(x as number)]))
}

/** Bir tariften yenen porsiyonların besin değerleri */
export function recipeEntryNutrition(recipe: Recipe, catalog: Catalog, portions: number) {
  const n = computeNutrition(scaleRecipe(recipe, recipe.servings), catalog)
  const nutrition = Object.fromEntries(Object.entries(n.perServing).map(([k, v]) => [k, v * portions])) as NutrientValues
  return { nutrition: roundAll(nutrition), coverage: Math.round(n.coverage * 100) / 100 }
}

/** Tek bir malzemenin (ör. 1 adet elma) besin değerleri; grama çevrilemiyorsa ya da değeri yoksa null */
export function ingredientEntryNutrition(ing: Ingredient | undefined, amount: number, unit: string) {
  if (!ing?.nutrition) return null
  const g = toGrams(amount, unit, ing)
  if (g === null) return null
  const nutrition: Partial<NutrientValues> = {}
  for (const k of Object.keys(NUTRIENTS) as NutrientKey[]) {
    const v = ing.nutrition[k]
    if (v !== undefined) nutrition[k] = (v * g) / 100
  }
  return { nutrition: roundAll(nutrition), grams: g }
}

/** Kayıtların toplamı */
export function sumEntries(entries: LogEntry[]): NutrientValues {
  const total = Object.fromEntries(Object.keys(NUTRIENTS).map((k) => [k, 0])) as NutrientValues
  for (const e of entries) for (const [k, v] of Object.entries(e.nutrition)) total[k as NutrientKey] += v ?? 0
  return total
}

/**
 * Yerel ve Gist'teki günlükleri birleştirir: kayıtlar id ile birleşir (kayıtlar değişmez, sadece eklenir/silinir),
 * herhangi bir tarafta silinmiş olan kayıt silinir. Dosyası değişen aylar yeniden yazılmalıdır.
 */
export function mergeLogs(
  local: Record<string, LogEntry>,
  localDeleted: Record<string, string>,
  remote: Record<string, LogFile>,
): { logs: Record<string, LogEntry>; deleted: Record<string, string>; changedMonths: string[] } {
  const deleted: Record<string, string> = { ...localDeleted }
  const all: Record<string, LogEntry> = { ...local }
  for (const f of Object.values(remote)) {
    Object.assign(deleted, f.deleted ?? {})
    for (const e of f.entries ?? []) if (e && typeof e.id === 'string' && !all[e.id]) all[e.id] = e
  }
  const logs: Record<string, LogEntry> = {}
  for (const [id, e] of Object.entries(all)) if (!deleted[id]) logs[id] = e

  // Hangi ayların dosyası güncel değil?
  const months = new Set([...Object.values(logs).map((e) => monthOf(e.date)), ...Object.keys(remote)])
  const changedMonths: string[] = []
  for (const m of months) {
    const want = buildLogFile(m, logs, deleted)
    const have = remote[m]
    const same =
      have &&
      JSON.stringify((have.entries ?? []).map((e) => e.id).sort()) === JSON.stringify(want.entries.map((e) => e.id).sort()) &&
      JSON.stringify(Object.keys(have.deleted ?? {}).sort()) === JSON.stringify(Object.keys(want.deleted).sort())
    if (!same) changedMonths.push(m)
  }
  return { logs, deleted, changedMonths }
}

/** Bir ayın Gist dosyası: o ayın kayıtları ve o aya ait silinmiş kayıt id'leri (ay, id'deki tarihten anlaşılır). */
export function buildLogFile(month: string, logs: Record<string, LogEntry>, deleted: Record<string, string>): LogFile {
  const entries = Object.values(logs)
    .filter((e) => monthOf(e.date) === month)
    .sort((a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt))
  const del = Object.fromEntries(Object.entries(deleted).filter(([id]) => idMonth(id) === month))
  return { version: 1, entries, deleted: del }
}

/** Kayıt id'si tarih içerir: l20261129-xxxx → 2026-11 */
export function newLogId(date: string): string {
  return `l${date.replace(/-/g, '')}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`
}
export function idMonth(id: string): string | null {
  const m = id.match(/^l(\d{4})(\d{2})\d{2}-/)
  return m ? `${m[1]}-${m[2]}` : null
}
