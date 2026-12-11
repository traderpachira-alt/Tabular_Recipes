// Kullanıcı önerileri GitHub Issue olarak açılır. Issue gövdesinde, işaretten sonra
// tek bir ```json bloğu bulunur. Uygulama bu biçimi üretir, onay Action'ı ayrıştırır.

export const SUGGESTION_MARKER = '<!-- tabular-recipes:suggestion v1 -->'
export const APPROVE_LABEL = 'onaylandı'
export const TITLE_PREFIX = '[Öneri]'

const TYPE_LABELS = { ingredient: 'Malzeme', 'ingredient-edit': 'Malzeme düzeltme', technique: 'Teknik', recipe: 'Tarif', 'recipe-inline': 'Tarif', 'recipe-delete': 'Tarif kaldırma' }

/** @param {{type:'ingredient'|'technique', item:any} | {type:'recipe', gistId:string, recipeId:string, updatedAt:string, title:string}} payload */
export function buildIssue(payload) {
  const revision = payload.type === 'recipe-inline' && typeof payload.replaces === 'string'
  const name = payload.type === 'recipe' || payload.type === 'recipe-delete' ? payload.title : payload.type === 'recipe-inline' ? payload.recipe.title : payload.item.name
  const title = `${TITLE_PREFIX} ${revision ? 'Tarif güncelleme' : TYPE_LABELS[payload.type]}: ${name}`
  const intro =
    payload.type === 'recipe-delete'
      ? `Galerideki "${payload.recipeId}" tarifinin arşivden kaldırılması.${payload.reason ? ` Gerekçe: ${payload.reason}` : ''} Onaylanınca tarif silinir; temel tarif olarak başka tariflerde kullanılıyorsa silinmez.`
      : revision
      ? `Galerideki "${payload.replaces}" tarifinin yönetici tarafından güncellenmiş hâli. Onaylanınca galerideki tarifin yerine geçer.`
      : payload.type === 'recipe-inline'
      ? `Galeride yayınlanması için hazırlanmış tarif önerisi${payload.recipe.attribution ? ` (kaynak: ${payload.recipe.attribution.text})` : ''}. Yönetim sayfasından önizleyip düzenleyebilir ve onaylayabilirsiniz.`
      : payload.type === 'recipe'
      ? `Galeride yayınlanması için tarif önerisi. Tarif, öneren kişinin Gist'inden okunur: https://gist.github.com/${payload.gistId}`
      : payload.type === 'ingredient-edit'
        ? `Ortak arşivdeki "${payload.item.id}" malzemesinin bilgilerini güncelleme önerisi.`
        : `Ortak arşive yeni ${TYPE_LABELS[payload.type].toLowerCase()} önerisi.`
  const body = [
    SUGGESTION_MARKER,
    intro,
    '',
    'Yönetici incelemesinden sonra `' + APPROVE_LABEL + '` etiketi eklendiğinde otomatik olarak işlenir. Lütfen aşağıdaki bloğu değiştirmeyin.',
    '',
    '```json',
    JSON.stringify(payload, null, 2),
    '```',
  ].join('\n')
  return { title, body }
}

/** Issue gövdesinden öneriyi çıkarır; biçim uymazsa null. */
export function parseIssueBody(body) {
  if (typeof body !== 'string' || !body.includes(SUGGESTION_MARKER)) return null
  const after = body.slice(body.indexOf(SUGGESTION_MARKER))
  const m = after.match(/```json\s*\n([\s\S]*?)\n```/)
  if (!m) return null
  try {
    const p = JSON.parse(m[1])
    if (!p || typeof p !== 'object') return null
    if ((p.type === 'ingredient' || p.type === 'ingredient-edit' || p.type === 'technique') && p.item && typeof p.item === 'object') return p
    if (p.type === 'recipe' && /^[0-9a-f]{20,40}$/i.test(p.gistId ?? '') && typeof p.recipeId === 'string') return p
    if (p.type === 'recipe-delete' && typeof p.recipeId === 'string' && /^[a-z0-9-]{1,80}$/.test(p.recipeId) && typeof p.title === 'string') return p
    if (p.type === 'recipe-inline' && p.recipe && typeof p.recipe === 'object' && typeof p.recipe.title === 'string') return p
    return null
  } catch {
    return null
  }
}
