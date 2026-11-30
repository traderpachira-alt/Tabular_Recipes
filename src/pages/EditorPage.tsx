import { useEffect, useMemo, useState } from 'react'
import { unitLabel } from '../lib/units'
import { AdminRecipeMeta } from '../components/AdminRecipeMeta'
import { useNavigate, useParams } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  GitMerge,
  ListChecks,
  ListPlus,
  Pencil,
  Save,
  Table2,
  Trash2,
  Undo2,
  Wand2,
  X,
} from 'lucide-react'
import { BASE_CATEGORY, CUISINES, RECIPE_CATEGORIES, TURKISH_REGIONS, UNITS, slugify, validateRecipe } from '../../shared/schema.js'
import { toast, useCatalog, useUser } from '../lib/store'
import { addStep, getRoots, insertStepAfter, insertStepBefore, isComplete, newId, removeIngredient, removeStep, updateStep } from '../lib/tree'
import { actionName, lineQuantity, nodeSummary, stepDetails, ingredientName } from '../lib/describe'
import type { Catalog, Recipe } from '../lib/types'
import { IngredientLineForm, StepForm } from '../components/EditorForms'
import { KindLegend, TabularView } from '../components/TabularView'
import { Badge, Button, Card, EmptyState, Field, Input, NumberStepper, Segmented, Select, Spinner, Textarea, cx } from '../components/ui'

const DRAFT_KEY = 'tabular-recipes:draft'

function emptyRecipe(): Recipe {
  const now = new Date().toISOString()
  return { id: '', title: '', servings: 4, ingredients: [], steps: [], tags: [], createdAt: now, updatedAt: now }
}

function loadDraft(): Recipe | null {
  try {
    const raw = localStorage.getItem(DRAFT_KEY)
    return raw ? (JSON.parse(raw) as Recipe) : null
  } catch {
    return null
  }
}

type Mode = 'sihirbaz' | 'tablo'

/** Editör, kişisel tarif yerine dışarıdan gelen bir tarifi (ör. yönetimdeki tarif önerisi) düzenlerken */
export interface ExternalEdit {
  recipe: Recipe
  title: string
  saveLabel: string
  onSave: (r: Recipe) => Promise<void>
  /** Yönetici ayarlarını (denendi etiketi, kaynak atfı) göster */
  admin?: boolean
}

