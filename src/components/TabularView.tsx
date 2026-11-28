import { useMemo } from 'react'
import { Check, Clock } from 'lucide-react'
import { computeLayout, layoutRows } from '../lib/tree'
import { kindStyles, lineQuantity, stepDetails, techniqueName } from '../lib/describe'
import type { Catalog, Recipe, UnitMode } from '../lib/types'
import { cx } from './ui'

interface Props {
  recipe: Recipe
  catalog: Catalog
  unitMode?: UnitMode
  /** Seçilebilir (henüz kullanılmamış) düğümler — tablo editörü için */
  selected?: Set<string>
  focused?: string | null
  onCellClick?: (nodeId: string, isRoot: boolean) => void
  compact?: boolean
}

/**
 * Tarif ağacını tabular formatta çizer: malzemeler solda, işlemler sağa doğru;
 * birlikte işlenen malzemelerin hücreleri dikeyde birleşir.
 */
export function TabularView({ recipe, catalog, unitMode = 'orijinal', selected, focused, onCellClick, compact }: Props) {
  const layout = useMemo(() => computeLayout(recipe), [recipe])
  const rows = useMemo(() => layoutRows(layout), [layout])
  const lines = useMemo(() => new Map(recipe.ingredients.map((i) => [i.id, i])), [recipe.ingredients])
  const steps = useMemo(() => new Map(recipe.steps.map((s) => [s.id, s])), [recipe.steps])
  const interactive = !!onCellClick

  if (layout.rows === 0) return null

  return (
    <div className="overflow-x-auto rounded-xl">
      <table className="tabular w-full text-sm">
        <tbody>
          {rows.map((cells, r) => (
            <tr key={r}>
              {cells.map((c) => {
                const isSel = selected?.has(c.nodeId)
                const isFocus = focused === c.nodeId
                const common = cx(
                  'align-middle transition-colors',
                  compact ? 'px-2.5 py-1.5' : 'px-3 py-2.5',
                  interactive && 'cursor-pointer',
                  interactive && c.isRoot && !isSel && 'outline-2 -outline-offset-4 outline-dashed outline-brand-300/70 dark:outline-brand-500/40',
                  isSel && 'outline-2 -outline-offset-2 outline-brand-500 !bg-brand-100 dark:!bg-brand-500/25',
                  isFocus && 'outline-2 -outline-offset-2 outline-sky-500',
                  r === 0 && c.col === 0 && 'rounded-tl-xl',
                )
                const onClick = interactive ? () => onCellClick!(c.nodeId, c.isRoot) : undefined

                if (c.kind === 'ingredient') {
                  const line = lines.get(c.nodeId)!
                  const ing = catalog.ingredients.get(line.ingredientId)
                  const qty = lineQuantity(line, catalog, unitMode)
                  return (
                    <td key={c.nodeId} rowSpan={c.rowSpan} colSpan={c.colSpan} onClick={onClick} className={cx(common, 'bg-white dark:bg-stone-900')}>
                      <div className="flex items-baseline gap-2">
                        {interactive && c.isRoot && (
                          <span
                            className={cx(
                              'grid size-4 shrink-0 translate-y-0.5 place-items-center rounded border',
                              isSel ? 'border-brand-600 bg-brand-600 text-white' : 'border-stone-300 dark:border-stone-600',
                            )}
                          >
                            {isSel && <Check size={12} strokeWidth={3} />}
                          </span>
                        )}
                        {qty && <span className="whitespace-nowrap font-semibold tabular-nums text-stone-900 dark:text-white">{qty}</span>}
                        <span className="min-w-20 text-stone-700 dark:text-stone-300">{ing?.name ?? line.ingredientId}</span>
                        {ing?.status === 'pending' && (
                          <span title="Onay bekleyen kişisel malzeme" className="size-1.5 shrink-0 -translate-y-0.5 rounded-full bg-amber-500" />
                        )}
                      </div>
                      {line.note && <div className="mt-0.5 text-xs text-stone-500">{line.note}</div>}
                    </td>
                  )
                }

                const st = steps.get(c.nodeId)!
                const tech = catalog.techniques.get(st.techniqueId)
                const style = kindStyles[tech?.kind ?? 'birlestirme']
                const details = stepDetails(st)
                const isFinal = c.isRoot && layout.cells.filter((x) => x.isRoot).length === 1
                return (
                  <td
                    key={c.nodeId}
                    rowSpan={c.rowSpan}
                    colSpan={c.colSpan}
                    onClick={onClick}
                    className={cx(common, style.cell, isFinal && 'border-l-2 !border-l-brand-400')}
                  >
                    <div className="flex min-w-24 max-w-52 items-start gap-2">
                      {interactive && c.isRoot && (
                        <span
                          className={cx(
                            'mt-0.5 grid size-4 shrink-0 place-items-center rounded border',
                            isSel ? 'border-brand-600 bg-brand-600 text-white' : 'border-stone-300 bg-white/60 dark:border-stone-600 dark:bg-transparent',
                          )}
                        >
                          {isSel && <Check size={12} strokeWidth={3} />}
                        </span>
                      )}
                      <div>
                        <div className="flex items-center gap-1.5 font-semibold text-stone-900 dark:text-white">
                          {techniqueName(catalog, st.techniqueId)}
                          {tech?.status === 'pending' && (
                            <span title="Onay bekleyen kişisel teknik" className="size-1.5 rounded-full bg-amber-500" />
                          )}
                        </div>
                        {details.length > 0 && (
                          <div className="mt-0.5 text-xs font-medium text-stone-600 dark:text-stone-400">
                            <Clock size={11} className="mr-1 inline -translate-y-px opacity-60" />
                            {details.join(' · ')}
                          </div>
                        )}
                        {st.note && <div className="mt-0.5 text-xs italic text-stone-500 dark:text-stone-400">{st.note}</div>}
                      </div>
                    </div>
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function KindLegend() {
  const items: [string, string][] = [
    ['hazirlik', 'Hazırlık'],
    ['birlestirme', 'Birleştirme'],
    ['pisirme', 'Pişirme'],
    ['bekletme', 'Bekletme'],
  ]
  return (
    <div className="flex flex-wrap gap-3 text-xs text-stone-500 print:hidden">
      {items.map(([k, l]) => (
        <span key={k} className="inline-flex items-center gap-1.5">
          <span className={cx('size-2.5 rounded-full', kindStyles[k].dot)} />
          {l}
        </span>
      ))}
      <span className="inline-flex items-center gap-1.5">
        <span className="size-2 rounded-full bg-amber-500" />
        Onay bekliyor
      </span>
    </div>
  )
}
