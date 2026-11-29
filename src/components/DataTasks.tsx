import { useMemo, useState } from 'react'
import { CheckCircle2, ClipboardCheck, Clock, Pencil } from 'lucide-react'
import { usePublicData, useUser } from '../lib/store'
import { dismissKey, findDataTasks, publishIngredientEdit } from '../lib/suggest'
import type { Ingredient } from '../lib/types'
import { IngredientFormDialog } from './CatalogDialogs'
import { CompletionNotice } from './UnsentPanel'
import { Badge, Button, Card } from './ui'

/**
 * Yönetici için ortak arşivin bakım listesi: besin değeri veya gram dönüşümü eksik, ya da kaynağı olmayan
 * tahmini değerli malzemeler. "Düzenle" ile düzeltip yayınlanır; düzeltme bir öneri olarak açılıp hemen onaylanır.
 */
export function DataTasks() {
  const ingredients = usePublicData((s) => s.ingredients)
  const submitted = useUser((s) => s.submitted)
  const markSubmitted = useUser((s) => s.markSubmitted)
  const [editing, setEditing] = useState<{ item: Ingredient; reasons: string[] } | null>(null)
  const [showClosed, setShowClosed] = useState(false)

  const tasks = useMemo(() => findDataTasks(ingredients), [ingredients])
  const open = tasks.filter((t) => !submitted[dismissKey(t.ingredient.id)])
  const closed = tasks.filter((t) => submitted[dismissKey(t.ingredient.id)])

  return (
    <Card className="p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 font-semibold">
          <ClipboardCheck size={18} className="text-brand-600" /> Veri görevleri
          {open.length > 0 && <Badge tone="amber">{open.length}</Badge>}
        </h2>
        {closed.length > 0 && (
          <button className="text-xs text-stone-500 hover:underline" onClick={() => setShowClosed(!showClosed)}>
            {showClosed ? 'Kapatılanları gizle' : `Kapatılan ${closed.length} görevi göster`}
          </button>
        )}
      </div>
      <p className="mt-0.5 text-sm text-stone-500">Ortak arşivde kontrol ya da tamamlama bekleyen malzemeler.</p>

      {open.length === 0 && !showClosed ? (
        <p className="mt-4 flex items-center gap-2 text-sm text-emerald-700 dark:text-emerald-400">
          <CheckCircle2 size={16} /> Bekleyen görev yok; arşivdeki tüm malzemelerin verisi tamam.
        </p>
      ) : (
        <ul className="mt-3 divide-y divide-stone-100 dark:divide-stone-800">
          {[...open, ...(showClosed ? closed : [])].map(({ ingredient: i, reasons }) => {
            const pending = submitted[`ingredient-edit:${i.id}`]
            const isClosed = !!submitted[dismissKey(i.id)]
            return (
              <li key={i.id} className="flex flex-wrap items-start gap-x-3 gap-y-2 py-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 font-medium">
                    {i.name}
                    {pending && (
                      <a href={pending.url} target="_blank" rel="noreferrer">
                        <Badge tone="blue"><Clock size={11} /> düzeltme gönderildi #{pending.number}</Badge>
                      </a>
                    )}
                    {isClosed && <Badge>olduğu gibi bırakıldı</Badge>}
                  </div>
                  <ul className="mt-1 space-y-0.5 text-xs text-stone-500">
                    {reasons.map((r) => <li key={r}>• {r}</li>)}
                  </ul>
                </div>
                <div className="flex w-full gap-1.5 sm:w-auto">
                  {!isClosed && reasons.every((r) => r.startsWith('Kaynaksız')) && (
                    <Button
                      size="sm"
                      variant="ghost"
                      className="flex-1 sm:flex-none"
                      title="Değerler doğruysa görevi kapat"
                      onClick={() => markSubmitted(dismissKey(i.id), { number: 0, url: '' })}
                    >
                      Olduğu gibi kalsın
                    </Button>
                  )}
                  <Button size="sm" className="flex-1 sm:flex-none" icon={<Pencil size={14} />} onClick={() => setEditing({ item: i, reasons })}>
                    Düzenle
                  </Button>
                </div>
              </li>
            )
          })}
        </ul>
      )}

      <EditIngredientDialog editing={editing} onClose={() => setEditing(null)} />
    </Card>
  )
}

/** Arşivdeki bir malzemeyi düzenleyip yayınlama penceresi (Yönetim ve Arşiv sayfasında ortak) */
export function EditIngredientDialog({ editing, onClose }: { editing: { item: Ingredient; reasons?: string[] } | null; onClose: () => void }) {
  return (
    <IngredientFormDialog
      open={!!editing}
      onClose={onClose}
      title="Arşivdeki malzemeyi düzenle"
      mode="edit"
      initial={editing?.item}
      notice={
        editing?.reasons?.length ? (
          <CompletionNotice issues={editing.reasons} />
        ) : (
          <p className="rounded-xl bg-sky-50 px-3 py-2 text-sm text-sky-800 dark:bg-sky-500/10 dark:text-sky-200">
            Değişiklik herkesin arşivine yansır; kimlik değişmez, bu malzemeyi kullanan tarifler etkilenmez.
          </p>
        )
      }
      actions={[
        {
          label: 'Kaydet ve yayınla',
          requireComplete: true,
          onSubmit: async (item) => {
            const ok = await publishIngredientEdit(item)
            if (!ok) throw new Error('yayınlanamadı')
          },
        },
      ]}
    />
  )
}
