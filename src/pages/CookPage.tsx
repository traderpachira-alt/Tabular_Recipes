import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import {
  Layers,
  ArrowLeft,
  Check,
  ChefHat,
  NotebookPen,
  Clock,
  Flame,
  PartyPopper,
  Play,
  RotateCcw,
  Sun,
  Table2,
  Thermometer,
  Timer as TimerIcon,
  X,
} from 'lucide-react'
import { toast, useCatalog, usePublicData, useUser } from '../lib/store'
import { scaleBy, scaleRecipe } from '../lib/calc'
import { usedBaseRecipes } from '../lib/base'
import { toGrams } from '../lib/units'
import {
  clearSession,
  formatClock,
  loadSession,
  newSession,
  nextStep,
  availableSteps,
  saveSession,
  stepInputs,
  type CookSession,
  type CookTimer,
} from '../lib/cook'
import { HEAT_LEVELS, actionName, formatDuration, ingredientName, lineQuantity, nodeSummary, stepActions } from '../lib/describe'
import type { Catalog, Recipe, RecipeStep, StepAction } from '../lib/types'
import { TabularView } from '../components/TabularView'
import { Toasts } from '../components/Layout'
import { AddLogDialog } from '../components/AddLogDialog'
import { Badge, Button, EmptyState, NumberStepper, Spinner, cx } from '../components/ui'
import { useSharedRecipe } from './RecipePage'

// ---------------------------------------------------------------- Rotalar

export function CookRoute() {
  const { id = '' } = useParams()
  const load = usePublicData((s) => s.load)
  useEffect(() => { void load() }, [load])
  const mine = useUser((s) => s.recipes[id])
  const gallery = usePublicData((s) => s.gallery.find((r) => r.id === id))
  const loaded = usePublicData((s) => s.loaded)
  const [params] = useSearchParams()
  const olcek = Number(params.get('olcek'))
  const found = mine ?? gallery
  // Temel tarif başka bir tariften açıldığında kullanılan miktara ölçeklenir (?olcek=0.5)
  const recipe = useMemo(() => (found && olcek > 0 && olcek < 50 ? scaleBy(found, olcek) : found), [found, olcek])
  if (recipe) return <Cook key={`${id}-${olcek}`} recipe={recipe} backTo={`/tarif/${id}`} />
  if (!loaded) return <div className="grid min-h-screen place-items-center"><Spinner /></div>
  return <div className="p-6"><EmptyState icon={<ChefHat />} title="Tarif bulunamadı" /></div>
}

export function SharedCookRoute() {
  const { gistId = '', recipeId = '' } = useParams()
  const load = usePublicData((s) => s.load)
  useEffect(() => { void load() }, [load])
  const state = useSharedRecipe(gistId, recipeId)
  if (state.error) return <div className="p-6"><EmptyState icon={<ChefHat />} title="Tarif açılamadı">{state.error}</EmptyState></div>
  if (!state.recipe) return <div className="grid min-h-screen place-items-center"><Spinner /></div>
  return <Cook recipe={state.recipe} backTo={`/paylasim/${gistId}/${recipeId}`} />
}

// ---------------------------------------------------------------- Ses, titreşim, ekranı açık tutma

let audioCtx: AudioContext | null = null
/** iOS sesi ancak bir dokunuştan sonra çalmaya izin verir; zamanlayıcı başlatılırken çağrılır. */
function unlockAudio() {
  try {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    audioCtx ??= new Ctor()
    if (audioCtx.state === 'suspended') void audioCtx.resume()
  } catch {
    /* ses desteklenmiyor */
  }
}
function alarm() {
  try {
    if (audioCtx) {
      const t = audioCtx.currentTime
      for (let i = 0; i < 4; i++) {
        const o = audioCtx.createOscillator()
        const g = audioCtx.createGain()
        o.frequency.value = i % 2 ? 660 : 880
        g.gain.setValueAtTime(0.0001, t + i * 0.3)
        g.gain.exponentialRampToValueAtTime(0.35, t + i * 0.3 + 0.02)
        g.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.3 + 0.26)
        o.connect(g).connect(audioCtx.destination)
        o.start(t + i * 0.3)
        o.stop(t + i * 0.3 + 0.28)
      }
    }
    navigator.vibrate?.([300, 150, 300, 150, 300])
  } catch {
    /* yok say */
  }
}

