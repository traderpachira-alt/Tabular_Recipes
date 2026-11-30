import { create } from 'zustand'
import { baseIngredients, isBaseRecipe } from './base'
import { persist } from 'zustand/middleware'
import { useMemo } from 'react'
import type { Catalog, Collection, Ingredient, Price, Recipe, Technique, UnitMode } from './types'
import { DEFAULT_GOALS, LOG_FILE_RE, buildLogFile, logFileName, mergeLogs, monthOf, newLogId, type Goals, type LogEntry, type LogFile } from './log'
import {
  findOrCreateGist,
  getUser,
  PROFILE_FILE,
  readGist,
  recipeFile,
  writeGistFiles,
  type Gist,
} from './github'

// ---------------------------------------------------------------- Genel veri (depodan)

interface PublicData {
  loaded: boolean
  error?: string
  ingredients: Ingredient[]
  techniques: Technique[]
  gallery: Recipe[]
  collections: Collection[]
  load: () => Promise<void>
}

const dataUrl = (name: string) => `${import.meta.env.BASE_URL}data/${name}.json`

export const usePublicData = create<PublicData>((set, get) => ({
  loaded: false,
  ingredients: [],
  techniques: [],
  gallery: [],
  collections: [],
  load: async () => {
    if (get().loaded) return
    try {
      const [ingredients, techniques, gallery] = await Promise.all(
        ['ingredients', 'techniques', 'recipes'].map((n) =>
          fetch(dataUrl(n), { cache: 'no-cache' }).then((r) => {
            if (!r.ok) throw new Error(`${n}.json yüklenemedi`)
            return r.json()
          }),
        ),
      )
      // Koleksiyonlar isteğe bağlı: dosya yoksa galeri yine çalışır
      const collections = await fetch(dataUrl('collections'), { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : [])).catch(() => [])
      set({ loaded: true, ingredients, techniques, gallery, collections })
    } catch (e) {
      set({ loaded: true, error: (e as Error).message })
    }
  },
}))

// ---------------------------------------------------------------- Bildirimler

export interface Toast {
  id: number
  kind: 'success' | 'error' | 'info'
  text: string
}
interface ToastState {
  toasts: Toast[]
  push: (kind: Toast['kind'], text: string) => void
  dismiss: (id: number) => void
}
let toastSeq = 0
export const useToasts = create<ToastState>((set) => ({
  toasts: [],
  push: (kind, text) => {
    const id = ++toastSeq
    set((s) => ({ toasts: [...s.toasts, { id, kind, text }] }))
    setTimeout(() => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })), kind === 'error' ? 7000 : 3500)
  },
  dismiss: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}))
export const toast = (kind: Toast['kind'], text: string) => useToasts.getState().push(kind, text)

// ---------------------------------------------------------------- Kişisel veri (tarayıcı + Gist)

interface Auth {
  token: string
  login: string
  avatar: string
  gistId: string
}

interface Profile {
  version: 1
  updatedAt: string
  customIngredients: Ingredient[]
  customTechniques: Technique[]
  prices: Record<string, Price>
  tombstones: Record<string, string>
  submitted?: Record<string, { number: number; url: string }>
  goals?: Goals
}

interface UserState {
  recipes: Record<string, Recipe>
  tombstones: Record<string, string>
  customIngredients: Ingredient[]
  customTechniques: Technique[]
  prices: Record<string, Price>
  profileUpdatedAt: string
  unitMode: UnitMode
  auth: Auth | null
  /** Onaya gönderilmiş kişisel kayıtlar: "ingredient:kinoa" → issue */
  submitted: Record<string, { number: number; url: string }>
  markSubmitted: (key: string, issue: { number: number; url: string }) => void
  /** Günlük besin takibi */
  logs: Record<string, LogEntry>
  logDeleted: Record<string, string>
  goals: Goals
  addLog: (e: Omit<LogEntry, 'id' | 'createdAt'>) => LogEntry
  deleteLog: (id: string) => void
  setGoals: (g: Goals) => void
  syncStatus: 'idle' | 'syncing' | 'error'
  syncMessage?: string
  lastSync?: string

  saveRecipe: (r: Recipe) => Recipe
  deleteRecipe: (id: string) => void
  addCustomIngredient: (i: Ingredient) => void
  addCustomTechnique: (t: Technique) => void
  removeCustomIngredient: (id: string) => void
  removeCustomTechnique: (id: string) => void
  setPrice: (id: string, price: Price | null) => void
  setUnitMode: (m: UnitMode) => void
  login: (token: string) => Promise<void>
  logout: () => void
  sync: () => Promise<void>
}

