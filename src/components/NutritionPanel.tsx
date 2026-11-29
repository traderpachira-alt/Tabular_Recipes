import { useMemo, useState } from 'react'
import { AlertTriangle, CheckCircle2, Flame, Info } from 'lucide-react'
import { NUTRIENTS } from '../../shared/schema.js'
import { computeNutrition, per100g, saltFromSodium, type NutrientKey, type NutrientValues } from '../lib/calc'
import type { Catalog, Recipe } from '../lib/types'
import { Card, Segmented, cx } from './ui'

const fmt = (v: number, d = 1) => v.toLocaleString('tr-TR', { maximumFractionDigits: d, minimumFractionDigits: 0 })

/** Tabloda gösterilen satırlar (etiketlerdeki sıra). Sodyum, etiketlerdeki gibi "Tuz" olarak gösterilir. */
const ROWS: { key: NutrientKey | 'salt'; label: string; unit: string; ri?: number; indent?: boolean; digits?: number }[] = [
  { key: 'kcal', label: 'Enerji', unit: 'kcal', ri: NUTRIENTS.kcal.ri, digits: 0 },
  { key: 'fat', label: 'Yağ', unit: 'g', ri: NUTRIENTS.fat.ri },
  { key: 'satFat', label: 'Doymuş yağ', unit: 'g', ri: NUTRIENTS.satFat.ri, indent: true },
  { key: 'carb', label: 'Karbonhidrat', unit: 'g', ri: NUTRIENTS.carb.ri },
  { key: 'sugar', label: 'Şeker', unit: 'g', ri: NUTRIENTS.sugar.ri, indent: true },
  { key: 'fiber', label: 'Lif', unit: 'g', ri: NUTRIENTS.fiber.ri },
  { key: 'protein', label: 'Protein', unit: 'g', ri: NUTRIENTS.protein.ri },
  { key: 'salt', label: 'Tuz', unit: 'g', ri: 6, digits: 2 },
  { key: 'cholesterol', label: 'Kolesterol', unit: 'mg', ri: NUTRIENTS.cholesterol.ri, digits: 0 },
]

/** Makroların enerjiye katkısı (kcal/g): protein 4, karbonhidrat 4, yağ 9 */
const MACROS = [
  { key: 'protein' as const, label: 'Protein', kcalPerG: 4, color: 'bg-emerald-500' },
  { key: 'carb' as const, label: 'Karbonhidrat', kcalPerG: 4, color: 'bg-amber-500 dark:bg-amber-600' },
  { key: 'fat' as const, label: 'Yağ', kcalPerG: 9, color: 'bg-sky-500' },
]

type Basis = 'porsiyon' | '100g'