export default function EditorPage({ external }: { external?: ExternalEdit } = {}) {
  const { id } = useParams()
  const navigate = useNavigate()
  const personal = useUser((s) => (id ? s.recipes[id] : undefined))
  const existing = external?.recipe ?? personal
  const saveRecipe = useUser((s) => s.saveRecipe)
  const customIngredients = useUser((s) => s.customIngredients)
  const [saving, setSaving] = useState(false)
  const [draft, setDraft] = useState<Recipe>(() => existing ?? loadDraft() ?? emptyRecipe())
  const [mode, setMode] = useState<Mode>(() => (existing ? 'tablo' : 'sihirbaz'))
  const catalog = useCatalog(draft)

  useEffect(() => {
    if (!id && !external) localStorage.setItem(DRAFT_KEY, JSON.stringify(draft))
  }, [draft, id, external])

  const errors = useMemo(() => {
    const sets = { ingredients: new Set(catalog.ingredients.keys()), techniques: new Set(catalog.techniques.keys()) }
    return validateRecipe({ ...draft, id: draft.id || 'taslak' }, sets)
  }, [draft, catalog])
  const complete = isComplete(draft)

  if (id && !existing && !external)
    return <EmptyState icon={<ClipboardList />} title="Tarif bulunamadı">Bu tarif senin tariflerin arasında yok.</EmptyState>

  const save = async () => {
    if (errors.length) return toast('error', errors[0])
    if (external) {
      // Öneriyle gelen ve bu düzenlemede eklenen yeni malzemeler tarifle birlikte taşınır
      const used = new Set(draft.ingredients.map((l) => l.ingredientId))
      const customs = new Map([...(external.recipe.customIngredients ?? []), ...customIngredients].map((i) => [i.id, i]))
      const embedded = [...customs.values()].filter((i) => used.has(i.id)).map(({ status: _s, ...i }) => i)
      setSaving(true)
      try {
        await external.onSave({ ...draft, updatedAt: new Date().toISOString(), customIngredients: embedded.length ? embedded : undefined })
      } finally {
        setSaving(false)
      }
      return
    }
    const rid = draft.id || `${slugify(draft.title) || 'tarif'}-${Math.random().toString(36).slice(2, 6)}`
    const saved = saveRecipe({ ...draft, id: rid })
    if (!id) localStorage.removeItem(DRAFT_KEY)
    toast('success', complete ? 'Tarif kaydedildi.' : 'Taslak olarak kaydedildi — tablo henüz tek bir sonuçta birleşmedi.')
    navigate(`/tarif/${saved.id}`)
  }

  const reset = () => {
    if (!confirm('Taslak silinsin mi?')) return
    localStorage.removeItem(DRAFT_KEY)
    setDraft(emptyRecipe())
  }

  return (
    <div className="pb-28">
      <div className="mb-5 flex flex-col gap-4 sm:mb-6 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{external ? external.title : id ? 'Tarifi düzenle' : 'Yeni tarif'}</h1>
          <p className="mt-1 text-stone-500">
            {mode === 'sihirbaz'
              ? 'Tarifini alıştığın gibi, adım adım gir; tablo kendiliğinden oluşsun.'
              : 'Tabloda kullanılmamış hücreleri seç, bir teknikle birleştir.'}
          </p>
        </div>
        <Segmented
          value={mode}
          onChange={setMode}
          options={[
            { value: 'sihirbaz', label: <><Wand2 size={15} /> Sihirbaz</> },
            { value: 'tablo', label: <><Table2 size={15} /> Tablo editörü</> },
          ]}
        />
      </div>

      {external?.admin && <AdminRecipeMeta draft={draft} setDraft={setDraft} original={external.recipe.attribution} />}

      {mode === 'sihirbaz' ? (
        <Wizard draft={draft} setDraft={setDraft} catalog={catalog} errors={errors} onSave={save} />
      ) : (
        <TableEditor draft={draft} setDraft={setDraft} catalog={catalog} />
      )}

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-stone-200 bg-white/90 pb-[env(safe-area-inset-bottom)] backdrop-blur dark:border-stone-800 dark:bg-stone-950/90">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3">
          <div className="min-w-0 flex-1 text-sm">
            {errors.length ? (
              <span className="flex items-center gap-1.5 text-amber-700 dark:text-amber-300">
                <AlertTriangle size={16} className="shrink-0" />
                <span className="truncate">{errors[0]}</span>
              </span>
            ) : complete ? (
              <span className="flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400">
                <CheckCircle2 size={16} /> Tarif tamamlandı
              </span>
            ) : (
              <span className="text-stone-500">
                {draft.ingredients.length} malzeme · {draft.steps.length} adım<span className="hidden sm:inline"> · {getRoots(draft).length} açık uç</span>
              </span>
            )}
          </div>
          {!id && !external && (
            <span className="hidden sm:block">
              <Button variant="ghost" onClick={reset} icon={<Trash2 size={16} />}>
                Taslağı sil
              </Button>
            </span>
          )}
          <Button onClick={save} disabled={errors.length > 0 || saving} icon={saving ? <Spinner /> : <Save size={16} />}>
            {external?.saveLabel ?? 'Kaydet'}
          </Button>
        </div>
      </div>
    </div>
  )
}

interface EditorProps {
  draft: Recipe
  setDraft: React.Dispatch<React.SetStateAction<Recipe>>
  catalog: Catalog
}

