import { useParams } from 'react-router-dom'
import { Library } from 'lucide-react'
import { CUISINES } from '../../shared/schema.js'
import { useCatalog, usePublicData } from '../lib/store'
import type { Recipe } from '../lib/types'
import { RecipeCard } from './HomePage'
import { EmptyState, PageHeader, Spinner } from '../components/ui'

/** Koleksiyon sayfası: tarifler mutfağa göre gruplu (ya da düz liste) */
export default function CollectionPage() {
  const { id = '' } = useParams()
  const loaded = usePublicData((s) => s.loaded)
  const collection = usePublicData((s) => s.collections.find((c) => c.id === id))
  const gallery = usePublicData((s) => s.gallery)
  const catalog = useCatalog()
  if (!loaded) return <div className="grid place-items-center py-20"><Spinner /></div>
  if (!collection) return <EmptyState icon={<Library />} title="Koleksiyon bulunamadı" />

  const recipes = gallery.filter((r) => r.collection === id).sort((a, b) => a.title.localeCompare(b.title, 'tr'))
  const groups: { key: string; title: string; recipes: Recipe[] }[] =
    collection.groupBy === 'cuisine'
      ? [...CUISINES, { id: '', label: 'Diğer', flag: '' }]
          .map((c) => ({ key: c.id, title: `${c.flag} ${c.label}`.trim(), recipes: recipes.filter((r) => (r.cuisine ?? '') === c.id) }))
          .filter((g) => g.recipes.length)
      : [{ key: 'all', title: '', recipes }]

  return (
    <div>
      <PageHeader title={`${collection.icon ?? ''} ${collection.title}`.trim()} subtitle={collection.description} />
      {recipes.length === 0 && <EmptyState icon={<Library />} title="Henüz tarif yok">Bu koleksiyonun tarifleri onaylandıkça burada görünecek.</EmptyState>}
      <div className="space-y-8">
        {groups.map((g) => (
          <section key={g.key}>
            {g.title && (
              <h2 className="mb-3 flex items-baseline gap-2 text-lg font-semibold">
                {g.title}
                {collection.perGroup && <span className="text-sm font-normal text-stone-500">{g.recipes.length}/{collection.perGroup}</span>}
              </h2>
            )}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {g.recipes.map((r) => <RecipeCard key={r.id} recipe={r} catalog={catalog} />)}
            </div>
          </section>
        ))}
      </div>
    </div>
  )
}
