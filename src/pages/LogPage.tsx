import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertTriangle, CheckCircle2, ChevronLeft, ChevronRight, Plus, Settings2, Trash2 } from 'lucide-react'
import { NUTRIENTS } from '../../shared/schema.js'
import { saltFromSodium, type NutrientKey } from '../lib/calc'
import { useUser } from '../lib/store'
import { MEALS, addDays, formatDay, localDate, sumEntries, type Goals, type LogEntry, type MealKey } from '../lib/log'
import { unitLabel } from '../lib/units'
import { AddLogDialog } from '../components/AddLogDialog'
import { Button, Card, Field, Input, Modal, PageHeader, cx } from '../components/ui'

const fmt = (v: number, d = 0) => v.toLocaleString('tr-TR', { maximumFractionDigits: d })

/** Hedef türü: "en az" (protein, lif) ya da "en fazla" (şeker, doymuş yağ, tuz…) */
const BARS: { key: NutrientKey | 'salt'; label: string; unit: string; mode: 'min' | 'max' | 'about'; digits?: number }[] = [
  { key: 'protein', label: 'Protein', unit: 'g', mode: 'min' },
  { key: 'carb', label: 'Karbonhidrat', unit: 'g', mode: 'about' },
  { key: 'fat', label: 'Yağ', unit: 'g', mode: 'about' },
  { key: 'fiber', label: 'Lif', unit: 'g', mode: 'min' },
  { key: 'sugar', label: 'Şeker', unit: 'g', mode: 'max' },
  { key: 'satFat', label: 'Doymuş yağ', unit: 'g', mode: 'max' },
  { key: 'salt', label: 'Tuz', unit: 'g', mode: 'max', digits: 1 },
]

