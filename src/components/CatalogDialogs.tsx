import { useEffect, useMemo, useState } from 'react'
import { INGREDIENT_CATEGORIES, TECHNIQUE_KINDS, UNITS, slugify, validateIngredient, validateTechnique } from '../../shared/schema.js'
import { UNIT_GROUPS } from '../lib/units'
import { toast, useCatalog, useUser } from '../lib/store'
import type { Ingredient, Technique, TechniqueKind, TechniqueParam } from '../lib/types'
import { Button, Field, Input, Modal, Select, Textarea } from './ui'

const num = (v: string) => (v.trim() === '' ? undefined : Number(v.replace(',', '.')))

/** Arşivde olmayan bir malzemeyi kişisel arşive ekler (onaya göndermek ayrı adımdır). */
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
  const catalog = useCatalog()
  const add = useUser((s) => s.addCustomIngredient)
  const [name, setName] = useState(initialName)
  const [category, setCategory] = useState('Diğer')
  const [defaultUnit, setDefaultUnit] = useState('g')
  const [density, setDensity] = useState('')
  const [pieceWeight, setPieceWeight] = useState('')
  const [n, setN] = useState({ kcal: '', protein: '', carb: '', fat: '' })
  const [errors, setErrors] = useState<string[]>([])

  useEffect(() => {
    if (open) {
      setName(initialName)
      setErrors([])
    }
  }, [open, initialName])

  const isCount = UNITS[defaultUnit]?.type === 'count'

  const submit = () => {
    const id = slugify(name)
    const nutrition = { kcal: num(n.kcal), protein: num(n.protein), carb: num(n.carb), fat: num(n.fat) }
    const item: Ingredient = {
      id,
      name: name.trim(),
      category,
      defaultUnit,
      ...(num(density) ? { density: num(density) } : {}),
      ...(isCount && num(pieceWeight) ? { unitWeights: { [defaultUnit]: num(pieceWeight)! } } : {}),
      ...(Object.values(nutrition).some((v) => v !== undefined) ? { nutrition } : {}),
    }
    const errs = validateIngredient(item)
    if (catalog.ingredients.has(id)) errs.push(`"${catalog.ingredients.get(id)!.name}" zaten arşivde var`)
    if (errs.length) return setErrors(errs)
    add(item)
    toast('success', `"${item.name}" kişisel arşivine eklendi. Herkesin görmesi için Arşiv sayfasından onaya gönderebilirsin.`)
    onCreated?.(item)
    onClose()
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Yeni malzeme"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Vazgeç</Button>
          <Button onClick={submit} disabled={!name.trim()}>Ekle</Button>
        </>
      }
    >
      <div className="space-y-4">
        <p className="rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:bg-amber-500/10 dark:text-amber-200">
          Yeni malzemeyi hemen kendi tariflerinde kullanabilirsin. Ortak arşive girmesi için yönetici onayı gerekir.
        </p>
        <Field label="Adı">
          <Input value={name} onChange={(e) => setName(e.target.value)} autoFocus placeholder="ör. Kinoa" />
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
        <fieldset>
          <legend className="mb-1.5 text-sm font-medium text-stone-700 dark:text-stone-300">Besin değerleri (100 g için, isteğe bağlı)</legend>
          <div className="grid grid-cols-4 gap-2">
            {(['kcal', 'protein', 'carb', 'fat'] as const).map((k) => (
              <Input
                key={k}
                inputMode="decimal"
                value={n[k]}
                onChange={(e) => setN({ ...n, [k]: e.target.value })}
                placeholder={{ kcal: 'kcal', protein: 'Protein', carb: 'Karb.', fat: 'Yağ' }[k]}
              />
            ))}
          </div>
        </fieldset>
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
  const catalog = useCatalog()
  const add = useUser((s) => s.addCustomTechnique)
  const [name, setName] = useState(initialName)
  const [kind, setKind] = useState<TechniqueKind>('hazirlik')
  const [params, setParams] = useState<TechniqueParam[]>([])
  const [description, setDescription] = useState('')
  const [errors, setErrors] = useState<string[]>([])
  useEffect(() => {
    if (open) {
      setName(initialName)
      setErrors([])
    }
  }, [open, initialName])
  const kinds = useMemo(() => Object.entries(TECHNIQUE_KINDS) as [TechniqueKind, { label: string }][], [])

  const submit = () => {
    const item: Technique = { id: slugify(name), name: name.trim(), kind, params, ...(description.trim() ? { description: description.trim() } : {}) }
    const errs = validateTechnique(item)
    if (catalog.techniques.has(item.id)) errs.push(`"${catalog.techniques.get(item.id)!.name}" zaten arşivde var`)
    if (errs.length) return setErrors(errs)
    add(item)
    toast('success', `"${item.name}" kişisel arşivine eklendi.`)
    onCreated?.(item)
    onClose()
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Yeni teknik"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Vazgeç</Button>
          <Button onClick={submit} disabled={!name.trim()}>Ekle</Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="Adı" hint="Emir kipinde yazın: Kavur, Buharda pişir…">
          <Input value={name} onChange={(e) => setName(e.target.value)} autoFocus />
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
        {errors.length > 0 && (
          <ul className="list-inside list-disc rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-500/10 dark:text-red-300">
            {errors.map((e) => <li key={e}>{e}</li>)}
          </ul>
        )}
      </div>
    </Modal>
  )
}
