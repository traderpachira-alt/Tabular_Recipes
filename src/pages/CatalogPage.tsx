import { useMemo, useState } from 'react'
import { Clock, Plus, Search, Send, Trash2, Pencil } from 'lucide-react'
import { INGREDIENT_CATEGORIES, TECHNIQUE_KINDS, UNITS, kindGroup, normalizeTr } from '../../shared/schema.js'
import { useCatalog, useUser } from '../lib/store'
import { itemKey, submitItem } from '../lib/suggest'
import { kindStyles } from '../lib/describe'
import type { Ingredient } from '../lib/types'
import { NewIngredientDialog } from '../components/CatalogDialogs'
import { EditIngredientDialog } from '../components/DataTasks'
import { useCanApprove } from '../components/UnsentPanel'
import { Badge, Button, Card, Input, PageHeader, Segmented, Select, cx } from '../components/ui'

const PARAM_LABEL: Record<string, string> = { temp: 'sıcaklık', duration: 'süre', heat: 'ateş' }

export default function CatalogPage() {
  const catalog = useCatalog()
  const [tab, setTab] = useState<'malzeme' | 'teknik'>('malzeme')
  const [q, setQ] = useState('')
  const [cat, setCat] = useState('')
  const [onlyPending, setOnlyPending] = useState(false)
  const [newIng, setNewIng] = useState(false)
  const removeIng = useUser((s) => s.removeCustomIngredient)
  const removeTech = useUser((s) => s.removeCustomTechnique)
  const canApprove = useCanApprove()
  const [editing, setEditing] = useState<Ingredient | null>(null)

  const ingredients = useMemo(() => {
    const nq = normalizeTr(q)
    return [...catalog.ingredients.values()]
      .filter((i) => !i.baseRecipeId)
      .filter((i) => (!cat || i.category === cat) && (!onlyPending || i.status === 'pending'))
      .filter((i) => !nq || [i.name, ...(i.aliases ?? [])].some((n) => normalizeTr(n).includes(nq)))
      .sort((a, b) => (a.status === b.status ? a.name.localeCompare(b.name, 'tr') : a.status === 'pending' ? -1 : 1))
  }, [catalog, q, cat, onlyPending])

  const techniques = useMemo(() => {
    const nq = normalizeTr(q)
    return [...catalog.techniques.values()]
      .filter((t) => (!cat || kindGroup(t.kind) === cat) && (!onlyPending || t.status === 'pending'))
      .filter((t) => !nq || normalizeTr(t.name).includes(nq))
      .sort((a, b) => (a.status === b.status ? a.name.localeCompare(b.name, 'tr') : a.status === 'pending' ? -1 : 1))
  }, [catalog, q, cat, onlyPending])

  const pendingCount = [...catalog.ingredients.values()].filter((x) => x.status === 'pending').length

  const submitted = useUser((s) => s.submitted)
  const propose = (item: Ingredient, type: 'ingredient') => void submitItem(type, item)
  const sentBadge = (type: 'ingredient' | 'technique', id: string) => {
    const s = submitted[itemKey(type, id)]
    if (!s) return null
    // number 0: yönetici ortak arşive eklememeyi seçti
    if (!s.number) return <Badge className="shrink-0">yalnızca kişisel</Badge>
    return (
      <a href={s.url} target="_blank" rel="noreferrer" className="shrink-0"><Badge tone="blue">gönderildi #{s.number}</Badge></a>
    )
  }

  return (
    <div>
      <PageHeader
        title="Arşiv"
        subtitle={
          tab === 'teknik'
            ? 'Adım yazarken öneri olarak çıkan teknikler. Listede olmayan bir işlemi tarifte doğrudan yazabilirsin; onay gerekmez.'
            : 'Tariflerde seçilebilen malzemeler. Yeni malzemeler yönetici onayından sonra herkese açılır.'
        }
        actions={tab === 'malzeme' ? <Button icon={<Plus size={16} />} onClick={() => setNewIng(true)}>Yeni malzeme</Button> : undefined}
      />

      {pendingCount > 0 && (
        <Card className="mb-6 border-l-4 border-amber-400 p-4">
          <p className="text-sm">
            <span className="font-semibold">{pendingCount} kişisel malzemen onay bekliyor.</span>{' '}
            Bunları kendi tariflerinde kullanabilirsin. Herkesin görmesi için yanındaki <Send size={13} className="inline" /> düğmesiyle yöneticiye gönder (GitHub hesabı gerekir).
          </p>
        </Card>
      )}

      <div className="mb-5 flex flex-col gap-3 lg:flex-row lg:items-center">
        <Segmented
          value={tab}
          onChange={(t) => { setTab(t); setCat('') }}
          options={[
            { value: 'malzeme', label: `Malzemeler (${catalog.ingredients.size})` },
            { value: 'teknik', label: `Teknikler (${catalog.techniques.size})` },
          ]}
        />
        <div className="relative flex-1">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Ara…" className="pl-9" />
        </div>
        <Select value={cat} onChange={(e) => setCat(e.target.value)} className="lg:w-56">
          <option value="">{tab === 'malzeme' ? 'Tüm kategoriler' : 'Tüm türler'}</option>
          {tab === 'malzeme'
            ? INGREDIENT_CATEGORIES.map((c) => <option key={c}>{c}</option>)
            : Object.entries(TECHNIQUE_KINDS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
        </Select>
        <label className="inline-flex items-center gap-2 whitespace-nowrap text-sm">
          <input type="checkbox" className="accent-brand-600" checked={onlyPending} onChange={(e) => setOnlyPending(e.target.checked)} />
          Onay bekleyenler
        </label>
      </div>

      {tab === 'malzeme' ? (
        <>
        <Card className="divide-y divide-stone-100 overflow-hidden sm:hidden dark:divide-stone-800">
          {ingredients.map((i) => (
            <div key={i.id} className="flex items-center gap-3 px-4 py-3">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 font-medium">
                  <span className="truncate">{i.name}</span>
                  {i.status === 'pending' && <Badge tone="amber">onay bekliyor</Badge>}
                </div>
                <div className="mt-0.5 truncate text-xs text-stone-500">
                  {i.category} · {UNITS[i.defaultUnit]?.label}
                  {i.nutrition?.kcal !== undefined && ` · ${i.nutrition.kcal} kcal/100 g`}
                </div>
                <div className="mt-1"><SourceBadge ing={i} /></div>
              </div>
              {i.status === 'pending' && (
                <div className="flex shrink-0 gap-1">
                  {sentBadge('ingredient', i.id) ?? <Button size="sm" variant="soft" aria-label="Onaya gönder" onClick={() => propose(i, 'ingredient')} icon={<Send size={15} />} />}
                  <Button size="sm" variant="ghost" aria-label="Sil" onClick={() => removeIng(i.id)} icon={<Trash2 size={15} />} />
                </div>
              )}
              {canApprove && i.status === 'approved' && (
                <Button size="sm" variant="ghost" aria-label={`${i.name} düzenle`} onClick={() => setEditing(i)} icon={<Pencil size={15} />} />
              )}
            </div>
          ))}
        </Card>
        <Card className="hidden overflow-hidden sm:block">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-stone-50 text-left text-xs font-semibold uppercase tracking-wide text-stone-500 dark:bg-stone-800/50">
                <tr>
                  <th className="px-4 py-3">Malzeme</th>
                  <th className="px-4 py-3">Kategori</th>
                  <th className="px-4 py-3">Varsayılan birim</th>
                  <th className="px-4 py-3 text-right">kcal / 100 g</th>
                  <th className="px-4 py-3 text-right">P / K / Y</th>
                  <th className="px-4 py-3">Kaynak</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 dark:divide-stone-800">
                {ingredients.map((i) => (
                  <tr key={i.id} className="hover:bg-stone-50/60 dark:hover:bg-stone-800/30">
                    <td className="px-4 py-2.5 font-medium">
                      {i.name}
                      {i.aliases?.length ? <span className="ml-2 text-xs font-normal text-stone-400">{i.aliases.join(', ')}</span> : null}
                    </td>
                    <td className="px-4 py-2.5 text-stone-600 dark:text-stone-400">{i.category}</td>
                    <td className="px-4 py-2.5 text-stone-600 dark:text-stone-400">{UNITS[i.defaultUnit]?.label}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums">{i.nutrition?.kcal?.toLocaleString('tr-TR', { maximumFractionDigits: 0 }) ?? '—'}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums text-stone-500">
                      {i.nutrition ? [i.nutrition.protein, i.nutrition.carb, i.nutrition.fat].map((v) => (v ?? 0).toLocaleString('tr-TR', { maximumFractionDigits: 1 })).join(' / ') : '—'}
                    </td>
                    <td className="px-4 py-2.5"><SourceBadge ing={i} /></td>
                    <td className="px-4 py-2.5 text-right">
                      {i.status === 'pending' && (
                        <div className="flex items-center justify-end gap-1">
                          <Badge tone="amber"><Clock size={11} /> onay bekliyor</Badge>
                          {sentBadge('ingredient', i.id) ?? <Button size="sm" variant="ghost" title="Onaya gönder" onClick={() => propose(i, 'ingredient')} icon={<Send size={14} />} />}
                          <Button size="sm" variant="ghost" title="Kişisel arşivden sil" onClick={() => removeIng(i.id)} icon={<Trash2 size={14} />} />
                        </div>
                      )}
                      {canApprove && i.status === 'approved' && (
                        <Button size="sm" variant="ghost" title="Arşivde düzenle (yönetici)" aria-label={`${i.name} düzenle`} onClick={() => setEditing(i)} icon={<Pencil size={14} />} />
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
        </>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {techniques.map((t) => (
            <Card key={t.id} className={cx('p-4', kindStyles[t.kind]?.cell)}>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2 font-semibold">
                    <span className={cx('size-2.5 rounded-full', kindStyles[t.kind]?.dot)} />
                    {t.name}
                  </div>
                  <div className="mt-1 text-xs text-stone-500">
                    {TECHNIQUE_KINDS[kindGroup(t.kind)].label}
                    {t.params.length > 0 && ` · ${t.params.map((p) => PARAM_LABEL[p]).join(', ')}`}
                  </div>
                  {t.description && <p className="mt-2 text-sm text-stone-600 dark:text-stone-400">{t.description}</p>}
                </div>
                {t.status === 'pending' && (
                  <div className="flex shrink-0 items-center gap-1">
                    <Badge>kişisel</Badge>
                    <Button size="sm" variant="ghost" title="Sil" onClick={() => removeTech(t.id)} icon={<Trash2 size={14} />} />
                  </div>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}

      <EditIngredientDialog editing={editing ? { item: editing } : null} onClose={() => setEditing(null)} />
      <NewIngredientDialog open={newIng} initialName={tab === 'malzeme' ? q : ''} onClose={() => setNewIng(false)} />
    </div>
  )
}

/** Besin değerinin kaynağı: USDA kaydına bağlantı, tahmini ya da kullanıcı girdisi */
function SourceBadge({ ing }: { ing: Ingredient }) {
  const s = ing.nutritionSource
  if (!ing.nutrition) return <Badge tone="red">besin değeri yok</Badge>
  if (s?.db === 'usda-fdc')
    return (
      <a
        href={`https://fdc.nal.usda.gov/food-details/${s.fdcId}/nutrients`}
        target="_blank"
        rel="noreferrer"
        title={`${s.description ?? ''}${s.note ? ` — ${s.note}` : ''}`}
      >
        <Badge tone="green">USDA{s.note ? ' ≈' : ''}</Badge>
      </a>
    )
  if (s?.db === 'kullanici') return <Badge tone="blue">kullanıcı</Badge>
  return <Badge tone="amber" className="whitespace-nowrap">tahmini</Badge>
}
