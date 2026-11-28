import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Check, ExternalLink, Inbox, RefreshCw, ShieldCheck, X } from 'lucide-react'
import { APPROVE_LABEL, parseIssueBody, type SuggestionPayload } from '../../shared/suggestion.js'
import { TECHNIQUE_KINDS, UNITS } from '../../shared/schema.js'
import { toast, useCatalog, useUser } from '../lib/store'
import { addLabel, listSuggestionIssues, readGist, recipeFile, rejectIssue, REPO, type Issue } from '../lib/github'
import { UnsentPanel, useCanApprove, useUnsent } from '../components/UnsentPanel'
import type { Recipe } from '../lib/types'
import { TabularView } from '../components/TabularView'
import { Badge, Button, Card, EmptyState, PageHeader, Spinner } from '../components/ui'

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
          Onayla, öneriye <code className="rounded bg-stone-100 px-1 dark:bg-stone-800">{APPROVE_LABEL}</code> etiketini ekler. GitHub Action öneriyi
          doğrular, arşive veya galeriye işler, issue'yu kapatır ve siteyi yeniden yayınlar. Etiket eklemek depoda yazma yetkisi gerektirir.
          {!auth && <> İşlem yapmak için <Link className="font-medium underline" to="/ayarlar">GitHub hesabını bağla</Link>.</>}
        </p>
      </Card>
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
      <div className="space-y-4">
        {issues?.map((i) => <SuggestionCard key={i.number} issue={i} onDone={load} />)}
      </div>
    </div>
  )
}

function SuggestionCard({ issue, onDone }: { issue: Issue; onDone: () => void }) {
  const auth = useUser((s) => s.auth)
  const payload = parseIssueBody(issue.body)
  const [busy, setBusy] = useState(false)
  const approved = issue.labels.some((l) => l.name === APPROVE_LABEL)

  const act = async (kind: 'approve' | 'reject') => {
    if (!auth) return
    let reason = ''
    if (kind === 'reject') {
      const r = prompt('Ret gerekçesi (isteğe bağlı):')
      if (r === null) return
      reason = r
    }
    setBusy(true)
    try {
      if (kind === 'approve') await addLabel(issue.number, APPROVE_LABEL, auth.token)
      else await rejectIssue(issue.number, reason, auth.token)
      toast('success', kind === 'approve' ? 'Onaylandı; Action birkaç saniye içinde işleyecek.' : 'Öneri reddedildi.')
      onDone()
    } catch (e) {
      toast('error', (e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card className="p-5">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Badge tone={payload?.type === 'recipe' ? 'brand' : payload?.type === 'technique' ? 'blue' : 'green'}>
              {payload?.type === 'recipe' ? 'Tarif' : payload?.type === 'technique' ? 'Teknik' : payload?.type === 'ingredient' ? 'Malzeme' : 'Bilinmiyor'}
            </Badge>
            {approved && <Badge tone="amber">işleniyor…</Badge>}
            <span className="text-xs text-stone-500">#{issue.number} · @{issue.user.login} · {new Date(issue.created_at).toLocaleDateString('tr-TR')}</span>
          </div>
          <h3 className="mt-1 font-semibold">{issue.title.replace(/^\[Öneri\]\s*/, '')}</h3>
        </div>
        <div className="flex gap-2">
          <a href={issue.html_url} target="_blank" rel="noreferrer"><Button size="sm" variant="ghost" icon={<ExternalLink size={14} />}>GitHub</Button></a>
          <Button size="sm" variant="secondary" disabled={!auth || busy} icon={<X size={14} />} onClick={() => act('reject')}>Reddet</Button>
          <Button size="sm" disabled={!auth || busy || !payload || approved} icon={busy ? <Spinner /> : <Check size={14} />} onClick={() => act('approve')}>Onayla</Button>
        </div>
      </div>
      {payload ? <PayloadPreview payload={payload} /> : <p className="text-sm text-red-600">Issue gövdesi geçerli bir öneri içermiyor.</p>}
    </Card>
  )
}

function PayloadPreview({ payload }: { payload: SuggestionPayload }) {
  if (payload.type === 'ingredient') {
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
  return <RecipePreview gistId={payload.gistId} recipeId={payload.recipeId} updatedAt={payload.updatedAt} />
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
