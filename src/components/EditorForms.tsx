import { useEffect, useMemo, useState } from 'react'
import { Flame, Plus, Thermometer, Timer } from 'lucide-react'
import { TECHNIQUE_KINDS, UNITS } from '../../shared/schema.js'
import { UNIT_GROUPS } from '../lib/units'
import { HEAT_LEVELS, kindStyles } from '../lib/describe'
import type { Catalog, HeatLevel, RecipeIngredient, RecipeStep, TechniqueKind } from '../lib/types'
import { Combobox, type ComboItem } from './Combobox'
import { NewIngredientDialog, NewTechniqueDialog } from './CatalogDialogs'
import { Button, Field, Input, Select, cx } from './ui'

const UNICODE_FRAC: Record<string, number> = { '¼': 0.25, '½': 0.5, '¾': 0.75, '⅓': 1 / 3, '⅔': 2 / 3 }

/** "1 1/2", "1½", "1,5", "0.25" → sayı; boş → null; geçersiz → NaN */
export function parseAmount(text: string): number | null {
  let t = text.trim()
  if (!t) return null
  let total = 0
  for (const [ch, v] of Object.entries(UNICODE_FRAC)) {
    if (t.includes(ch)) {
      total += v
      t = t.replace(ch, ' ')
    }
  }
  for (const part of t.split(/\s+/).filter(Boolean)) {
    const frac = part.match(/^(\d+)\/(\d+)$/)
    if (frac) total += Number(frac[1]) / Number(frac[2])
    else {
      const n = Number(part.replace(',', '.'))
      if (!Number.isFinite(n)) return NaN
      total += n
    }
  }
  return total
}

export function amountToText(a: number | null | undefined): string {
  if (a === null || a === undefined) return ''
  return String(Math.round(a * 1000) / 1000).replace('.', ',')
}

export function ingredientItems(catalog: Catalog): ComboItem[] {
  return [...catalog.ingredients.values()]
    .sort((a, b) => a.category.localeCompare(b.category, 'tr') || a.name.localeCompare(b.name, 'tr'))
    .map((i) => ({
      id: i.id,
      label: i.name,
      group: i.category,
      keywords: i.aliases,
      hint: i.status === 'pending' ? 'onay bekliyor' : undefined,
    }))
}

export function UnitSelect({ value, onChange, className }: { value: string; onChange: (u: string) => void; className?: string }) {
  return (
    <Select value={value} onChange={(e) => onChange(e.target.value)} className={className} aria-label="Birim">
      {UNIT_GROUPS.map((g) => (
        <optgroup key={g.label} label={g.label}>
          {g.units.map((u) => <option key={u} value={u}>{UNITS[u].label}</option>)}
        </optgroup>
      ))}
    </Select>
  )
}

