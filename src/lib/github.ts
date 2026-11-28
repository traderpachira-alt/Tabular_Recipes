import { buildIssue, type SuggestionPayload } from '../../shared/suggestion.js'

export const REPO: string = import.meta.env.VITE_REPO || 'traderpachira-alt/Tabular_Recipes'
export const GIST_MARKER = 'tabular-recipes:v1'
export const PROFILE_FILE = 'profile.json'
export const recipeFile = (id: string) => `recipe-${id}.json`

const API = 'https://api.github.com'

export class GitHubError extends Error {
  constructor(public status: number, message: string) {
    super(message)
  }
}

async function gh<T>(path: string, token?: string | null, init: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' }
  if (token) headers.Authorization = `Bearer ${token}`
  if (init.body) headers['Content-Type'] = 'application/json'
  const res = await fetch(`${API}${path}`, { ...init, headers: { ...headers, ...(init.headers as Record<string, string>) } })
  if (!res.ok) {
    let msg = `GitHub isteği başarısız (HTTP ${res.status})`
    if (res.status === 401) msg = 'GitHub token geçersiz veya süresi dolmuş.'
    else if (res.status === 403) msg = 'GitHub erişimi reddedildi (yetki eksik veya istek limiti aşıldı).'
    else if (res.status === 404) msg = 'GitHub kaynağı bulunamadı.'
    throw new GitHubError(res.status, msg)
  }
  return res.status === 204 ? (undefined as T) : res.json()
}

export interface GistFile {
  filename: string
  content?: string
  truncated?: boolean
  raw_url: string
}
export interface Gist {
  id: string
  description: string | null
  html_url: string
  updated_at: string
  owner?: { login: string }
  files: Record<string, GistFile>
}

export const getUser = (token: string) => gh<{ login: string; avatar_url: string; name: string | null }>('/user', token)

/** Kullanıcının uygulamaya ait gizli Gist'ini bulur; yoksa oluşturur. */
export async function findOrCreateGist(token: string): Promise<Gist> {
  for (let page = 1; page <= 10; page++) {
    const list = await gh<Gist[]>(`/gists?per_page=100&page=${page}`, token)
    const found = list.find((g) => g.description?.includes(GIST_MARKER))
    if (found) return readGist(found.id, token)
    if (list.length < 100) break
  }
  return gh<Gist>('/gists', token, {
    method: 'POST',
    body: JSON.stringify({
      description: `Tabular Tarifler — kişisel veriler (${GIST_MARKER})`,
      public: false,
      files: { [PROFILE_FILE]: { content: JSON.stringify({ version: 1 }, null, 2) } },
    }),
  })
}

/** Gist'i okur; kesilmiş (büyük) dosyaların tam içeriğini indirir. */
export async function readGist(id: string, token?: string | null): Promise<Gist> {
  const gist = await gh<Gist>(`/gists/${id}`, token)
  await Promise.all(
    Object.values(gist.files).map(async (f) => {
      if (f.truncated || f.content === undefined) f.content = await (await fetch(f.raw_url)).text()
    }),
  )
  return gist
}

/** Dosya yazar; değeri null olan dosyalar silinir. */
export function writeGistFiles(id: string, token: string, files: Record<string, string | null>) {
  const body: Record<string, { content: string } | null> = {}
  for (const [name, content] of Object.entries(files)) body[name] = content === null ? null : { content }
  return gh<Gist>(`/gists/${id}`, token, { method: 'PATCH', body: JSON.stringify({ files: body }) })
}

/** Öneri için önceden doldurulmuş "yeni issue" sayfasının adresi. Kullanıcı GitHub'da gönderir. */
export function suggestionUrl(payload: SuggestionPayload): string {
  const { title, body } = buildIssue(payload)
  return `https://github.com/${REPO}/issues/new?title=${encodeURIComponent(title)}&body=${encodeURIComponent(body)}`
}

export interface Issue {
  number: number
  title: string
  body: string | null
  html_url: string
  created_at: string
  user: { login: string; avatar_url: string }
  labels: { name: string }[]
  pull_request?: unknown
}

export async function listSuggestionIssues(token?: string | null): Promise<Issue[]> {
  const list = await gh<Issue[]>(`/repos/${REPO}/issues?state=open&per_page=100`, token)
  return list.filter((i) => !i.pull_request && i.title.startsWith('[Öneri]'))
}

export const addLabel = (n: number, label: string, token: string) =>
  gh(`/repos/${REPO}/issues/${n}/labels`, token, { method: 'POST', body: JSON.stringify({ labels: [label] }) })

export async function rejectIssue(n: number, reason: string, token: string) {
  await gh(`/repos/${REPO}/issues/${n}/comments`, token, {
    method: 'POST',
    body: JSON.stringify({ body: `❌ Öneri reddedildi.${reason ? `\n\n${reason}` : ''}` }),
  })
  await gh(`/repos/${REPO}/issues/${n}`, token, {
    method: 'PATCH',
    body: JSON.stringify({ state: 'closed', state_reason: 'not_planned' }),
  })
}