function InfoForm({ draft, setDraft }: Omit<EditorProps, 'catalog'>) {
  const [tags, setTags] = useState((draft.tags ?? []).join(', '))
  const set = (patch: Partial<Recipe>) =>
    setDraft((d) => {
      const next = { ...d, ...patch }
      for (const k of Object.keys(patch) as (keyof Recipe)[]) if (patch[k] === undefined) delete next[k]
      return next
    })
  const num = (v: string) => (v === '' ? undefined : Math.max(0, Number(v)))
  return (
    <div className="grid gap-4 sm:grid-cols-6">
      <Field label="Tarif adı" className="sm:col-span-4">
        <Input value={draft.title} onChange={(e) => set({ title: e.target.value })} placeholder="ör. Mercimek Çorbası" maxLength={120} />
      </Field>
      <Field label="Kategori" className="sm:col-span-2">
        <Select value={draft.category ?? ''} onChange={(e) => set({ category: e.target.value || undefined })}>
          <option value="">Seçiniz</option>
          {RECIPE_CATEGORIES.map((c) => <option key={c}>{c}</option>)}
        </Select>
      </Field>
      <Field label="Mutfak" className={draft.cuisine === 'turk' ? 'sm:col-span-3' : 'sm:col-span-6'}>
        <Select
          value={draft.cuisine ?? ''}
          onChange={(e) => set({ cuisine: e.target.value || undefined, ...(e.target.value !== 'turk' ? { region: undefined } : {}) })}
        >
          <option value="">Seçiniz</option>
          {CUISINES.map((c) => <option key={c.id} value={c.id}>{c.flag} {c.label}</option>)}
        </Select>
      </Field>
      {draft.cuisine === 'turk' && (
        <Field label="Yöre (isteğe bağlı)" className="sm:col-span-3">
          <Select value={draft.region ?? ''} onChange={(e) => set({ region: e.target.value || undefined })}>
            <option value="">Belirtilmemiş</option>
            {TURKISH_REGIONS.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}
          </Select>
        </Field>
      )}
      <Field label="Kısa açıklama" className="sm:col-span-6">
        <Textarea value={draft.description ?? ''} onChange={(e) => set({ description: e.target.value })} rows={2} maxLength={2000} />
      </Field>
      <Field label="Porsiyon" className="sm:col-span-2">
        <NumberStepper value={draft.servings} onChange={(v) => set({ servings: v })} label="kişilik" />
      </Field>
      <Field label="Hazırlık (dk)" className="sm:col-span-1">
        <Input inputMode="numeric" value={draft.prepMin ?? ''} onChange={(e) => set({ prepMin: num(e.target.value) })} />
      </Field>
      <Field label="Pişirme (dk)" className="sm:col-span-1">
        <Input inputMode="numeric" value={draft.cookMin ?? ''} onChange={(e) => set({ cookMin: num(e.target.value) })} />
      </Field>
      <Field label="Pişmiş ağırlık (g)" hint={draft.category === BASE_CATEGORY ? 'Temel tarifte zorunlu: toplam ağırlık' : 'İsteğe bağlı; 100 g yemekteki besin değeri için'} className="sm:col-span-2">
        <Input inputMode="numeric" value={draft.cookedWeightG ?? ''} onChange={(e) => set({ cookedWeightG: num(e.target.value) || undefined })} placeholder="ör. 1200" />
      </Field>
      {draft.category === BASE_CATEGORY && (
        <Field label="Verim" hint="Bu tarif ne kadar çıkarır? Diğer tariflerde bu birimle seçilir. Toplam ağırlığı da girmelisin." className="sm:col-span-6">
          <div className="flex gap-2">
            <Input
              inputMode="decimal"
              className="w-28"
              value={draft.yield?.amount ?? ''}
              onChange={(e) => {
                const a = Number(e.target.value.replace(',', '.'))
                set({ yield: a > 0 ? { amount: a, unit: draft.yield?.unit ?? 'ml' } : undefined })
              }}
              placeholder="ör. 1"
            />
            <Select value={draft.yield?.unit ?? 'ml'} onChange={(e) => set({ yield: { amount: draft.yield?.amount ?? 1, unit: e.target.value } })}>
              {['ml', 'l', 'g', 'kg', 'su-bardagi', 'yemek-kasigi', 'adet'].filter((u) => u in UNITS).map((u) => <option key={u} value={u}>{unitLabel(u)}</option>)}
            </Select>
          </div>
        </Field>
      )}
      <Field label="Etiketler" hint="Virgülle ayırın" className="sm:col-span-6">
        <Input
          value={tags}
          onChange={(e) => {
            setTags(e.target.value)
            set({ tags: e.target.value.split(',').map((t) => t.trim()).filter(Boolean).slice(0, 20) })
          }}
          placeholder="vejetaryen, pratik"
        />
      </Field>
    </div>
  )
}