/** Malzeme satırı formu: malzeme (arşivden seç) + miktar + birim + not. */
export function IngredientLineForm({
  catalog,
  initial,
  onSubmit,
  submitLabel = 'Ekle',
  onCancel,
  layout = 'row',
}: {
  catalog: Catalog
  initial?: RecipeIngredient
  onSubmit: (line: Omit<RecipeIngredient, 'id'>) => void
  submitLabel?: string
  onCancel?: () => void
  layout?: 'row' | 'stack'
}) {
  const [ingredientId, setIngredientId] = useState<string | null>(initial?.ingredientId ?? null)
  const [amount, setAmount] = useState(amountToText(initial?.amount))
  const [unit, setUnit] = useState(initial?.unit ?? 'g')
  const [note, setNote] = useState(initial?.note ?? '')
  const [creating, setCreating] = useState<string | null>(null)
  const items = useMemo(() => ingredientItems(catalog), [catalog])
  const parsed = parseAmount(amount)
  const invalid = Number.isNaN(parsed)

  const pick = (id: string) => {
    setIngredientId(id)
    const ing = catalog.ingredients.get(id)
    if (ing && !initial) setUnit(ing.defaultUnit)
  }

  const submit = () => {
    if (!ingredientId || invalid) return
    onSubmit({ ingredientId, amount: parsed, unit, ...(note.trim() ? { note: note.trim() } : {}) })
    if (!initial) {
      setIngredientId(null)
      setAmount('')
      setNote('')
    }
  }

  return (
    <div
      onKeyDown={(e) => {
        if (e.key === 'Enter' && (e.target as HTMLElement).tagName === 'INPUT' && (e.target as HTMLElement).getAttribute('role') !== 'combobox') {
          e.preventDefault()
          submit()
        }
      }}
      className={cx('grid grid-cols-2 gap-2', layout === 'row' && 'sm:grid-cols-[minmax(0,2fr)_6rem_minmax(0,1.2fr)_minmax(0,1.3fr)_auto]')}
    >
      <Combobox
        className={layout === 'stack' ? 'col-span-2' : 'col-span-2 sm:col-span-1'}
        items={items}
        value={ingredientId}
        onChange={pick}
        placeholder="Malzeme seç…"
        onCreate={(q) => setCreating(q)}
        createLabel={(q) => `"${q}" yeni malzeme olarak ekle`}
      />
      <Input
        value={amount}
        onChange={(e) => setAmount(e.target.value)}
        placeholder="Miktar"
        inputMode="decimal"
        aria-label="Miktar"
        className={invalid ? 'ring-red-400' : ''}
      />
      <UnitSelect value={unit} onChange={setUnit} />
      <Input
        className={layout === 'stack' ? 'col-span-2' : 'col-span-2 sm:col-span-1'}
        value={note}
        onChange={(e) => setNote(e.target.value)}
        placeholder="Not (ör. oda sıcaklığında)"
        maxLength={120}
      />
      <div className={cx('col-span-2 flex justify-end gap-2', layout === 'row' && 'sm:col-span-1')}>
        {onCancel && <Button variant="ghost" onClick={onCancel}>Vazgeç</Button>}
        <Button className={!initial ? 'max-sm:flex-1' : ''} onClick={submit} disabled={!ingredientId || invalid} icon={!initial ? <Plus size={16} /> : undefined}>
          {submitLabel}
        </Button>
      </div>
      <NewIngredientDialog
        open={creating !== null}
        initialName={creating ?? ''}
        onClose={() => setCreating(null)}
        onCreated={(i) => {
          setIngredientId(i.id)
          setUnit(i.defaultUnit)
        }}
      />
    </div>
  )
}

export type StepFields = Pick<RecipeStep, 'techniqueId' | 'tempC' | 'durationMin' | 'heat' | 'note'>

