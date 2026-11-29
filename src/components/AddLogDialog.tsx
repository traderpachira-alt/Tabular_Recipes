import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertTriangle, Minus, Plus } from 'lucide-react'
import { normalizeTr } from '../../shared/schema.js'
import { toast, useCatalog, usePublicData, useUser } from '../lib/store'
import { MEALS, defaultMeal, ingredientEntryNutrition, localDate, recipeEntryNutrition, type MealKey } from '../lib/log'
import type { Recipe } from '../lib/types'
import { Combobox, type ComboItem } from './Combobox'
import { ingredientItems, parseAmount, UnitSelect } from './EditorForms'
import { Button, Field, Input, Modal, Segmented, cx } from './ui'

const fmtKcal = (v?: number) => (v === undefined ? '—' : Math.round(v).toLocaleString('tr-TR'))

/** Yarımşar artan porsiyon seçici (0,5 – 20) */
function PortionStepper({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  return (
    <div className="inline-flex items-center rounded-xl bg-white ring-1 ring-stone-300 dark:bg-stone-900 dark:ring-stone-700">
      <button type="button" aria-label="Azalt" className="p-2.5 text-stone-500 disabled:opacity-40" disabled={value <= 0.5} onClick={() => onChange(Math.max(0.5, value - 0.5))}>
        <Minus size={16} />
      </button>
      <span className="min-w-24 text-center text-sm font-semibold tabular-nums">{value.toLocaleString('tr-TR')} porsiyon</span>
      <button type="button" aria-label="Artır" className="p-2.5 text-stone-500 disabled:opacity-40" disabled={value >= 20} onClick={() => onChange(Math.min(20, value + 0.5))}>
        <Plus size={16} />
      </button>
    </div>
  )
}

export function AddLogDialog({
  open,
  onClose,
  recipe: presetRecipe,
  date: presetDate,
  meal: presetMeal,
}: {
  open: boolean
  onClose: () => void
  /** Tarif sayfasından açıldıysa o tarif */
  recipe?: Recipe
  date?: string
  meal?: MealKey
}) {
  const myRecipes = useUser((s) => s.recipes)
  const gallery = usePublicData((s) => s.gallery)
  const addLog = useUser((s) => s.addLog)
  const [tab, setTab] = useState<'tarif' | 'malzeme'>('tarif')
  const [recipeId, setRecipeId] = useState<string | null>(null)
  const [portions, setPortions] = useState(1)
  const [ingredientId, setIngredientId] = useState<string | null>(null)
  const [amount, setAmount] = useState('')
  const [unit, setUnit] = useState('g')
  const [meal, setMeal] = useState<MealKey>(defaultMeal())
  const [date, setDate] = useState(localDate())

  useEffect(() => {
    if (!open) return
    setTab('tarif')
    setRecipeId(presetRecipe?.id ?? null)
    setPortions(1)
    setIngredientId(null)
    setAmount('')
    setMeal(presetMeal ?? defaultMeal())
    setDate(presetDate ?? localDate())
  }, [open, presetRecipe, presetDate, presetMeal])

  // Seçilebilecek tarifler: önce kendi tariflerin, sonra galeri (aynı id tekrar edilmez)
  const allRecipes = useMemo(() => {
    const map = new Map<string, Recipe>()
    Object.values(myRecipes).forEach((r) => map.set(r.id, r))
    gallery.forEach((r) => map.has(r.id) || map.set(r.id, r))
    if (presetRecipe) map.set(presetRecipe.id, presetRecipe)
    return map
  }, [myRecipes, gallery, presetRecipe])
  const recipeItems: ComboItem[] = useMemo(
    () =>
      [...allRecipes.values()]
        .sort((a, b) => a.title.localeCompare(b.title, 'tr'))
        .map((r) => ({ id: r.id, label: r.title, group: myRecipes[r.id] ? 'Tariflerim' : 'Galeri', keywords: [normalizeTr(r.category ?? '')] })),
    [allRecipes, myRecipes],
  )

  const recipe = recipeId ? allRecipes.get(recipeId) : undefined
  const catalog = useCatalog(recipe)
  const ingItems = useMemo(() => ingredientItems(catalog), [catalog])
  const ingredient = ingredientId ? catalog.ingredients.get(ingredientId) : undefined
  const parsed = parseAmount(amount)

  const preview = useMemo(() => {
    if (tab === 'tarif' && recipe) return recipeEntryNutrition(recipe, catalog, portions)
    if (tab === 'malzeme' && ingredient && parsed && parsed > 0) return ingredientEntryNutrition(ingredient, parsed, unit)
    return null
  }, [tab, recipe, catalog, portions, ingredient, parsed, unit])

  const canAdd = tab === 'tarif' ? !!recipe && !!preview : !!ingredient && !!parsed && parsed > 0 && !!preview

  const add = () => {
    if (!preview) return
    if (tab === 'tarif' && recipe) {
      const p = preview as ReturnType<typeof recipeEntryNutrition>
      addLog({ date, meal, kind: 'recipe', title: recipe.title, recipeId: recipe.id, portions, nutrition: p.nutrition, coverage: p.coverage })
    } else if (ingredient && parsed) {
      addLog({ date, meal, kind: 'ingredient', title: ingredient.name, ingredientId: ingredient.id, amount: parsed, unit, nutrition: preview.nutrition })
    }
    toast('success', `${MEALS.find((m) => m.key === meal)!.label} öğününe eklendi (${fmtKcal(preview.nutrition.kcal)} kcal).`)
    onClose()
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Günlüğe ekle"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Vazgeç</Button>
          <Button onClick={add} disabled={!canAdd}>Ekle{preview?.nutrition.kcal !== undefined ? ` · ${fmtKcal(preview.nutrition.kcal)} kcal` : ''}</Button>
        </>
      }
    >
      <div className="space-y-4">
        {!presetRecipe && (
          <Segmented
            value={tab}
            onChange={setTab}
            options={[
              { value: 'tarif', label: 'Tariften' },
              { value: 'malzeme', label: 'Tek malzeme' },
            ]}
          />
        )}

        {tab === 'tarif' ? (
          <>
            {presetRecipe ? (
              <p className="text-lg font-semibold">{presetRecipe.title}</p>
            ) : (
              <Field label="Tarif">
                <Combobox items={recipeItems} value={recipeId} onChange={setRecipeId} placeholder="Tarif ara…" />
              </Field>
            )}
            {recipe && (
              <Field label={`Ne kadar yedin? (tarif ${recipe.servings} porsiyonluk)`}>
                <PortionStepper value={portions} onChange={setPortions} />
              </Field>
            )}
            {!presetRecipe && (
              <p className="text-xs text-stone-500">
                Aradığın tarif yok mu?{' '}
                <Link to="/yeni" onClick={onClose} className="font-medium text-brand-700 underline dark:text-brand-300">Yeni tarif ekle</Link>; kaydettikten sonra
                buradan seçebilirsin. Tek bir yiyecek için "Tek malzeme" sekmesini kullan.
              </p>
            )}
          </>
        ) : (
          <>
            <Field label="Malzeme">
              <Combobox
                items={ingItems}
                value={ingredientId}
                onChange={(id) => {
                  setIngredientId(id)
                  const ing = catalog.ingredients.get(id)
                  if (ing) setUnit(ing.defaultUnit)
                }}
                placeholder="ör. Elma, Yoğurt, Ekmek…"
              />
            </Field>
            <div className="grid grid-cols-2 gap-2">
              <Input value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="Miktar" inputMode="decimal" aria-label="Miktar" />
              <UnitSelect value={unit} onChange={setUnit} />
            </div>
            {ingredient && parsed && parsed > 0 && !preview && (
              <p className="flex items-start gap-1.5 text-xs text-amber-700 dark:text-amber-300">
                <AlertTriangle size={14} className="mt-px shrink-0" />
                Bu miktar grama çevrilemiyor ya da malzemenin besin değeri yok; gram veya malzemenin kendi birimini dene.
              </p>
            )}
          </>
        )}

        <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
          <div>
            <span className="mb-1.5 block text-sm font-medium text-stone-700 dark:text-stone-300" id="meal-label">Öğün</span>
            <div className="flex flex-wrap gap-1.5" role="group" aria-labelledby="meal-label">
              {MEALS.map((m) => (
                <button
                  key={m.key}
                  type="button"
                  onClick={() => setMeal(m.key)}
                  aria-pressed={meal === m.key}
                  className={cx(
                    'rounded-lg px-2.5 py-1.5 text-sm ring-1 ring-inset',
                    meal === m.key ? 'bg-brand-600 text-white ring-brand-600' : 'ring-stone-300 dark:ring-stone-700',
                  )}
                >
                  {m.emoji} {m.label}
                </button>
              ))}
            </div>
          </div>
          <Field label="Tarih">
            <Input type="date" value={date} max={localDate()} onChange={(e) => e.target.value && setDate(e.target.value)} />
          </Field>
        </div>

        {preview && (
          <div className="grid grid-cols-4 gap-2 rounded-xl bg-stone-50 p-3 text-center dark:bg-stone-800/40">
            {(
              [
                ['kcal', 'kcal', 0],
                ['protein', 'protein', 1],
                ['carb', 'karb.', 1],
                ['fat', 'yağ', 1],
              ] as const
            ).map(([k, label, d]) => (
              <div key={k}>
                <div className="text-lg font-bold tabular-nums">{(preview.nutrition[k] ?? 0).toLocaleString('tr-TR', { maximumFractionDigits: d })}</div>
                <div className="text-xs text-stone-500">{k === 'kcal' ? label : `${label} (g)`}</div>
              </div>
            ))}
          </div>
        )}
        {tab === 'tarif' && preview && 'coverage' in preview && preview.coverage < 0.95 && (
          <p className="flex items-start gap-1.5 text-xs text-amber-700 dark:text-amber-300">
            <AlertTriangle size={14} className="mt-px shrink-0" />
            Bu tarifin besin hesabı eksik (%{Math.round(preview.coverage * 100)}); gerçek değer daha yüksek olabilir.
          </p>
        )}
      </div>
    </Modal>
  )
}
