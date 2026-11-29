import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { ClipboardList } from 'lucide-react'
import { parseIssueBody } from '../../shared/suggestion.js'
import { getIssue, updateSuggestionIssue } from '../lib/github'
import { toast, useUser } from '../lib/store'
import type { Recipe } from '../lib/types'
import EditorPage from './EditorPage'
import { EmptyState, Spinner } from '../components/ui'

/** Yönetim: issue içinde gelen tarif önerisini tarif editöründe düzenleyip öneriyi günceller */
export default function SuggestionEditPage() {
  const { number = '' } = useParams()
  const n = Number(number)
  const auth = useUser((s) => s.auth)
  const navigate = useNavigate()
  const [state, setState] = useState<{ recipe?: Recipe; replaces?: string; error?: string }>({})

  useEffect(() => {
    getIssue(n, auth?.token)
      .then((issue) => {
        const p = parseIssueBody(issue.body)
        if (p?.type !== 'recipe-inline') throw new Error('Bu öneri düzenlenebilir bir tarif içermiyor.')
        if (issue.state !== 'open') throw new Error('Bu öneri kapanmış.')
        setState({ recipe: p.recipe, replaces: p.replaces })
      })
      .catch((e) => setState({ error: (e as Error).message }))
  }, [n, auth?.token])

  if (!auth) return <EmptyState icon={<ClipboardList />} title="GitHub hesabı gerekli">Öneriyi düzenlemek için Ayarlar'dan hesabını bağla.</EmptyState>
  if (state.error) return <EmptyState icon={<ClipboardList />} title="Öneri açılamadı">{state.error}</EmptyState>
  if (!state.recipe) return <div className="grid place-items-center py-20"><Spinner /></div>

  return (
    <EditorPage
      key={n}
      external={{
        recipe: state.recipe,
        title: `Tarif önerisini düzenle (#${n})`,
        saveLabel: 'Öneriyi güncelle',
        admin: true,
        onSave: async (recipe) => {
          try {
            await updateSuggestionIssue(n, { type: 'recipe-inline', recipe, ...(state.replaces ? { replaces: state.replaces } : {}) }, auth.token)
            toast('success', 'Öneri güncellendi. Yönetim sayfasından onaylayabilirsin.')
            navigate('/yonetim')
          } catch (e) {
            toast('error', (e as Error).message)
          }
        },
      }}
    />
  )
}