function IngredientList({ draft, setDraft, catalog }: EditorProps) {
  const [editing, setEditing] = useState<string | null>(null)
  return (
    <div className="space-y-4">
      <IngredientLineForm
        catalog={catalog}
        onSubmit={(line) =>
          setDraft((d) => ({ ...d, ingredients: [...d.ingredients, { ...line, id: newId('i', d.ingredients.map((i) => i.id).concat(d.steps.map((s) => s.id))) }] }))
        }
      />
      {draft.ingredients.length === 0 ? (
        <p className="rounded-xl bg-stone-50 px-4 py-6 text-center text-sm text-stone-500 dark:bg-stone-800/40">
          Henüz malzeme yok. Yukarıdan arayarak seç; arşivde yoksa yeni malzeme olarak ekleyebilirsin.
        </p>
      ) : (
        <ul className="divide-y divide-stone-100 rounded-xl ring-1 ring-stone-200 dark:divide-stone-800 dark:ring-stone-800">
          {draft.ingredients.map((line) =>
            editing === line.id ? (
              <li key={line.id} className="bg-stone-50 p-3 dark:bg-stone-800/40">
                <IngredientLineForm
                  catalog={catalog}
                  initial={line}
                  submitLabel="Güncelle"
                  onCancel={() => setEditing(null)}
                  onSubmit={(l) => {
                    setDraft((d) => ({ ...d, ingredients: d.ingredients.map((x) => (x.id === line.id ? { ...l, id: line.id } : x)) }))
                    setEditing(null)
                  }}
                />
              </li>
            ) : (
              <li key={line.id} className="flex items-center gap-3 px-4 py-2.5">
                <span className="w-28 shrink-0 text-sm font-semibold tabular-nums">{lineQuantity(line, catalog, 'orijinal')}</span>
                <span className="flex-1 text-sm">
                  {ingredientName(catalog, line.ingredientId)}
                  {line.note && <span className="ml-2 text-xs text-stone-500">{line.note}</span>}
                  {catalog.ingredients.get(line.ingredientId)?.status === 'pending' && <Badge tone="amber" className="ml-2">onay bekliyor</Badge>}
                </span>
                <button className="rounded-lg p-1.5 text-stone-400 hover:bg-stone-100 hover:text-stone-700 dark:hover:bg-stone-800" onClick={() => setEditing(line.id)} aria-label="Düzenle">
                  <Pencil size={15} />
                </button>
                <button
                  className="rounded-lg p-1.5 text-stone-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-500/10"
                  onClick={() => setDraft((d) => removeIngredient(d, line.id))}
                  aria-label="Sil"
                >
                  <Trash2 size={15} />
                </button>
              </li>
            ),
          )}
        </ul>
      )}
    </div>
  )
}

const STAGES = [
  { key: 'bilgi', label: 'Bilgiler' },
  { key: 'malzeme', label: 'Malzemeler' },
  { key: 'adim', label: 'Adımlar' },
  { key: 'kontrol', label: 'Kontrol' },
]