const nowIso = () => new Date().toISOString()

/** Tarifte kullanılan kişisel (onaysız) kayıtları tarife gömer; böylece paylaşılan tarif kendi kendine yeter. */
function embedCustoms(r: Recipe, ings: Ingredient[], techs: Technique[]): Recipe {
  const usedI = new Set(r.ingredients.map((l) => l.ingredientId))
  const usedT = new Set(r.steps.map((s) => s.techniqueId))
  const ci = ings.filter((i) => usedI.has(i.id)).map(({ status: _s, ...i }) => i)
  const ct = techs.filter((t) => usedT.has(t.id)).map(({ status: _s, ...t }) => t)
  const { customIngredients: _a, customTechniques: _b, ...rest } = r
  return { ...rest, ...(ci.length ? { customIngredients: ci } : {}), ...(ct.length ? { customTechniques: ct } : {}) }
}

export const useUser = create<UserState>()(
  persist(
    (set, get) => {
      const profileJson = (): string => {
        const s = get()
        const p: Profile = {
          version: 1,
          updatedAt: s.profileUpdatedAt,
          customIngredients: s.customIngredients,
          customTechniques: s.customTechniques,
          prices: s.prices,
          tombstones: s.tombstones,
          submitted: s.submitted,
          goals: s.goals,
        }
        return JSON.stringify(p, null, 2)
      }
      const logFileJson = (month: string) => {
        const s = get()
        return JSON.stringify(buildLogFile(month, s.logs, s.logDeleted), null, 1)
      }

      /** Değişikliği arka planda Gist'e yazar. */
      const push = async (files: Record<string, string | null>) => {
        const auth = get().auth
        if (!auth) return
        try {
          await writeGistFiles(auth.gistId, auth.token, files)
          set({ syncStatus: 'idle', syncMessage: undefined, lastSync: nowIso() })
        } catch (e) {
          set({ syncStatus: 'error', syncMessage: (e as Error).message })
          toast('error', `Gist'e kaydedilemedi: ${(e as Error).message}`)
        }
      }
      const touchProfile = () => {
        set({ profileUpdatedAt: nowIso() })
        void push({ [PROFILE_FILE]: profileJson() })
      }

      return {
        recipes: {},
        tombstones: {},
        customIngredients: [],
        customTechniques: [],
        prices: {},
        profileUpdatedAt: new Date(0).toISOString(),
        unitMode: 'orijinal',
        auth: null,
        logs: {},
        logDeleted: {},
        goals: DEFAULT_GOALS,
        addLog: (input) => {
          const e: LogEntry = { ...input, id: newLogId(input.date), createdAt: nowIso() }
          set((s) => ({ logs: { ...s.logs, [e.id]: e } }))
          void push({ [logFileName(monthOf(e.date))]: logFileJson(monthOf(e.date)) })
          return e
        },
        deleteLog: (id) => {
          const e = get().logs[id]
          if (!e) return
          set((s) => {
            const { [id]: _removed, ...rest } = s.logs
            return { logs: rest, logDeleted: { ...s.logDeleted, [id]: nowIso() } }
          })
          void push({ [logFileName(monthOf(e.date))]: logFileJson(monthOf(e.date)) })
        },
        setGoals: (goals) => {
          set({ goals })
          touchProfile()
        },
        submitted: {},
        markSubmitted: (key, issue) => {
          set((s) => ({ submitted: { ...s.submitted, [key]: issue } }))
          touchProfile()
        },
        syncStatus: 'idle',

        saveRecipe: (input) => {
          const s = get()
          const r = embedCustoms(
            { ...input, updatedAt: nowIso(), author: s.auth?.login ?? input.author },
            s.customIngredients,
            s.customTechniques,
          )
          set({ recipes: { ...s.recipes, [r.id]: r } })
          void push({ [recipeFile(r.id)]: JSON.stringify(r, null, 2) })
          return r
        },
        deleteRecipe: (id) => {
          const s = get()
          const { [id]: _removed, ...rest } = s.recipes
          set({ recipes: rest, tombstones: { ...s.tombstones, [id]: nowIso() }, profileUpdatedAt: nowIso() })
          void push({ [recipeFile(id)]: null, [PROFILE_FILE]: profileJson() })
        },
        addCustomIngredient: (i) => {
          set((s) => ({ customIngredients: [...s.customIngredients.filter((x) => x.id !== i.id), { ...i, status: 'pending' }] }))
          touchProfile()
        },
        addCustomTechnique: (t) => {
          set((s) => ({ customTechniques: [...s.customTechniques.filter((x) => x.id !== t.id), { ...t, status: 'pending' }] }))
          touchProfile()
        },
        removeCustomIngredient: (id) => {
          set((s) => ({ customIngredients: s.customIngredients.filter((x) => x.id !== id) }))
          touchProfile()
        },
        removeCustomTechnique: (id) => {
          set((s) => ({ customTechniques: s.customTechniques.filter((x) => x.id !== id) }))
          touchProfile()
        },
        setPrice: (id, price) => {
          set((s) => {
            const prices = { ...s.prices }
            if (price) prices[id] = price
            else delete prices[id]
            return { prices }
          })
          touchProfile()
        },
        setUnitMode: (unitMode) => set({ unitMode }),

        login: async (token) => {
          const user = await getUser(token)
          if (user.scopes && !user.scopes.includes('gist'))
            throw new Error('Bu token\'da "gist" izni işaretlenmemiş. "Token oluştur" düğmesiyle izinleri hazır gelen yeni bir token oluştur.')
          const gist = await findOrCreateGist(token)
          set({ auth: { token, login: user.login, avatar: user.avatar_url, gistId: gist.id } })
          await get().sync()
        },
        logout: () => set({ auth: null, syncStatus: 'idle', syncMessage: undefined }),

        /** Gist ile çift yönlü birleştirme: tarifler updatedAt'e, profil ise en yeni olana göre. */
        sync: async () => {
          const auth = get().auth
          if (!auth) return
          set({ syncStatus: 'syncing' })
          try {
            const gist: Gist = await readGist(auth.gistId, auth.token)
            const remoteRecipes: Record<string, Recipe> = {}
            const remoteLogs: Record<string, LogFile> = {}
            let remoteProfile: Profile | null = null
            for (const f of Object.values(gist.files)) {
              try {
                const lm = f.filename.match(LOG_FILE_RE)
                if (lm) remoteLogs[lm[1]] = JSON.parse(f.content ?? '{}')
                else if (f.filename === PROFILE_FILE) remoteProfile = JSON.parse(f.content ?? '{}')
                else if (/^recipe-.+\.json$/.test(f.filename)) {
                  const r = JSON.parse(f.content ?? '') as Recipe
                  remoteRecipes[r.id] = r
                }
              } catch {
                /* bozuk dosyayı atla */
              }
            }

            const s = get()
            const tombstones = { ...(remoteProfile?.tombstones ?? {}), ...s.tombstones }
            const merged: Record<string, Recipe> = {}
            const toWrite: Record<string, string | null> = {}
            const ids = new Set([...Object.keys(s.recipes), ...Object.keys(remoteRecipes)])
            for (const id of ids) {
              const local = s.recipes[id]
              const remote = remoteRecipes[id]
              const newest = !remote || (local && local.updatedAt > remote.updatedAt) ? local : remote
              if (tombstones[id] && tombstones[id] >= newest.updatedAt) {
                if (remote) toWrite[recipeFile(id)] = null
                continue
              }
              merged[id] = newest
              if (newest === local && (!remote || remote.updatedAt !== local.updatedAt))
                toWrite[recipeFile(id)] = JSON.stringify(local, null, 2)
            }

            const remoteNewer = remoteProfile && remoteProfile.updatedAt > s.profileUpdatedAt
            const byId = <T extends { id: string }>(a: T[], b: T[]) => [...new Map([...a, ...b].map((x) => [x.id, x])).values()]
            set({
              recipes: merged,
              tombstones,
              customIngredients: byId(
                remoteNewer ? s.customIngredients : (remoteProfile?.customIngredients ?? []),
                remoteNewer ? (remoteProfile?.customIngredients ?? []) : s.customIngredients,
              ),
              customTechniques: byId(
                remoteNewer ? s.customTechniques : (remoteProfile?.customTechniques ?? []),
                remoteNewer ? (remoteProfile?.customTechniques ?? []) : s.customTechniques,
              ),
              prices: remoteNewer ? { ...s.prices, ...remoteProfile!.prices } : { ...(remoteProfile?.prices ?? {}), ...s.prices },
              submitted: { ...(remoteProfile?.submitted ?? {}), ...s.submitted },
              goals: remoteNewer && remoteProfile?.goals ? remoteProfile.goals : s.goals,
              profileUpdatedAt: nowIso(),
            })
            // Günlük: iki taraftaki kayıtları birleştir, değişen ayların dosyalarını yaz
            const lg = mergeLogs(s.logs, s.logDeleted, remoteLogs)
            set({ logs: lg.logs, logDeleted: lg.deleted })
            for (const m of lg.changedMonths) toWrite[logFileName(m)] = logFileJson(m)
            toWrite[PROFILE_FILE] = profileJson()
            await writeGistFiles(auth.gistId, auth.token, toWrite)
            set({ syncStatus: 'idle', syncMessage: undefined, lastSync: nowIso() })
          } catch (e) {
            set({ syncStatus: 'error', syncMessage: (e as Error).message })
            toast('error', `Senkronizasyon başarısız: ${(e as Error).message}`)
          }
        },
      }
    },
    {
      name: 'tabular-recipes',
      version: 1,
      // Tarayıcıdaki veri bozulmuşsa uygulama çökmesin: geçersiz kayıtları ayıkla
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<UserState>
        const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)
        const recipes: Record<string, Recipe> = {}
        if (isObj(p.recipes))
          for (const [id, r] of Object.entries(p.recipes))
            if (isObj(r) && typeof r.id === 'string' && Array.isArray(r.ingredients) && Array.isArray(r.steps)) recipes[id] = r as unknown as Recipe
        return {
          ...current,
          ...p,
          recipes,
          tombstones: isObj(p.tombstones) ? (p.tombstones as Record<string, string>) : {},
          customIngredients: Array.isArray(p.customIngredients) ? p.customIngredients : [],
          customTechniques: Array.isArray(p.customTechniques) ? p.customTechniques : [],
          prices: isObj(p.prices) ? (p.prices as Record<string, Price>) : {},
          auth: isObj(p.auth) && typeof p.auth.token === 'string' ? p.auth : null,
          submitted: isObj(p.submitted) ? (p.submitted as UserState['submitted']) : {},
          logs: isObj(p.logs)
            ? Object.fromEntries(Object.entries(p.logs).filter(([, e]) => isObj(e) && typeof e.date === 'string' && isObj(e.nutrition)))
            : {},
          logDeleted: isObj(p.logDeleted) ? (p.logDeleted as Record<string, string>) : {},
          goals: isObj(p.goals) ? (p.goals as Goals) : DEFAULT_GOALS,
        }
      },
      partialize: (s) => ({
        recipes: s.recipes,
        tombstones: s.tombstones,
        customIngredients: s.customIngredients,
        customTechniques: s.customTechniques,
        prices: s.prices,
        profileUpdatedAt: s.profileUpdatedAt,
        unitMode: s.unitMode,
        auth: s.auth,
        lastSync: s.lastSync,
        submitted: s.submitted,
        logs: s.logs,
        logDeleted: s.logDeleted,
        goals: s.goals,
      }),
    },
  ),
)

