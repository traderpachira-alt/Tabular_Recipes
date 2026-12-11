// GitHub Action: "onaylandı" etiketi eklenen öneri issue'sunu arşive / galeriye işler.
// Issue içeriği güvenilmezdir: sadece JSON olarak ayrıştırılır ve sıkı şekilde doğrulanır, asla çalıştırılmaz.
import { readFileSync, writeFileSync } from 'node:fs'
import { approvalIssues, baseIngredientId, baseIngredientIds, validateIngredient, validateTechnique, validateRecipe, normalizeTr, slugify } from '../shared/schema.js'
import { parseIssueBody } from '../shared/suggestion.js'
import { readData, writeData } from './lib/data.mjs'

const RESULT_FILE = process.env.RESULT_FILE ?? 'result.md'
const done = (ok, message) => {
  writeFileSync(RESULT_FILE, message + '\n')
  console.log(message)
  process.exit(ok ? 0 : 1)
}

const pick = (obj, keys) => Object.fromEntries(keys.filter((k) => obj[k] !== undefined).map((k) => [k, obj[k]]))
const ING_KEYS = ['id', 'name', 'category', 'defaultUnit', 'density', 'unitWeights', 'nutrition', 'nutritionSource', 'aliases']
const TECH_KEYS = ['id', 'name', 'kind', 'params', 'description']
const RECIPE_KEYS = ['id', 'title', 'description', 'servings', 'category', 'cuisine', 'region', 'tags', 'prepMin', 'cookMin', 'cookedWeightG', 'yield', 'collection', 'attribution', 'review', 'ingredients', 'steps', 'createdAt', 'updatedAt']

/** Yeni kaydı listeye ekler. Aynı adda kayıt varsa onun id'sini döner (eklemeden). */
function addItem(list, raw, keys, validate, label) {
  const item = pick(raw, keys)
  item.name = String(item.name ?? '').trim()
  if (!item.id) item.id = slugify(item.name)
  const errs = validate(item)
  if (validate === validateIngredient) errs.push(...approvalIssues(item))
  if (errs.length) throw new Error(`${label} "${item.name}" eksik veya geçersiz (Yönetim sayfasında Düzenle ile tamamlayıp yeniden onaylayın):\n- ${errs.join('\n- ')}`)
  const sameName = list.find((x) => normalizeTr(x.name) === normalizeTr(item.name))
  if (sameName) return { id: sameName.id, added: false }
  if (list.some((x) => x.id === item.id)) throw new Error(`${label} id'si zaten kullanılıyor: ${item.id}`)
  list.push(item)
  return { id: item.id, added: true }
}

async function fetchGistRecipe(gistId, recipeId) {
  const headers = { Accept: 'application/vnd.github+json', 'User-Agent': 'tabular-recipes-action' }
  if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`
  const res = await fetch(`https://api.github.com/gists/${gistId}`, { headers })
  if (!res.ok) throw new Error(`Gist okunamadı (HTTP ${res.status})`)
  const gist = await res.json()
  const file = gist.files?.[`recipe-${recipeId}.json`]
  if (!file) throw new Error(`Gist içinde tarif bulunamadı: recipe-${recipeId}.json`)
  let content = file.content
  if (file.truncated) {
    if (file.size > 500_000) throw new Error('Tarif dosyası çok büyük')
    content = await (await fetch(file.raw_url)).text()
  }
  return { recipe: JSON.parse(content), owner: gist.owner?.login }
}

