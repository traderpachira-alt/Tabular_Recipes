import { CUISINES, HEAT_LEVELS, TECHNIQUE_KINDS, TURKISH_REGIONS, kindGroup } from '../../shared/schema.js'

/** "🇹🇷 Türk · Ege" gibi mutfak etiketi; mutfak yoksa null */
export function cuisineLabel(r: { cuisine?: string; region?: string }, withRegion = true): string | null {
  const c = CUISINES.find((x) => x.id === r.cuisine)
  if (!c) return null
  const region = withRegion ? TURKISH_REGIONS.find((x) => x.id === r.region)?.label : undefined
  return `${c.flag} ${c.label}${region ? ` · ${region}` : ''}`
}
import { displayQuantity, formatQuantity } from './units'
import type { Catalog, Recipe, RecipeIngredient, RecipeStep, StepAction, UnitMode } from './types'

export { HEAT_LEVELS, TECHNIQUE_KINDS }

export function formatDuration(min: number): string {
  if (min < 60) return `${min} dk`
  const h = Math.floor(min / 60)
  const m = min % 60
  return m ? `${h} sa ${m} dk` : `${h} sa`
}

/** Adımın hücredeki tüm işlemleri: ana işlem + ardından yapılanlar */
export function stepActions(step: RecipeStep): StepAction[] {
  return [step, ...(step.then ?? [])]
}

export function stepDetails(step: StepAction): string[] {
  const d: string[] = []
  if (step.tempC !== undefined && step.tempC !== null) d.push(`${step.tempC} °C`)
  if (step.heat) d.push(HEAT_LEVELS[step.heat])
  if (step.durationMin) d.push(formatDuration(step.durationMin))
  return d
}

export function techniqueName(catalog: Catalog, id: string) {
  return catalog.techniques.get(id)?.name ?? id
}

export function ingredientName(catalog: Catalog, id: string) {
  return catalog.ingredients.get(id)?.name ?? id
}

export function lineQuantity(line: RecipeIngredient, catalog: Catalog, mode: UnitMode): string {
  const q = displayQuantity(line.amount, line.unit, mode, catalog.ingredients.get(line.ingredientId))
  return formatQuantity(q.amount, q.unit)
}

/** Düğümün kısa metin özeti: "2 yk Tereyağı" veya "Kavur (Tereyağı, Soğan)" */
export function nodeSummary(recipe: Recipe, id: string, catalog: Catalog, mode: UnitMode = 'orijinal'): string {
  const line = recipe.ingredients.find((i) => i.id === id)
  if (line) {
    const q = lineQuantity(line, catalog, mode)
    return `${q ? q + ' ' : ''}${ingredientName(catalog, line.ingredientId)}`
  }
  const st = recipe.steps.find((s) => s.id === id)
  if (!st) return id
  const leaves = (sid: string): string[] => {
    const s = recipe.steps.find((x) => x.id === sid)
    if (!s) {
      const l = recipe.ingredients.find((i) => i.id === sid)
      return l ? [ingredientName(catalog, l.ingredientId)] : []
    }
    return s.inputs.flatMap(leaves)
  }
  const names = leaves(id)
  const shown = names.slice(0, 3).join(', ') + (names.length > 3 ? ` +${names.length - 3}` : '')
  const names2 = stepActions(st).map((a) => actionName(catalog, a)).join(' → ')
  return `${names2} (${shown})`
}

const HAZIRLIK = { cell: 'bg-emerald-50/80 dark:bg-emerald-500/10', dot: 'bg-emerald-500', badge: 'green' as const }
const PISIRME = { cell: 'bg-orange-50/90 dark:bg-orange-500/10', dot: 'bg-orange-500', badge: 'brand' as const }

/** İki görünüm grubu: pişirme (ısıl işlem) ve hazırlık (geri kalan her şey). Eski türler hazırlığa eşlenir. */
export const kindStyles: Record<string, { cell: string; dot: string; badge: 'green' | 'brand' }> = {
  hazirlik: HAZIRLIK,
  birlestirme: HAZIRLIK,
  bekletme: HAZIRLIK,
  pisirme: PISIRME,
}

/** İşlemin görünen adı: arşivdeki teknik adı ya da serbest yazılmış metin */
export function actionName(catalog: Catalog, a: StepAction): string {
  if (a.techniqueId) return techniqueName(catalog, a.techniqueId)
  return a.label?.trim() || 'İşlem'
}

/** İşlemin türü (hazırlık/pişirme): serbest işlemde seçilen tür, arşivdekinde tekniğin türü */
export function actionKind(catalog: Catalog, a: StepAction): 'hazirlik' | 'pisirme' {
  if (a.kind) return kindGroup(a.kind)
  return kindGroup(a.techniqueId ? catalog.techniques.get(a.techniqueId)?.kind : undefined)
}

/** Atıf satırının başlığı: tarif kaynaktan uyarlandı mı, yoksa sadece esinlenildi mi */
export function attributionLabel(a: { kind?: string }): string {
  return a.kind === 'esinlenme' ? 'Esinlenilen kaynak' : 'Uyarlandığı kaynak'
}

/** "29 Kasım 2026" */
export function formatDate(iso: string): string {
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' })
}
