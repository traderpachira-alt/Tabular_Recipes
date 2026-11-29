import { useEffect, useMemo, useState } from 'react'
import { INGREDIENT_CATEGORIES, NUTRIENTS, approvalIssues, TECHNIQUE_KINDS, UNITS, normalizeTr, slugify, validateIngredient, validateTechnique } from '../../shared/schema.js'
import type { NutrientKey } from '../lib/calc'
import { UNIT_GROUPS } from '../lib/units'
import { toast, useCatalog, useUser } from '../lib/store'
import type { Ingredient, NutritionSource, Technique, TechniqueKind, TechniqueParam } from '../lib/types'
import { NutritionLookup, densityFrom, pieceFrom, type UsdaFood } from './NutritionLookup'
import { Button, Field, Input, Modal, Select, Spinner, Textarea } from './ui'

const NUTRIENT_KEYS = Object.keys(NUTRIENTS) as NutrientKey[]
const emptyNutrition = Object.fromEntries(NUTRIENT_KEYS.map((k) => [k, ''])) as Record<NutrientKey, string>
const num = (v: string) => (v.trim() === '' ? undefined : Number(v.replace(',', '.')))
const str = (v: number | undefined) => (v === undefined || v === null ? '' : String(v).replace('.', ','))

/** Formun altındaki düğmeler: ör. "Kaydet" ve "Kaydet ve onayla" */
export interface FormAction<T> {
  label: string
  variant?: 'primary' | 'secondary'
  onSubmit: (item: T) => void | Promise<void>
  /** Onay gibi işlemlerde: besin değerleri ve gram dönüşümü eksiksiz olmalı */
  requireComplete?: boolean
}

/**
 * Malzeme formu. create: yeni kayıt (id addan türetilir, arşivde varsa hata);
 * edit: mevcut kaydı düzelt (id sabit kalır, böylece onu kullanan tarifler bozulmaz).
 */
