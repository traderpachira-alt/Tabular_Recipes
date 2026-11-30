import { useEffect, useMemo, useState } from 'react'
import { ArrowDown, Flame, Plus, Thermometer, Timer, Trash2, X } from 'lucide-react'
import { TECHNIQUE_KINDS, UNITS, kindGroup, normalizeTr } from '../../shared/schema.js'
import { UNIT_GROUPS } from '../lib/units'
import { HEAT_LEVELS, actionKind, kindStyles } from '../lib/describe'
import type { Catalog, HeatLevel, RecipeIngredient, RecipeStep, StepAction } from '../lib/types'
import { Combobox, type ComboItem } from './Combobox'
import { NewIngredientDialog } from './CatalogDialogs'
import { Button, Input, Select, cx } from './ui'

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
    // Temel tarifler (beşamel, et suyu…) listenin başında kendi grubunda
    .sort((a, b) => +!a.baseRecipeId - +!b.baseRecipeId || a.category.localeCompare(b.category, 'tr') || a.name.localeCompare(b.name, 'tr'))
    .map((i) => ({
      id: i.id,
      label: i.name,
      group: i.baseRecipeId ? 'Temel tarifler (galeriden)' : i.category,
      keywords: i.aliases,
      hint: i.status === 'pending' ? 'onay bekliyor' : i.baseRecipeId ? 'temel tarif' : undefined,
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
  const [eaten, setEaten] = useState(initial?.eatenPct !== undefined ? String(initial.eatenPct) : '')
  const [showEaten, setShowEaten] = useState(initial?.eatenPct !== undefined)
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
    const pct = Number(eaten.replace(',', '.'))
    onSubmit({
      ingredientId,
      amount: parsed,
      unit,
      ...(note.trim() ? { note: note.trim() } : {}),
      ...(showEaten && eaten.trim() && pct >= 0 && pct < 100 ? { eatenPct: Math.round(pct) } : {}),
    })
    if (!initial) {
      setIngredientId(null)
      setAmount('')
      setNote('')
      setEaten('')
      setShowEaten(false)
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
      {showEaten ? (
        <div className={cx('col-span-2 flex items-center gap-2 text-sm', layout === 'row' && 'sm:order-last sm:col-span-5')}>
          <span className="text-stone-600 dark:text-stone-400">Yemeğe geçen kısım</span>
          <span className="text-stone-400">%</span>
          <Input
            className="w-20"
            inputMode="numeric"
            value={eaten}
            onChange={(e) => setEaten(e.target.value)}
            placeholder="15"
            aria-label="Yemeğe geçen kısım yüzdesi"
          />
          <span className="flex-1 text-xs text-stone-500">Besin hesabında kullanılır (ör. kızartma yağının ~%10–15'i). Maliyet tamamı üzerinden.</span>
          <button type="button" className="text-xs text-stone-400 hover:text-red-600" onClick={() => { setShowEaten(false); setEaten('') }}>kaldır</button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setShowEaten(true)}
          className={cx('col-span-2 justify-self-start text-xs font-medium text-stone-500 hover:text-brand-700', layout === 'row' && 'sm:order-last sm:col-span-5')}
        >
          + Tamamı yenmiyor mu? (ör. kızartma yağı)
        </button>
      )}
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

export type StepFields = Pick<RecipeStep, 'techniqueId' | 'label' | 'kind' | 'tempC' | 'durationMin' | 'heat' | 'note' | 'then'>

type Param = 'temp' | 'duration' | 'heat'
type Kind = 'hazirlik' | 'pisirme'

interface ActionState {
  key: number
  /** Kutuda yazan işlem adı */
  text: string
  /** Yazılan ad arşivdeki bir teknikle eşleşiyorsa onun id'si */
  techniqueId: string | null
  kind: Kind
  tempC: string
  durationMin: string
  heat: HeatLevel | null
  note: string
  /** Görünen ayar alanları */
  shown: Param[]
}

let actionKey = 0
function toState(catalog: Catalog, a?: Partial<StepAction>): ActionState {
  const tech = a?.techniqueId ? catalog.techniques.get(a.techniqueId) : undefined
  const shown = new Set<Param>((tech?.params ?? []) as Param[])
  if (a?.tempC !== undefined && a?.tempC !== null) shown.add('temp')
  if (a?.durationMin) shown.add('duration')
  if (a?.heat) shown.add('heat')
  return {
    key: ++actionKey,
    text: a ? (a.techniqueId ? (tech?.name ?? a.techniqueId) : (a.label ?? '')) : '',
    techniqueId: a?.techniqueId ?? null,
    kind: a ? actionKind(catalog, a as StepAction) : 'hazirlik',
    tempC: a?.tempC?.toString() ?? '',
    durationMin: a?.durationMin?.toString() ?? '',
    heat: a?.heat ?? null,
    note: a?.note ?? '',
    shown: [...shown],
  }
}

function toAction(a: ActionState, catalog: Catalog): StepAction | null {
  const text = a.text.trim()
  if (!text) return null
  const n = (v: string) => (v.trim() === '' ? undefined : Number(v.replace(',', '.')))
  const techKind = a.techniqueId ? kindGroup(catalog.techniques.get(a.techniqueId)?.kind) : 'hazirlik'
  return {
    ...(a.techniqueId ? { techniqueId: a.techniqueId } : { label: text.slice(0, 80) }),
    // Tür yalnızca varsayılandan farklıysa saklanır
    ...(a.kind !== techKind ? { kind: a.kind } : {}),
    ...(a.shown.includes('temp') && n(a.tempC) !== undefined ? { tempC: n(a.tempC) } : {}),
    ...(a.shown.includes('duration') && n(a.durationMin) ? { durationMin: n(a.durationMin) } : {}),
    ...(a.shown.includes('heat') && a.heat ? { heat: a.heat } : {}),
    ...(a.note.trim() ? { note: a.note.trim() } : {}),
  }
}

/**
 * Adım formu: işlem adı serbestçe yazılır (arşivden öneriler çıkar), tür hazırlık/pişirme seçilir,
 * süre/sıcaklık/ateş isteğe bağlı eklenir. Aynı hücrede sırayla yapılan ek işlemler de eklenebilir.
 */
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
  const [actions, setActions] = useState<ActionState[]>(() =>
    initial ? [toState(catalog, initial as StepAction), ...(initial.then ?? []).map((a) => toState(catalog, a))] : [toState(catalog)],
  )
  const update = (i: number, patch: Partial<ActionState>) => setActions((list) => list.map((a, j) => (j === i ? { ...a, ...patch } : a)))

  const submit = () => {
    const built = actions.map((a) => toAction(a, catalog))
    const [first, ...rest] = built
    if (!first) return
    const then = rest.filter((a): a is StepAction => !!a)
    onSubmit({ ...first, then: then.length ? then : undefined })
    if (!initial) setActions([toState(catalog)])
  }

  return (
    <div className="space-y-4">
      <ActionFields catalog={catalog} value={actions[0]} onChange={(p) => update(0, p)} onEnter={submit} />

      {actions.slice(1).map((a, idx) => (
        <div key={a.key} className="rounded-xl bg-stone-50 p-3 ring-1 ring-stone-200 dark:bg-stone-800/40 dark:ring-stone-700">
          <div className="mb-2 flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-stone-500">
              <ArrowDown size={13} /> Ardından ({idx + 2}. işlem)
            </span>
            <button
              type="button"
              className="rounded-lg p-1 text-stone-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-500/10"
              onClick={() => setActions((list) => list.filter((x) => x.key !== a.key))}
              aria-label="Ek işlemi kaldır"
            >
              <Trash2 size={15} />
            </button>
          </div>
          <ActionFields catalog={catalog} value={a} onChange={(p) => update(idx + 1, p)} />
        </div>
      ))}

      {actions.length < 6 && (
        <button
          type="button"
          onClick={() => setActions((list) => [...list, toState(catalog)])}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-700 hover:underline dark:text-brand-300"
        >
          <Plus size={15} /> Aynı adımda ardından başka işlem ekle
        </button>
      )}

      <div className="flex flex-wrap items-center justify-end gap-2">
        {disabled && disabledHint && <span className="mr-auto text-xs text-stone-500">{disabledHint}</span>}
        {secondary}
        <Button onClick={submit} disabled={!actions[0].text.trim() || disabled}>{submitLabel}</Button>
      </div>
    </div>
  )
}

const PARAM_INFO: Record<Param, { add: string }> = {
  duration: { add: 'Süre' },
  temp: { add: 'Sıcaklık' },
  heat: { add: 'Ateş' },
}

/** Tek bir işlemin adı (serbest yazım + öneri), türü ve isteğe bağlı ayarları. */
function ActionFields({
  catalog,
  value,
  onChange,
  onEnter,
}: {
  catalog: Catalog
  value: ActionState
  onChange: (patch: Partial<ActionState>) => void
  onEnter?: () => void
}) {
  const [focused, setFocused] = useState(false)
  const [active, setActive] = useState(0)
  const all = useMemo(() => [...catalog.techniques.values()].sort((a, b) => a.name.localeCompare(b.name, 'tr')), [catalog])

  const q = normalizeTr(value.text)
  const suggestions = useMemo(() => {
    if (!q) return []
    const score = (name: string) => {
      const n = normalizeTr(name)
      if (n === q) return -1
      if (n.startsWith(q)) return 3
      if (n.split(/\s+/).some((w) => w.startsWith(q))) return 2
      if (n.includes(q)) return 1
      return 0
    }
    return all
      .map((t) => ({ t, s: score(t.name) }))
      .filter((x) => x.s > 0)
      .sort((a, b) => b.s - a.s)
      .slice(0, 6)
      .map((x) => x.t)
  }, [all, q])
  useEffect(() => setActive(0), [q])

  /** Yazılan metin arşivdeki bir teknikle birebir eşleşiyorsa onu bağla (tür ve ayar alanları gelir) */
  const setText = (text: string) => {
    const match = all.find((t) => normalizeTr(t.name) === normalizeTr(text))
    if (match) pick(match.id, text)
    else onChange({ text, techniqueId: null })
  }
  const pick = (id: string, text?: string) => {
    const t = catalog.techniques.get(id)!
    onChange({
      text: text ?? t.name,
      techniqueId: id,
      kind: kindGroup(t.kind),
      shown: [...new Set([...value.shown, ...(t.params as Param[])])],
    })
    setFocused(false)
  }
  const hidden = (Object.keys(PARAM_INFO) as Param[]).filter((p) => !value.shown.includes(p))
  const hideParam = (p: Param) =>
    onChange({
      shown: value.shown.filter((x) => x !== p),
      ...(p === 'temp' ? { tempC: '' } : p === 'duration' ? { durationMin: '' } : { heat: null }),
    })
  const open = focused && suggestions.length > 0

  return (
    <div className="space-y-3">
      <div className="relative">
        <Input
          value={value.text}
          onChange={(e) => setText(e.target.value)}
          onFocus={() => setFocused(true)}
          onBlur={() => setTimeout(() => setFocused(false), 150)}
          onKeyDown={(e) => {
            if (open && e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => Math.min(suggestions.length - 1, a + 1)) }
            else if (open && e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(0, a - 1)) }
            else if (e.key === 'Enter') {
              e.preventDefault()
              if (open) pick(suggestions[active].id)
              else onEnter?.()
            } else if (e.key === 'Escape') setFocused(false)
          }}
          placeholder="İşlemi yaz: ör. Kavur, Kenarları kızarana kadar sotele…"
          maxLength={80}
          aria-label="İşlem"
          autoComplete="off"
        />
        {open && (
          <ul className="absolute z-40 mt-1.5 w-full overflow-hidden rounded-xl bg-white p-1 shadow-xl ring-1 ring-stone-200 dark:bg-stone-900 dark:ring-stone-700">
            {suggestions.map((t, i) => (
              <li key={t.id}>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => pick(t.id)}
                  onMouseEnter={() => setActive(i)}
                  className={cx(
                    'flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm sm:py-1.5',
                    i === active && 'bg-brand-50 text-brand-800 dark:bg-brand-500/15 dark:text-brand-200',
                  )}
                >
                  <span className={cx('size-2 shrink-0 rounded-full', kindStyles[kindGroup(t.kind)].dot)} />
                  <span className="flex-1">{t.name}</span>
                  {t.params.length > 0 && (
                    <span className="text-xs text-stone-400">
                      {t.params.map((p) => PARAM_INFO[p as Param].add.toLowerCase()).join(', ')}
                    </span>
                  )}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="inline-flex rounded-lg bg-stone-100 p-0.5 dark:bg-stone-800">
          {(['hazirlik', 'pisirme'] as Kind[]).map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => onChange({ kind: k })}
              className={cx(
                'inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold transition',
                value.kind === k ? 'bg-white text-stone-900 shadow-sm dark:bg-stone-950 dark:text-white' : 'text-stone-500',
              )}
            >
              <span className={cx('size-2 rounded-full', kindStyles[k].dot)} />
              {TECHNIQUE_KINDS[k].label}
            </button>
          ))}
        </div>
        {hidden.map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => onChange({ shown: [...value.shown, p] })}
            className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-stone-600 ring-1 ring-inset ring-stone-200 hover:ring-brand-300 dark:text-stone-300 dark:ring-stone-700"
          >
            <Plus size={12} /> {PARAM_INFO[p].add}
          </button>
        ))}
      </div>

      {value.shown.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-3">
          {value.shown.includes('temp') && (
            <ParamField label="Sıcaklık (°C)" onRemove={() => hideParam('temp')}>
              <div className="relative">
                <Thermometer size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
                <Input className="pl-9" inputMode="numeric" value={value.tempC} onChange={(e) => onChange({ tempC: e.target.value })} placeholder="180" />
              </div>
            </ParamField>
          )}
          {value.shown.includes('duration') && (
            <ParamField label="Süre (dakika)" onRemove={() => hideParam('duration')}>
              <div className="relative">
                <Timer size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
                <Input className="pl-9" inputMode="numeric" value={value.durationMin} onChange={(e) => onChange({ durationMin: e.target.value })} placeholder="10" />
              </div>
            </ParamField>
          )}
          {value.shown.includes('heat') && (
            <ParamField label="Ateş" onRemove={() => hideParam('heat')}>
              <div className="flex gap-1">
                {(Object.entries(HEAT_LEVELS) as [HeatLevel, string][]).map(([k, label]) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => onChange({ heat: value.heat === k ? null : k })}
                    className={cx(
                      'inline-flex flex-1 items-center justify-center gap-1 rounded-lg px-2 py-2 text-xs font-medium ring-1 ring-inset',
                      value.heat === k ? 'bg-brand-600 text-white ring-brand-600' : 'ring-stone-300 dark:ring-stone-700',
                    )}
                  >
                    <Flame size={12} />
                    {label.split(' ')[0]}
                  </button>
                ))}
              </div>
            </ParamField>
          )}
        </div>
      )}

      <Input value={value.note} onChange={(e) => onChange({ note: e.target.value })} placeholder="Not (isteğe bağlı): ör. topaksız olana kadar" maxLength={200} aria-label="Not" />
    </div>
  )
}

function ParamField({ label, onRemove, children }: { label: string; onRemove: () => void; children: React.ReactNode }) {
  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between">
        <span className="text-sm font-medium text-stone-700 dark:text-stone-300">{label}</span>
        <button type="button" onClick={onRemove} className="rounded p-0.5 text-stone-400 hover:text-red-600" aria-label={`${label} alanını kaldır`}>
          <X size={14} />
        </button>
      </div>
      {children}
    </div>
  )
}
