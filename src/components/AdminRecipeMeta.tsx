import { useState } from 'react'
import { BadgeCheck, Quote } from 'lucide-react'
import { usePublicData, useUser } from '../lib/store'
import type { Attribution, Recipe } from '../lib/types'
import { Card, Field, Input, Segmented, Select } from './ui'

type AttrMode = 'uyarlama' | 'esinlenme' | 'yok'

/**
 * Yöneticinin tarif düzenlerken kullandığı ek ayarlar:
 * "Denedim ve güncelledim" etiketi ve kaynak atfının nasıl gösterileceği.
 */
export function AdminRecipeMeta({
  draft,
  setDraft,
  original,
}: {
  draft: Recipe
  setDraft: React.Dispatch<React.SetStateAction<Recipe>>
  /** Düzenlemeye başlarken tarifte bulunan atıf; "kaldır"dan geri dönebilmek için saklanır */
  original?: Attribution
}) {
  const [kept] = useState<Attribution | undefined>(original)
  const mode: AttrMode = !draft.attribution ? 'yok' : draft.attribution.kind === 'esinlenme' ? 'esinlenme' : 'uyarlama'
  const reviewed = !!draft.review
  const collections = usePublicData((s) => s.collections)
  const login = useUser((s) => s.auth?.login) ?? 'yonetici'
  // Ad ve tarih geçici; onay Action'ı onaylayanın adıyla ve onay anıyla yeniden yazar
  const stamp = () => ({ by: login, at: new Date().toISOString() })

  const setMode = (m: AttrMode) =>
    setDraft((d) => {
      const base = d.attribution ?? kept
      if (m === 'yok' || !base) {
        const { attribution: _a, ...rest } = d
        return rest
      }
      const { kind: _k, ...a } = base
      return { ...d, attribution: m === 'esinlenme' ? { ...a, kind: 'esinlenme' } : a }
    })

  return (
    <Card className="mb-5 space-y-4 border-violet-200 p-4 dark:border-violet-500/30">
      <p className="text-xs font-semibold uppercase tracking-wide text-violet-700 dark:text-violet-300">Yönetici ayarları</p>

      <Field label="Koleksiyon">
        <Select
          value={draft.collection ?? ''}
          onChange={(e) =>
            setDraft((d) => {
              const { collection: _c, ...rest } = d
              return e.target.value ? { ...rest, collection: e.target.value } : rest
            })
          }
        >
          <option value="">Koleksiyona ait değil</option>
          {collections.map((c) => <option key={c.id} value={c.id}>{c.icon} {c.title}</option>)}
        </Select>
      </Field>

      <label className="flex cursor-pointer items-start gap-3">
        <input
          type="checkbox"
          className="mt-1 size-4 accent-violet-600"
          checked={reviewed}
          onChange={(e) =>
            setDraft((d) => {
              if (e.target.checked) return { ...d, review: { ...stamp(), note: d.review?.note } }
              const { review: _r, ...rest } = d
              return rest
            })
          }
        />
        <span>
          <span className="flex items-center gap-1.5 font-medium"><BadgeCheck size={16} className="text-violet-600" /> Denedim ve güncelledim</span>
          <span className="block text-sm text-stone-500">Tarifte "Denendi" etiketi görünür; adın ve onay tarihi otomatik yazılır.</span>
        </span>
      </label>
      {reviewed && (
        <Input
          placeholder="Kısa not (isteğe bağlı), ör. Tuzu azalttım, pişirme süresini 10 dk uzattım"
          maxLength={300}
          value={draft.review?.note ?? ''}
          onChange={(e) => setDraft((d) => ({ ...d, review: { ...stamp(), ...d.review, note: e.target.value || undefined } }))}
        />
      )}

      {kept && (
        <div className="space-y-2">
          <p className="flex items-center gap-1.5 font-medium"><Quote size={15} className="text-violet-600" /> Kaynak atfı: <span className="font-normal text-stone-500">{kept.text}</span></p>
          <Segmented
            size="sm"
            value={mode}
            onChange={setMode}
            options={[
              { value: 'uyarlama', label: 'Uyarlandı' },
              { value: 'esinlenme', label: 'Esinlenildi' },
              { value: 'yok', label: 'Atfı kaldır' },
            ]}
          />
          <p className="text-xs text-stone-500">
            {mode === 'uyarlama' && 'Tarif kaynaktaki hâline yakın: "Uyarlandığı kaynak" olarak gösterilir.'}
            {mode === 'esinlenme' && 'Tarif epey değişti; kaynak "Esinlenilen kaynak" notu olarak kalır.'}
            {mode === 'yok' && 'Tarif artık tamamen senin. Kaynaktan kopyalanmış açıklama ya da cümle kaldıysa atfı kaldırma: CC BY-SA lisanslı metinlerde atıf şarttır.'}
          </p>
        </div>
      )}
    </Card>
  )
}
