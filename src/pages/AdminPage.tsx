import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Check, ExternalLink, Inbox, Pencil, RefreshCw, ShieldCheck, X } from 'lucide-react'
import { APPROVE_LABEL, parseIssueBody, type SuggestionPayload } from '../../shared/suggestion.js'
import { TECHNIQUE_KINDS, UNITS, baseIngredientId, validateRecipe } from '../../shared/schema.js'
import { computeNutrition } from '../lib/calc'
import { attributionLabel, cuisineLabel } from '../lib/describe'
import { toast, useCatalog, usePublicData, useUser } from '../lib/store'
import { addLabel, listSuggestionIssues, readGist, recipeFile, rejectIssue, REPO, updateSuggestionIssue, type Issue } from '../lib/github'
import { IngredientFormDialog, TechniqueFormDialog } from '../components/CatalogDialogs'
import type { Ingredient, Recipe, Technique } from '../lib/types'
import { CompletionNotice, UnsentPanel, useCanApprove, useUnsent } from '../components/UnsentPanel'
import { DataTasks } from '../components/DataTasks'
import { approvalIssues } from '../../shared/schema.js'
import { TabularView } from '../components/TabularView'
import { Badge, Button, Card, EmptyState, PageHeader, Spinner, cx } from '../components/ui'