export function IngredientFormDialog({
  open,
  onClose,
  title,
  initial,
  mode,
  actions,
  notice,
}: {
  open: boolean
  onClose: () => void
  title: string
  initial?: Partial<Ingredient>
  mode: 'create' | 'edit'
  actions: FormAction<Ingredient>[]
  notice?: React.ReactNode
}) {
  const catalog = useCatalog()
  const [name, setName] = useState('')
  const [category, setCategory] = useState('Diğer')
  const [defaultUnit, setDefaultUnit] = useState('g')
  const [density, setDensity] = useState('')
  const [pieceWeight, setPieceWeight] = useState('')
  const [aliases, setAliases] = useState('')
  const [n, setN] = useState<Record<NutrientKey, string>>(emptyNutrition)
  const [nutritionEdited, setNutritionEdited] = useState(false)
  /** USDA'dan seçilen kayıt (değerler sonradan elle değiştirilirse kaynak "kullanıcı" olur) */
  const [picked, setPicked] = useState<NutritionSource | null>(null)
  const [pickHint, setPickHint] = useState<string | null>(null)
  const [errors, setErrors] = useState<string[]>([])
  const [busy, setBusy] = useState<number | null>(null)

  useEffect(() => {
    if (!open) return
    const unit = initial?.defaultUnit ?? 'g'
    setName(initial?.name ?? '')
    setCategory(initial?.category ?? 'Diğer')
    setDefaultUnit(unit)
    setDensity(str(initial?.density))
    setPieceWeight(str(initial?.unitWeights?.[unit] ?? Object.values(initial?.unitWeights ?? {})[0]))
    setAliases((initial?.aliases ?? []).join(', '))
    const nu = initial?.nutrition
    setN(Object.fromEntries(NUTRIENT_KEYS.map((k) => [k, str(nu?.[k])])) as Record<NutrientKey, string>)
    setNutritionEdited(false)
    setPicked(null)
    setPickHint(null)
    setErrors([])
    setBusy(null)
  }, [open, initial])

  const applyUsda = (food: UsdaFood) => {
    setN(Object.fromEntries(NUTRIENT_KEYS.map((k) => [k, str(food.values[k])])) as Record<NutrientKey, string>)
    setPicked({ db: 'usda-fdc', fdcId: food.fdcId, description: food.description })
    setNutritionEdited(false)
    const hints: string[] = [`USDA #${food.fdcId}: ${food.description}`]
    const unitType = UNITS[defaultUnit]?.type
    if (unitType === 'volume' && !density.trim()) {
      const d = densityFrom(food)
      if (d) {
        setDensity(str(d))
        hints.push(`yoğunluk ${str(d)} g/ml porsiyondan hesaplandı`)
      }
    }
    if (unitType === 'count' && !pieceWeight.trim()) {
      const p = pieceFrom(food)
      if (p) {
        setPieceWeight(str(p.grams))
        hints.push(`1 ${UNITS[defaultUnit].label} ≈ ${str(p.grams)} g ("${p.label}" porsiyonundan; kontrol et)`)
      }
    }
    setPickHint(hints.join(' · '))
  }

  const isCount = UNITS[defaultUnit]?.type === 'count'

  const build = (): Ingredient | null => {
    const id = mode === 'edit' && initial?.id ? initial.id : slugify(name)
    const nutrition = Object.fromEntries(NUTRIENT_KEYS.flatMap((k) => (num(n[k]) !== undefined ? [[k, num(n[k])]] : [])))
    const hasNutrition = Object.keys(nutrition).length > 0
    // Değerler değiştirildiyse kaynak "kullanıcı girdisi" olur; değiştirilmediyse mevcut kaynak korunur
    const nutritionSource: NutritionSource | undefined = !hasNutrition
      ? undefined
      : picked ?? (nutritionEdited || !initial?.nutritionSource ? { db: 'kullanici' } : initial.nutritionSource)
    const aliasList = aliases.split(',').map((a) => a.trim()).filter(Boolean)
    const item: Ingredient = {
      id,
      name: name.trim(),
      category,
      defaultUnit,
      ...(num(density) ? { density: num(density) } : {}),
      ...(isCount && num(pieceWeight) ? { unitWeights: { [defaultUnit]: num(pieceWeight)! } } : {}),
      ...(hasNutrition ? { nutrition, nutritionSource } : {}),
      ...(aliasList.length ? { aliases: aliasList } : {}),
    }
    const errs = validateIngredient(item)
    const clash = [...catalog.ingredients.values()].find(
      (x) => x.id !== id && x.status === 'approved' && normalizeTr(x.name) === normalizeTr(item.name),
    )
    if (clash) errs.push(`"${clash.name}" adında bir malzeme zaten arşivde var`)
    if (mode === 'create' && catalog.ingredients.has(id)) errs.push(`"${catalog.ingredients.get(id)!.name}" zaten arşivde var`)
    if (errs.length) {
      setErrors(errs)
      return null
    }
    return item
  }

  const run = async (i: number) => {
    const item = build()
    if (!item) return
    if (actions[i].requireComplete) {
      const issues = approvalIssues(item)
      if (issues.length) return setErrors(['Onaylamadan önce tamamla:', ...issues])
    }
    setBusy(i)
    try {
      await actions[i].onSubmit(item)
      onClose()
    } catch {
      // Hata bildirimi işlemin kendisinde gösterilir; pencere açık kalır
    } finally {
      setBusy(null)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Vazgeç</Button>
          {actions.map((a, i) => (
            <Button key={a.label} variant={a.variant ?? 'primary'} onClick={() => run(i)} disabled={!name.trim() || busy !== null} icon={busy === i ? <Spinner /> : undefined}>
              {a.label}
            </Button>
          ))}
        </>
      }
    >
      <div className="space-y-4">
        {notice}
        <Field label="Adı">
          <Input value={name} onChange={(e) => setName(e.target.value)} autoFocus={mode === 'create'} placeholder="ör. Kinoa" />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Kategori">
            <Select value={category} onChange={(e) => setCategory(e.target.value)}>
              {INGREDIENT_CATEGORIES.map((c) => <option key={c}>{c}</option>)}
            </Select>
          </Field>
          <Field label="Varsayılan birim">
            <Select value={defaultUnit} onChange={(e) => setDefaultUnit(e.target.value)}>
              {UNIT_GROUPS.map((g) => (
                <optgroup key={g.label} label={g.label}>
                  {g.units.map((u) => <option key={u} value={u}>{UNITS[u].label}</option>)}
                </optgroup>
              ))}
            </Select>
          </Field>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Yoğunluk (g/ml)" hint="Bardak/kaşık → gram dönüşümü için. Su = 1">
            <Input inputMode="decimal" value={density} onChange={(e) => setDensity(e.target.value)} placeholder="ör. 0,85" />
          </Field>
          {isCount && (
            <Field label={`1 ${UNITS[defaultUnit].label} kaç gram?`}>
              <Input inputMode="decimal" value={pieceWeight} onChange={(e) => setPieceWeight(e.target.value)} placeholder="ör. 120" />
            </Field>
          )}
        </div>
        <NutritionLookup name={name} onPick={applyUsda} />
        {pickHint && <p className="-mt-2 rounded-lg bg-emerald-50 px-3 py-2 text-xs text-emerald-800 dark:bg-emerald-500/10 dark:text-emerald-200">{pickHint}</p>}
        <fieldset>
          <legend className="mb-1.5 text-sm font-medium text-stone-700 dark:text-stone-300">
            Besin değerleri (100 g için{actions.some((a) => a.requireComplete) ? '; onay için kcal, protein, karbonhidrat ve yağ zorunlu' : ', isteğe bağlı'})
          </legend>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-3">
            {NUTRIENT_KEYS.map((k) => (
              <label key={k} className="block">
                <span className="mb-0.5 block text-xs text-stone-500">
                  {NUTRIENTS[k].label} ({NUTRIENTS[k].unit})
                </span>
                <Input
                  inputMode="decimal"
                  value={n[k]}
                  onChange={(e) => {
                    setN({ ...n, [k]: e.target.value })
                    setNutritionEdited(true)
                    setPicked(null)
                  }}
                />
              </label>
            ))}
          </div>
          {!picked && initial?.nutritionSource?.db === 'usda-fdc' && !nutritionEdited && (
            <p className="mt-1.5 text-xs text-stone-500">Kaynak: USDA FoodData Central #{initial.nutritionSource.fdcId}</p>
          )}
        </fieldset>
        <Field label="Diğer adları (isteğe bağlı)" hint="Virgülle ayırın; aramada bulunmasını sağlar">
          <Input value={aliases} onChange={(e) => setAliases(e.target.value)} placeholder="ör. kinva" />
        </Field>
        {mode === 'edit' && initial?.id && <p className="text-xs text-stone-400">Kimlik: {initial.id} (tarifler bu kimlikle bağlı olduğu için değişmez)</p>}
        {errors.length > 0 && (
          <ul className="list-inside list-disc rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-500/10 dark:text-red-300">
            {errors.map((e) => <li key={e}>{e}</li>)}
          </ul>
        )}
      </div>
    </Modal>
  )
}

