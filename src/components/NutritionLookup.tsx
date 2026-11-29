import { useEffect, useMemo, useState } from 'react'
import { ExternalLink, Search } from 'lucide-react'
import type { NutrientKey } from '../lib/calc'
import { Button, Input, Spinner, cx } from './ui'

/**
 * Yeni malzemenin besin değerlerini kontrol etmek için iki yardımcı:
 * - TÜRKOMP: değerler sitede elle kontrol edilir (veri kopyalanıp dağıtılmaz).
 * - USDA FoodData Central (CC0): uygulamayla gelen arama dosyasında aranır, seçilen kaydın değerleri forma doldurulur.
 */

const ORDER: NutrientKey[] = ['kcal', 'protein', 'carb', 'fat', 'fiber', 'sugar', 'satFat', 'sodium', 'cholesterol']

export interface UsdaFood {
  fdcId: number
  description: string
  values: Partial<Record<NutrientKey, number>>
  portions: [string, number][]
}

type Row = [number, string, ...(number | null)[]]

let cache: Promise<UsdaFood[]> | null = null
/** Arama dosyası yalnızca gerektiğinde, bir kez yüklenir */
function loadIndex(): Promise<UsdaFood[]> {
  cache ??= fetch(`${import.meta.env.BASE_URL}data/usda-index.json`)
    .then((r) => {
      if (!r.ok) throw new Error('USDA arama dosyası yüklenemedi')
      return r.json()
    })
    .then((d: { foods: Row[] }) =>
      d.foods.map((row) => {
        const [fdcId, description, ...rest] = row
        const values: Partial<Record<NutrientKey, number>> = {}
        ORDER.forEach((k, i) => {
          const v = rest[i]
          if (typeof v === 'number') values[k] = v
        })
        return { fdcId, description, values, portions: (rest[ORDER.length] as unknown as [string, number][]) ?? [] }
      }),
    )
    .catch((e) => {
      cache = null
      throw e
    })
  return cache
}

const ML: Record<string, number> = { cup: 236.6, tbsp: 14.79, tsp: 4.93, 'fl oz': 29.57 }

/** "1 cup" gibi porsiyondan yoğunluk (g/ml) */
export function densityFrom(food: UsdaFood): number | null {
  for (const [label, g] of food.portions) {
    const m = label.match(/^([\d.]+)\s+(cup|tbsp|tsp|fl oz)\b/)
    if (m) return Math.round((g / (Number(m[1]) * ML[m[2]])) * 100) / 100
  }
  return null
}

/** "1 medium", "1 slice" gibi porsiyondan adet ağırlığı */
export function pieceFrom(food: UsdaFood): { label: string; grams: number } | null {
  const p = food.portions.find(([l]) => /\b(medium|large|small|slice|clove|piece|whole|each|sheet|fruit|leaf|stalk)\b/i.test(l) && !/\b(cup|tbsp|tsp|fl oz)\b/.test(l))
  if (!p) return null
  const m = p[0].match(/^([\d.]+)\s/)
  const count = m ? Number(m[1]) || 1 : 1
  return { label: p[0], grams: Math.round((p[1] / count) * 10) / 10 }
}

export function turkompUrl(name: string): string {
  const first = name.trim().charAt(0).toLocaleUpperCase('tr-TR')
  return first ? `https://turkomp.tarimorman.gov.tr/database?type=foods&harf=${encodeURIComponent(first)}` : 'https://turkomp.tarimorman.gov.tr/'
}

export function NutritionLookup({ name, onPick }: { name: string; onPick: (food: UsdaFood) => void }) {
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const [foods, setFoods] = useState<UsdaFood[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!open || foods) return
    loadIndex().then(setFoods).catch((e) => setError((e as Error).message))
  }, [open, foods])

  const results = useMemo(() => {
    const words = q.toLowerCase().split(/[\s,]+/).filter(Boolean)
    if (!foods || !words.length) return []
    return foods.filter((f) => {
      const d = f.description.toLowerCase()
      return words.every((w) => d.includes(w))
    }).slice(0, 12)
  }, [foods, q])

  return (
    <div className="rounded-xl bg-stone-50 p-3 ring-1 ring-stone-200 dark:bg-stone-800/40 dark:ring-stone-700">
      <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-stone-500">Değerleri kontrol et</p>
      <div className="flex flex-wrap gap-2">
        <a href={turkompUrl(name)} target="_blank" rel="noreferrer">
          <Button size="sm" variant="secondary" icon={<ExternalLink size={14} />}>TÜRKOMP'ta bak</Button>
        </a>
        <Button size="sm" variant={open ? 'soft' : 'secondary'} icon={<Search size={14} />} onClick={() => setOpen(!open)}>
          USDA'da ara ve doldur
        </Button>
      </div>
      <p className="mt-2 text-xs text-stone-500">
        TÜRKOMP'ta "{name.trim().charAt(0).toLocaleUpperCase('tr-TR') || '…'}" harfiyle başlayan gıdalar açılır; değerleri oradan kontrol edip elle girebilirsin.
      </p>

      {open && (
        <div className="mt-3 space-y-2">
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="İngilizce ara: ör. quinoa raw, chickpeas, feta" autoFocus />
          {!foods && !error && (
            <p className="flex items-center gap-2 text-xs text-stone-500"><Spinner className="size-3" /> USDA verisi yükleniyor (ilk seferde ~300 KB)…</p>
          )}
          {error && <p className="text-xs text-red-600">{error}</p>}
          {foods && q.trim() && results.length === 0 && <p className="text-xs text-stone-500">Sonuç yok. Farklı İngilizce kelimeler dene (ör. "raw", "dried").</p>}
          {results.length > 0 && (
            <ul className="max-h-64 divide-y divide-stone-100 overflow-y-auto rounded-lg bg-white ring-1 ring-stone-200 dark:divide-stone-800 dark:bg-stone-900 dark:ring-stone-700">
              {results.map((f) => (
                <li key={f.fdcId}>
                  <button
                    type="button"
                    onClick={() => {
                      onPick(f)
                      setOpen(false)
                    }}
                    className={cx('w-full px-3 py-2 text-left text-sm hover:bg-brand-50 dark:hover:bg-brand-500/10')}
                  >
                    <span className="block">{f.description}</span>
                    <span className="text-xs text-stone-500 tabular-nums">
                      {f.values.kcal ?? '?'} kcal · P {f.values.protein ?? '?'} · K {f.values.carb ?? '?'} · Y {f.values.fat ?? '?'} g /100 g
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          <p className="text-[11px] text-stone-400">Kaynak: USDA FoodData Central (kamu malı, CC0).</p>
        </div>
      )}
    </div>
  )
}
