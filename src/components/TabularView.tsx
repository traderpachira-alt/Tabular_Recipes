import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { ArrowDown, Check, ChevronsRight, Clock, Layers } from 'lucide-react'
import { computeLayout, layoutRows } from '../lib/tree'
import { actionKind, actionName, kindStyles, lineQuantity, stepActions, stepDetails } from '../lib/describe'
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
  /** Soluk gösterilecek düğümler (pişirme modunda tamamlananlar) */
  dimmed?: Set<string>
}

/**
 * Tarif ağacını tabular formatta çizer: malzemeler solda, işlemler sağa doğru;
 * birlikte işlenen malzemelerin hücreleri dikeyde birleşir.
 */
export function TabularView({ recipe, catalog, unitMode = 'orijinal', selected, focused, onCellClick, compact, dimmed }: Props) {
  const layout = useMemo(() => computeLayout(recipe), [recipe])
  const rows = useMemo(() => layoutRows(layout), [layout])
  const lines = useMemo(() => new Map(recipe.ingredients.map((i) => [i.id, i])), [recipe.ingredients])
  const steps = useMemo(() => new Map(recipe.steps.map((s) => [s.id, s])), [recipe.steps])
  const interactive = !!onCellClick

  if (layout.rows === 0) return null

  return (
    <ScrollArea>
      <table className={cx('tabular w-full', compact ? 'text-xs sm:text-sm' : 'text-[13px] sm:text-sm')}>
        <tbody>
          {rows.map((cells, r) => (
            <tr key={r}>
              {cells.map((c) => {
                const isSel = selected?.has(c.nodeId)
                const isFocus = focused === c.nodeId
                const common = cx(
                  'align-middle transition-colors',
                  compact ? 'px-2 py-1.5 sm:px-2.5' : 'px-2 py-2 sm:px-3 sm:py-2.5',
                  interactive && 'cursor-pointer',
                  interactive && c.isRoot && !isSel && 'outline-2 -outline-offset-4 outline-dashed outline-brand-300/70 dark:outline-brand-500/40',
                  isSel && 'outline-2 -outline-offset-2 outline-brand-500 !bg-brand-100 dark:!bg-brand-500/25',
                  isFocus && 'outline-2 -outline-offset-2 outline-sky-500',
                  dimmed?.has(c.nodeId) && 'opacity-35 saturate-50',
                  r === 0 && c.col === 0 && 'rounded-tl-xl',
                )
                const onClick = interactive ? () => onCellClick!(c.nodeId, c.isRoot) : undefined

                if (c.kind === 'ingredient') {
                  const line = lines.get(c.nodeId)!
                  const ing = catalog.ingredients.get(line.ingredientId)
                  const qty = lineQuantity(line, catalog, unitMode)
                  return (
                    <td key={c.nodeId} rowSpan={c.rowSpan} colSpan={c.colSpan} onClick={onClick} className={cx(common, 'bg-white dark:bg-stone-900')}>
                      <div className="flex items-baseline gap-1.5 sm:gap-2">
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
                        {ing?.baseRecipeId ? (
                          // Temel tarif: kendi tablosuna bağlantı (düzenleyicide sadece işaret)
                          interactive ? (
                            <span className="inline-flex min-w-20 items-center gap-1 font-medium text-violet-700 dark:text-violet-300"><Layers size={13} className="shrink-0" />{ing.name}</span>
                          ) : (
                            <a href={`#/tarif/${ing.baseRecipeId}`} title="Temel tarif: tablosunu aç" className="inline-flex min-w-20 items-center gap-1 font-medium text-violet-700 underline decoration-violet-300 underline-offset-2 hover:decoration-violet-600 dark:text-violet-300">
                              <Layers size={13} className="shrink-0" />{ing.name}
                            </a>
                          )
                        ) : (
                          <span className="min-w-20 text-stone-700 dark:text-stone-300">{ing?.name ?? line.ingredientId}</span>
                        )}
                        {ing?.status === 'pending' && (
                          <span title="Onay bekleyen kişisel malzeme" className="size-1.5 shrink-0 -translate-y-0.5 rounded-full bg-amber-500" />
                        )}
                      </div>
                      {(line.note || line.eatenPct !== undefined) && (
                        <div className="mt-0.5 text-xs text-stone-500">
                          {[line.note, line.eatenPct !== undefined ? `%${line.eatenPct}'i yemeğe geçer` : null].filter(Boolean).join(' · ')}
                        </div>
                      )}
                    </td>
                  )
                }

                const st = steps.get(c.nodeId)!
                const actions = stepActions(st)
                // Hücrede herhangi bir pişirme işlemi varsa hücre pişirme rengindedir (ör. Şekil ver → Fırında pişir)
                const style = kindStyles[actions.some((a) => actionKind(catalog, a) === 'pisirme') ? 'pisirme' : 'hazirlik']
                const isFinal = c.isRoot && layout.cells.filter((x) => x.isRoot).length === 1
                return (
                  <td
                    key={c.nodeId}
                    rowSpan={c.rowSpan}
                    colSpan={c.colSpan}
                    onClick={onClick}
                    className={cx(common, style.cell, isFinal && 'border-l-2 !border-l-brand-400')}
                  >
                    <div className="flex min-w-20 max-w-36 items-start gap-2 sm:min-w-24 sm:max-w-52">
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
                      <div className="space-y-1.5">
                        {actions.map((a, i) => {
                          const details = stepDetails(a)
                          return (
                            <div key={i} className={cx(i > 0 && 'border-t border-stone-900/10 pt-1.5 dark:border-white/10')}>
                              <div className="flex items-center gap-1.5 font-semibold text-stone-900 dark:text-white">
                                {i > 0 && <ArrowDown size={12} className="shrink-0 text-stone-400" aria-label="ardından" />}
                                {actionName(catalog, a)}
                              </div>
                              {details.length > 0 && (
                                <div className="mt-0.5 text-xs font-medium text-stone-600 dark:text-stone-400">
                                  <Clock size={11} className="mr-1 inline -translate-y-px opacity-60" />
                                  {details.join(' · ')}
                                </div>
                              )}
                              {a.note && <div className="mt-0.5 text-xs italic text-stone-500 dark:text-stone-400">{a.note}</div>}
                            </div>
                          )
                        })}
                      </div>
                    </div>
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </ScrollArea>
  )
}

/** Yatay kaydırılabilir alan; taşma varsa kenarlarda gölge ve "kaydır" ipucu gösterir (mobil). */
function ScrollArea({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  const [edges, setEdges] = useState({ left: false, right: false, h: 0 })
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const update = () =>
      setEdges({ left: el.scrollLeft > 2, right: el.scrollLeft + el.clientWidth < el.scrollWidth - 2, h: el.offsetHeight })
    update()
    el.addEventListener('scroll', update, { passive: true })
    const ro = new ResizeObserver(update)
    ro.observe(el)
    if (el.firstElementChild) ro.observe(el.firstElementChild)
    return () => {
      el.removeEventListener('scroll', update)
      ro.disconnect()
    }
  }, [])
  return (
    <div className="relative" style={{ ['--sa-h' as string]: `${edges.h}px` }}>
      <div ref={ref} className="overflow-x-auto overscroll-x-contain rounded-xl [scrollbar-width:thin]">
        {children}
      </div>
      <div
        className={cx(
          'pointer-events-none absolute left-0 top-0 h-[var(--sa-h)] w-6 rounded-l-xl bg-gradient-to-r from-stone-900/10 to-transparent transition-opacity print:hidden',
          edges.left ? 'opacity-100' : 'opacity-0',
        )}
      />
      <div
        className={cx(
          'pointer-events-none absolute right-0 top-0 h-[var(--sa-h)] w-10 rounded-r-xl bg-gradient-to-l from-stone-900/15 to-transparent transition-opacity print:hidden',
          edges.right ? 'opacity-100' : 'opacity-0',
        )}
      />
      {(edges.right || edges.left) && (
        <p className="mt-1.5 flex items-center justify-end gap-1 text-[11px] font-medium text-stone-400 print:hidden">
          Tablonun devamı için yana kaydır <ChevronsRight size={13} />
        </p>
      )}
    </div>
  )
}

export function KindLegend({ showPending = true }: { showPending?: boolean }) {
  const items: [string, string][] = [
    ['hazirlik', 'Hazırlık'],
    ['pisirme', 'Pişirme'],
  ]
  return (
    <div className="flex flex-wrap gap-3 text-xs text-stone-500 print:hidden">
      {items.map(([k, l]) => (
        <span key={k} className="inline-flex items-center gap-1.5">
          <span className={cx('size-2.5 rounded-full', kindStyles[k].dot)} />
          {l}
        </span>
      ))}
      {showPending && (
        <span className="inline-flex items-center gap-1.5">
          <span className="size-2 rounded-full bg-amber-500" />
          Onay bekliyor
        </span>
      )}
    </div>
  )
}