/** Teknik seçimi (türe göre çoktan seçmeli + arama) ve adım ayarları. */
export function StepForm({
  catalog,
  initial,
  onSubmit,
  submitLabel,
  disabled,
  disabledHint,
  secondary,
}: {
  catalog: Catalog
  initial?: Partial<StepFields>
  onSubmit: (f: StepFields) => void
  submitLabel: string
  disabled?: boolean
  disabledHint?: string
  secondary?: React.ReactNode
}) {
  const [techniqueId, setTechniqueId] = useState<string | null>(initial?.techniqueId ?? null)
  const tech = techniqueId ? catalog.techniques.get(techniqueId) : undefined
  const [kind, setKind] = useState<TechniqueKind>(tech?.kind ?? 'hazirlik')
  const [tempC, setTempC] = useState(initial?.tempC?.toString() ?? '')
  const [durationMin, setDurationMin] = useState(initial?.durationMin?.toString() ?? '')
  const [heat, setHeat] = useState<HeatLevel | null>(initial?.heat ?? null)
  const [note, setNote] = useState(initial?.note ?? '')
  const [creating, setCreating] = useState<string | null>(null)

  useEffect(() => {
    if (tech) setKind(tech.kind)
  }, [tech])

  const all = useMemo(() => [...catalog.techniques.values()], [catalog])
  const items: ComboItem[] = useMemo(
    () =>
      [...all]
        .sort((a, b) => a.kind.localeCompare(b.kind) || a.name.localeCompare(b.name, 'tr'))
        .map((t) => ({ id: t.id, label: t.name, group: TECHNIQUE_KINDS[t.kind]?.label, hint: t.status === 'pending' ? 'onay bekliyor' : undefined })),
    [all],
  )
  const ofKind = all.filter((t) => t.kind === kind)
  const params = tech?.params ?? []

  const submit = () => {
    if (!techniqueId) return
    const n = (s: string) => (s.trim() === '' ? undefined : Number(s.replace(',', '.')))
    onSubmit({
      techniqueId,
      ...(params.includes('temp') && n(tempC) !== undefined ? { tempC: n(tempC) } : {}),
      ...(params.includes('duration') && n(durationMin) !== undefined ? { durationMin: n(durationMin) } : {}),
      ...(params.includes('heat') && heat ? { heat } : {}),
      ...(note.trim() ? { note: note.trim() } : {}),
    })
    if (!initial) {
      setTechniqueId(null)
      setTempC('')
      setDurationMin('')
      setHeat(null)
      setNote('')
    }
  }

  return (
    <div className="space-y-4">
      <div>
        <div className="mb-2 flex flex-wrap gap-1.5">
          {(Object.entries(TECHNIQUE_KINDS) as [TechniqueKind, { label: string }][]).map(([k, v]) => (
            <button
              key={k}
              type="button"
              onClick={() => setKind(k)}
              className={cx(
                'inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition',
                kind === k ? 'bg-stone-900 text-white dark:bg-white dark:text-stone-900' : 'bg-stone-100 text-stone-600 hover:bg-stone-200 dark:bg-stone-800 dark:text-stone-300',
              )}
            >
              <span className={cx('size-2 rounded-full', kindStyles[k].dot)} />
              {v.label}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-1.5">
          {ofKind.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTechniqueId(t.id)}
              className={cx(
                'rounded-lg px-2.5 py-1 text-sm ring-1 ring-inset transition',
                techniqueId === t.id
                  ? 'bg-brand-600 text-white ring-brand-600'
                  : 'bg-white text-stone-700 ring-stone-200 hover:ring-brand-300 dark:bg-stone-900 dark:text-stone-300 dark:ring-stone-700',
              )}
            >
              {t.name}
              {t.status === 'pending' && <span className="ml-1 inline-block size-1.5 rounded-full bg-amber-500 align-middle" />}
            </button>
          ))}
        </div>
        <Combobox
          className="mt-2"
          items={items}
          value={techniqueId}
          onChange={setTechniqueId}
          placeholder="veya tüm tekniklerde ara…"
          onCreate={(q) => setCreating(q)}
          createLabel={(q) => `"${q}" yeni teknik olarak ekle`}
        />
      </div>

      {params.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-3">
          {params.includes('temp') && (
            <Field label="Sıcaklık (°C)">
              <div className="relative">
                <Thermometer size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
                <Input className="pl-9" inputMode="numeric" value={tempC} onChange={(e) => setTempC(e.target.value)} placeholder="180" />
              </div>
            </Field>
          )}
          {params.includes('duration') && (
            <Field label="Süre (dakika)">
              <div className="relative">
                <Timer size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
                <Input className="pl-9" inputMode="numeric" value={durationMin} onChange={(e) => setDurationMin(e.target.value)} placeholder="10" />
              </div>
            </Field>
          )}
          {params.includes('heat') && (
            <Field label="Ateş">
              <div className="flex gap-1">
                {(Object.entries(HEAT_LEVELS) as [HeatLevel, string][]).map(([k, label]) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setHeat(heat === k ? null : k)}
                    className={cx(
                      'inline-flex flex-1 items-center justify-center gap-1 rounded-lg px-2 py-2 text-xs font-medium ring-1 ring-inset',
                      heat === k ? 'bg-brand-600 text-white ring-brand-600' : 'ring-stone-300 dark:ring-stone-700',
                    )}
                  >
                    <Flame size={12} />
                    {label.split(' ')[0]}
                  </button>
                ))}
              </div>
            </Field>
          )}
        </div>
      )}

      <Field label="Not (isteğe bağlı)">
        <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="ör. Kenarları kızarana kadar" maxLength={200} />
      </Field>

      <div className="flex flex-wrap items-center justify-end gap-2">
        {disabled && disabledHint && <span className="mr-auto text-xs text-stone-500">{disabledHint}</span>}
        {secondary}
        <Button onClick={submit} disabled={!techniqueId || disabled}>{submitLabel}</Button>
      </div>

      <NewTechniqueDialog
        open={creating !== null}
        initialName={creating ?? ''}
        onClose={() => setCreating(null)}
        onCreated={(t) => setTechniqueId(t.id)}
      />
    </div>
  )
}