export default function AdminPage() {
  const auth = useUser((s) => s.auth)
  const [issues, setIssues] = useState<Issue[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(() => {
    setIssues(null)
    setError(null)
    listSuggestionIssues(auth?.token)
      .then(setIssues)
      .catch((e) => setError((e as Error).message))
  }, [auth?.token])
  useEffect(load, [load])

  // Yöneticiysen kendi önerilerini doğrudan onaylayabilirsin
  const canApprove = useCanApprove()
  const unsent = useUnsent()

  // Koleksiyona göre gruplama: bir seti topluca incele / onayla
  const collections = usePublicData((s) => s.collections)
  const [setFilter, setSetFilter] = useState<string | null>(null)
  const collectionOf = (i: Issue) => {
    const p = parseIssueBody(i.body)
    return p?.type === 'recipe-inline' ? (p.recipe.collection ?? '') : ''
  }
  const sets = useMemo(() => {
    const counts = new Map<string, number>()
    for (const i of issues ?? []) counts.set(collectionOf(i), (counts.get(collectionOf(i)) ?? 0) + 1)
    return [...counts].map(([id, n]) => ({ id, n, title: id ? (collections.find((c) => c.id === id)?.title ?? id) : 'Koleksiyonsuz' }))
  }, [issues, collections])
  const shown = setFilter === null ? issues : issues?.filter((i) => collectionOf(i) === setFilter)
  const [bulk, setBulk] = useState(false)
  const approveAll = async () => {
    const todo = (shown ?? []).filter((i) => !i.labels.some((l) => l.name === APPROVE_LABEL))
    if (!auth || !todo.length || !confirm(`${todo.length} öneri onaylanacak. Temel tarifler ve yeni malzemeler önce işlenir. Devam edilsin mi?`)) return
    setBulk(true)
    try {
      for (const i of todo) await addLabel(i.number, APPROVE_LABEL, auth.token)
      toast('success', `${todo.length} öneri onaylandı; birkaç dakika içinde galeriye eklenir. Hatalı olan olursa issue'sunda açıklanır.`)
    } catch (e) {
      toast('error', (e as Error).message)
    } finally {
      setBulk(false)
      load()
    }
  }

  return (
    <div>
      <PageHeader
        title="Yönetim"
        subtitle={<>Bekleyen öneriler · <a className="underline" href={`https://github.com/${REPO}/issues`} target="_blank" rel="noreferrer">{REPO}</a></>}
        actions={<Button variant="secondary" icon={<RefreshCw size={16} />} onClick={load}>Yenile</Button>}
      />
      <Card className="mb-6 flex gap-3 p-4 text-sm text-stone-600 dark:text-stone-400">
        <ShieldCheck className="shrink-0 text-brand-600" />
        <p>
          Her öneride üç seçeneğin var: <strong>Düzenle</strong> ile yazım hatalarını ve ürün bilgilerini (kategori, birim, besin değerleri…)
          düzeltip kaydedebilir ya da hemen onaylayabilirsin; <strong>Onayla</strong> olduğu gibi kabul eder; <strong>Reddet</strong> ortak
          arşive eklemez. Onaylanan kayıtlar birkaç dakika içinde herkesin arşivinde görünür.
          {!auth && <> İşlem yapmak için <Link className="font-medium underline" to="/ayarlar">GitHub hesabını bağla</Link>.</>}
        </p>
      </Card>
      {canApprove && (
        <div className="mb-6">
          <DataTasks />
        </div>
      )}
      <div className="mb-6">
        <UnsentPanel
          entries={unsent}
          canApprove={canApprove}
          title={`Senin henüz gönderilmemiş ${unsent.length} kaydın var`}
          description={
            canApprove
              ? 'Tariflerinde eklediğin yeni malzeme/teknikler. "Onayla" öneriyi açar ve hemen onaylar; birkaç dakika içinde ortak arşive girer.'
              : 'Tariflerinde eklediğin yeni malzeme/teknikler. "Gönder" ile yöneticiye ilet; aşağıdaki bekleyen öneriler listesine düşer.'
          }
        />
      </div>
      <h2 className="mb-3 text-lg font-semibold">Bekleyen öneriler</h2>
      {error && <EmptyState icon={<X />} title="Öneriler yüklenemedi">{error}</EmptyState>}
      {!issues && !error && <div className="grid place-items-center py-16"><Spinner /></div>}
      {issues?.length === 0 && <EmptyState icon={<Inbox />} title="Bekleyen öneri yok">Yeni öneriler burada listelenir.</EmptyState>}
      {sets.length > 1 && (
        <div className="mb-4 flex flex-wrap items-center gap-1.5">
          {[{ id: null as string | null, n: issues?.length ?? 0, title: 'Tümü' }, ...sets].map((x) => (
            <button
              key={x.id ?? 'all'}
              onClick={() => setSetFilter(x.id)}
              className={cx(
                'rounded-full px-3 py-1 text-sm font-medium transition',
                setFilter === x.id ? 'bg-stone-900 text-white dark:bg-white dark:text-stone-900' : 'bg-white text-stone-600 ring-1 ring-stone-200 dark:bg-stone-900 dark:text-stone-300 dark:ring-stone-800',
              )}
            >
              {x.title} <span className="opacity-60">{x.n}</span>
            </button>
          ))}
        </div>
      )}
      {canApprove && setFilter !== null && (shown?.length ?? 0) > 1 && (
        <Card className="mb-4 flex flex-wrap items-center justify-between gap-3 p-4 text-sm">
          <span>Bu setteki önerileri tek tek inceledikten sonra hepsini birden onaylayabilirsin.</span>
          <Button size="sm" icon={bulk ? <Spinner /> : <Check size={14} />} disabled={bulk} onClick={approveAll}>Setteki {shown!.length} öneriyi onayla</Button>
        </Card>
      )}
      <div className="space-y-4">
        {shown?.map((i) => <SuggestionCard key={i.number} issue={i} onDone={load} />)}
      </div>
    </div>
  )
}

function SuggestionCard({ issue, onDone }: { issue: Issue; onDone: () => void }) {
  const auth = useUser((s) => s.auth)
  const collections = usePublicData((s) => s.collections)
  const collectionTitle = (id: string) => collections.find((c) => c.id === id)?.title ?? id
  const [payload, setPayload] = useState<SuggestionPayload | null>(() => parseIssueBody(issue.body))
  const [busy, setBusy] = useState(false)
  const [editing, setEditing] = useState(false)
  const [completing, setCompleting] = useState<string[] | null>(null)
  const approved = issue.labels.some((l) => l.name === APPROVE_LABEL)
  const isIngredient = payload?.type === 'ingredient' || payload?.type === 'ingredient-edit'
  const editable = isIngredient || payload?.type === 'technique'

  const approve = async () => {
    if (!auth) return
    await addLabel(issue.number, APPROVE_LABEL, auth.token)
    toast('success', 'Onaylandı; birkaç dakika içinde ortak arşive eklenir.')
    onDone()
  }

  const act = async (kind: 'approve' | 'reject') => {
    if (!auth) return
    // Besin değeri ya da gram dönüşümü eksik malzeme önerisi onaylanamaz: önce düzenle
    if (kind === 'approve' && (payload?.type === 'ingredient' || payload?.type === 'ingredient-edit')) {
      const issues = approvalIssues(payload.item)
      if (issues.length) {
        setCompleting(issues)
        return setEditing(true)
      }
    }
    let reason = ''
    if (kind === 'reject') {
      const r = prompt('Ret gerekçesi (isteğe bağlı, öneren kişi görür):')
      if (r === null) return
      reason = r
    }
    setBusy(true)
    try {
      if (kind === 'approve') await approve()
      else {
        await rejectIssue(issue.number, reason, auth.token)
        toast('success', 'Öneri reddedildi.')
        onDone()
      }
    } catch (e) {
      toast('error', (e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  /** Düzeltilmiş öneriyi issue'ya yazar; istenirse ardından onaylar. */
  const saveEdit = async (item: Ingredient | Technique, thenApprove: boolean) => {
    if (!auth || !payload || payload.type === 'recipe' || payload.type === 'recipe-delete') return
    const next = { type: payload.type, item } as SuggestionPayload
    try {
      await updateSuggestionIssue(issue.number, next, auth.token)
      setPayload(next)
      if (thenApprove) await approve()
      else toast('success', 'Öneri güncellendi.')
    } catch (e) {
      toast('error', (e as Error).message)
      throw e
    }
  }
  const editActions = [
    { label: 'Kaydet', variant: 'secondary' as const, onSubmit: (item: Ingredient | Technique) => saveEdit(item, false) },
    { label: 'Kaydet ve onayla', requireComplete: true, onSubmit: (item: Ingredient | Technique) => saveEdit(item, true) },
  ]

  return (
    <Card className="p-5">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Badge tone={payload?.type === 'recipe-delete' ? 'red' : payload?.type === 'recipe' || payload?.type === 'recipe-inline' ? 'brand' : payload?.type === 'technique' ? 'blue' : 'green'}>
              {payload?.type === 'recipe' || payload?.type === 'recipe-inline' ? 'Tarif' : payload?.type === 'technique' ? 'Teknik' : payload?.type === 'recipe-delete' ? 'Tarif kaldırma' : payload?.type === 'ingredient' ? 'Malzeme' : payload?.type === 'ingredient-edit' ? 'Malzeme düzeltme' : 'Bilinmiyor'}
            </Badge>
            {payload?.type === 'recipe-inline' && payload.replaces && <Badge tone="violet">Güncelleme</Badge>}
            {payload?.type === 'recipe-inline' && payload.recipe.category === 'Temel Tarif' && <Badge tone="violet">Temel tarif</Badge>}
            {payload?.type === 'recipe-inline' && payload.recipe.collection && <Badge>{collectionTitle(payload.recipe.collection)}</Badge>}
            {payload?.type === 'recipe-inline' && payload.recipe.review && <Badge tone="violet">Denendi</Badge>}
            {approved && <Badge tone="amber">işleniyor…</Badge>}
            {(payload?.type === 'ingredient' || payload?.type === 'ingredient-edit') && approvalIssues(payload.item).length > 0 && <Badge tone="red">besin değerleri eksik</Badge>}
            <span className="text-xs text-stone-500">#{issue.number} · @{issue.user.login} · {new Date(issue.created_at).toLocaleDateString('tr-TR')}</span>
          </div>
          <h3 className="mt-1 font-semibold">
            {payload?.type === 'recipe-inline'
              ? payload.recipe.title
              : payload?.type === 'recipe-delete'
                ? payload.title
              : payload && payload.type !== 'recipe'
                ? payload.item.name
                : issue.title.replace(/^\[Öneri\]\s*/, '')}
          </h3>
        </div>
        <div className="flex w-full flex-wrap gap-2 sm:w-auto">
          <a href={issue.html_url} target="_blank" rel="noreferrer" title="GitHub'da aç">
            <Button size="sm" variant="ghost" icon={<ExternalLink size={14} />} aria-label="GitHub'da aç" />
          </a>
          {editable && (
            <Button size="sm" variant="secondary" className="flex-1 sm:flex-none" disabled={!auth || busy || approved} icon={<Pencil size={14} />} onClick={() => setEditing(true)}>
              Düzenle
            </Button>
          )}
          {payload?.type === 'recipe-inline' && (
            <Link to={`/yonetim/oneri/${issue.number}`} className={cx('flex-1 sm:flex-none', (!auth || approved) && 'pointer-events-none opacity-60')}>
              <Button size="sm" variant="secondary" className="w-full" icon={<Pencil size={14} />}>Düzenle</Button>
            </Link>
          )}
          <Button size="sm" variant="secondary" className="flex-1 text-red-600 sm:flex-none" disabled={!auth || busy} icon={<X size={14} />} onClick={() => act('reject')}>
            Reddet
          </Button>
          <Button size="sm" className="flex-1 sm:flex-none" disabled={!auth || busy || !payload || approved} icon={busy ? <Spinner /> : <Check size={14} />} onClick={() => act('approve')}>
            Onayla
          </Button>
        </div>
      </div>
      {payload ? <PayloadPreview payload={payload} /> : <p className="text-sm text-red-600">Issue gövdesi geçerli bir öneri içermiyor.</p>}
      {(payload?.type === 'ingredient' || payload?.type === 'ingredient-edit') && (
        <IngredientFormDialog
          open={editing}
          onClose={() => {
            setEditing(false)
            setCompleting(null)
          }}
          title="Öneriyi düzenle"
          mode="edit"
          initial={payload.item}
          actions={editActions}
          notice={completing && <CompletionNotice issues={completing} />}
        />
      )}
      {payload?.type === 'technique' && (
        <TechniqueFormDialog open={editing} onClose={() => setEditing(false)} title="Öneriyi düzenle" mode="edit" initial={payload.item} actions={editActions} />
      )}
    </Card>
  )
}

function PayloadPreview({ payload }: { payload: SuggestionPayload }) {
  if (payload.type === 'ingredient' || payload.type === 'ingredient-edit') {
    const i = payload.item
    return (
      <dl className="grid grid-cols-2 gap-x-6 gap-y-1 text-sm sm:grid-cols-4">
        <dt className="text-stone-500">Ad</dt><dd>{i.name}</dd>
        <dt className="text-stone-500">Kategori</dt><dd>{i.category}</dd>
        <dt className="text-stone-500">Birim</dt><dd>{UNITS[i.defaultUnit]?.label ?? i.defaultUnit}</dd>
        <dt className="text-stone-500">Yoğunluk</dt><dd>{i.density ?? '—'}</dd>
        <dt className="text-stone-500">Adet ağırlığı</dt><dd>{i.unitWeights ? Object.entries(i.unitWeights).map(([u, w]) => `${u}: ${w} g`).join(', ') : '—'}</dd>
        <dt className="text-stone-500">kcal/100 g</dt><dd>{i.nutrition?.kcal ?? '—'}</dd>
      </dl>
    )
  }
  if (payload.type === 'technique') {
    const t = payload.item
    return (
      <p className="text-sm">
        <strong>{t.name}</strong> · {TECHNIQUE_KINDS[t.kind]?.label ?? t.kind} · ayarlar: {t.params?.join(', ') || 'yok'}
        {t.description && <span className="block text-stone-500">{t.description}</span>}
      </p>
    )
  }
  if (payload.type === 'recipe-inline') return <InlineRecipePreview recipe={payload.recipe} />
  if (payload.type === 'recipe-delete') return <DeletePreview recipeId={payload.recipeId} reason={payload.reason} />
  return <RecipePreview gistId={payload.gistId} recipeId={payload.recipeId} updatedAt={payload.updatedAt} />
}

/** Silme önerisi: hangi tarif, nerede kullanılıyor (temel tarifse onay reddedilir) */
function DeletePreview({ recipeId, reason }: { recipeId: string; reason?: string }) {
  const gallery = usePublicData((s) => s.gallery)
  const target = gallery.find((r) => r.id === recipeId)
  const bid = baseIngredientId(recipeId)
  const users = gallery.filter((r) => r.id !== recipeId && r.ingredients.some((l) => l.ingredientId === bid))
  return (
    <div className="space-y-1 text-sm">
      {target ? (
        <p>
          Galeriden kaldırılacak: <Link to={`/tarif/${recipeId}`} className="font-medium text-brand-700 hover:underline dark:text-brand-300">{target.title}</Link>
          <span className="text-stone-500"> · {target.category}</span>
        </p>
      ) : (
        <p className="text-stone-500">Bu tarif galeride artık yok; onaylanırsa değişiklik yapılmaz.</p>
      )}
      {reason && <p className="text-stone-600 dark:text-stone-400">Gerekçe: {reason}</p>}
      {users.length > 0 && (
        <p className="rounded-lg bg-red-50 px-3 py-2 text-red-800 dark:bg-red-500/10 dark:text-red-200">
          Temel tarif olarak kullanılıyor: {users.map((u) => u.title).join(', ')}. Bu haliyle onaylanırsa silme reddedilir.
        </p>
      )}
    </div>
  )
}

/** Issue içinde gelen tarif: tablo, porsiyon kalorisi, kaynak ve tarifle gelecek yeni malzemeler */
function InlineRecipePreview({ recipe }: { recipe: Recipe }) {
  const catalog = useCatalog(recipe)
  const n = useMemo(() => computeNutrition(recipe, catalog), [recipe, catalog])
  const newIngredients = (recipe.customIngredients ?? []).filter((i) => catalog.ingredients.get(i.id)?.status !== 'approved')
  const sets = { ingredients: new Set(catalog.ingredients.keys()), techniques: new Set(catalog.techniques.keys()) }
  const errors = validateRecipe(recipe, sets)
  return (
    <div className="space-y-3">
      <p className="text-sm text-stone-600 dark:text-stone-400">
        {recipe.servings} kişilik{recipe.category ? ` · ${recipe.category}` : ''}{cuisineLabel(recipe) ? ` · ${cuisineLabel(recipe)}` : ''} · porsiyon ≈{' '}
        <strong>{Math.round(n.perServing.kcal)} kcal</strong> (kapsama %{Math.round(n.coverage * 100)})
      </p>
      {recipe.description && <p className="text-sm text-stone-500">{recipe.description}</p>}
      {recipe.attribution && (
        <p className="text-xs text-stone-500">
          {attributionLabel(recipe.attribution)}: {recipe.attribution.url ? <a className="underline" href={recipe.attribution.url} target="_blank" rel="noreferrer">{recipe.attribution.text}</a> : recipe.attribution.text}
          {recipe.attribution.license && ` · ${recipe.attribution.license}`}
        </p>
      )}
      {newIngredients.length > 0 && (
        <p className="text-sm">
          <span className="font-medium">Tarifle birlikte arşive eklenecek: </span>
          {newIngredients.map((i) => `${i.name}${approvalIssues(i).length ? ' (eksik bilgi!)' : ''}`).join(', ')}
        </p>
      )}
      {errors.length > 0 && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{errors.join(' · ')}</p>}
      <TabularView recipe={recipe} catalog={catalog} compact />
    </div>
  )
}

function RecipePreview({ gistId, recipeId, updatedAt }: { gistId: string; recipeId: string; updatedAt: string }) {
  const [recipe, setRecipe] = useState<Recipe | null>(null)
  const [error, setError] = useState<string | null>(null)
  const catalog = useCatalog(recipe)
  useEffect(() => {
    readGist(gistId)
      .then((g) => {
        const f = g.files[recipeFile(recipeId)]
        if (!f?.content) throw new Error('Tarif Gist içinde bulunamadı')
        setRecipe(JSON.parse(f.content))
      })
      .catch((e) => setError((e as Error).message))
  }, [gistId, recipeId])
  if (error) return <p className="text-sm text-red-600">{error}</p>
  if (!recipe) return <Spinner />
  return (
    <div className="space-y-3">
      {recipe.updatedAt !== updatedAt && (
        <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:bg-amber-500/10 dark:text-amber-200">
          Tarif öneriden sonra değiştirilmiş; onaylanırsa Action reddedecek.
        </p>
      )}
      {(recipe.customIngredients?.length || recipe.customTechniques?.length) ? (
        <p className="text-sm">
          <span className="font-medium">Tarifle birlikte arşive eklenecek yeni kayıtlar: </span>
          {[...(recipe.customIngredients ?? []).map((i) => i.name), ...(recipe.customTechniques ?? []).map((t) => t.name)].join(', ')}
        </p>
      ) : null}
      <TabularView recipe={recipe} catalog={catalog} compact />
    </div>
  )
}