export default function LogPage() {
  const logs = useUser((s) => s.logs)
  const goals = useUser((s) => s.goals)
  const deleteLog = useUser((s) => s.deleteLog)
  const auth = useUser((s) => s.auth)
  const today = localDate()
  const [date, setDate] = useState(today)
  const [adding, setAdding] = useState<MealKey | null>(null)
  const [editGoals, setEditGoals] = useState(false)

  const byDate = useMemo(() => {
    const m = new Map<string, LogEntry[]>()
    for (const e of Object.values(logs)) m.set(e.date, [...(m.get(e.date) ?? []), e])
    for (const list of m.values()) list.sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    return m
  }, [logs])
  const entries = byDate.get(date) ?? []
  const total = sumEntries(entries)
  const kcalGoal = goals.kcal ?? 2000
  const week = Array.from({ length: 7 }, (_, i) => addDays(date, i - 6)).map((d) => ({ date: d, kcal: sumEntries(byDate.get(d) ?? []).kcal }))
  const lowCoverage = entries.some((e) => e.coverage !== undefined && e.coverage < 0.95)

  return (
    <div className="space-y-5">
      <PageHeader
        title="Günlük"
        subtitle={auth ? 'Yediklerin Gist ile senkronize; telefon ve bilgisayarda aynı.' : 'Bu tarayıcıda saklanıyor — her cihazdan görmek için GitHub hesabını bağla.'}
        actions={<Button variant="secondary" icon={<Settings2 size={16} />} onClick={() => setEditGoals(true)}>Hedefler</Button>}
      />

      {/* Gün seçimi */}
      <div className="flex items-center justify-between gap-2">
        <Button variant="secondary" size="sm" icon={<ChevronLeft size={16} />} onClick={() => setDate(addDays(date, -1))} aria-label="Önceki gün" />
        <div className="text-center">
          <div className="text-lg font-semibold capitalize">{formatDay(date, today)}</div>
          {date !== today && (
            <button className="text-xs font-medium text-brand-700 hover:underline dark:text-brand-300" onClick={() => setDate(today)}>Bugüne dön</button>
          )}
        </div>
        <Button variant="secondary" size="sm" icon={<ChevronRight size={16} />} onClick={() => setDate(addDays(date, 1))} disabled={date >= today} aria-label="Sonraki gün" />
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        {/* Özet */}
        <Card className="p-5">
          <div className="flex items-baseline justify-between gap-2">
            <div>
              <span className="text-4xl font-bold tabular-nums">{fmt(total.kcal)}</span>
              <span className="ml-1 text-stone-500">/ {fmt(kcalGoal)} kcal</span>
            </div>
            <span className={cx('text-sm font-medium', total.kcal > kcalGoal ? 'text-amber-700 dark:text-amber-300' : 'text-stone-500')}>
              {total.kcal > kcalGoal ? `${fmt(total.kcal - kcalGoal)} kcal fazla` : `${fmt(kcalGoal - total.kcal)} kcal kaldı`}
            </span>
          </div>
          <Progress value={total.kcal} goal={kcalGoal} over={total.kcal > kcalGoal} big />

          <div className="mt-5 space-y-3">
            {BARS.map((b) => {
              const value = b.key === 'salt' ? saltFromSodium(total.sodium) : total[b.key]
              const goal = b.key === 'salt' ? saltFromSodium(goals.sodium ?? 2400) : goals[b.key]
              if (!goal) return null
              const reached = value >= goal
              const warn = b.mode === 'max' && value > goal
              const good = b.mode === 'min' && reached
              return (
                <div key={b.key}>
                  <div className="mb-1 flex items-center justify-between text-sm">
                    <span className="inline-flex items-center gap-1.5">
                      {b.label}
                      {warn && <span className="inline-flex items-center gap-0.5 text-xs text-amber-700 dark:text-amber-300"><AlertTriangle size={12} /> sınır aşıldı</span>}
                      {good && <span className="inline-flex items-center gap-0.5 text-xs text-emerald-700 dark:text-emerald-400"><CheckCircle2 size={12} /> hedefe ulaşıldı</span>}
                    </span>
                    <span className="tabular-nums text-stone-600 dark:text-stone-400">
                      <strong className="text-stone-900 dark:text-white">{fmt(value, b.digits ?? 0)}</strong> / {fmt(goal, b.digits ?? 0)} {b.unit}
                      <span className="ml-1 text-xs">{b.mode === 'min' ? 'en az' : b.mode === 'max' ? 'en fazla' : ''}</span>
                    </span>
                  </div>
                  <Progress value={value} goal={goal} over={warn} />
                </div>
              )
            })}
          </div>
          {lowCoverage && (
            <p className="mt-4 flex items-start gap-1.5 text-xs text-amber-700 dark:text-amber-300">
              <AlertTriangle size={13} className="mt-px shrink-0" /> Bazı tariflerin besin hesabı eksik; gerçek değerler biraz daha yüksek olabilir.
            </p>
          )}
        </Card>

        {/* Öğünler */}
        <div className="space-y-3">
          {MEALS.map((m) => {
            const list = entries.filter((e) => e.meal === m.key)
            const kcal = sumEntries(list).kcal
            return (
              <Card key={m.key} className="p-4">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-semibold">
                    <span className="mr-1.5">{m.emoji}</span>
                    {m.label}
                    {list.length > 0 && <span className="ml-2 text-sm font-normal text-stone-500 tabular-nums">{fmt(kcal)} kcal</span>}
                  </h2>
                  <Button size="sm" variant="soft" icon={<Plus size={14} />} onClick={() => setAdding(m.key)}>Ekle</Button>
                </div>
                {list.length > 0 && (
                  <ul className="mt-2 divide-y divide-stone-100 dark:divide-stone-800">
                    {list.map((e) => (
                      <li key={e.id} className="flex items-center gap-3 py-2">
                        <div className="min-w-0 flex-1">
                          {e.kind === 'recipe' && e.recipeId ? (
                            <Link to={`/tarif/${e.recipeId}`} className="font-medium hover:underline">{e.title}</Link>
                          ) : (
                            <span className="font-medium">{e.title}</span>
                          )}
                          <div className="text-xs text-stone-500">
                            {e.kind === 'recipe'
                              ? `${(e.portions ?? 1).toLocaleString('tr-TR')} porsiyon`
                              : `${(e.amount ?? 0).toLocaleString('tr-TR')} ${unitLabel(e.unit ?? 'g', true)}`}
                            {' · '}P {fmt(e.nutrition.protein ?? 0, 1)} · K {fmt(e.nutrition.carb ?? 0, 1)} · Y {fmt(e.nutrition.fat ?? 0, 1)} g
                          </div>
                        </div>
                        <span className="text-sm font-semibold tabular-nums">{fmt(e.nutrition.kcal ?? 0)} kcal</span>
                        <button className="rounded-lg p-1.5 text-stone-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-500/10" onClick={() => deleteLog(e.id)} aria-label={`${e.title} kaydını sil`}>
                          <Trash2 size={15} />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
            )
          })}
        </div>
      </div>

      <WeekChart week={week} goal={kcalGoal} selected={date} onSelect={setDate} />

      <AddLogDialog open={adding !== null} onClose={() => setAdding(null)} date={date} meal={adding ?? undefined} />
      <GoalsDialog open={editGoals} onClose={() => setEditGoals(false)} />
    </div>
  )
}

function Progress({ value, goal, over, big }: { value: number; goal: number; over?: boolean; big?: boolean }) {
  const pct = goal > 0 ? Math.min(100, (value / goal) * 100) : 0
  return (
    <div className={cx('overflow-hidden rounded-full bg-stone-100 dark:bg-stone-800', big ? 'mt-3 h-3' : 'h-2')} role="meter" aria-valuenow={Math.round(value)} aria-valuemax={Math.round(goal)}>
      <div className={cx('h-full rounded-full transition-all', over ? 'bg-amber-500' : 'bg-brand-500')} style={{ width: `${pct}%` }} />
    </div>
  )
}

/** Son 7 günün kalorisi: tek seri çubuk + hedef çizgisi; çubuğa dokununca o güne gider */
function WeekChart({ week, goal, selected, onSelect }: { week: { date: string; kcal: number }[]; goal: number; selected: string; onSelect: (d: string) => void }) {
  const max = Math.max(goal * 1.15, ...week.map((d) => d.kcal))
  const H = 140
  const goalY = H - (goal / max) * H
  const avg = week.filter((d) => d.kcal > 0)
  const avgKcal = avg.length ? avg.reduce((a, d) => a + d.kcal, 0) / avg.length : 0
  return (
    <Card className="p-5">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-semibold">Son 7 gün</h2>
        <span className="text-sm text-stone-500">
          {avg.length ? <>Kayıtlı günlerde ortalama <strong className="text-stone-800 dark:text-stone-200">{fmt(avgKcal)} kcal</strong></> : 'Henüz kayıt yok'}
        </span>
      </div>
      <div className="relative" style={{ height: H + 24 }}>
        {/* Hedef çizgisi */}
        <div className="absolute inset-x-0 border-t-2 border-dashed border-stone-300 dark:border-stone-600" style={{ top: goalY }} />
        <span className="absolute right-0 -translate-y-full bg-white px-1 text-[11px] text-stone-500 dark:bg-stone-900" style={{ top: goalY }}>
          hedef {fmt(goal)}
        </span>
        <div className="absolute inset-x-0 top-0 grid grid-cols-7 gap-2" style={{ height: H }}>
          {week.map((d) => {
            const h = (d.kcal / max) * H
            const isSel = d.date === selected
            const [y, m, day] = d.date.split('-').map(Number)
            const wd = new Date(y, m - 1, day).toLocaleDateString('tr-TR', { weekday: 'short' })
            return (
              <button
                key={d.date}
                type="button"
                onClick={() => onSelect(d.date)}
                className="group relative flex h-full flex-col justify-end"
                title={`${formatDay(d.date)}: ${fmt(d.kcal)} kcal`}
                aria-label={`${formatDay(d.date)}: ${fmt(d.kcal)} kcal`}
              >
                <div
                  className={cx(
                    'mx-auto w-full max-w-10 rounded-t-[4px] transition-colors',
                    isSel ? 'bg-brand-600' : 'bg-brand-300 group-hover:bg-brand-400 dark:bg-brand-800 dark:group-hover:bg-brand-700',
                  )}
                  style={{ height: Math.max(d.kcal > 0 ? 3 : 0, h) }}
                />
                <span className={cx('absolute -bottom-6 inset-x-0 text-center text-[11px] capitalize', isSel ? 'font-semibold text-stone-900 dark:text-white' : 'text-stone-500')}>{wd}</span>
              </button>
            )
          })}
        </div>
      </div>
    </Card>
  )
}

function GoalsDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const goals = useUser((s) => s.goals)
  const setGoals = useUser((s) => s.setGoals)
  const FIELDS: { key: NutrientKey | 'salt'; label: string }[] = [
    { key: 'kcal', label: 'Enerji (kcal)' },
    { key: 'protein', label: 'Protein (g, en az)' },
    { key: 'carb', label: 'Karbonhidrat (g)' },
    { key: 'fat', label: 'Yağ (g)' },
    { key: 'fiber', label: 'Lif (g, en az)' },
    { key: 'sugar', label: 'Şeker (g, en fazla)' },
    { key: 'satFat', label: 'Doymuş yağ (g, en fazla)' },
    { key: 'salt', label: 'Tuz (g, en fazla)' },
  ]
  const initial = () =>
    Object.fromEntries(
      FIELDS.map((f) => [f.key, f.key === 'salt' ? String(saltFromSodium(goals.sodium ?? 2400)).replace('.', ',') : String(goals[f.key] ?? '')]),
    ) as Record<string, string>
  const [v, setV] = useState<Record<string, string>>(initial)
  const save = () => {
    const n = (s: string) => Number(s.replace(',', '.'))
    const g: Goals = {}
    for (const f of FIELDS) {
      const x = n(v[f.key] ?? '')
      if (!(x > 0)) continue
      if (f.key === 'salt') g.sodium = Math.round((x * 1000) / 2.5)
      else g[f.key] = x
    }
    setGoals(g)
    onClose()
  }
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Günlük hedefler"
      footer={
        <>
          <Button variant="ghost" onClick={() => setV(Object.fromEntries(Object.entries(initial())))}>Geri al</Button>
          <Button onClick={save}>Kaydet</Button>
        </>
      }
    >
      <p className="mb-4 text-sm text-stone-500">
        Varsayılanlar yetişkin için günlük referans alım değerleridir (2000 kcal). Kendi ihtiyacına göre değiştirebilirsin; diyetisyen önerisi varsa onu kullan.
      </p>
      <div className="grid grid-cols-2 gap-3">
        {FIELDS.map((f) => (
          <Field key={f.key} label={f.label}>
            <Input inputMode="decimal" value={v[f.key] ?? ''} onChange={(e) => setV({ ...v, [f.key]: e.target.value })} placeholder={f.key === 'salt' ? '6' : String(NUTRIENTS[f.key as NutrientKey]?.ri ?? '')} />
          </Field>
        ))}
      </div>
    </Modal>
  )
}