function useWakeLock(active: boolean) {
  const [on, setOn] = useState(false)
  useEffect(() => {
    if (!active || !('wakeLock' in navigator)) return
    let lock: WakeLockSentinel | null = null
    let cancelled = false
    const request = async () => {
      try {
        lock = await navigator.wakeLock.request('screen')
        if (cancelled) return void lock.release()
        setOn(true)
        lock.addEventListener('release', () => setOn(false))
      } catch {
        setOn(false)
      }
    }
    void request()
    const onVisible = () => document.visibilityState === 'visible' && !cancelled && void request()
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      cancelled = true
      document.removeEventListener('visibilitychange', onVisible)
      lock?.release().catch(() => {})
    }
  }, [active])
  return on
}

// ---------------------------------------------------------------- Pişirme ekranı

function Cook({ recipe, backTo }: { recipe: Recipe; backTo: string }) {
  const catalog = useCatalog(recipe)
  const unitMode = useUser((s) => s.unitMode)
  const [params] = useSearchParams()
  const resumed = useRef(false)
  const [session, setSession] = useState<CookSession>(() => {
    const saved = loadSession(recipe)
    if (saved) {
      resumed.current = saved.phase !== 'hazirlik' || saved.checked.length > 0
      return saved
    }
    const kisi = Number(params.get('kisi'))
    return newSession(recipe, kisi >= 1 && kisi <= 200 ? kisi : recipe.servings)
  })
  const [showTable, setShowTable] = useState(false)
  const [logging, setLogging] = useState(false)
  const [now, setNow] = useState(() => Date.now())
  const wake = useWakeLock(session.phase !== 'bitti')

  useEffect(() => saveSession(session), [session])
  useEffect(() => {
    if (resumed.current) toast('info', 'Kaldığın yerden devam ediyorsun.')
  }, [])

  // Zamanlayıcılar: her saniye güncelle, süre dolunca alarm çal
  const hasTimers = session.timers.length > 0
  useEffect(() => {
    if (!hasTimers) return
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [hasTimers])
  useEffect(() => {
    const due = session.timers.filter((t) => !t.notified && t.endsAt <= now)
    if (!due.length) return
    alarm()
    due.forEach((t) => toast('success', `⏰ Süre doldu: ${t.label}`))
    setSession((s) => ({ ...s, timers: s.timers.map((t) => (due.some((d) => d.id === t.id) ? { ...t, notified: true } : t)) }))
  }, [now, session.timers])

  const scaled = useMemo(() => scaleRecipe(recipe, session.servings), [recipe, session.servings])
  const total = recipe.steps.length
  const progress = session.phase === 'hazirlik' ? 0 : session.phase === 'bitti' ? 1 : session.done.length / Math.max(1, total)
  const current = session.phase === 'adimlar' ? scaled.steps.find((s) => s.id === session.current) ?? null : null

  const startCooking = () => {
    const first = nextStep(recipe, [])
    setSession((s) => (first ? { ...s, phase: 'adimlar', current: first } : { ...s, phase: 'bitti', finishedAt: Date.now() }))
  }

  const completeStep = (id: string) => {
    setSession((s) => {
      const done = [...s.done, id]
      const nxt = nextStep(recipe, done)
      const timers = s.timers.filter((t) => t.stepId !== id)
      if (!nxt) return { ...s, done, timers, current: null, phase: 'bitti', finishedAt: Date.now() }
      return { ...s, done, timers, current: nxt }
    })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const undo = () => {
    setSession((s) => {
      if (!s.done.length) return { ...s, phase: 'hazirlik', current: null }
      const last = s.done[s.done.length - 1]
      return { ...s, phase: 'adimlar', done: s.done.slice(0, -1), current: last, finishedAt: undefined }
    })
  }

  const restart = () => {
    clearSession(recipe.id)
    setSession(newSession(recipe, session.servings))
    setShowTable(false)
  }

  const startTimer = (step: RecipeStep, idx: number, a: StepAction) => {
    unlockAudio()
    const id = `${step.id}:${idx}`
    const t: CookTimer = {
      id,
      stepId: step.id,
      label: actionName(catalog, a),
      endsAt: Date.now() + (a.durationMin ?? 0) * 60_000,
      durationMin: a.durationMin ?? 0,
    }
    setNow(Date.now())
    setSession((s) => ({ ...s, timers: [...s.timers.filter((x) => x.id !== id), t] }))
  }
  const stopTimer = (id: string) => setSession((s) => ({ ...s, timers: s.timers.filter((t) => t.id !== id) }))

  // Tablo: tamamlanan adımlar ve onların malzemeleri soluk
  const dimmed = useMemo(() => {
    const d = new Set<string>(session.done)
    for (const s of recipe.steps) if (d.has(s.id)) s.inputs.forEach((i) => d.add(i))
    return d
  }, [session.done, recipe.steps])

  return (
    <div className="min-h-screen bg-stone-50 pb-[calc(6rem+env(safe-area-inset-bottom))] dark:bg-stone-950">
      {/* Üst çubuk */}
      <header className="sticky top-0 z-40 border-b border-stone-200/70 bg-white/90 pt-[env(safe-area-inset-top)] backdrop-blur-lg dark:border-stone-800 dark:bg-stone-950/90">
        <div className="mx-auto flex max-w-3xl items-center gap-3 px-4 py-3">
          <Link to={backTo} className="rounded-full p-2 hover:bg-stone-100 dark:hover:bg-stone-800" aria-label="Pişirme modundan çık">
            <X size={20} />
          </Link>
          <div className="min-w-0 flex-1">
            <div className="truncate font-semibold">{recipe.title}</div>
            <div className="flex items-center gap-2 text-xs text-stone-500">
              <span>
                {session.phase === 'hazirlik' ? 'Malzemeleri hazırla' : session.phase === 'bitti' ? 'Tamamlandı' : `Adım ${Math.min(session.done.length + 1, total)} / ${total}`}
              </span>
              {wake && <span className="inline-flex items-center gap-0.5" title="Ekran açık kalacak"><Sun size={11} /> ekran açık</span>}
            </div>
          </div>
          {session.phase === 'adimlar' && (
            <button
              onClick={() => setShowTable(!showTable)}
              className={cx('rounded-full p-2', showTable ? 'bg-brand-100 text-brand-700 dark:bg-brand-500/20' : 'hover:bg-stone-100 dark:hover:bg-stone-800')}
              aria-label="Tabloyu göster"
            >
              <Table2 size={20} />
            </button>
          )}
        </div>
        <div className="h-1 bg-stone-100 dark:bg-stone-800">
          <div className="h-full bg-gradient-to-r from-brand-500 to-rose-500 transition-all duration-500" style={{ width: `${progress * 100}%` }} />
        </div>
        {session.timers.length > 0 && (
          <TimerBar
            timers={session.timers}
            now={now}
            onOpen={(t) => session.phase === 'adimlar' && !session.done.includes(t.stepId) && setSession((s) => ({ ...s, current: t.stepId }))}
            onStop={stopTimer}
          />
        )}
      </header>

      <main className="mx-auto max-w-3xl px-4 py-5">
        {session.phase === 'hazirlik' && (
          <Prep recipe={scaled} catalog={catalog} session={session} setSession={setSession} unitMode={unitMode} />
        )}

        {session.phase === 'adimlar' && current && (
          <>
            {showTable && (
              <div className="mb-5 rounded-2xl bg-white p-3 ring-1 ring-stone-200 dark:bg-stone-900 dark:ring-stone-800">
                <TabularView recipe={scaled} catalog={catalog} unitMode={unitMode} focused={current.id} dimmed={dimmed} compact />
              </div>
            )}
            <StepCard
              recipe={scaled}
              step={current}
              catalog={catalog}
              unitMode={unitMode}
              timers={session.timers}
              now={now}
              onStartTimer={startTimer}
              onStopTimer={stopTimer}
            />
            <Parallel
              recipe={recipe}
              catalog={catalog}
              done={session.done}
              current={current.id}
              timers={session.timers}
              onPick={(id) => {
                setSession((s) => ({ ...s, current: id }))
                window.scrollTo({ top: 0, behavior: 'smooth' })
              }}
            />
          </>
        )}

        {session.phase === 'bitti' && (
          <div className="flex flex-col items-center py-12 text-center">
            <div className="mb-4 grid size-20 place-items-center rounded-full bg-gradient-to-br from-brand-500 to-rose-600 text-white shadow-xl shadow-brand-600/30">
              <PartyPopper size={36} />
            </div>
            <h1 className="text-3xl font-bold tracking-tight">Afiyet olsun!</h1>
            <p className="mt-2 text-stone-500">
              {recipe.title} hazır{session.finishedAt ? ` · ${formatDuration(Math.max(1, Math.round((session.finishedAt - session.startedAt) / 60000)))} sürdü` : ''}.
            </p>
            <div className="mt-8 flex flex-wrap justify-center gap-2">
              <Button size="lg" icon={<NotebookPen size={18} />} onClick={() => setLogging(true)}>Günlüğe ekle</Button>
              <Link to={backTo}><Button size="lg" variant="secondary">Tarife dön</Button></Link>
              <Button size="lg" variant="secondary" icon={<RotateCcw size={18} />} onClick={restart}>Baştan başla</Button>
            </div>
          </div>
        )}
      </main>

      {/* Alt eylem çubuğu */}
      {session.phase !== 'bitti' && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-stone-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur dark:border-stone-800 dark:bg-stone-950/95">
          <div className="mx-auto flex max-w-3xl items-center gap-2 px-4 py-3">
            {session.phase === 'hazirlik' ? (
              <>
                <Button variant="ghost" icon={<RotateCcw size={16} />} onClick={restart} className="shrink-0" aria-label="Sıfırla" />
                <Button size="lg" className="flex-1" onClick={startCooking} icon={<Play size={18} />}>
                  {session.checked.length >= recipe.ingredients.length ? 'Hepsi hazır, başla' : 'Pişirmeye başla'}
                </Button>
              </>
            ) : (
              <>
                <Button size="lg" variant="secondary" onClick={undo} icon={<ArrowLeft size={18} />} aria-label="Geri" className="shrink-0" />
                <Button size="lg" className="flex-1" onClick={() => current && completeStep(current.id)} icon={<Check size={20} strokeWidth={3} />}>
                  Tamamlandı
                </Button>
              </>
            )}
          </div>
        </div>
      )}
      <AddLogDialog open={logging} onClose={() => setLogging(false)} recipe={recipe} />
      <Toasts />
    </div>
  )
}

// ---------------------------------------------------------------- Parçalar

function Prep({
  recipe,
  catalog,
  session,
  setSession,
  unitMode,
}: {
  recipe: Recipe
  catalog: Catalog
  session: CookSession
  setSession: React.Dispatch<React.SetStateAction<CookSession>>
  unitMode: ReturnType<typeof useUser.getState>['unitMode']
}) {
  const checked = new Set(session.checked)
  const toggle = (id: string) =>
    setSession((s) => ({ ...s, checked: s.checked.includes(id) ? s.checked.filter((x) => x !== id) : [...s.checked, id] }))
  return (
    <div>
      <h1 className="text-2xl font-bold tracking-tight">Malzemeleri hazırla</h1>
      <p className="mt-1 text-stone-500">Hepsini tezgâha çıkar; hazır olanlara dokun.</p>
      {usedBaseRecipes(recipe, catalog).map(({ line, base }) => {
        const g = toGrams(line.amount ?? 0, line.unit, catalog.ingredients.get(line.ingredientId))
        const f = g ? g / base.cookedWeightG! : 1
        return (
          <Link
            key={line.id}
            to={`/pisir/${base.id}?olcek=${Math.round(f * 1000) / 1000}`}
            className="mt-4 flex items-center gap-3 rounded-2xl bg-violet-50 px-4 py-3 text-sm text-violet-900 ring-1 ring-violet-200 dark:bg-violet-500/10 dark:text-violet-100 dark:ring-violet-500/30"
          >
            <Layers size={18} className="shrink-0" />
            <span className="flex-1"><strong>Önce hazırla:</strong> {lineQuantity(line, catalog, unitMode)} {base.title}</span>
            <span className="font-semibold">Başla →</span>
          </Link>
        )
      })}
      <div className="my-5 flex flex-wrap items-center gap-3">
        <NumberStepper value={session.servings} onChange={(v) => setSession((s) => ({ ...s, servings: v }))} label="kişilik" />
        <span className="text-sm text-stone-500">
          {checked.size} / {recipe.ingredients.length} hazır
        </span>
      </div>
      <ul className="space-y-2">
        {recipe.ingredients.map((l) => {
          const on = checked.has(l.id)
          return (
            <li key={l.id}>
              <button
                type="button"
                onClick={() => toggle(l.id)}
                className={cx(
                  'flex w-full items-center gap-4 rounded-2xl px-4 py-3.5 text-left ring-1 transition active:scale-[0.99]',
                  on
                    ? 'bg-emerald-50 ring-emerald-300 dark:bg-emerald-500/10 dark:ring-emerald-500/40'
                    : 'bg-white ring-stone-200 hover:ring-brand-300 dark:bg-stone-900 dark:ring-stone-800',
                )}
              >
                <span
                  className={cx(
                    'grid size-7 shrink-0 place-items-center rounded-full border-2 transition',
                    on ? 'border-emerald-500 bg-emerald-500 text-white' : 'border-stone-300 dark:border-stone-600',
                  )}
                >
                  {on && <Check size={16} strokeWidth={3} />}
                </span>
                <span className={cx('flex-1 text-base', on && 'text-stone-400 line-through decoration-2')}>
                  <span className="font-semibold tabular-nums">{lineQuantity(l, catalog, unitMode)}</span>{' '}
                  {ingredientName(catalog, l.ingredientId)}
                  {l.note && <span className="block text-sm text-stone-500 no-underline">{l.note}</span>}
                </span>
              </button>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

function StepCard({
  recipe,
  step,
  catalog,
  unitMode,
  timers,
  now,
  onStartTimer,
  onStopTimer,
}: {
  recipe: Recipe
  step: RecipeStep
  catalog: Catalog
  unitMode: ReturnType<typeof useUser.getState>['unitMode']
  timers: CookTimer[]
  now: number
  onStartTimer: (s: RecipeStep, idx: number, a: StepAction) => void
  onStopTimer: (id: string) => void
}) {
  const { ingredients, intermediates } = stepInputs(recipe, step)
  return (
    <article className="overflow-hidden rounded-3xl bg-white shadow-sm ring-1 ring-stone-200 dark:bg-stone-900 dark:ring-stone-800">
      <div className="space-y-5 p-5 sm:p-7">
        {stepActions(step).map((a, idx) => {
          const t = timers.find((x) => x.id === `${step.id}:${idx}`)
          const remaining = t ? t.endsAt - now : 0
          return (
            <div key={idx} className={cx(idx > 0 && 'border-t border-stone-100 pt-5 dark:border-stone-800')}>
              {idx > 0 && <div className="mb-1 text-xs font-semibold uppercase tracking-wide text-stone-400">Ardından</div>}
              <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">{actionName(catalog, a)}</h2>
              <div className="mt-3 flex flex-wrap gap-2">
                {a.tempC !== undefined && a.tempC !== null && (
                  <Badge tone="brand" className="!px-3 !py-1 !text-sm"><Thermometer size={14} /> {a.tempC} °C</Badge>
                )}
                {a.heat && <Badge tone="brand" className="!px-3 !py-1 !text-sm"><Flame size={14} /> {HEAT_LEVELS[a.heat]}</Badge>}
                {!!a.durationMin && <Badge tone="violet" className="!px-3 !py-1 !text-sm"><Clock size={14} /> {formatDuration(a.durationMin)}</Badge>}
              </div>
              {a.note && <p className="mt-3 text-lg text-stone-600 dark:text-stone-300">{a.note}</p>}
              {!!a.durationMin &&
                (t ? (
                  <div
                    className={cx(
                      'mt-4 flex items-center justify-between rounded-2xl px-4 py-3',
                      remaining <= 0 ? 'animate-pulse bg-red-50 text-red-700 dark:bg-red-500/10 dark:text-red-300' : 'bg-violet-50 text-violet-800 dark:bg-violet-500/10 dark:text-violet-200',
                    )}
                  >
                    <span className="text-3xl font-bold tabular-nums">{remaining <= 0 ? 'Süre doldu!' : formatClock(remaining)}</span>
                    <Button size="sm" variant="ghost" onClick={() => onStopTimer(t.id)}>Durdur</Button>
                  </div>
                ) : (
                  <Button className="mt-4" variant="soft" size="lg" icon={<TimerIcon size={18} />} onClick={() => onStartTimer(step, idx, a)}>
                    {formatDuration(a.durationMin)} zamanlayıcı başlat
                  </Button>
                ))}
            </div>
          )
        })}
      </div>

      <div className="border-t border-stone-100 bg-stone-50/70 p-5 sm:px-7 dark:border-stone-800 dark:bg-stone-950/40">
        <h3 className="mb-3 text-xs font-semibold uppercase tracking-wide text-stone-500">Kullanılacaklar</h3>
        <ul className="space-y-2">
          {intermediates.map((s) => (
            <li key={s.id} className="flex items-center gap-3 rounded-xl bg-sky-50 px-3 py-2.5 text-base dark:bg-sky-500/10">
              <span className="text-lg" aria-hidden>🥣</span>
              <span className="flex-1">{nodeSummary(recipe, s.id, catalog)}</span>
              <Badge tone="blue">önceki adımdan</Badge>
            </li>
          ))}
          {ingredients.map((l) => (
            <li key={l.id} className="flex items-baseline gap-3 rounded-xl bg-white px-3 py-2.5 text-base ring-1 ring-stone-200 dark:bg-stone-900 dark:ring-stone-800">
              <span className="font-semibold tabular-nums">{lineQuantity(l, catalog, unitMode)}</span>
              <span className="flex-1">
                {ingredientName(catalog, l.ingredientId)}
                {l.note && <span className="ml-2 text-sm text-stone-500">{l.note}</span>}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </article>
  )
}

/** Bu adımla aynı anda yapılabilecek diğer adımlar (ağaçta birbirinden bağımsız olanlar). */
function Parallel({
  recipe,
  catalog,
  done,
  current,
  timers,
  onPick,
}: {
  recipe: Recipe
  catalog: Catalog
  done: string[]
  current: string
  timers: CookTimer[]
  onPick: (id: string) => void
}) {
  const others = availableSteps(recipe, done).filter((s) => s.id !== current)
  const waiting = timers.some((t) => t.stepId === current && t.endsAt > Date.now())
  if (!others.length) return null
  return (
    <section className="mt-6">
      <h3 className="mb-1 text-sm font-semibold">{waiting ? 'Süre dolarken bunları yapabilirsin' : 'Bu arada yapabileceklerin'}</h3>
      <p className="mb-3 text-xs text-stone-500">Bu adımlar şu anki adımdan bağımsız; istediğin sırayla yapabilirsin.</p>
      <div className="space-y-2">
        {others.map((s) => (
          <button
            key={s.id}
            onClick={() => onPick(s.id)}
            className="flex w-full items-center gap-3 rounded-2xl bg-white px-4 py-3 text-left ring-1 ring-stone-200 transition hover:ring-brand-300 dark:bg-stone-900 dark:ring-stone-800"
          >
            <Play size={16} className="shrink-0 text-brand-600" />
            <span className="flex-1">{nodeSummary(recipe, s.id, catalog)}</span>
          </button>
        ))}
      </div>
    </section>
  )
}

function TimerBar({ timers, now, onOpen, onStop }: { timers: CookTimer[]; now: number; onOpen: (t: CookTimer) => void; onStop: (id: string) => void }) {
  return (
    <div className="flex gap-2 overflow-x-auto px-4 py-2 [scrollbar-width:none]">
      {timers.map((t) => {
        const rem = t.endsAt - now
        const over = rem <= 0
        return (
          <div
            key={t.id}
            className={cx(
              'flex shrink-0 items-center gap-2 rounded-full py-1 pl-3 pr-1 text-sm font-medium',
              over ? 'animate-pulse bg-red-600 text-white' : 'bg-violet-600 text-white',
            )}
          >
            <button onClick={() => onOpen(t)} className="inline-flex items-center gap-1.5">
              <TimerIcon size={14} />
              <span className="max-w-32 truncate">{t.label}</span>
              <span className="tabular-nums">{over ? 'doldu' : formatClock(rem)}</span>
            </button>
            <button onClick={() => onStop(t.id)} className="rounded-full p-1 hover:bg-white/20" aria-label="Zamanlayıcıyı kapat">
              <X size={14} />
            </button>
          </div>
        )
      })}
    </div>
  )
}