// ---------------------------------------------------------------- Arşiv (onaylı + kişisel)

/** Onaylı arşiv + kullanıcının onay bekleyen kayıtları (+ varsa tarife gömülü kayıtlar). */
export function useCatalog(extra?: Pick<Recipe, 'customIngredients' | 'customTechniques'> | null): Catalog {
  const ingredients = usePublicData((s) => s.ingredients)
  const techniques = usePublicData((s) => s.techniques)
  const gallery = usePublicData((s) => s.gallery)
  const bases = useMemo(() => {
    const archive = new Map(ingredients.map((i) => [i.id, i]))
    const recipes = new Map(gallery.filter(isBaseRecipe).map((r) => [r.id, r]))
    return { items: baseIngredients(gallery, archive), recipes }
  }, [gallery, ingredients])
  const ci = useUser((s) => s.customIngredients)
  const ct = useUser((s) => s.customTechniques)
  return useMemo(() => {
    const im = new Map<string, Ingredient>()
    const tm = new Map<string, Technique>()
    for (const i of extra?.customIngredients ?? []) im.set(i.id, { ...i, status: 'pending' })
    for (const t of extra?.customTechniques ?? []) tm.set(t.id, { ...t, status: 'pending' })
    for (const i of ci) im.set(i.id, { ...i, status: 'pending' })
    for (const t of ct) tm.set(t.id, { ...t, status: 'pending' })
    for (const i of ingredients) im.set(i.id, { ...i, status: 'approved' })
    for (const t of techniques) tm.set(t.id, { ...t, status: 'approved' })
    for (const b of bases.items) im.set(b.id, b)
    return { ingredients: im, techniques: tm, recipes: bases.recipes }
  }, [ingredients, techniques, ci, ct, extra, bases])
}
