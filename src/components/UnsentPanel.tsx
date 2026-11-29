import { useEffect, useMemo, useState } from 'react'
import { Check, ExternalLink, Pencil, Send, X } from 'lucide-react'
import { toast, usePublicData, useUser } from '../lib/store'
import { itemKey, keepPersonal, saveCustom, submitItem, useSuggestFallback } from '../lib/suggest'
import { approvalIssues } from '../../shared/schema.js'
import { IngredientFormDialog, TechniqueFormDialog } from './CatalogDialogs'
import { repoPermissions } from '../lib/github'
import type { Ingredient, Technique } from '../lib/types'
import { Badge, Button, Card, Modal, Spinner } from './ui'

const permCache = new Map<string, Promise<boolean>>()
/** Bağlı kullanıcı depoda öneri onaylayabilir mi (etiket ekleme yetkisi)? Sonuç oturum boyunca önbelleklenir. */
export function useCanApprove(): boolean {
  const token = useUser((s) => s.auth?.token)
  const [ok, setOk] = useState(false)
  useEffect(() => {
    if (!token) return setOk(false)
    if (!permCache.has(token)) permCache.set(token, repoPermissions(token).then((p) => p.triage).catch(() => false))
    let alive = true
    permCache.get(token)!.then((v) => alive && setOk(v))
    return () => { alive = false }
  }, [token])
  return ok
}

type Entry = { type: 'ingredient' | 'technique'; item: Ingredient | Technique }

/** Kullanıcının henüz yöneticiye gönderilmemiş kişisel kayıtları (isteğe bağlı olarak bir tarifle sınırlı). */
/** Henüz gönderilmemiş kişisel malzemeler. Teknikler serbest yazıldığı için onaya gönderilmez. */
export function useUnsent(filter?: { ingredients: Set<string> }): Entry[] {
  const customI = useUser((s) => s.customIngredients)
  const submitted = useUser((s) => s.submitted)
  const approvedI = usePublicData((s) => s.ingredients)
  return useMemo(() => {
    const ai = new Set(approvedI.map((i) => i.id))
    return customI
      .filter((i) => !ai.has(i.id) && !submitted[itemKey('ingredient', i.id)] && (!filter || filter.ingredients.has(i.id)))
      .map((item) => ({ type: 'ingredient' as const, item }))
  }, [customI, submitted, approvedI, filter])
}

