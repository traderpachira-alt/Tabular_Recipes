import type { Recipe, RecipeStep } from './types'

/**
 * Tarif bir ağaçtır: yapraklar malzeme satırları, iç düğümler adımlardır.
 * Bir düğüm en fazla bir adıma girdi olabilir. Henüz hiçbir adıma girmemiş düğümler "kök"tür;
 * bitmiş bir tarifte tek kök kalır (son adım).
 */

export function consumedSet(recipe: Recipe): Set<string> {
  const s = new Set<string>()
  for (const st of recipe.steps) for (const i of st.inputs) s.add(i)
  return s
}

/** Henüz kullanılmamış düğümler: önce açıkta kalan adımlar, sonra kullanılmamış malzemeler. */
export function getRoots(recipe: Recipe): string[] {
  const used = consumedSet(recipe)
  return [
    ...recipe.steps.filter((s) => !used.has(s.id)).map((s) => s.id),
    ...recipe.ingredients.filter((i) => !used.has(i.id)).map((i) => i.id),
  ]
}

export function isComplete(recipe: Recipe): boolean {
  const roots = getRoots(recipe)
  return roots.length === 1 && recipe.steps.some((s) => s.id === roots[0])
}

export interface Cell {
  nodeId: string
  kind: 'ingredient' | 'step'
  row: number
  col: number
  rowSpan: number
  colSpan: number
  isRoot: boolean
}

export interface Layout {
  rows: number
  cols: number
  cells: Cell[]
  /** satır sırasına göre malzeme satırı id'leri */
  leafOrder: string[]
}

/**
 * Tabular (Cooking for Engineers tarzı) yerleşim:
 * - malzemeler 0. sütunda, adım sütunu = 1 + girdilerinin en büyük sütunu
 * - her düğüm, üst adımının sütununa kadar yatayda uzar; alt ağacındaki malzeme sayısı kadar dikeyde uzar
 * - satırlar ağacın derinlik öncelikli gezilmesiyle sıralanır, böylece her adımın malzemeleri bitişik olur
 */
export function computeLayout(recipe: Recipe): Layout {
  const steps = new Map(recipe.steps.map((s) => [s.id, s]))
  const parent = new Map<string, string>()
  for (const s of recipe.steps) for (const i of s.inputs) parent.set(i, s.id)

  const colOf = new Map<string, number>()
  const col = (id: string): number => {
    const cached = colOf.get(id)
    if (cached !== undefined) return cached
    const st = steps.get(id)
    const c = st ? 1 + Math.max(...st.inputs.map(col)) : 0
    colOf.set(id, c)
    return c
  }

  const roots = getRoots(recipe)
  const maxCol = roots.length ? Math.max(...roots.map(col)) : 0
  const cells: Cell[] = []
  const leafOrder: string[] = []

  const visit = (id: string): { start: number; count: number } => {
    const st = steps.get(id)
    let start = leafOrder.length
    let count = 0
    if (st) {
      st.inputs.forEach((inp, idx) => {
        const r = visit(inp)
        if (idx === 0) start = r.start
        count += r.count
      })
    } else {
      leafOrder.push(id)
      count = 1
    }
    const c = col(id)
    const p = parent.get(id)
    const isRoot = p === undefined
    cells.push({
      nodeId: id,
      kind: st ? 'step' : 'ingredient',
      row: start,
      col: c,
      rowSpan: count,
      colSpan: isRoot ? maxCol - c + 1 : col(p) - c,
      isRoot,
    })
    return { start, count }
  }
  for (const r of roots) visit(r)

  return { rows: leafOrder.length, cols: maxCol + 1, cells, leafOrder }
}

/** Tablonun HTML'e dökülebilmesi için satır satır hücreler (sütun sırasına göre). */
export function layoutRows(layout: Layout): Cell[][] {
  const rows: Cell[][] = Array.from({ length: layout.rows }, () => [])
  for (const c of layout.cells) rows[c.row].push(c)
  for (const r of rows) r.sort((a, b) => a.col - b.col)
  return rows
}

let counter = 0
export function newId(prefix: string, existing: Iterable<string>): string {
  const taken = new Set(existing)
  let id: string
  do {
    counter++
    id = `${prefix}${Date.now().toString(36)}${counter.toString(36)}`
  } while (taken.has(id))
  return id
}

export function allNodeIds(recipe: Recipe): string[] {
  return [...recipe.ingredients.map((i) => i.id), ...recipe.steps.map((s) => s.id)]
}

/** Seçili kök düğümleri birleştiren yeni bir adım ekler. Girdiler tablo satır sırasına göre dizilir. */
export function addStep(recipe: Recipe, step: Omit<RecipeStep, 'id'>): Recipe {
  const roots = new Set(getRoots(recipe))
  if (step.inputs.length === 0) throw new Error('Adım en az bir girdi almalı')
  for (const i of step.inputs) if (!roots.has(i)) throw new Error('Sadece henüz kullanılmamış düğümler birleştirilebilir')
  const order = getRoots(recipe)
  const inputs = [...step.inputs].sort((a, b) => order.indexOf(a) - order.indexOf(b))
  const id = newId('s', allNodeIds(recipe))
  return { ...recipe, steps: [...recipe.steps, { ...step, id, inputs }] }
}