export function NutritionPanel({ recipe, catalog }: { recipe: Recipe; catalog: Catalog }) {
  const [basis, setBasis] = useState<Basis>('porsiyon')
  const n = useMemo(() => computeNutrition(recipe, catalog), [recipe, catalog])
  const p100 = useMemo(() => per100g(n, recipe.cookedWeightG), [n, recipe.cookedWeightG])
  const values: NutrientValues = basis === 'porsiyon' || !p100 ? n.perServing : p100.values

  const value = (k: NutrientKey | 'salt') => (k === 'salt' ? saltFromSodium(values.sodium) : values[k])
  const macroKcal = MACROS.map((m) => ({ ...m, kcal: values[m.key] * m.kcalPerG }))
  const macroTotal = macroKcal.reduce((a, m) => a + m.kcal, 0)
  const coveragePct = Math.round(n.coverage * 100)

  return (
    <Card className="p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 font-semibold">
          <Flame size={17} className="text-brand-600" /> Besin değerleri
        </h2>
        <Segmented
          size="sm"
          value={basis}
          onChange={setBasis}
          options={[
            { value: 'porsiyon', label: '1 porsiyon' },
            { value: '100g', label: '100 g' },
          ]}
        />
      </div>

      <div className="mb-1 flex items-baseline gap-2">
        <span className="text-4xl font-bold tabular-nums">{fmt(values.kcal, 0)}</span>
        <span className="text-stone-500">kcal</span>
      </div>
      <p className="mb-4 text-xs text-stone-500">
        {basis === 'porsiyon'
          ? `${recipe.servings} porsiyonun biri`
          : p100?.basis === 'pismis'
            ? '100 g pişmiş yemekte'
            : '100 g malzemede (pişmiş ağırlık girilmediği için çiğ malzeme ağırlığına göre)'}
      </p>

      {/* Makroların enerjideki payı: yığılmış çubuk, her dilim etiketli */}
      {macroTotal > 0 && (
        <div className="mb-5">
          <div className="flex h-3 gap-0.5 overflow-hidden rounded-full" role="img" aria-label="Makroların enerjideki payı">
            {macroKcal.map((m) => (
              <div
                key={m.key}
                className={cx('h-full first:rounded-l-full last:rounded-r-full', m.color)}
                style={{ width: `${(m.kcal / macroTotal) * 100}%` }}
                title={`${m.label}: ${fmt(values[m.key])} g · enerjinin %${Math.round((m.kcal / macroTotal) * 100)}'i`}
              />
            ))}
          </div>
          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-stone-600 dark:text-stone-400">
            {macroKcal.map((m) => (
              <span key={m.key} className="inline-flex items-center gap-1.5">
                <span className={cx('size-2.5 rounded-full', m.color)} />
                {m.label} <span className="font-semibold tabular-nums text-stone-800 dark:text-stone-200">%{Math.round((m.kcal / macroTotal) * 100)}</span>
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Besin değerleri tablosu */}
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-stone-200 text-left text-xs text-stone-500 dark:border-stone-700">
            <th className="py-1.5 font-medium">{basis === 'porsiyon' ? 'Porsiyon başına' : '100 g başına'}</th>
            <th className="py-1.5 text-right font-medium">Miktar</th>
            {basis === 'porsiyon' && <th className="w-16 py-1.5 text-right font-medium" title="Günlük referans alım değerinin yüzdesi">%RA*</th>}
          </tr>
        </thead>
        <tbody>
          {ROWS.map((r) => {
            const v = value(r.key)
            return (
              <tr key={r.key} className="border-b border-stone-100 last:border-0 dark:border-stone-800">
                <td className={cx('py-1.5', r.indent ? 'pl-4 text-stone-500' : 'font-medium')}>{r.indent ? `bunun ${r.label.toLowerCase()}` : r.label}</td>
                <td className="py-1.5 text-right tabular-nums">
                  {fmt(v, r.digits ?? 1)} {r.unit}
                </td>
                {basis === 'porsiyon' && (
                  <td className="py-1.5 text-right tabular-nums text-stone-500">{r.ri ? `%${Math.round((v / r.ri) * 100)}` : ''}</td>
                )}
              </tr>
            )
          })}
        </tbody>
      </table>

      {/* Kapsama ve uyarılar */}
      <div className="mt-4 space-y-2 text-xs">
        <p
          className={cx(
            'flex items-start gap-1.5',
            coveragePct >= 95 ? 'text-emerald-700 dark:text-emerald-400' : coveragePct >= 75 ? 'text-amber-700 dark:text-amber-300' : 'text-red-700 dark:text-red-300',
          )}
        >
          {coveragePct >= 95 ? <CheckCircle2 size={14} className="mt-px shrink-0" /> : <AlertTriangle size={14} className="mt-px shrink-0" />}
          <span>
            Malzemelerin ağırlıkça <strong>%{coveragePct}</strong>'i hesaba katıldı.
            {n.missing.length > 0 && <> Eksik: {n.missing.join(', ')}.</>}
          </span>
        </p>
        {n.estimated.length > 0 && (
          <p className="flex items-start gap-1.5 text-stone-500">
            <Info size={14} className="mt-px shrink-0" />
            <span>Kaynağı olmayan yaklaşık değerler: {n.estimated.join(', ')}.</span>
          </p>
        )}
        <p className="text-stone-400">
          *%RA: yetişkin için günlük referans alım (2000 kcal). Değerler{' '}
          <a href="https://fdc.nal.usda.gov/" target="_blank" rel="noreferrer" className="underline">USDA FoodData Central</a> verilerine dayanır ve
          yaklaşıktır; tarif çiğ malzemelerden hesaplanır.
        </p>
      </div>
    </Card>
  )
}
