// Bir JSON dosyasındaki tarifleri Yönetim paneline "tarif önerisi" (issue) olarak gönderir.
// Arşive hiçbir şey yazmaz; her tarif yönetici onayıyla eklenir.
// Kullanım (Action): SEED_FILE=scripts/seed/klasik-tarifler.json node scripts/open-suggestions.mjs
import { fetchRetry } from './lib/http.mjs'
import { readFileSync, readdirSync } from 'node:fs'
import { resolve, sep } from 'node:path'
import { baseIngredientIds, validateRecipe } from '../shared/schema.js'
import { buildIssue } from '../shared/suggestion.js'

const repo = process.env.GITHUB_REPOSITORY
const token = process.env.GITHUB_TOKEN
const seedDir = resolve('scripts/seed') + sep
const file = resolve(process.env.SEED_FILE ?? '')
if (!file.startsWith(seedDir) || !file.endsWith('.json')) throw new Error('SEED_FILE scripts/seed/ altındaki bir .json olmalı')
if (!repo || !token) throw new Error('GITHUB_REPOSITORY ve GITHUB_TOKEN gerekli')

const api = async (path, init = {}) => {
  const res = await fetchRetry(`https://api.github.com/repos/${repo}${path}`, {
    ...init,
    headers: { Accept: 'application/vnd.github+json', Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
  })
  if (!res.ok) throw new Error(`${path}: HTTP ${res.status} ${await res.text()}`)
  return res.json()
}

const recipes = JSON.parse(readFileSync(file, 'utf8'))
// Diğer tohum dosyalarındaki temel tarifler (henüz galeride olmasalar da; onayda önce onlar işlenir)
const seedBases = readdirSync(seedDir).filter((f) => f.endsWith('.json')).flatMap((f) => JSON.parse(readFileSync(seedDir + f, 'utf8')))
const gallery = JSON.parse(readFileSync('public/data/recipes.json', 'utf8'))
const galleryIds = new Set((gallery.recipes ?? gallery).map((r) => r.id))
const ingredients = JSON.parse(readFileSync('public/data/ingredients.json', 'utf8'))
const techniques = JSON.parse(readFileSync('public/data/techniques.json', 'utf8'))

// Açık ve kapalı (reddedilenler dahil) önerilerin başlıkları: aynı tarif ikinci kez gönderilmez
const titles = new Set()
for (let page = 1; page <= 20; page++) {
  const list = await api(`/issues?state=all&per_page=100&page=${page}`)
  list.forEach((i) => titles.add(i.title))
  if (list.length < 100) break
}

let opened = 0
for (const r of recipes) {
  const catalog = {
    // Aynı dosyadaki temel tarifler de kabul edilir; onay sırasında önce temel tarif onaylanmalıdır
    ingredients: new Set([...ingredients.map((i) => i.id), ...(r.customIngredients ?? []).map((i) => i.id), ...baseIngredientIds([...(gallery.recipes ?? gallery), ...seedBases])]),
    techniques: new Set([...techniques, ...(r.customTechniques ?? [])].map((t) => t.id)),
  }
  const errs = validateRecipe(r, catalog)
  if (errs.length) throw new Error(`${r.id}: ${errs.join('; ')}`)
  const { title, body } = buildIssue({ type: 'recipe-inline', recipe: r })
  if (galleryIds.has(r.id) || titles.has(title)) {
    console.log(`atlandı: ${r.title}`)
    continue
  }
  const footer = '\n\n---\n_Bu öneri toplu aktarım betiğiyle açıldı ([Claude Code](https://claude.ai/code) ile hazırlandı). Yönetim panelinden incele, düzenle, onayla ya da reddet._'
  const issue = await api('/issues', { method: 'POST', body: JSON.stringify({ title, body: body + footer }) })
  console.log(`#${issue.number} ${r.title}`)
  opened++
  await new Promise((ok) => setTimeout(ok, 1500)) // ikincil istek limitine takılmamak için
}
console.log(`${opened} öneri açıldı`)