function Wizard({ draft, setDraft, catalog, errors, onSave }: EditorProps & { errors: string[]; onSave: () => void }) {
  const [stage, setStage] = useState(0)
  const [insertAfter, setInsertAfter] = useState<string | null>(null)
  const roots = getRoots(draft)
  const [picked, setPicked] = useState<Set<string>>(new Set())
  const complete = isComplete(draft)

  // Seçimde artık kök olmayan düğümleri temizle
  useEffect(() => {
    setPicked((p) => new Set([...p].filter((x) => roots.includes(x))))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft])

  const canNext = stage === 0 ? draft.title.trim().length > 0 : stage === 1 ? draft.ingredients.length > 0 : true

  return (
    <div className="space-y-6">
      <ol className="grid grid-cols-4 gap-2">
        {STAGES.map((s, i) => (
          <li key={s.key}>
            <button
              type="button"
              onClick={() => setStage(i)}
              className={cx(
                'group flex w-full flex-col gap-2 text-left',
              )}
            >
              <span className={cx('h-1.5 rounded-full transition', i <= stage ? 'bg-brand-500' : 'bg-stone-200 dark:bg-stone-800')} />
              <span className={cx('text-xs font-semibold sm:text-sm', i === stage ? 'text-brand-700 dark:text-brand-300' : 'text-stone-500')}>
                <span className="hidden sm:inline">{i + 1}. </span>
                {s.label}
              </span>
            </button>
          </li>
        ))}
      </ol>

      {stage === 0 && (
        <Card className="p-5 sm:p-6">
          <InfoForm draft={draft} setDraft={setDraft} />
        </Card>
      )}

      {stage === 1 && (
        <Card className="p-5 sm:p-6">
          <h2 className="mb-1 font-semibold">Malzemeler</h2>
          <p className="mb-4 text-sm text-stone-500">Tarifteki malzemeleri sırasıyla ekle. Miktarı "1,5" veya "1 1/2" şeklinde yazabilirsin.</p>
          <IngredientList draft={draft} setDraft={setDraft} catalog={catalog} />
        </Card>
      )}

      {stage === 2 && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
          <Card className="h-fit p-5 sm:p-6">
            {complete ? (
              <div className="flex flex-col items-center py-6 text-center">
                <CheckCircle2 size={40} className="mb-2 text-emerald-500" />
                <h2 className="font-semibold">Tüm malzemeler tek sonuçta birleşti!</h2>
                <p className="mt-1 text-sm text-stone-500">İstersen son adımın üzerine yeni bir adım daha ekleyebilirsin.</p>
              </div>
            ) : null}
            <h2 className="mb-1 font-semibold">Adım {draft.steps.length + 1}</h2>
            <p className="mb-4 text-sm text-stone-500">1) Hangi malzemeleri veya ara ürünleri kullanıyorsun? 2) Onlarla ne yapıyorsun?</p>
            <div className="mb-5 space-y-1.5">
              {roots.length === 0 && <p className="text-sm text-stone-500">Önce malzeme ekle.</p>}
              {roots.map((r) => {
                const isStep = draft.steps.some((s) => s.id === r)
                return (
                  <label
                    key={r}
                    className="flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2 text-sm ring-1 ring-inset ring-stone-200 transition has-checked:bg-brand-50 has-checked:ring-brand-400 hover:ring-brand-300 dark:ring-stone-800 dark:has-checked:bg-brand-500/10"
                  >
                    <input
                      type="checkbox"
                      className="size-4 accent-brand-600"
                      checked={picked.has(r)}
                      onChange={(e) => {
                        const n = new Set(picked)
                        if (e.target.checked) n.add(r)
                        else n.delete(r)
                        setPicked(n)
                      }}
                    />
                    <span className="flex-1">{nodeSummary(draft, r, catalog)}</span>
                    {isStep && <Badge tone="blue">ara ürün</Badge>}
                  </label>
                )
              })}
            </div>
            <StepForm
              catalog={catalog}
              submitLabel="Adımı ekle"
              disabled={picked.size === 0}
              disabledHint="Önce yukarıdan en az bir öğe seç"
              onSubmit={(f) => {
                setDraft((d) => addStep(d, { ...f, inputs: [...picked] }))
                setPicked(new Set())
              }}
            />
          </Card>
          <div className="space-y-4">
            <Card className="p-4">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="text-sm font-semibold">Canlı önizleme</h3>
                <KindLegend />
              </div>
              {draft.ingredients.length ? (
                <TabularView recipe={draft} catalog={catalog} compact />
              ) : (
                <p className="py-6 text-center text-sm text-stone-500">Malzeme eklediğinde tablo burada oluşur.</p>
              )}
            </Card>
            {draft.steps.length > 0 && (
              <Card className="p-4">
                <h3 className="mb-2 text-sm font-semibold">Eklenen adımlar</h3>
                <ol className="space-y-1">
                  {draft.steps.map((s, i) => (
                    <li key={s.id}>
                    <div className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm hover:bg-stone-50 dark:hover:bg-stone-800/50">
                      <span className="grid size-6 shrink-0 place-items-center rounded-full bg-stone-100 text-xs font-semibold dark:bg-stone-800">{i + 1}</span>
                      <span className="flex-1">
                        {nodeSummary(draft, s.id, catalog)}
                        {stepDetails(s).length > 0 && <span className="ml-1 text-xs text-stone-500">· {stepDetails(s).join(' · ')}</span>}
                      </span>
                      <button
                        className="rounded-lg p-1 text-stone-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-500/10"
                        onClick={() => setDraft((d) => removeStep(d, s.id))}
                        aria-label="Adımı kaldır"
                        title="Adımı kaldır (girdileri serbest kalır)"
                      >
                        <Undo2 size={15} />
                      </button>
                      <button
                        className={cx('rounded-lg p-1 hover:bg-brand-50 hover:text-brand-700 dark:hover:bg-brand-500/10', insertAfter === s.id ? 'text-brand-600' : 'text-stone-400')}
                        onClick={() => setInsertAfter(insertAfter === s.id ? null : s.id)}
                        aria-label="Sonrasına adım ekle"
                        title="Bu adımın sonrasına yeni adım ekle"
                      >
                        <ListPlus size={15} />
                      </button>
                    </div>
                    {insertAfter === s.id && (
                      <div className="mb-2 ml-8 mt-1 rounded-xl bg-stone-50 p-3 ring-1 ring-stone-200 dark:bg-stone-800/40 dark:ring-stone-700">
                        <p className="mb-3 text-xs text-stone-500">
                          <strong>{nodeSummary(draft, s.id, catalog)}</strong> sonrasına eklenecek işlem:
                        </p>
                        <StepForm
                          catalog={catalog}
                          submitLabel="Araya ekle"
                          secondary={<Button variant="ghost" onClick={() => setInsertAfter(null)}>Vazgeç</Button>}
                          onSubmit={(f) => {
                            setDraft((d) => insertStepAfter(d, s.id, f))
                            setInsertAfter(null)
                          }}
                        />
                      </div>
                    )}
                    </li>
                  ))}
                </ol>
              </Card>
            )}
          </div>
        </div>
      )}

      {stage === 3 && (
        <Card className="p-5 sm:p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-xl font-bold">{draft.title || 'Adsız tarif'}</h2>
              <p className="text-sm text-stone-500">{draft.servings} kişilik{draft.category ? ` · ${draft.category}` : ''}</p>
            </div>
            <KindLegend />
          </div>
          {draft.ingredients.length > 0 && <TabularView recipe={draft} catalog={catalog} />}
          <div className="mt-5 space-y-2">
            {errors.map((e) => (
              <p key={e} className="flex items-center gap-2 text-sm text-red-600"><AlertTriangle size={15} /> {e}</p>
            ))}
            {!complete && (
              <p className="flex items-center gap-2 text-sm text-amber-700 dark:text-amber-300">
                <AlertTriangle size={15} /> Tabloda {getRoots(draft).length} açık uç var. Kaydedebilirsin ama tarif taslak sayılır.
              </p>
            )}
          </div>
          <div className="mt-5 flex justify-end">
            <Button size="lg" onClick={onSave} disabled={errors.length > 0} icon={<Save size={18} />}>Tarifi kaydet</Button>
          </div>
        </Card>
      )}

      <div className="flex justify-between">
        <Button variant="secondary" onClick={() => setStage((s) => s - 1)} disabled={stage === 0} icon={<ArrowLeft size={16} />}>
          Geri
        </Button>
        {stage < STAGES.length - 1 && (
          <Button onClick={() => setStage((s) => s + 1)} disabled={!canNext}>
            {STAGES[stage + 1].label} <ArrowRight size={16} />
          </Button>
        )}
      </div>
    </div>
  )
}