const PARAM_LABELS: Record<TechniqueParam, string> = { temp: 'Sıcaklık (°C)', duration: 'Süre', heat: 'Ateş seviyesi' }

export function TechniqueFormDialog({
  open,
  onClose,
  title,
  initial,
  mode,
  actions,
  notice,
}: {
  open: boolean
  onClose: () => void
  title: string
  initial?: Partial<Technique>
  mode: 'create' | 'edit'
  actions: FormAction<Technique>[]
  notice?: React.ReactNode
}) {
  const catalog = useCatalog()
  const [name, setName] = useState('')
  const [kind, setKind] = useState<TechniqueKind>('hazirlik')
  const [params, setParams] = useState<TechniqueParam[]>([])
  const [description, setDescription] = useState('')
  const [errors, setErrors] = useState<string[]>([])
  const [busy, setBusy] = useState<number | null>(null)
  useEffect(() => {
    if (!open) return
    setName(initial?.name ?? '')
    setKind(initial?.kind ?? 'hazirlik')
    setParams(initial?.params ?? [])
    setDescription(initial?.description ?? '')
    setErrors([])
    setBusy(null)
  }, [open, initial])
  const kinds = useMemo(() => Object.entries(TECHNIQUE_KINDS) as [TechniqueKind, { label: string }][], [])

  const build = (): Technique | null => {
    const id = mode === 'edit' && initial?.id ? initial.id : slugify(name)
    const item: Technique = { id, name: name.trim(), kind, params, ...(description.trim() ? { description: description.trim() } : {}) }
    const errs = validateTechnique(item)
    const clash = [...catalog.techniques.values()].find(
      (x) => x.id !== id && x.status === 'approved' && normalizeTr(x.name) === normalizeTr(item.name),
    )
    if (clash) errs.push(`"${clash.name}" adında bir teknik zaten arşivde var`)
    if (mode === 'create' && catalog.techniques.has(id)) errs.push(`"${catalog.techniques.get(id)!.name}" zaten arşivde var`)
    if (errs.length) {
      setErrors(errs)
      return null
    }
    return item
  }

  const run = async (i: number) => {
    const item = build()
    if (!item) return
    setBusy(i)
    try {
      await actions[i].onSubmit(item)
      onClose()
    } catch {
      // Hata bildirimi işlemin kendisinde gösterilir; pencere açık kalır
    } finally {
      setBusy(null)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Vazgeç</Button>
          {actions.map((a, i) => (
            <Button key={a.label} variant={a.variant ?? 'primary'} onClick={() => run(i)} disabled={!name.trim() || busy !== null} icon={busy === i ? <Spinner /> : undefined}>
              {a.label}
            </Button>
          ))}
        </>
      }
    >
      <div className="space-y-4">
        {notice}
        <Field label="Adı" hint="Emir kipinde yazın: Kavur, Buharda pişir…">
          <Input value={name} onChange={(e) => setName(e.target.value)} autoFocus={mode === 'create'} />
        </Field>
        <Field label="Tür">
          <Select value={kind} onChange={(e) => setKind(e.target.value as TechniqueKind)}>
            {kinds.map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
          </Select>
        </Field>
        <fieldset>
          <legend className="mb-1.5 text-sm font-medium text-stone-700 dark:text-stone-300">Adımda sorulacak ayarlar</legend>
          <div className="flex flex-wrap gap-2">
            {(Object.keys(PARAM_LABELS) as TechniqueParam[]).map((p) => (
              <label key={p} className="inline-flex cursor-pointer items-center gap-2 rounded-xl px-3 py-1.5 text-sm ring-1 ring-stone-300 has-checked:bg-brand-50 has-checked:ring-brand-400 dark:ring-stone-700 dark:has-checked:bg-brand-500/10">
                <input
                  type="checkbox"
                  className="accent-brand-600"
                  checked={params.includes(p)}
                  onChange={(e) => setParams(e.target.checked ? [...params, p] : params.filter((x) => x !== p))}
                />
                {PARAM_LABELS[p]}
              </label>
            ))}
          </div>
        </fieldset>
        <Field label="Açıklama (isteğe bağlı)">
          <Textarea value={description} onChange={(e) => setDescription(e.target.value)} maxLength={300} />
        </Field>
        {mode === 'edit' && initial?.id && <p className="text-xs text-stone-400">Kimlik: {initial.id} (tarifler bu kimlikle bağlı olduğu için değişmez)</p>}
        {errors.length > 0 && (
          <ul className="list-inside list-disc rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-500/10 dark:text-red-300">
            {errors.map((e) => <li key={e}>{e}</li>)}
          </ul>
        )}
      </div>
    </Modal>
  )
}

/** Arşivde olmayan bir malzemeyi kişisel arşive ekler. */
export function NewIngredientDialog({
  open,
  initialName = '',
  onClose,
  onCreated,
}: {
  open: boolean
  initialName?: string
  onClose: () => void
  onCreated?: (i: Ingredient) => void
}) {
  const add = useUser((s) => s.addCustomIngredient)
  const initial = useMemo(() => ({ name: initialName }), [initialName])
  return (
    <IngredientFormDialog
      open={open}
      onClose={onClose}
      title="Yeni malzeme"
      mode="create"
      initial={initial}
      notice={
        <p className="rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:bg-amber-500/10 dark:text-amber-200">
          Yeni malzemeyi hemen kendi tariflerinde kullanabilirsin. Ortak arşive girmesi için yönetici onayı gerekir.
        </p>
      }
      actions={[
        {
          label: 'Ekle',
          onSubmit: (item) => {
            add(item)
            toast('success', `"${item.name}" eklendi. Tarifi kaydettikten sonra tarif sayfasından veya Yönetim'den onaya gönder.`)
            onCreated?.(item)
          },
        },
      ]}
    />
  )
}

export function NewTechniqueDialog({
  open,
  initialName = '',
  onClose,
  onCreated,
}: {
  open: boolean
  initialName?: string
  onClose: () => void
  onCreated?: (t: Technique) => void
}) {
  const add = useUser((s) => s.addCustomTechnique)
  const initial = useMemo(() => ({ name: initialName }), [initialName])
  return (
    <TechniqueFormDialog
      open={open}
      onClose={onClose}
      title="Yeni teknik"
      mode="create"
      initial={initial}
      actions={[
        {
          label: 'Ekle',
          onSubmit: (item) => {
            add(item)
            toast('success', `"${item.name}" kişisel arşivine eklendi.`)
            onCreated?.(item)
          },
        },
      ]}
    />
  )
}
