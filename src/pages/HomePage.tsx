import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, BadgeCheck, BookOpen, ChefHat, Clock, Plus, Search, ShoppingBasket, Users, X } from 'lucide-react'
import { CUISINES, RECIPE_CATEGORIES, normalizeTr } from '../../shared/schema.js'
import { useCatalog, usePublicData, useUser } from '../lib/store'
import { isComplete } from '../lib/tree'
import { cuisineLabel, ingredientName } from '../lib/describe'
import type { Catalog, Recipe } from '../lib/types'
import { Combobox } from '../components/Combobox'
import { ingredientItems } from '../components/EditorForms'
import { TabularView } from '../components/TabularView'
import { Badge, Button, Card, EmptyState, Input, PageHeader, Spinner, cx } from '../components/ui'

export function RecipeCard({ recipe, catalog, match }: { recipe: Recipe; catalog: Catalog; match?: { have: number; total: number } }) {
  const names = [...new Set(recipe.ingredients.map((l) => ingredientName(catalog, l.ingredientId)))]
  const time = (recipe.prepMin ?? 0) + (recipe.cookMin ?? 0)
  return (
    <Link to={`/tarif/${recipe.id}`} className="group block min-w-0">
      <Card className="flex h-full flex-col overflow-hidden transition group-hover:-translate-y-0.5 group-hover:shadow-lg group-hover:ring-brand-200 dark:group-hover:ring-brand-500/30">
        <div className="pointer-events-none relative h-36 overflow-hidden border-b border-stone-100 bg-stone-50 p-3 dark:border-stone-800 dark:bg-stone-950/40">
          <div className="w-max origin-top-left scale-[0.62]">
            <TabularView recipe={recipe} catalog={catalog} compact />
          </div>
          <div className="absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-white to-transparent dark:from-stone-900" />
        </div>
        <div className="flex flex-1 flex-col p-4">
          <div className="mb-1 flex items-center gap-2">
            {recipe.category && <Badge tone="brand">{recipe.category}</Badge>}
            {cuisineLabel(recipe, false) && <Badge>{cuisineLabel(recipe, false)}</Badge>}
            {!isComplete(recipe) && <Badge tone="amber">Taslak</Badge>}
            {recipe.review && <Badge tone="violet"><BadgeCheck size={12} /> Denendi</Badge>}
            {match && (
              <Badge tone={match.have === match.total ? 'green' : 'stone'}>
                {match.have}/{match.total} malzeme sende
              </Badge>
            )}
          </div>
          <h3 className="text-lg font-semibold tracking-tight group-hover:text-brand-700 dark:group-hover:text-brand-300">{recipe.title}</h3>
          <p className="mt-1 line-clamp-2 text-sm text-stone-500">{recipe.description || names.slice(0, 6).join(', ')}</p>
          <div className="mt-auto flex items-center gap-4 pt-3 text-xs text-stone-500">
            <span className="inline-flex items-center gap-1"><Users size={13} /> {recipe.servings} kişilik</span>
            {time > 0 && <span className="inline-flex items-center gap-1"><Clock size={13} /> {time} dk</span>}
            <span className="inline-flex items-center gap-1"><ShoppingBasket size={13} /> {names.length} malzeme</span>
          </div>
        </div>
      </Card>
    </Link>
  )
}

function useFiltered(recipes: Recipe[], catalog: Catalog) {
  const [q, setQ] = useState('')
  const [category, setCategory] = useState<string | null>(null)
  const [cuisine, setCuisine] = useState<string | null>(null)
  const [pantry, setPantry] = useState<string[]>([])
  const result = useMemo(() => {
    const nq = normalizeTr(q)
    return recipes
      .map((r) => {
        const ids = new Set(r.ingredients.map((l) => l.ingredientId))
        const have = pantry.filter((p) => ids.has(p)).length
        return { r, match: pantry.length ? { have: [...ids].filter((i) => pantry.includes(i)).length, total: ids.size } : undefined, have }
      })
      .filter(({ r, have }) => {
        if (category && r.category !== category) return false
        if (cuisine && r.cuisine !== cuisine) return false
        if (pantry.length && have === 0) return false
        if (!nq) return true
        const hay = [r.title, r.description ?? '', cuisineLabel(r) ?? '', ...(r.tags ?? []), ...r.ingredients.map((l) => ingredientName(catalog, l.ingredientId))]
        return hay.some((h) => normalizeTr(h).includes(nq))
      })
      .sort((a, b) => (pantry.length ? b.match!.have / b.match!.total - a.match!.have / a.match!.total : a.r.title.localeCompare(b.r.title, 'tr')))
  }, [recipes, q, category, cuisine, pantry, catalog])
  return { q, setQ, category, setCategory, cuisine, setCuisine, pantry, setPantry, result }
}