function TableEditor({ draft, setDraft, catalog }: EditorProps) {
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [focused, setFocused] = useState<string | null>(null)
  const [showInfo, setShowInfo] = useState(!draft.title)
  const roots = getRoots(draft)

  useEffect(() => {
    setSelected((p) => new Set([...p].filter((x) => roots.includes(x))))
    setFocused((f) => (f && (draft.ingredients.some((i) => i.id === f) || draft.steps.some((s) => s.id === f)) ? f : null))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft])

  const onCellClick = (nodeId: string, isRoot: boolean) => {
    if (isRoot) {
      const n = new Set(selected)
      if (n.has(nodeId)) n.delete(nodeId)
      else n.add(nodeId)
      setSelected(n)
      setFocused(null)
    } else {
      setSelected(new Set())
      setFocused(nodeId === focused ? null : nodeId)
    }
  }

  const editTarget = focused ?? (selected.size === 1 ? [...selected][0] : null)
  const editLine = draft.ingredients.find((i) => i.id === editTarget)
  const editStep = draft.steps.find((s) => s.id === editTarget)
  const sheetOpen = selected.size > 0 || !!editLine || !!editStep
  // Telefonda panel önce küçük açılır, böylece tabloda seçim yapmaya devam edilebilir
  const [expanded, setExpanded] = useState(false)
  useEffect(() => { if (!sheetOpen) setExpanded(false) }, [sheetOpen])
  useEffect(() => { if (focused) setExpanded(true) }, [focused])
  const closeSheet = () => { setSelected(new Set()); setFocused(null) }
  const sheetLabel = selected.size > 0 ? `${selected.size} öğe seçili` : editLine ? 'Malzemeyi düzenle' : 'Adımı düzenle'

  return (
    <div className="space-y-5">
      <Card className="p-5">
        <button type="button" className="flex w-full items-center justify-between text-left" onClick={() => setShowInfo(!showInfo)}>
          <span>
            <span className="font-semibold">{draft.title || 'Adsız tarif'}</span>
            <span className="ml-2 text-sm text-stone-500">{draft.servings} kişilik</span>
          </span>
          <span className="text-sm font-medium text-brand-700 dark:text-brand-300">{showInfo ? 'Gizle' : 'Bilgileri düzenle'}</span>
        </button>
        {showInfo && <div className="mt-5"><InfoForm draft={draft} setDraft={setDraft} /></div>}
      </Card>

      <Card className="p-5">
        <h2 className="mb-3 text-sm font-semibold">Malzeme ekle</h2>
        <IngredientLineForm
          catalog={catalog}
          onSubmit={(line) =>
            setDraft((d) => ({ ...d, ingredients: [...d.ingredients, { ...line, id: newId('i', d.ingredients.map((i) => i.id).concat(d.steps.map((s) => s.id))) }] }))
          }
        />
      </Card>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <Card className="p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-stone-500">
              <span className="font-medium text-stone-700 dark:text-stone-300">Kesik çerçeveli</span> hücreler henüz kullanılmadı: seç ve birleştir. Diğer hücrelere tıklayıp düzenleyebilirsin.
            </p>
            <KindLegend />
          </div>
          {draft.ingredients.length ? (
            <TabularView recipe={draft} catalog={catalog} selected={selected} focused={focused} onCellClick={onCellClick} />
          ) : (
            <EmptyState icon={<Table2 />} title="Tablo boş">Yukarıdan malzeme ekleyerek başla.</EmptyState>
          )}
        </Card>

        <div
          className={cx(
            'lg:sticky lg:top-20 lg:h-fit',
            sheetOpen &&
              'max-lg:fixed max-lg:inset-x-0 max-lg:bottom-0 max-lg:z-40 max-lg:max-h-[70vh] max-lg:overflow-y-auto max-lg:overscroll-contain max-lg:rounded-t-3xl max-lg:border-t max-lg:border-stone-200 max-lg:bg-stone-50 max-lg:px-3 max-lg:pb-[calc(0.75rem+env(safe-area-inset-bottom))] max-lg:shadow-[0_-16px_40px_rgba(0,0,0,0.18)] dark:max-lg:border-stone-800 dark:max-lg:bg-stone-900',
          )}
        >
          {sheetOpen && (
            <div className="sticky top-0 z-10 -mx-3 flex items-center gap-2 bg-stone-50 px-4 pb-2 pt-3 lg:hidden dark:bg-stone-900">
              <span className="flex-1 text-sm font-semibold">{sheetLabel}</span>
              <Button size="sm" variant={expanded ? 'ghost' : 'primary'} onClick={() => setExpanded(!expanded)}>
                {expanded ? 'Küçült' : selected.size > 0 ? 'İşlem seç' : 'Düzenle'}
              </Button>
              <button type="button" className="rounded-full p-1.5 text-stone-500 hover:bg-stone-200 dark:hover:bg-stone-800" onClick={closeSheet} aria-label="Kapat">
                <X size={18} />
              </button>
            </div>
          )}
          <div className={cx('space-y-4', sheetOpen && !expanded && 'max-lg:hidden')}>
          {selected.size > 0 && (
            <Card className="p-4">
              <div className="mb-3 flex items-center gap-2">
                <GitMerge size={16} className="text-brand-600" />
                <h3 className="text-sm font-semibold">
                  {selected.size === 1 ? 'Seçili öğeye işlem uygula' : `${selected.size} öğeyi birleştir`}
                </h3>
              </div>
              <ul className="mb-4 space-y-1 text-xs text-stone-600 dark:text-stone-400">
                {[...selected].map((s) => <li key={s}>• {nodeSummary(draft, s, catalog)}</li>)}
              </ul>
              <StepForm
                catalog={catalog}
                submitLabel={selected.size === 1 ? 'Uygula' : 'Birleştir'}
                secondary={<Button variant="ghost" onClick={() => setSelected(new Set())}>Seçimi temizle</Button>}
                onSubmit={(f) => {
                  setDraft((d) => addStep(d, { ...f, inputs: [...selected] }))
                  setSelected(new Set())
                }}
              />
            </Card>
          )}

          {(editLine || editStep) && (
            <NodeEditor
              key={editTarget!}
              draft={draft}
              setDraft={setDraft}
              catalog={catalog}
              nodeId={editTarget!}
              isRoot={roots.includes(editTarget!)}
              onDone={closeSheet}
            />
          )}

          {selected.size === 0 && !editLine && !editStep && (
            <Card className="p-5 text-sm text-stone-500">
              <ListChecks className="mb-2 text-brand-500" />
              <p className="font-medium text-stone-700 dark:text-stone-300">Nasıl çalışır?</p>
              <ol className="mt-2 list-inside list-decimal space-y-1">
                <li>Birlikte işlenecek malzemeleri (veya ara ürünleri) tabloda seç.</li>
                <li>Açılan panelde tekniği seç, gerekirse süre/sıcaklık gir.</li>
                <li>"Birleştir" ile yeni sütun oluşur. Tek bir sonuç kalana kadar devam et.</li>
              </ol>
            </Card>
          )}
          </div>
        </div>
      </div>
    </div>
  )
}

