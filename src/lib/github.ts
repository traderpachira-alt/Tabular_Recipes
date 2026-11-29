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

/** İzinleri önceden işaretlenmiş klasik token oluşturma sayfası. Kullanıcı sadece süreyi seçip "Generate token"a basar. */
export function tokenCreateUrl(admin: boolean): string {
  const scopes = admin ? 'gist,public_repo' : 'gist'
  return `https://github.com/settings/tokens/new?scopes=${scopes}&description=${encodeURIComponent('Tabular Tarifler')}`
}

/** Yapıştırılan metni temizler (boşluk, satır sonu, tırnak, "Bearer " öneki). */
export function cleanToken(raw: string): string {
  return raw.replace(/^\s*(bearer|token)\s+/i, '').replace(/["'\s\u200B-\u200D\uFEFF]/g, '')
}

export interface GitHubUser {
  login: string
  avatar_url: string
  name: string | null
  /** Klasik token izinleri (fine-grained token'larda null) */
  scopes: string[] | null
}

export async function getUser(token: string): Promise<GitHubUser> {
  let res: Response
  try {
    res = await fetch(`${API}/user`, { headers: { Accept: 'application/vnd.github+json', Authorization: `Bearer ${token}` } })
  } catch {
    throw new GitHubError(0, 'GitHub\'a ulaşılamadı. İnternet bağlantını kontrol et.')
  }
  if (res.status === 401)
    throw new GitHubError(401, 'GitHub bu token\'ı tanımadı. Kopyalarken eksik kalmış ya da token silinmiş/süresi dolmuş olabilir. Token\'ı yeniden kopyalayıp dene.')
  if (!res.ok) throw new GitHubError(res.status, `GitHub hesabı okunamadı (HTTP ${res.status}).`)
  const user = await res.json()
  const header = res.headers.get('x-oauth-scopes')
  return { ...user, scopes: header === null ? null : header.split(',').map((s) => s.trim()).filter(Boolean) }
}

/** Kullanıcının uygulamaya ait gizli Gist'ini bulur; yoksa oluşturur. */
export async function findOrCreateGist(token: string): Promise<Gist> {
  try {
    return await findOrCreateGistInner(token)
  } catch (e) {
    if (e instanceof GitHubError && (e.status === 403 || e.status === 404))
      throw new GitHubError(e.status, 'Token\'ın Gist izni yok. Token oluştururken "gist" kutusunun işaretli olduğundan emin ol (fine-grained token\'da: Account permissions → Gists → Read and write).')
    throw e
  }
}

async function findOrCreateGistInner(token: string): Promise<Gist> {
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
  state?: string
  html_url: string
  created_at: string
  user: { login: string; avatar_url: string }
  labels: { name: string }[]
  pull_request?: unknown
}

export const getIssue = (n: number, token?: string | null) => gh<Issue>(`/repos/${REPO}/issues/${n}`, token)

export async function listSuggestionIssues(token?: string | null): Promise<Issue[]> {
  const list = await gh<Issue[]>(`/repos/${REPO}/issues?state=open&per_page=100`, token)
  return list.filter((i) => !i.pull_request && i.title.startsWith('[Öneri]'))
}

export async function addLabel(n: number, label: string, token: string) {
  // Etiket depoda yoksa önce oluştur (varsa 422 döner, yok sayılır)
  await gh(`/repos/${REPO}/labels`, token, {
    method: 'POST',
    body: JSON.stringify({ name: label, color: '16a34a', description: 'Yönetici onayı: Action öneriyi arşive işler' }),
  }).catch(() => {})
  return gh(`/repos/${REPO}/issues/${n}/labels`, token, { method: 'POST', body: JSON.stringify({ labels: [label] }) })
}

/** Öneriyi doğrudan GitHub API ile issue olarak açar (token'ın bu depoda issue açma izni olmalı). */
export async function createSuggestionIssue(payload: SuggestionPayload, token: string): Promise<{ number: number; html_url: string }> {
  const { title, body } = buildIssue(payload)
  return gh(`/repos/${REPO}/issues`, token, { method: 'POST', body: JSON.stringify({ title, body }) })
}

/** Açık bir önerinin içeriğini günceller (yönetici düzeltmesi). Onay Action'ı issue gövdesini onay anında okur. */
export async function updateSuggestionIssue(n: number, payload: SuggestionPayload, token: string) {
  const { title, body } = buildIssue(payload)
  await gh(`/repos/${REPO}/issues/${n}`, token, { method: 'PATCH', body: JSON.stringify({ title, body }) })
}

/** Kullanıcının depodaki yetkileri (yönetici mi?) */
export async function repoPermissions(token: string): Promise<{ admin: boolean; push: boolean; triage: boolean }> {
  const r = await gh<{ permissions?: { admin?: boolean; push?: boolean; triage?: boolean } }>(`/repos/${REPO}`, token)
  return { admin: !!r.permissions?.admin, push: !!r.permissions?.push, triage: !!(r.permissions?.triage || r.permissions?.push) }
}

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
