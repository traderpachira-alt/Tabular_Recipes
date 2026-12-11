import { useMemo } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Download, FileWarning } from 'lucide-react'
import { slugify } from '../../shared/schema.js'
import { decodeImport } from '../lib/importLink'
import { toast, useCatalog, useUser } from '../lib/store'
import { TabularView } from '../components/TabularView'
import { Button, Card, EmptyState, PageHeader } from '../components/ui'

/** Bağlantıyla gelen tarifi önizler; onaylanınca kişisel tariflere kaydeder ve düzenleyicide açar. */
export default function ImportPage() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const saveRecipe = useUser((s) => s.saveRecipe)
  const addCustomIngredient = useUser((s) => s.addCustomIngredient)
  const result = useMemo(() => {
    try {
      return { recipe: decodeImport(params.get('d') ?? '') }
    } catch (e) {
      return { error: (e as Error).message }
    }
  }, [params])
  const catalog = useCatalog(result.recipe)

  if (!result.recipe) return <EmptyState icon={<FileWarning />} title="Tarif açılamadı">{result.error}</EmptyState>
  const recipe = result.recipe
  // Arşivde olmayan malzemeler kişisel malzeme olarak eklenir (sonra onaya gönderilebilir)
  const newOnes = (recipe.customIngredients ?? []).filter((i) => catalog.ingredients.get(i.id)?.status !== 'approved')

  const save = () => {
    for (const i of newOnes) addCustomIngredient(i)
    const now = new Date().toISOString()
    const { customIngredients: _c, author: _a, ...rest } = recipe
    const r = saveRecipe({ ...rest, id: `${slugify(recipe.title) || 'tarif'}-${Math.random().toString(36).slice(2, 6)}`, createdAt: now, updatedAt: now })
    toast('success', 'Tarif tariflerine kaydedildi.')
    navigate(`/duzenle/${r.id}`, { replace: true })
  }

  return (
    <div>
      <PageHeader
        title={recipe.title}
        subtitle="Bağlantıyla paylaşılan tarif. Kaydedince tariflerine eklenir ve düzenleyicide açılır."
        actions={<Button icon={<Download size={16} />} onClick={save}>Tariflerime kaydet</Button>}
      />
      {newOnes.length > 0 && (
        <p className="mb-4 rounded-xl bg-amber-50 px-4 py-2.5 text-sm text-amber-900 dark:bg-amber-500/10 dark:text-amber-200">
          Arşivde olmayan {newOnes.length} malzeme kişisel malzemelerine eklenecek: {newOnes.map((i) => i.name).join(', ')}.
        </p>
      )}
      <Card className="p-4 sm:p-5">
        <TabularView recipe={recipe} catalog={catalog} />
      </Card>
    </div>
  )
}