export function UnsentPanel({
  entries,
  canApprove,
  title,
  description,
}: {
  entries: Entry[]
  canApprove: boolean
  title: string
  description: string
}) {
  const auth = useUser((s) => s.auth)
  const [busy, setBusy] = useState<string | null>(null)
  const [editing, setEditing] = useState<Entry | null>(null)
  /** Onaylamak için açıldıysa: eksik bilgiler pencerenin üstünde gösterilir */
  const [completing, setCompleting] = useState<string[] | null>(null)
  if (!entries.length) return null

  const run = async (list: Entry[], approve: boolean, key: string) => {
    if (approve) {
      // Besin değeri ya da gram dönüşümü eksik olan malzeme onaylanamaz: önce düzenleme penceresi
      const incomplete = list.filter((e) => e.type === 'ingredient' && approvalIssues(e.item).length)
      if (incomplete.length === 1 && list.length === 1) {
        setCompleting(approvalIssues(incomplete[0].item))
        return setEditing(incomplete[0])
      }
      if (incomplete.length) {
        toast('info', `${incomplete.map((e) => e.item.name).join(', ')} için besin değerleri eksik; "Düzenle" ile tamamlayıp onayla.`)
        list = list.filter((e) => !incomplete.includes(e))
        if (!list.length) return
      }
    }
    setBusy(key)
    for (const e of list) {
      const ok = await submitItem(e.type, e.item, { approve })
      if (!ok) break
    }
    setBusy(null)
  }

  const reject = (e: Entry) => {
    if (!confirm(`"${e.item.name}" ortak arşive eklenmesin mi? Sadece senin tariflerinde kalır.`)) return
    keepPersonal(e.type, e.item)
  }

  // Düzenle formundaki düğmeler: kaydet / kaydet ve onayla (yönetici) veya kaydet ve gönder
  const editActions = (e: Entry) => [
    { label: 'Kaydet', variant: 'secondary' as const, onSubmit: (item: Ingredient | Technique) => saveCustom(e.type, item) },
    {
      label: canApprove ? 'Kaydet ve onayla' : 'Kaydet ve gönder',
      requireComplete: canApprove,
      onSubmit: async (item: Ingredient | Technique) => {
        saveCustom(e.type, item)
        await submitItem(e.type, item, { approve: canApprove })
      },
    },
  ]

  return (
    <Card className="border-l-4 border-amber-400 p-4 sm:p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="font-semibold">{title}</h2>
          <p className="mt-0.5 text-sm text-stone-500">{description}</p>
        </div>
        {entries.length > 1 && auth && (
          <Button
            size="sm"
            className="shrink-0 self-start"
            variant={canApprove ? 'primary' : 'secondary'}
            disabled={!!busy}
            icon={busy === 'all' ? <Spinner /> : canApprove ? <Check size={14} /> : <Send size={14} />}
            onClick={() => run(entries, canApprove, 'all')}
          >
            {canApprove ? 'Hepsini onayla' : 'Hepsini gönder'}
          </Button>
        )}
      </div>
      <ul className="mt-3 divide-y divide-stone-100 dark:divide-stone-800">
        {entries.map((e) => {
          const k = itemKey(e.type, e.item.id)
          return (
            <li key={k} className="flex flex-wrap items-center gap-2 py-2.5">
              <Badge tone={e.type === 'ingredient' ? 'green' : 'blue'}>{e.type === 'ingredient' ? 'Malzeme' : 'Teknik'}</Badge>
              <span className="min-w-0 flex-1 font-medium">{e.item.name}</span>
              <div className="flex w-full gap-1.5 sm:w-auto">
                <Button size="sm" variant="secondary" className="flex-1 sm:flex-none" disabled={!!busy} icon={<Pencil size={14} />} onClick={() => setEditing(e)}>
                  Düzenle
                </Button>
                {canApprove ? (
                  <>
                    <Button size="sm" variant="secondary" className="flex-1 text-red-600 sm:flex-none" disabled={!!busy} icon={<X size={14} />} onClick={() => reject(e)}>
                      Reddet
                    </Button>
                    <Button size="sm" className="flex-1 sm:flex-none" disabled={!!busy} icon={busy === k ? <Spinner /> : <Check size={14} />} onClick={() => run([e], true, k)}>
                      Onayla
                    </Button>
                  </>
                ) : (
                  <Button size="sm" className="flex-1 sm:flex-none" disabled={!!busy} icon={busy === k ? <Spinner /> : <Send size={14} />} onClick={() => run([e], false, k)}>
                    Gönder
                  </Button>
                )}
              </div>
            </li>
          )
        })}
      </ul>
      {!auth && (
        <p className="mt-2 text-xs text-stone-500">
          Hesabın bağlı değil: "Gönder" GitHub'da hazır doldurulmuş bir sayfa açar, orada "Create" düğmesine basman yeterli.
        </p>
      )}
      <IngredientFormDialog
        open={editing?.type === 'ingredient'}
        onClose={() => {
          setEditing(null)
          setCompleting(null)
        }}
        title="Malzemeyi düzenle"
        mode="edit"
        initial={editing?.type === 'ingredient' ? (editing.item as Ingredient) : undefined}
        actions={editing ? editActions(editing) : []}
        notice={completing && <CompletionNotice issues={completing} />}
      />
      <TechniqueFormDialog
        open={editing?.type === 'technique'}
        onClose={() => setEditing(null)}
        title="Tekniği düzenle"
        mode="edit"
        initial={editing?.type === 'technique' ? (editing.item as Technique) : undefined}
        actions={editing ? editActions(editing) : []}
      />
    </Card>
  )
}

/** API ile gönderilemeyen öneri için GitHub sayfası bağlantısı (Layout'ta bir kez yer alır). */
export function SuggestFallbackModal() {
  const { url, title, set } = useSuggestFallback()
  return (
    <Modal
      open={!!url}
      onClose={() => set(null)}
      title="Öneriyi GitHub'da gönder"
      footer={
        <>
          <Button variant="ghost" onClick={() => set(null)}>Kapat</Button>
          <a href={url ?? '#'} target="_blank" rel="noreferrer" onClick={() => set(null)}>
            <Button icon={<ExternalLink size={16} />}>GitHub'da aç</Button>
          </a>
        </>
      }
    >
      <p className="text-sm text-stone-600 dark:text-stone-400">
        Token'ın bu depoda doğrudan öneri açma izni yok. <strong>{title}</strong> önerisi için hazır doldurulmuş GitHub sayfasını aç
        ve en alttaki yeşil <strong>Create</strong> düğmesine bas.
      </p>
      <p className="mt-3 text-xs text-stone-500">
        Bir dahakine tek tıkla göndermek için Ayarlar'da bağlantıyı kesip "Öneri onaylayan yöneticiyim" kutusuyla yeni token oluşturabilirsin.
      </p>
    </Modal>
  )
}

/** Onay öncesi eksik bilgiler */
export function CompletionNotice({ issues }: { issues: string[] }) {
  return (
    <div className="rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:bg-amber-500/10 dark:text-amber-200">
      <p className="font-semibold">Onaylamadan önce tamamla:</p>
      <ul className="mt-1 list-inside list-disc">
        {issues.map((i) => <li key={i}>{i}</li>)}
      </ul>
      <p className="mt-1 text-xs">Değerleri aşağıdan TÜRKOMP ve USDA ile kontrol edip doldurabilirsin.</p>
    </div>
  )
}