type NodeMode = 'duzenle' | 'sonra' | 'once'

/**
 * Tablodaki bir hücrenin (malzeme veya adım) paneli: düzenleme, sonrasına adım ekleme
 * ve (adımlar için) öncesine adım ekleme. Böylece kaydedilmiş bir tarifte işlemlerin arasına yeni işlem girilebilir.
 */
function NodeEditor({
  draft,
  setDraft,
  catalog,
  nodeId,
  isRoot,
  onDone,
}: EditorProps & { nodeId: string; isRoot: boolean; onDone: () => void }) {
  const line = draft.ingredients.find((i) => i.id === nodeId)
  const step = draft.steps.find((s) => s.id === nodeId)
  const [mode, setMode] = useState<NodeMode>('duzenle')
  const [chosen, setChosen] = useState<Set<string>>(() => new Set(step?.inputs ?? []))
  if (!line && !step) return null

  // Kök düğümün "sonrası", seçim panelindeki "işlem uygula" ile aynıdır; burada tekrar gösterme
  const modes: { value: NodeMode; label: string }[] = [
    { value: 'duzenle', label: 'Düzenle' },
    ...(!isRoot ? [{ value: 'sonra' as const, label: 'Sonrasına ekle' }] : []),
    ...(step ? [{ value: 'once' as const, label: 'Öncesine ekle' }] : []),
  ]
  const summary = nodeSummary(draft, nodeId, catalog)
  const parent = draft.steps.find((s) => s.inputs.includes(nodeId))

  return (
    <Card className="p-4">
      <h3 className="mb-1 flex items-center gap-2 text-sm font-semibold">
        <Pencil size={15} /> {line ? 'Malzeme' : 'Adım'}: <span className="truncate font-normal">{summary}</span>
      </h3>
      {modes.length > 1 && (
        <div className="mb-4 mt-3">
          <Segmented value={mode} onChange={setMode} options={modes} size="sm" />
        </div>
      )}

      {mode === 'duzenle' && line && (
        <>
          <IngredientLineForm
            layout="stack"
            catalog={catalog}
            initial={line}
            submitLabel="Güncelle"
            onSubmit={(l) => {
              setDraft((d) => ({ ...d, ingredients: d.ingredients.map((x) => (x.id === line.id ? { ...l, id: x.id } : x)) }))
              onDone()
            }}
          />
          <Button variant="ghost" className="mt-2 text-red-600" icon={<Trash2 size={15} />} onClick={() => { setDraft((d) => removeIngredient(d, line.id)); onDone() }}>
            Malzemeyi sil
          </Button>
        </>
      )}

      {mode === 'duzenle' && step && (
        <StepForm
          catalog={catalog}
          initial={step}
          submitLabel="Güncelle"
          secondary={
            <Button variant="ghost" className="text-red-600" icon={<Undo2 size={15} />} onClick={() => { setDraft((d) => removeStep(d, step.id)); onDone() }}>
              Adımı kaldır
            </Button>
          }
          onSubmit={(f) => {
            setDraft((d) => updateStep(d, step.id, { techniqueId: undefined, label: undefined, kind: undefined, tempC: undefined, durationMin: undefined, heat: undefined, note: undefined, then: undefined, ...f }))
            onDone()
          }}
        />
      )}

      {mode === 'sonra' && (
        <>
          <p className="mb-3 rounded-lg bg-sky-50 px-3 py-2 text-xs text-sky-800 dark:bg-sky-500/10 dark:text-sky-200">
            Yeni işlem <strong>{summary}</strong> ile{' '}
            {parent ? <><strong>{actionName(catalog, parent)}</strong> arasına</> : 'sonuna'} eklenir.
          </p>
          <StepForm
            catalog={catalog}
            submitLabel="Araya ekle"
            onSubmit={(f) => {
              setDraft((d) => insertStepAfter(d, nodeId, f))
              toast('success', 'Adım araya eklendi.')
              onDone()
            }}
          />
        </>
      )}

      {mode === 'once' && step && (
        <>
          <p className="mb-2 text-xs text-stone-500">
            Hangi girdiler önce ayrıca işlensin? Hepsini seçersen yeni işlem bu adımın hemen öncesine girer.
          </p>
          <div className="mb-4 space-y-1.5">
            {step.inputs.map((inp) => (
              <label
                key={inp}
                className="flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2 text-sm ring-1 ring-inset ring-stone-200 has-checked:bg-brand-50 has-checked:ring-brand-400 dark:ring-stone-800 dark:has-checked:bg-brand-500/10"
              >
                <input
                  type="checkbox"
                  className="size-4 accent-brand-600"
                  checked={chosen.has(inp)}
                  onChange={(e) => {
                    const n = new Set(chosen)
                    if (e.target.checked) n.add(inp)
                    else n.delete(inp)
                    setChosen(n)
                  }}
                />
                <span className="flex-1">{nodeSummary(draft, inp, catalog)}</span>
              </label>
            ))}
          </div>
          <StepForm
            catalog={catalog}
            submitLabel="Araya ekle"
            disabled={chosen.size === 0}
            disabledHint="En az bir girdi seç"
            onSubmit={(f) => {
              setDraft((d) => insertStepBefore(d, step.id, [...chosen], f))
              toast('success', 'Adım araya eklendi.')
              onDone()
            }}
          />
        </>
      )}
    </Card>
  )
}