/** Adımları dizide hedef adımdan hemen önceye ekler (yoksa sona). */
function insertBeforeIndex(steps: RecipeStep[], step: RecipeStep, beforeId: string | undefined): RecipeStep[] {
  const idx = beforeId ? steps.findIndex((s) => s.id === beforeId) : -1
  return idx < 0 ? [...steps, step] : [...steps.slice(0, idx), step, ...steps.slice(idx)]
}

/**
 * Bir düğümün (malzeme veya adım) SONRASINA yeni adım ekler:
 * düğüm yeni adımın girdisi olur, yeni adım da düğümün eski üst adımına girer.
 * ör. Karıştır → [Buzdolabında beklet] → Fırında pişir
 */
export function insertStepAfter(recipe: Recipe, nodeId: string, step: Omit<RecipeStep, 'id' | 'inputs'>): Recipe {
  const id = newId('s', allNodeIds(recipe))
  const parent = recipe.steps.find((s) => s.inputs.includes(nodeId))
  const steps = recipe.steps.map((s) => (s === parent ? { ...s, inputs: s.inputs.map((i) => (i === nodeId ? id : i)) } : s))
  return { ...recipe, steps: insertBeforeIndex(steps, { ...step, id, inputs: [nodeId] }, parent?.id) }
}

/**
 * Bir adımın ÖNCESİNE yeni adım ekler: adımın seçilen girdileri önce yeni adımda işlenir,
 * sonucu adımın girdisi olur. Tüm girdiler seçilirse adımın hemen öncesine bir işlem eklenmiş olur.
 */
export function insertStepBefore(recipe: Recipe, stepId: string, inputIds: string[], step: Omit<RecipeStep, 'id' | 'inputs'>): Recipe {
  const target = recipe.steps.find((s) => s.id === stepId)
  if (!target) throw new Error('Adım bulunamadı')
  const chosen = target.inputs.filter((i) => inputIds.includes(i))
  if (chosen.length === 0) throw new Error('En az bir girdi seçilmeli')
  const id = newId('s', allNodeIds(recipe))
  const firstIdx = target.inputs.indexOf(chosen[0])
  const remaining = target.inputs.filter((i) => !chosen.includes(i))
  const newInputs = [...remaining.slice(0, firstIdx), id, ...remaining.slice(firstIdx)]
  const steps = recipe.steps.map((s) => (s.id === stepId ? { ...s, inputs: newInputs } : s))
  return { ...recipe, steps: insertBeforeIndex(steps, { ...step, id, inputs: chosen }, stepId) }
}

export function updateStep(recipe: Recipe, id: string, patch: Partial<Omit<RecipeStep, 'id' | 'inputs'>>): Recipe {
  return {
    ...recipe,
    steps: recipe.steps.map((s) => {
      if (s.id !== id) return s
      const merged = { ...s, ...patch }
      // undefined verilen alanları tamamen kaldır (ör. kaldırılan ek işlemler)
      for (const k of Object.keys(patch) as (keyof typeof patch)[]) if (patch[k] === undefined) delete merged[k]
      return merged
    }),
  }
}

/** Adımı siler; girdileri, adımın yerine üst adıma (varsa) aktarılır. Ağaç bütünlüğü korunur. */
export function removeStep(recipe: Recipe, id: string): Recipe {
  const target = recipe.steps.find((s) => s.id === id)
  if (!target) return recipe
  const steps = recipe.steps
    .filter((s) => s.id !== id)
    .map((s) => (s.inputs.includes(id) ? { ...s, inputs: s.inputs.flatMap((i) => (i === id ? target.inputs : [i])) } : s))
  return { ...recipe, steps: reorderSteps(steps) }
}

/** Malzeme satırını siler; onu kullanan adım boşalırsa o adım da silinir. */
export function removeIngredient(recipe: Recipe, id: string): Recipe {
  let r: Recipe = {
    ...recipe,
    ingredients: recipe.ingredients.filter((i) => i.id !== id),
    steps: recipe.steps.map((s) => ({ ...s, inputs: s.inputs.filter((i) => i !== id) })),
  }
  let empty = r.steps.find((s) => s.inputs.length === 0)
  while (empty) {
    const emptyId = empty.id
    r = {
      ...r,
      steps: r.steps.filter((s) => s.id !== emptyId).map((s) => ({ ...s, inputs: s.inputs.filter((i) => i !== emptyId) })),
    }
    empty = r.steps.find((s) => s.inputs.length === 0)
  }
  return r
}

/** Adımları, her adım girdilerinden sonra gelecek şekilde (topolojik) sıralar. */
function reorderSteps(steps: RecipeStep[]): RecipeStep[] {
  const byId = new Map(steps.map((s) => [s.id, s]))
  const out: RecipeStep[] = []
  const seen = new Set<string>()
  const visit = (s: RecipeStep) => {
    if (seen.has(s.id)) return
    seen.add(s.id)
    for (const i of s.inputs) {
      const child = byId.get(i)
      if (child) visit(child)
    }
    out.push(s)
  }
  steps.forEach(visit)
  return out
}

/** Bir düğümün alt ağacındaki malzeme satırları. */
export function leavesOf(recipe: Recipe, id: string): string[] {
  const st = recipe.steps.find((s) => s.id === id)
  if (!st) return [id]
  return st.inputs.flatMap((i) => leavesOf(recipe, i))
}
