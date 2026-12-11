import { useEffect, useMemo, useState } from 'react'
import { isBaseRecipe, usedBaseRecipes } from '../lib/base'
import { baseIngredientId } from '../../shared/schema.js'
import { formatQuantity } from '../lib/units'
import { createPortal } from 'react-dom'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import {
  ChefHat,
  NotebookPen,
  CookingPot,
  Maximize2,
  X,
  Clock,
  Copy,
  Flame,
  UserRound,
  Link2,
  Pencil,
  Download,
  Send,
  Trash2,
  Users,
  Wallet,
  BadgeCheck,
  Layers,
} from 'lucide-react'
import { slugify } from '../../shared/schema.js'
import { toast, useCatalog, usePublicData, useUser } from '../lib/store'
import { createSuggestionIssue, readGist, recipeFile, suggestionUrl, writeGistFiles } from '../lib/github'
import { computeCost, formatMoney, scaleRecipe } from '../lib/calc'
import { attributionLabel, cuisineLabel, formatDate, formatDuration, lineQuantity } from '../lib/describe'
import { isComplete } from '../lib/tree'
import type { Catalog, Recipe, UnitMode } from '../lib/types'
import { KindLegend, TabularView } from '../components/TabularView'
import { ExportDialog } from '../components/ExportDialog'
import { AddLogDialog } from '../components/AddLogDialog'
import { NutritionPanel } from '../components/NutritionPanel'
import { UnsentPanel, useCanApprove, useUnsent } from '../components/UnsentPanel'
import { Badge, Button, Card, EmptyState, NumberStepper, Segmented, Spinner } from '../components/ui'

type Source = 'mine' | 'gallery' | 'shared'

export function RecipeRoute() {
  const { id = '' } = useParams()
  const mine = useUser((s) => s.recipes[id])
  const gallery = usePublicData((s) => s.gallery.find((r) => r.id === id))
  const loaded = usePublicData((s) => s.loaded)
  if (mine) return <RecipeDetail recipe={mine} source="mine" />
  if (gallery) return <RecipeDetail recipe={gallery} source="gallery" />
  if (!loaded) return <div className="grid place-items-center py-20"><Spinner /></div>
  return <EmptyState icon={<ChefHat />} title="Tarif bulunamadı">Bağlantı hatalı olabilir veya tarif silinmiş.</EmptyState>
}

/** Gist'te paylaşılmış bir tarifi okur. */
export function useSharedRecipe(gistId: string, recipeId: string) {
  const [state, setState] = useState<{ recipe?: Recipe; error?: string }>({})
  useEffect(() => {
    readGist(gistId)
      .then((g) => {
        const f = g.files[recipeFile(recipeId)]
        if (!f?.content) throw new Error('Tarif bu paylaşımda bulunamadı.')
        const recipe = JSON.parse(f.content) as Recipe
        setState({ recipe: { ...recipe, author: recipe.author ?? g.owner?.login } })
      })
      .catch((e) => setState({ error: (e as Error).message }))
  }, [gistId, recipeId])
  return state
}

export function SharedRecipeRoute() {
  const { gistId = '', recipeId = '' } = useParams()
  const state = useSharedRecipe(gistId, recipeId)
  if (state.error) return <EmptyState icon={<ChefHat />} title="Paylaşılan tarif açılamadı">{state.error}</EmptyState>
  if (!state.recipe) return <div className="grid place-items-center py-20"><Spinner /></div>
  return <RecipeDetail recipe={state.recipe} source="shared" />
}