function Filters({ f, catalog, categories, cuisines }: { f: ReturnType<typeof useFiltered>; catalog: Catalog; categories: string[]; cuisines: typeof CUISINES }) {
  const items = useMemo(() => ingredientItems(catalog).filter((i) => !f.pantry.includes(i.id)), [catalog, f.pantry])
  return (
    <div className="mb-6 space-y-3">
      <div className="grid grid-cols-1 gap-3 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="relative">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
          <Input value={f.q} onChange={(e) => f.setQ(e.target.value)} placeholder="Tarif, malzeme veya etiket ara…" className="pl-9" />
        </div>
        <Combobox
          items={items}
          value={null}
          onChange={(id) => f.setPantry([...f.pantry, id])}
          placeholder="Elimde olanlar: malzeme ekle…"
        />
      </div>
      {f.pantry.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs font-medium text-stone-500">Elimdekiler:</span>
          {f.pantry.map((p) => (
            <button
              key={p}
              onClick={() => f.setPantry(f.pantry.filter((x) => x !== p))}
              className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-800 hover:bg-emerald-100 dark:bg-emerald-500/10 dark:text-emerald-300"
            >
              {ingredientName(catalog, p)} <X size={12} />
            </button>
          ))}
          <button onClick={() => f.setPantry([])} className="text-xs text-stone-500 hover:underline">temizle</button>
        </div>
      )}
      <div className="flex flex-wrap gap-1.5">
        {[null, ...categories].map((c) => (
          <button
            key={c ?? 'all'}
            onClick={() => f.setCategory(c)}
            className={cx(
              'rounded-full px-3 py-1 text-sm font-medium transition',
              f.category === c ? 'bg-stone-900 text-white dark:bg-white dark:text-stone-900' : 'bg-white text-stone-600 ring-1 ring-stone-200 hover:ring-stone-300 dark:bg-stone-900 dark:text-stone-300 dark:ring-stone-800',
            )}
          >
            {c ?? 'Tümü'}
          </button>
        ))}
      </div>
      {cuisines.length > 1 && (
        <div className="flex flex-wrap gap-1.5">
          {[null, ...cuisines].map((c) => (
            <button
              key={c?.id ?? 'all'}
              onClick={() => f.setCuisine(c?.id ?? null)}
              className={cx(
                'rounded-full px-3 py-1 text-sm font-medium transition',
                f.cuisine === (c?.id ?? null)
                  ? 'bg-brand-600 text-white'
                  : 'bg-white text-stone-600 ring-1 ring-stone-200 hover:ring-stone-300 dark:bg-stone-900 dark:text-stone-300 dark:ring-stone-800',
              )}
            >
              {c ? `${c.flag} ${c.label}` : 'Tüm mutfaklar'}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

function RecipeGrid({ recipes, emptyTitle, emptyBody }: { recipes: Recipe[]; emptyTitle: string; emptyBody: React.ReactNode }) {
  const catalog = useCatalog()
  const f = useFiltered(recipes, catalog)
  const categories = RECIPE_CATEGORIES.filter((c) => recipes.some((r) => r.category === c))
  if (recipes.length === 0) return <EmptyState icon={<BookOpen />} title={emptyTitle}>{emptyBody}</EmptyState>
  return (
    <>
      <Filters f={f} catalog={catalog} categories={categories} cuisines={CUISINES.filter((c) => recipes.some((r) => r.cuisine === c.id))} />
      {f.result.length === 0 ? (
        <EmptyState icon={<Search />} title="Eşleşen tarif yok">Filtreleri değiştirmeyi dene.</EmptyState>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3">
          {f.result.map(({ r, match }) => <RecipeCard key={r.id} recipe={r} catalog={catalog} match={match} />)}
        </div>
      )}
    </>
  )
}

/** Galeri üstündeki koleksiyon kartları */
function Collections() {
  const collections = usePublicData((s) => s.collections)
  const gallery = usePublicData((s) => s.gallery)
  const list = collections.map((c) => ({ c, recipes: gallery.filter((r) => r.collection === c.id) })).filter((x) => x.recipes.length > 0)
  if (!list.length) return null
  return (
    <section className="mb-10">
      <h2 className="mb-3 text-xl font-bold tracking-tight">Koleksiyonlar</h2>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {list.map(({ c, recipes }) => {
          const flags = [...new Set(recipes.map((r) => CUISINES.find((x) => x.id === r.cuisine)?.flag).filter(Boolean))]
          return (
            <Link key={c.id} to={`/koleksiyon/${c.id}`} className="group">
              <Card className="flex h-full items-start gap-3 p-4 transition group-hover:-translate-y-0.5 group-hover:shadow-lg">
                <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-brand-50 text-2xl dark:bg-brand-500/10">{c.icon ?? '📚'}</span>
                <span className="min-w-0">
                  <span className="block font-semibold group-hover:text-brand-700 dark:group-hover:text-brand-300">{c.title}</span>
                  <span className="mt-0.5 line-clamp-2 block text-sm text-stone-500">{c.description}</span>
                  <span className="mt-1.5 block text-xs text-stone-500">
                    {recipes.length} tarif{flags.length > 1 ? ` · ${flags.slice(0, 10).join(' ')}` : ''}
                  </span>
                </span>
              </Card>
            </Link>
          )
        })}
      </div>
    </section>
  )
}

export function HomePage() {
  const gallery = usePublicData((s) => s.gallery)
  const loaded = usePublicData((s) => s.loaded)
  return (
    <div>
      <section className="relative mb-10 overflow-hidden rounded-3xl bg-gradient-to-br from-brand-500 via-brand-600 to-rose-600 px-6 py-10 text-white shadow-xl shadow-brand-600/20 sm:px-10 sm:py-14">
        <div className="absolute -right-16 -top-16 size-64 rounded-full bg-white/10 blur-2xl" />
        <div className="absolute -bottom-24 right-24 size-72 rounded-full bg-amber-300/20 blur-3xl" />
        <div className="relative max-w-2xl">
          <Badge className="mb-4 bg-white/15 text-white">Tabular tarif yöntemi</Badge>
          <h1 className="text-3xl font-bold tracking-tight sm:text-5xl">Tarifin tamamı tek bir tabloda.</h1>
          <p className="mt-4 text-base text-white/85 sm:text-lg">
            Malzemeler solda, işlemler sağa doğru akar; birlikte işlenenler birleşir. Tarifi bir bakışta kavra,
            porsiyonu ölçekle, birimleri dönüştür ve paylaş.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link to="/yeni">
              <Button size="lg" className="bg-white !text-brand-700 shadow-none hover:bg-brand-50" icon={<Plus size={18} />}>Tarif oluştur</Button>
            </Link>
            <a href="#galeri">
              <Button size="lg" variant="ghost" className="!text-white hover:!bg-white/15">Galeriyi gez <ArrowRight size={18} /></Button>
            </a>
          </div>
        </div>
      </section>

      <div id="galeri" className="scroll-mt-24">
        <Collections />
        <PageHeader title="Galeri" subtitle="Topluluk tarafından eklenen ve onaylanan tarifler" />
        {!loaded ? (
          <div className="grid place-items-center py-16"><Spinner /></div>
        ) : (
          <RecipeGrid recipes={gallery} emptyTitle="Galeri boş" emptyBody="İlk tarifi sen ekle!" />
        )}
      </div>
    </div>
  )
}

export function MyRecipesPage() {
  const recipes = useUser((s) => s.recipes)
  const auth = useUser((s) => s.auth)
  const list = useMemo(() => Object.values(recipes).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)), [recipes])
  return (
    <div>
      <PageHeader
        title="Tariflerim"
        subtitle={auth ? `GitHub Gist ile senkronize · @${auth.login}` : 'Bu tarayıcıda saklanıyor — senkronizasyon için GitHub hesabını bağla'}
        actions={<Link to="/yeni"><Button icon={<Plus size={16} />}>Yeni tarif</Button></Link>}
      />
      <RecipeGrid
        recipes={list}
        emptyTitle="Henüz tarifin yok"
        emptyBody={
          <>
            Sihirbazla geleneksel tarifini adım adım tabloya çevir.{' '}
            <Link to="/yeni" className="font-medium text-brand-700 underline dark:text-brand-300">Hemen başla</Link>
            <ChefHat className="mx-auto mt-3 text-stone-300" />
          </>
        }
      />
    </div>
  )
}
