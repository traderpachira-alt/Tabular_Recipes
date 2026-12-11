// GitHub Action: "onaylandı" etiketli tüm açık önerileri sırayla işler.
// Her çalışma kuyruğun tamamını süpürür; böylece topluca onaylanıp eşzamanlılık
// nedeniyle iptal edilen çalışmaların işi kaybolmaz. Sıra: arşiv kayıtları →
// temel tarifler → diğer tarifler (temel tarifi kullanan tarif ondan sonra gelir) → silmeler
// (aynı süpürmede bir temel tarifi kullanmaya başlayan tarif varsa silme engellenir).
// Issue içeriği güvenilmezdir: sadece dosya üzerinden apply-suggestion.mjs'e verilir.
import { fetchRetry } from './lib/http.mjs'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { BASE_CATEGORY } from '../shared/schema.js'
import { APPROVE_LABEL, TITLE_PREFIX, parseIssueBody } from '../shared/suggestion.js'

const repo = process.env.GITHUB_REPOSITORY
const token = process.env.GITHUB_TOKEN
const tmp = mkdtempSync(join(tmpdir(), 'onay-'))

async function api(path, init = {}) {
  const res = await fetchRetry(`${process.env.GITHUB_API_URL ?? 'https://api.github.com'}/repos/${repo}${path}`, {
    ...init,
    headers: { Accept: 'application/vnd.github+json', Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
  })
  if (!res.ok) throw new Error(`${init.method ?? 'GET'} ${path}: HTTP ${res.status}`)
  return res.status === 204 ? null : res.json()
}
const run = (cmd, args, env = {}) => spawnSync(cmd, args, { encoding: 'utf8', env: { ...process.env, ...env } })
const git = (...args) => {
  const r = run('git', args)
  if (r.status !== 0) throw new Error(`git ${args[0]}: ${r.stderr}`)
  return r.stdout
}

const rank = (issue) => {
  const p = parseIssueBody(issue.body)
  if (!p) return 9
  if (p.type === 'recipe-delete') return 3
  if (p.type !== 'recipe' && p.type !== 'recipe-inline') return 0
  return p.type === 'recipe-inline' && p.recipe.category === BASE_CATEGORY ? 1 : 2
}

const queue = []
for (let page = 1; page <= 10; page++) {
  const list = await api(`/issues?state=open&labels=${encodeURIComponent(APPROVE_LABEL)}&per_page=100&page=${page}`)
  queue.push(...list.filter((i) => !i.pull_request && i.title.startsWith(TITLE_PREFIX)))
  if (list.length < 100) break
}
queue.sort((a, b) => rank(a) - rank(b) || a.number - b.number)
console.log(`Kuyrukta ${queue.length} öneri: ${queue.map((i) => '#' + i.number).join(' ')}`)

git('config', 'user.name', 'github-actions[bot]')
git('config', 'user.email', '41898282+github-actions[bot]@users.noreply.github.com')

let failures = 0
for (const issue of queue) {
  // Onaylayan: etiketi en son ekleyen kişi (etiket eklemek depoda triage yetkisi ister)
  const events = await api(`/issues/${issue.number}/events?per_page=100`)
  const labeled = events.filter((e) => e.event === 'labeled' && e.label?.name === APPROVE_LABEL).pop()
  const eventFile = join(tmp, `event-${issue.number}.json`)
  const resultFile = join(tmp, `result-${issue.number}.md`)
  writeFileSync(eventFile, JSON.stringify({ issue, sender: labeled?.actor ?? issue.user }))

  let ok = run('node', ['scripts/apply-suggestion.mjs'], { GITHUB_EVENT_PATH: eventFile, RESULT_FILE: resultFile }).status === 0
  let message = (() => { try { return readFileSync(resultFile, 'utf8') } catch { return '❌ Öneri işlenemedi.' } })()
  if (ok) {
    const v = run('node', ['scripts/validate-data.mjs'])
    if (v.status !== 0) {
      ok = false
      message = `❌ Veri doğrulaması başarısız oldu:\n\n\`\`\`\n${(v.stdout + v.stderr).slice(-1500)}\n\`\`\``
    }
  }
  if (ok && git('status', '--porcelain', 'public/data').trim()) {
    try {
      git('add', 'public/data')
      git('commit', '-m', `Öneri onaylandı (#${issue.number})`)
      git('pull', '--rebase', 'origin', 'main')
      git('push', 'origin', 'HEAD:main')
    } catch (e) {
      ok = false
      message = `❌ Değişiklik kaydedilemedi: ${e.message.slice(0, 500)}`
      run('git', ['reset', '--hard', 'origin/main'])
    }
  }
  if (!ok) run('git', ['checkout', '--', 'public/data'])

  await api(`/issues/${issue.number}/comments`, { method: 'POST', body: JSON.stringify({ body: message }) })
  if (ok) await api(`/issues/${issue.number}`, { method: 'PATCH', body: JSON.stringify({ state: 'closed', state_reason: 'completed' }) })
  else {
    failures++
    await api(`/issues/${issue.number}/labels/${encodeURIComponent(APPROVE_LABEL)}`, { method: 'DELETE' }).catch(() => {})
  }
  console.log(`#${issue.number}: ${ok ? 'işlendi' : 'başarısız'}`)
}
// Başarısız öneriler issue'larda raporlanır; çalışma başarılı sayılır ki işlenenler yayınlansın
console.log(`${queue.length - failures} işlendi, ${failures} başarısız`)