function RecipeDetail({ recipe, source }: { recipe: Recipe; source: Source }) {
  const navigate = useNavigate()
  const catalog = useCatalog(recipe)
  const unitMode = useUser((s) => s.unitMode)
  const setUnitMode = useUser((s) => s.setUnitMode)
  const canEditGallery = useCanApprove()
  const prices = useUser((s) => s.prices)
  const auth = useUser((s) => s.auth)
  const saveRecipe = useUser((s) => s.saveRecipe)
  const deleteRecipe = useUser((s) => s.deleteRecipe)
  const [servings, setServings] = useState(recipe.servings)
  useEffect(() => setServings(recipe.servings), [recipe.id, recipe.servings])

  const scaled = useMemo(() => scaleRecipe(recipe, servings), [recipe, servings])
  const cost = useMemo(() => computeCost(scaled, catalog, prices), [scaled, catalog, prices])
  const complete = isComplete(recipe)
  const loc = useLocation()
  const cookPath = source === 'shared' ? `${loc.pathname}/pisir` : `/pisir/${recipe.id}`
  const [busy, setBusy] = useState(false)
  const [fullscreen, setFullscreen] = useState(false)
  const [exporting, setExporting] = useState(false)
  const [logging, setLogging] = useState(false)

  // Yazdırırken geniş tabloyu sığdır: dikey A4'e (≈700 px) sığmıyorsa yatay sayfa (≈1040 px) ve gerekirse küçült
  useEffect(() => {
    const fit = () =>
      document.querySelectorAll<HTMLElement>('[data-print-fit]').forEach((el) => {
        const w = el.querySelector('table')?.scrollWidth ?? 0
        if (w <= 700) return
        const style = document.createElement('style')
        style.id = 'print-landscape'
        style.textContent = '@page { size: A4 landscape; }'
        document.head.appendChild(style)
        if (w > 1040) el.style.setProperty('zoom', String(1040 / w))
      })
    const reset = () => {
      document.getElementById('print-landscape')?.remove()
      document.querySelectorAll<HTMLElement>('[data-print-fit]').forEach((el) => el.style.removeProperty('zoom'))
    }
    window.addEventListener('beforeprint', fit)
    window.addEventListener('afterprint', reset)
    return () => {
      window.removeEventListener('beforeprint', fit)
      window.removeEventListener('afterprint', reset)
    }
  }, [])
  useEffect(() => {
    if (!fullscreen) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = prev }
  }, [fullscreen])

  const copyToMine = () => {
    const now = new Date().toISOString()
    const { author: _a, ...rest } = recipe as Recipe & { source?: unknown }
    const { source: _s, ...clean } = rest as Recipe & { source?: unknown }
    const r = saveRecipe({ ...clean, id: `${slugify(recipe.title) || 'tarif'}-${Math.random().toString(36).slice(2, 6)}`, createdAt: now, updatedAt: now })
    toast('success', 'Tarif kendi tariflerine kopyalandı.')
    navigate(`/duzenle/${r.id}`)
  }

  const shareLink = auth ? `${location.origin}${location.pathname}#/paylasim/${auth.gistId}/${recipe.id}` : ''

  const share = async () => {
    try {
      await navigator.clipboard.writeText(shareLink)
      toast('success', 'Paylaşım bağlantısı kopyalandı. Bağlantıya sahip herkes tarifi görebilir.')
    } catch {
      prompt('Paylaşım bağlantısı:', shareLink)
    }
  }

  const proposeToGallery = async () => {
    if (!auth) return
    setBusy(true)
    try {
      // Önerinin Gist'teki güncel sürümü işaret ettiğinden emin ol
      await writeGistFiles(auth.gistId, auth.token, { [recipeFile(recipe.id)]: JSON.stringify(recipe, null, 2) })
      window.open(
        suggestionUrl({ type: 'recipe', gistId: auth.gistId, recipeId: recipe.id, updatedAt: recipe.updatedAt, title: recipe.title }),
        '_blank',
        'noopener',
      )
      toast('info', 'GitHub sayfasında "Submit new issue" ile öneriyi gönder. Yönetici onayından sonra galeride yayınlanır.')
    } catch (e) {
      toast('error', (e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const gallery = usePublicData((s) => s.gallery)
  /** Yönetici: galeriden kaldırma önerisi açar; Yönetim sayfasında onaylanınca Action siler */
  const proposeDelete = async () => {
    if (!auth) return
    const bid = baseIngredientId(recipe.id)
    const users = gallery.filter((r) => r.id !== recipe.id && r.ingredients.some((l) => l.ingredientId === bid))
    if (users.length) {
      toast('error', `Bu temel tarif şu tariflerde kullanılıyor: ${users.map((u) => u.title).join(', ')}. Önce onlardan çıkarın.`)
      return
    }
    const reason = prompt(`"${recipe.title}" arşivden kaldırılsın mı?\n\nKaldırma önerisi açılır; Yönetim sayfasında onaylayınca silinir. Gerekçe (isteğe bağlı):`)
    if (reason === null) return
    setBusy(true)
    try {
      const r = reason.trim().slice(0, 300)
      await createSuggestionIssue({ type: 'recipe-delete', recipeId: recipe.id, title: recipe.title, ...(r ? { reason: r } : {}) }, auth.token)
      toast('success', 'Kaldırma önerisi açıldı. Yönetim sayfasında onaylayınca tarif silinecek.')
      navigate('/yonetim')
    } catch (e) {
      toast('error', (e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const remove = () => {
    if (!confirm(`"${recipe.title}" silinsin mi?`)) return
    deleteRecipe(recipe.id)
    toast('success', 'Tarif silindi.')
    navigate('/tariflerim')
  }

  const unitOptions: { value: UnitMode; label: string }[] = [
    { value: 'orijinal', label: 'Orijinal' },
    { value: 'metrik', label: 'Metrik' },
    { value: 'gram', label: 'Gram' },
  ]

  return (
    <article className="space-y-6">
      <header className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-2xl">
          <div className="mb-2 flex flex-wrap items-center gap-2 print:hidden">
            {recipe.category && <Badge tone="brand">{recipe.category}</Badge>}
            {cuisineLabel(recipe) && <Badge>{cuisineLabel(recipe)}</Badge>}
            {source === 'gallery' && <Badge tone="green">Galeri</Badge>}
            {recipe.review && <Badge tone="violet"><BadgeCheck size={13} /> Denendi</Badge>}
            {source === 'shared' && <Badge tone="blue">Paylaşılan</Badge>}
            {source === 'mine' && !complete && <Badge tone="amber">Taslak</Badge>}
            {recipe.tags?.map((t) => <Badge key={t}>#{t}</Badge>)}
          </div>
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{recipe.title}</h1>
          {recipe.description && <p className="mt-2 text-stone-600 dark:text-stone-400">{recipe.description}</p>}
          <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm text-stone-500">
            <span className="inline-flex items-center gap-1.5"><Users size={15} /> {recipe.servings} kişilik</span>
            {!!recipe.prepMin && <span className="inline-flex items-center gap-1.5"><Clock size={15} /> Hazırlık {formatDuration(recipe.prepMin)}</span>}
            {!!recipe.cookMin && <span className="inline-flex items-center gap-1.5"><Flame size={15} /> Pişirme {formatDuration(recipe.cookMin)}</span>}
            {recipe.author && <span className="inline-flex items-center gap-1.5"><UserRound size={15} /> {recipe.author}</span>}
          </div>
          {recipe.review && (
            <p className="mt-3 flex items-start gap-1.5 text-sm text-violet-700 dark:text-violet-300">
              <BadgeCheck size={16} className="mt-0.5 shrink-0" />
              <span>
                {recipe.review.by} tarafından {formatDate(recipe.review.at)} tarihinde denendi ve güncellendi.
                {recipe.review.note && <span className="text-stone-600 dark:text-stone-400"> {recipe.review.note}</span>}
              </span>
            </p>
          )}
          {recipe.attribution && (
            <p className="mt-2 text-xs text-stone-500">
              {attributionLabel(recipe.attribution)}:{' '}
              {recipe.attribution.url ? (
                <a href={recipe.attribution.url} target="_blank" rel="noreferrer" className="underline">{recipe.attribution.text}</a>
              ) : (
                recipe.attribution.text
              )}
              {recipe.attribution.license && <> · Lisans: {recipe.attribution.license}</>}
            </p>
          )}
        </div>
        <div className="flex flex-wrap gap-2 print:hidden">
          {recipe.steps.length > 0 && (
            <Link to={`${cookPath}?kisi=${servings}`} className="w-full sm:w-auto">
              <Button size="lg" className="w-full bg-gradient-to-r from-brand-500 to-rose-600 shadow-md shadow-brand-600/25" icon={<CookingPot size={18} />}>
                Tarife başla
              </Button>
            </Link>
          )}
          <Button variant="secondary" icon={<NotebookPen size={16} />} onClick={() => setLogging(true)}>Günlüğe ekle</Button>
          {source === 'mine' ? (
            <>
              <Link to={`/duzenle/${recipe.id}`}><Button variant="secondary" icon={<Pencil size={16} />}>Düzenle</Button></Link>
              {auth && <Button variant="secondary" icon={<Link2 size={16} />} onClick={share}>Paylaş</Button>}
              {auth && complete && (
                <Button variant="secondary" icon={busy ? <Spinner /> : <Send size={16} />} onClick={proposeToGallery} disabled={busy}>
                  Galeriye öner
                </Button>
              )}
            </>
          ) : (
            <Button variant="secondary" icon={<Copy size={16} />} onClick={copyToMine}>Tariflerime kopyala</Button>
          )}
          {source === 'gallery' && canEditGallery && (
            <Link to={`/yonetim/galeri/${recipe.id}`}><Button variant="secondary" icon={<Pencil size={16} />}>Güncelle (yönetici)</Button></Link>
          )}
          <Button variant="secondary" icon={<Download size={16} />} onClick={() => setExporting(true)}>İndir</Button>
          {source === 'mine' && <Button variant="ghost" icon={<Trash2 size={16} />} onClick={remove} aria-label="Sil" />}
          {source === 'gallery' && canEditGallery && (
            <Button variant="ghost" className="text-red-600" icon={<Trash2 size={16} />} disabled={busy} onClick={proposeDelete}>Arşivden kaldır</Button>
          )}
        </div>
      </header>

      {source === 'mine' && (
        <div className="print:hidden">
          <RecipeUnsent recipe={recipe} />
        </div>
      )}

      {source === 'mine' && !auth && (
        <p className="rounded-xl bg-sky-50 px-4 py-2.5 text-sm text-sky-800 print:hidden dark:bg-sky-500/10 dark:text-sky-200">
          Tarif şimdilik sadece bu tarayıcıda. Paylaşmak ve her cihazdan erişmek için <Link to="/ayarlar" className="font-semibold underline">GitHub hesabını bağla</Link>.
        </p>
      )}

      <Card className="p-4 sm:p-5">
        <div className="mb-4 flex flex-wrap items-center gap-3 print:hidden">
          <NumberStepper value={servings} onChange={setServings} label="kişi" />
          <Segmented value={unitMode} onChange={setUnitMode} options={unitOptions} size="sm" />
          {servings !== recipe.servings && (
            <button className="text-sm font-medium text-brand-700 hover:underline dark:text-brand-300" onClick={() => setServings(recipe.servings)}>
              Orijinale dön
            </button>
          )}
          <Button variant="secondary" size="sm" className="ml-auto sm:hidden" icon={<Maximize2 size={14} />} onClick={() => setFullscreen(true)}>
            Tam ekran
          </Button>
          <div className="w-full sm:ml-auto sm:w-auto"><KindLegend /></div>
        </div>
        <div data-print-fit>
          <TabularView recipe={scaled} catalog={catalog} unitMode={unitMode} />
        </div>
        <AddLogDialog open={logging} onClose={() => setLogging(false)} recipe={recipe} />
        <ExportDialog open={exporting} onClose={() => setExporting(false)} recipe={scaled} catalog={catalog} unitMode={unitMode} />
      </Card>

      <BaseRecipesSection recipe={scaled} catalog={catalog} unitMode={unitMode} />
      {isBaseRecipe(recipe) && <BaseUsage recipe={scaled} />}

      {fullscreen && createPortal(
        <div className="fixed inset-0 z-[70] flex flex-col bg-white pb-[env(safe-area-inset-bottom)] dark:bg-stone-950" role="dialog" aria-label="Tablo tam ekran">
          <div className="flex items-center gap-3 border-b border-stone-200 px-4 py-3 dark:border-stone-800">
            <div className="min-w-0 flex-1">
              <div className="truncate font-semibold">{recipe.title}</div>
              <div className="text-xs text-stone-500">{servings} kişilik · Daha geniş görünüm için telefonu yan çevir</div>
            </div>
            <button className="rounded-full p-2 hover:bg-stone-100 dark:hover:bg-stone-800" onClick={() => setFullscreen(false)} aria-label="Kapat">
              <X size={20} />
            </button>
          </div>
          <div className="flex-1 overflow-auto p-3">
            <TabularView recipe={scaled} catalog={catalog} unitMode={unitMode} />
          </div>
        </div>,
        document.body,
      )}

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 print:hidden">
        <NutritionPanel recipe={scaled} catalog={catalog} />

        <Card className="p-5">
          <h2 className="mb-4 flex items-center gap-2 font-semibold"><Wallet size={17} className="text-brand-600" /> Maliyet</h2>
          {cost.lines.length === 0 ? (
            <p className="text-sm text-stone-500">
              Maliyet hesabı için <Link to="/ayarlar#fiyatlar" className="font-medium text-brand-700 underline dark:text-brand-300">Ayarlar</Link> sayfasından malzeme fiyatlarını gir. Fiyatlar kişiseldir.
            </p>
          ) : (
            <>
              <div className="mb-4 flex items-baseline gap-4">
                <div>
                  <div className="text-3xl font-bold tabular-nums">{formatMoney(cost.total)}</div>
                  <div className="text-xs text-stone-500">toplam ({servings} kişi)</div>
                </div>
                <div>
                  <div className="text-xl font-semibold tabular-nums">{formatMoney(cost.perServing)}</div>
                  <div className="text-xs text-stone-500">porsiyon başı</div>
                </div>
              </div>
              <ul className="space-y-1 text-sm">
                {cost.lines.sort((a, b) => b.cost - a.cost).slice(0, 6).map((l) => (
                  <li key={l.name} className="flex justify-between"><span>{l.name}</span><span className="tabular-nums text-stone-600 dark:text-stone-400">{formatMoney(l.cost)}</span></li>
                ))}
              </ul>
              {cost.missing.length > 0 && <p className="mt-3 text-xs text-stone-500">Fiyatı girilmemiş: {cost.missing.join(', ')}</p>}
            </>
          )}
        </Card>
      </div>
    </article>
  )
}

/** Tarifte kullanılan temel tarifler: kullanılan miktara ölçeklenmiş tablolarıyla */
function BaseRecipesSection({ recipe, catalog, unitMode }: { recipe: Recipe; catalog: Catalog; unitMode: UnitMode }) {
  const used = useMemo(() => usedBaseRecipes(recipe, catalog), [recipe, catalog])
  if (!used.length) return null
  return (
    <section className="space-y-3">
      {used.map(({ line, base, scaled }) => (
        <Card key={line.id} className="p-4 sm:p-5">
          <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="flex items-center gap-2 font-semibold">
              <Layers size={17} className="text-violet-600" /> Önce hazırla: {base.title}
              <span className="text-sm font-normal text-stone-500">({lineQuantity(line, catalog, unitMode)} için)</span>
            </h2>
            <Link to={`/tarif/${base.id}`} className="text-sm font-medium text-violet-700 hover:underline print:hidden dark:text-violet-300">Temel tarifi aç</Link>
          </div>
          <TabularView recipe={scaled} catalog={catalog} unitMode={unitMode} compact />
        </Card>
      ))}
    </section>
  )
}

/** Temel tarif sayfasında: verim ve bu temel tarifi kullanan galeri tarifleri */
function BaseUsage({ recipe }: { recipe: Recipe }) {
  const gallery = usePublicData((s) => s.gallery)
  const bid = baseIngredientId(recipe.id)
  const users = gallery.filter((r) => r.ingredients.some((l) => l.ingredientId === bid))
  return (
    <Card className="p-4 sm:p-5">
      <p className="flex items-center gap-2 text-sm">
        <Layers size={16} className="text-violet-600" />
        <span>
          <strong>Temel tarif.</strong> Verim: {formatQuantity(recipe.yield!.amount, recipe.yield!.unit)} (≈{Math.round(recipe.cookedWeightG!)} g). Diğer tariflerde malzeme olarak seçilebilir.
        </span>
      </p>
      {users.length > 0 && (
        <p className="mt-2 text-sm text-stone-600 dark:text-stone-400">
          Kullanan tarifler:{' '}
          {users.map((u, i) => (
            <span key={u.id}>{i > 0 && ', '}<Link to={`/tarif/${u.id}`} className="font-medium text-brand-700 hover:underline dark:text-brand-300">{u.title}</Link></span>
          ))}
        </p>
      )}
    </Card>
  )
}

/** Tarifte kullanılan ve henüz yöneticiye gönderilmemiş yeni malzeme/teknikler */
function RecipeUnsent({ recipe }: { recipe: Recipe }) {
  const filter = useMemo(
    () => ({
      ingredients: new Set(recipe.ingredients.map((l) => l.ingredientId)),
      techniques: new Set(recipe.steps.flatMap((s) => [s, ...(s.then ?? [])]).flatMap((a) => (a.techniqueId ? [a.techniqueId] : []))),
    }),
    [recipe],
  )
  const entries = useUnsent(filter)
  const canApprove = useCanApprove()
  return (
    <UnsentPanel
      entries={entries}
      canApprove={canApprove}
      title={`Bu tarifte onaylanmamış ${entries.length} yeni kayıt var`}
      description="Bunları tarifinde kullanabilirsin, ama başkalarının da seçebilmesi için yönetici onayı gerekir."
    />
  )
}
