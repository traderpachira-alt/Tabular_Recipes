import { useNavigate, useParams } from 'react-router-dom'
import { ClipboardList } from 'lucide-react'
import { APPROVE_LABEL } from '../../shared/suggestion.js'
import { addLabel, createSuggestionIssue } from '../lib/github'
import { toast, usePublicData, useUser } from '../lib/store'
import { useCanApprove } from '../components/UnsentPanel'
import EditorPage from './EditorPage'
import { EmptyState, Spinner } from '../components/ui'

/** Yönetici: galerideki bir tarifi düzenler; kaydedince güncelleme önerisi açılır ve hemen onaylanır */
export default function GalleryEditPage() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const auth = useUser((s) => s.auth)
  const canApprove = useCanApprove()
  const recipe = usePublicData((s) => s.gallery.find((r) => r.id === id))
  const loaded = usePublicData((s) => s.loaded)

  if (!auth || !canApprove) return <EmptyState icon={<ClipboardList />} title="Yönetici yetkisi gerekli">Galerideki tarifleri sadece yöneticiler düzenleyebilir.</EmptyState>
  if (!recipe) return loaded ? <EmptyState icon={<ClipboardList />} title="Tarif bulunamadı">Bu tarif galeride yok.</EmptyState> : <div className="grid place-items-center py-20"><Spinner /></div>

  return (
    <EditorPage
      key={id}
      external={{
        recipe,
        title: `Galeri tarifini güncelle: ${recipe.title}`,
        saveLabel: 'Kaydet ve onayla',
        admin: true,
        onSave: async (r) => {
          try {
            const issue = await createSuggestionIssue({ type: 'recipe-inline', recipe: r, replaces: recipe.id }, auth.token)
            await addLabel(issue.number, APPROVE_LABEL, auth.token)
            toast('success', 'Güncelleme onaylandı. Galeri birkaç dakika içinde yenilenecek.')
            navigate(`/tarif/${recipe.id}`)
          } catch (e) {
            toast('error', (e as Error).message)
          }
        },
      }}
    />
  )
}
