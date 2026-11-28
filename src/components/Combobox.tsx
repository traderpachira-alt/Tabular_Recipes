import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { ChevronDown, Plus, Search } from 'lucide-react'
import { normalizeTr } from '../../shared/schema.js'
import { cx } from './ui'

export interface ComboItem {
  id: string
  label: string
  group?: string
  keywords?: string[]
  hint?: ReactNode
}

interface Props {
  items: ComboItem[]
  value: string | null
  onChange: (id: string) => void
  placeholder?: string
  onCreate?: (query: string) => void
  createLabel?: (q: string) => string
  autoFocus?: boolean
  className?: string
}

/** Aranabilir, klavyeyle kullanılabilir seçim kutusu. Bulunamayan kayıt için "yeni öner" seçeneği sunar. */
export function Combobox({ items, value, onChange, placeholder = 'Ara…', onCreate, createLabel, autoFocus, className }: Props) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const wrap = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const list = useRef<HTMLUListElement>(null)
  const selected = items.find((i) => i.id === value)

  const results = useMemo(() => {
    const q = normalizeTr(query)
    const scored = items
      .map((it) => {
        if (!q) return { it, score: 1 }
        const hay = [it.label, ...(it.keywords ?? [])].map(normalizeTr)
        if (hay.some((h) => h === q)) return { it, score: 100 }
        if (hay.some((h) => h.startsWith(q))) return { it, score: 50 }
        if (hay.some((h) => h.split(/\s+/).some((w) => w.startsWith(q)))) return { it, score: 30 }
        if (hay.some((h) => h.includes(q))) return { it, score: 10 }
        return { it, score: 0 }
      })
      .filter((x) => x.score > 0)
    if (q) scored.sort((a, b) => b.score - a.score)
    return scored.slice(0, 80).map((x) => x.it)
  }, [items, query])

  const exact = results.some((r) => normalizeTr(r.label) === normalizeTr(query))
  const showCreate = !!onCreate && query.trim().length > 1 && !exact
  const total = results.length + (showCreate ? 1 : 0)

  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onDoc)
    return () => document.removeEventListener('mousedown', onDoc)
  }, [])

  useEffect(() => setActive(0), [query])
  useEffect(() => {
    list.current?.querySelector<HTMLElement>(`[data-idx="${active}"]`)?.scrollIntoView({ block: 'nearest' })
  }, [active])

  const choose = (idx: number) => {
    if (idx < results.length) {
      onChange(results[idx].id)
      setQuery('')
      setOpen(false)
    } else if (showCreate) {
      onCreate!(query.trim())
      setQuery('')
      setOpen(false)
    }
  }

  let lastGroup: string | undefined
  return (
    <div ref={wrap} className={cx('relative', className)}>
      <div
        className="flex items-center gap-2 rounded-xl bg-white px-3 shadow-sm ring-1 ring-inset ring-stone-300 focus-within:ring-2 focus-within:ring-brand-500 dark:bg-stone-900 dark:ring-stone-700"
        onClick={() => {
          setOpen(true)
          input.current?.focus()
        }}
      >
        <Search size={15} className="shrink-0 text-stone-400" />
        <input
          ref={input}
          autoFocus={autoFocus}
          value={open ? query : (selected?.label ?? '')}
          placeholder={selected && open ? selected.label : placeholder}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value)
            setOpen(true)
          }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') {
              e.preventDefault()
              setOpen(true)
              setActive((a) => Math.min(total - 1, a + 1))
            } else if (e.key === 'ArrowUp') {
              e.preventDefault()
              setActive((a) => Math.max(0, a - 1))
            } else if (e.key === 'Enter') {
              if (open && total > 0) {
                e.preventDefault()
                choose(active)
              }
            } else if (e.key === 'Escape') setOpen(false)
          }}
          className="w-full min-w-0 border-0 bg-transparent py-2 text-base outline-none sm:text-sm placeholder:text-stone-400"
          role="combobox"
          aria-expanded={open}
        />
        <ChevronDown size={15} className="shrink-0 text-stone-400" />
      </div>
      {open && (
        <ul
          ref={list}
          className="absolute z-40 mt-1.5 max-h-72 w-full min-w-64 overflow-y-auto rounded-xl bg-white p-1 shadow-xl ring-1 ring-stone-200 dark:bg-stone-900 dark:ring-stone-700"
          role="listbox"
        >
          {results.map((it, idx) => {
            const header = it.group && it.group !== lastGroup && !query ? it.group : null
            lastGroup = it.group
            return (
              <li key={it.id}>
                {header && (
                  <div className="px-2.5 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-wide text-stone-400">{header}</div>
                )}
                <button
                  type="button"
                  data-idx={idx}
                  onMouseEnter={() => setActive(idx)}
                  onClick={() => choose(idx)}
                  className={cx(
                    'flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-sm sm:py-1.5',
                    idx === active && 'bg-brand-50 text-brand-800 dark:bg-brand-500/15 dark:text-brand-200',
                    it.id === value && 'font-semibold',
                  )}
                >
                  <span className="truncate">{it.label}</span>
                  {it.hint && <span className="shrink-0 text-xs text-stone-400">{it.hint}</span>}
                </button>
              </li>
            )
          })}
          {showCreate && (
            <li>
              <button
                type="button"
                data-idx={results.length}
                onMouseEnter={() => setActive(results.length)}
                onClick={() => choose(results.length)}
                className={cx(
                  'mt-1 flex w-full items-center gap-2 rounded-lg border-t border-stone-100 px-2.5 py-2 text-left text-sm font-medium text-brand-700 dark:border-stone-800 dark:text-brand-300',
                  active === results.length && 'bg-brand-50 dark:bg-brand-500/15',
                )}
              >
                <Plus size={15} />
                {createLabel ? createLabel(query.trim()) : `"${query.trim()}" ekle`}
              </button>
            </li>
          )}
          {total === 0 && <li className="px-3 py-4 text-center text-sm text-stone-500">Sonuç yok</li>}
        </ul>
      )}
    </div>
  )
}
