import type { Recipe, RecipeStep } from './types'

/**
 * Pişirme modu mantığı. Tarif ağacı sayesinde bir adımın ne zaman yapılabileceği bilinir:
 * girdisi olan tüm önceki adımlar bittiyse adım "yapılabilir"dir. Böylece paralel işler
 * (ör. hamur dinlenirken sos hazırlamak) önerilebilir.
 */

export interface CookTimer {
  id: string
  stepId: string
  label: string
  endsAt: number
  durationMin: number
  /** süre dolduğu bildirildi mi */
  notified?: boolean
}

export interface CookSession {
  recipeId: string
  recipeUpdatedAt: string
  servings: number
  phase: 'hazirlik' | 'adimlar' | 'bitti'
  checked: string[]
  done: string[]
  current: string | null
  timers: CookTimer[]
  startedAt: number
  finishedAt?: number
}

export function newSession(recipe: Recipe, servings = recipe.servings): CookSession {
  return {
    recipeId: recipe.id,
    recipeUpdatedAt: recipe.updatedAt,
    servings,
    phase: 'hazirlik',
    checked: [],
    done: [],
    current: null,
    timers: [],
    startedAt: Date.now(),
  }
}

/** Girdisindeki tüm adımlar tamamlanmış, kendisi tamamlanmamış adımlar (tarif sırasıyla). */
export function availableSteps(recipe: Recipe, done: Iterable<string>): RecipeStep[] {
  const d = new Set(done)
  const stepIds = new Set(recipe.steps.map((s) => s.id))
  return recipe.steps.filter((s) => !d.has(s.id) && s.inputs.every((i) => !stepIds.has(i) || d.has(i)))
}

/** Sıradaki adım: tercih edilen (hâlâ yapılabilirse) yoksa sıradaki ilk yapılabilir adım. */
export function nextStep(recipe: Recipe, done: Iterable<string>, preferred?: string | null): string | null {
  const avail = availableSteps(recipe, done)
  if (preferred && avail.some((s) => s.id === preferred)) return preferred
  return avail[0]?.id ?? null
}

/** Adımın doğrudan girdileri: malzeme satırları ve önceki adımlardan gelen ara ürünler. */
export function stepInputs(recipe: Recipe, step: RecipeStep) {
  return {
    ingredients: recipe.ingredients.filter((l) => step.inputs.includes(l.id)),
    intermediates: recipe.steps.filter((s) => step.inputs.includes(s.id)),
  }
}

export function formatClock(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000))
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  const mm = String(m).padStart(h ? 2 : 1, '0')
  const ss = String(s).padStart(2, '0')
  return h ? `${h}:${mm}:${ss}` : `${mm}:${ss}`
}

const KEY = (id: string) => `tabular-recipes:cook:${id}`

export function loadSession(recipe: Recipe): CookSession | null {
  try {
    const raw = localStorage.getItem(KEY(recipe.id))
    if (!raw) return null
    const s = JSON.parse(raw) as CookSession
    // Tarif değiştiyse eski ilerleme geçersiz olabilir
    if (s.recipeUpdatedAt !== recipe.updatedAt || !Array.isArray(s.done)) return null
    return s
  } catch {
    return null
  }
}

export function saveSession(s: CookSession) {
  try {
    localStorage.setItem(KEY(s.recipeId), JSON.stringify(s))
  } catch {
    /* özel modda depolama kapalı olabilir */
  }
}

export function clearSession(recipeId: string) {
  try {
    localStorage.removeItem(KEY(recipeId))
  } catch {
    /* yok say */
  }
}