async function main() {
  const event = JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH, 'utf8'))
  const issue = event.issue
  const payload = parseIssueBody(issue?.body)
  if (!payload) done(false, '❌ Issue gövdesinde geçerli bir öneri bloğu bulunamadı.')

  const ingredients = readData('ingredients')
  const techniques = readData('techniques')

  if (payload.type === 'ingredient') {
    const r = addItem(ingredients, payload.item, ING_KEYS, validateIngredient, 'Malzeme')
    if (!r.added) done(true, `ℹ️ "${payload.item.name}" zaten arşivde (\`${r.id}\`), değişiklik yapılmadı.`)
    writeData('ingredients', ingredients)
    done(true, `✅ Malzeme arşive eklendi: **${payload.item.name}** (\`${r.id}\`). Site birkaç dakika içinde güncellenecek.`)
  }

  if (payload.type === 'ingredient-edit') {
    // Arşivdeki malzemenin düzeltilmesi: kimlik aynı kalır, bilgiler değiştirilir
    const idx = ingredients.findIndex((i) => i.id === payload.item?.id)
    if (idx < 0) throw new Error(`Arşivde "${payload.item?.id}" kimlikli malzeme yok.`)
    const item = pick(payload.item, ING_KEYS)
    item.name = String(item.name ?? '').trim()
    const errs = [...validateIngredient(item), ...approvalIssues(item)]
    const clash = ingredients.find((x) => x.id !== item.id && normalizeTr(x.name) === normalizeTr(item.name))
    if (clash) errs.push(`"${clash.name}" adında başka bir malzeme var`)
    if (errs.length) throw new Error(`Malzeme düzeltmesi "${item.name}" geçersiz:\n- ${errs.join('\n- ')}`)
    const before = ingredients[idx]
    ingredients[idx] = item
    writeData('ingredients', ingredients)
    const changed = ING_KEYS.filter((k) => JSON.stringify(before[k]) !== JSON.stringify(item[k]))
    done(true, `✅ Malzeme güncellendi: **${item.name}** (\`${item.id}\`). Değişen alanlar: ${changed.join(', ') || 'yok'}. Site birkaç dakika içinde güncellenecek.`)
  }

  if (payload.type === 'technique') {
    const r = addItem(techniques, payload.item, TECH_KEYS, validateTechnique, 'Teknik')
    if (!r.added) done(true, `ℹ️ "${payload.item.name}" zaten arşivde (\`${r.id}\`), değişiklik yapılmadı.`)
    writeData('techniques', techniques)
    done(true, `✅ Teknik arşive eklendi: **${payload.item.name}** (\`${r.id}\`). Site birkaç dakika içinde güncellenecek.`)
  }

  if (payload.type === 'recipe') {
    const { recipe: raw, owner } = await fetchGistRecipe(payload.gistId, payload.recipeId)
    if (owner && owner !== issue.user.login) throw new Error(`Gist sahibi (${owner}) ile öneren kişi (${issue.user.login}) farklı.`)
    if (raw.updatedAt !== payload.updatedAt)
      throw new Error('Tarif, öneri gönderildikten sonra değiştirilmiş. Lütfen güncel hâliyle yeniden önerin.')
    publishRecipe(raw, { author: issue.user.login, source: { gistId: payload.gistId, issue: issue.number } })
  }

  if (payload.type === 'recipe-delete') {
    // Yönetici: galerideki tarifi kaldırır. Koleksiyon üyeliği tarifin kendi alanında olduğundan ayrıca temizlik gerekmez.
    const recipes = readData('recipes')
    const target = recipes.find((r) => r.id === payload.recipeId)
    if (!target) done(true, `ℹ️ \`${payload.recipeId}\` zaten galeride yok, değişiklik yapılmadı.`)
    const bid = baseIngredientId(target.id)
    const users = recipes.filter((r) => r.id !== target.id && r.ingredients.some((l) => l.ingredientId === bid))
    if (users.length)
      throw new Error(`"${target.title}" temel tarif olarak şu tariflerde kullanılıyor: ${users.map((r) => `${r.title} (\`${r.id}\`)`).join(', ')}. Önce bu tariflerden çıkarın ya da onları da kaldırın.`)
    writeData('recipes', recipes.filter((r) => r.id !== target.id))
    done(true, `🗑️ Tarif galeriden kaldırıldı: **${target.title}** (\`${target.id}\`). Site birkaç dakika içinde güncellenecek.`)
  }

  if (payload.type === 'recipe-inline') {
    // Tarifin kendisi issue içinde (ör. hazırlanmış galeri tarifleri); yazar bilgisi tarifte verilir
    const raw = payload.recipe
    if (typeof payload.replaces === 'string') {
      // Yönetici güncellemesi: galerideki tarifin yerine geçer; yazar, kaynak ve oluşturulma tarihi korunur
      const old = readData('recipes').find((r) => r.id === payload.replaces)
      if (!old) done(false, `❌ Güncellenecek tarif galeride bulunamadı: \`${payload.replaces}\``)
      publishRecipe({ ...raw, id: old.id, createdAt: old.createdAt }, { author: old.author, source: { ...old.source, revisionIssue: issue.number }, replace: true })
      return
    }
    publishRecipe(raw, { author: typeof raw?.author === 'string' && raw.author.trim() ? raw.author.trim().slice(0, 60) : issue.user.login, source: { issue: issue.number } })
  }

  function publishRecipe(raw, { author, source, replace = false }) {
    // Tarifte kullanılan, henüz arşivde olmayan kayıtlar da tarifle birlikte onaylanır (aynı onay şartlarıyla).
    const ingMap = new Map()
    const techMap = new Map()
    const added = []
    for (const c of Array.isArray(raw.customIngredients) ? raw.customIngredients : []) {
      const r = addItem(ingredients, c, ING_KEYS, validateIngredient, 'Malzeme')
      ingMap.set(c.id, r.id)
      if (r.added) added.push(`malzeme **${c.name}**`)
    }
    for (const c of Array.isArray(raw.customTechniques) ? raw.customTechniques : []) {
      const r = addItem(techniques, c, TECH_KEYS, validateTechnique, 'Teknik')
      techMap.set(c.id, r.id)
      if (r.added) added.push(`teknik **${c.name}**`)
    }

    const recipe = pick(raw, RECIPE_KEYS)
    recipe.ingredients = (recipe.ingredients ?? []).map((l) => ({ ...l, ingredientId: ingMap.get(l.ingredientId) ?? l.ingredientId }))
    const mapT = (id) => (id === undefined ? undefined : (techMap.get(id) ?? id))
    recipe.steps = (recipe.steps ?? []).map((s) => ({
      ...s,
      ...(s.techniqueId !== undefined ? { techniqueId: mapT(s.techniqueId) } : {}),
      ...(Array.isArray(s.then) ? { then: s.then.map((a) => (a?.techniqueId !== undefined ? { ...a, techniqueId: mapT(a.techniqueId) } : a)) } : {}),
    }))
    recipe.author = author
    recipe.source = source
    // "Denendi" bilgisi: onaylayanın adı ve onay tarihi Action tarafından yazılır
    if (recipe.review) {
      const note = typeof recipe.review.note === 'string' && recipe.review.note.trim() ? recipe.review.note.trim().slice(0, 300) : undefined
      recipe.review = { by: event.sender?.login ?? issue.user.login, at: new Date().toISOString(), ...(note ? { note } : {}) }
    }

    const catalog = { ingredients: new Set([...ingredients.map((i) => i.id), ...baseIngredientIds(readData('recipes'))]), techniques: new Set(techniques.map((t) => t.id)) }
    const errs = validateRecipe(recipe, catalog)
    if (errs.length) throw new Error(`Tarif geçersiz:\n- ${errs.join('\n- ')}`)

    const recipes = readData('recipes')
    const existing = recipes.findIndex((r) => r.id === recipe.id)
    let action = 'eklendi'
    if (existing >= 0 && (replace || recipes[existing].author === recipe.author)) {
      // Kullanımdaki bir temel tarif, temel tarif olmaktan çıkarılamaz
      const bid = baseIngredientId(recipe.id)
      const users = recipes.filter((r) => r.id !== recipe.id && r.ingredients.some((l) => l.ingredientId === bid)).map((r) => r.title)
      if (users.length && !baseIngredientIds([recipe]).length)
        throw new Error(`Bu temel tarifi kullanan tarifler var (${users.join(', ')}); kategorisi ve verimi korunmalı.`)
      recipes[existing] = recipe
      action = 'güncellendi'
    } else {
      if (existing >= 0) {
        let n = 2
        while (recipes.some((r) => r.id === `${recipe.id}-${n}`)) n++
        recipe.id = `${recipe.id}-${n}`
      }
      recipes.push(recipe)
    }
    writeData('ingredients', ingredients)
    writeData('techniques', techniques)
    writeData('recipes', recipes)
    const extra = added.length ? `\n\nTarifle birlikte arşive eklenenler: ${added.join(', ')}.` : ''
    done(true, `✅ Tarif galeriye ${action}: **${recipe.title}** (\`${recipe.id}\`). Site birkaç dakika içinde güncellenecek.${extra}`)
  }
}

main().catch((err) => done(false, `❌ Öneri işlenemedi: ${err.message}`))
