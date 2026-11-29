import { describe, expect, it } from 'vitest'
import { approvalIssues, normalizeTr, slugify, validateRecipe, validateIngredient } from '../shared/schema.js'
import { buildIssue, parseIssueBody } from '../shared/suggestion.js'

describe('şema', () => {
  it('Türkçe metni sadeleştirir', () => {
    expect(normalizeTr('IŞIK İçli Köfte')).toBe('isik icli kofte')
    expect(slugify('Kırmızı Mercimek Çorbası!')).toBe('kirmizi-mercimek-corbasi')
  })
  it('döngülü veya çift kullanımlı ağacı reddeder', () => {
    const r = {
      id: 'x', title: 'X', servings: 1,
      ingredients: [{ id: 'i1', ingredientId: 'un', amount: 1, unit: 'g' }],
      steps: [
        { id: 's1', techniqueId: 'ele', inputs: ['i1'] },
        { id: 's2', techniqueId: 'ele', inputs: ['i1'] },
        { id: 's3', techniqueId: 'ele', inputs: ['s4'] },
      ],
    }
    const errs = validateRecipe(r)
    expect(errs.some((e) => e.includes('birden fazla'))).toBe(true)
    expect(errs.some((e) => e.includes('bilinmeyen'))).toBe(true)
  })
  it('arşivde olmayan referansı yakalar', () => {
    const r = { id: 'x', title: 'X', servings: 1, ingredients: [{ id: 'i1', ingredientId: 'yok', amount: 1, unit: 'g' }], steps: [] }
    expect(validateRecipe(r, { ingredients: new Set(), techniques: new Set() })).toContain('Arşivde olmayan malzeme: yok')
  })
  it('malzeme doğrulaması', () => {
    expect(validateIngredient({ id: 'kinoa', name: 'Kinoa', category: 'Tahıl & Un', defaultUnit: 'g' })).toEqual([])
    expect(validateIngredient({ id: 'Kötü id', name: '', category: 'X', defaultUnit: 'zz' }).length).toBe(4)
  })
})

describe('öneri issue biçimi', () => {
  it('üretilen gövde geri ayrıştırılır', () => {
    const payload = { type: 'ingredient', item: { id: 'kinoa', name: 'Kinoa', category: 'Tahıl & Un', defaultUnit: 'g' } }
    const { title, body } = buildIssue(payload)
    expect(title).toBe('[Öneri] Malzeme: Kinoa')
    expect(parseIssueBody(body)).toEqual(payload)
  })
  it('işaretsiz veya bozuk gövdeyi reddeder', () => {
    expect(parseIssueBody('```json\n{"type":"ingredient","item":{}}\n```')).toBeNull()
    expect(parseIssueBody('<!-- tabular-recipes:suggestion v1 -->\n```json\n{bozuk\n```')).toBeNull()
    expect(parseIssueBody('<!-- tabular-recipes:suggestion v1 -->\n```json\n{"type":"recipe","gistId":"../x","recipeId":"a"}\n```')).toBeNull()
  })
})

describe('mutfak ve yöre', () => {
  const r = (extra) => ({ id: 'x', title: 'X', servings: 1, ingredients: [{ id: 'i1', ingredientId: 'un', amount: 1, unit: 'g' }], steps: [], ...extra })
  it('geçerli mutfak ve Türk yöresi kabul edilir', () => {
    expect(validateRecipe(r({ cuisine: 'kore' }))).toEqual([])
    expect(validateRecipe(r({ cuisine: 'turk', region: 'ege' }))).toEqual([])
  })
  it('bilinmeyen mutfak ve Türk dışı yöre reddedilir', () => {
    expect(validateRecipe(r({ cuisine: 'mars' }))).toContain('Geçersiz mutfak: mars')
    expect(validateRecipe(r({ cuisine: 'italyan', region: 'ege' }))).toContain('Geçersiz yöre: ege')
  })
})

describe('serbest yazılmış işlemler', () => {
  const base = (step) => ({ id: 'x', title: 'X', servings: 1, ingredients: [{ id: 'i1', ingredientId: 'un', amount: 1, unit: 'g' }], steps: [{ id: 's1', inputs: ['i1'], ...step }] })
  const catalog = { ingredients: new Set(['un']), techniques: new Set(['ele']) }
  it('arşivde olmayan serbest işlem onay gerektirmeden geçerlidir', () => {
    expect(validateRecipe(base({ label: 'Kenarları kızarana kadar sotele', kind: 'pisirme', durationMin: 5 }), catalog)).toEqual([])
  })
  it('arşiv tekniği ile serbest işlem aynı hücrede zincirlenebilir', () => {
    expect(validateRecipe(base({ techniqueId: 'ele', then: [{ label: 'Dinlendir', durationMin: 10 }] }), catalog)).toEqual([])
  })
  it('adı olmayan işlem ve geçersiz tür reddedilir', () => {
    expect(validateRecipe(base({}), catalog).join()).toContain('işlem adı yazılmalı')
    expect(validateRecipe(base({ label: 'Kavur', kind: 'bekletme' }), catalog).join()).toContain('geçersiz tür')
  })
})

describe('onay şartları', () => {
  it('besin değeri ve gram dönüşümü olmadan malzeme onaylanamaz', () => {
    const base = { id: 'x', name: 'X', category: 'Diğer' }
    expect(approvalIssues({ ...base, defaultUnit: 'g' }).join()).toContain('Besin değerleri eksik')
    const nut = { kcal: 100, protein: 1, carb: 2, fat: 3 }
    expect(approvalIssues({ ...base, defaultUnit: 'g', nutrition: nut })).toEqual([])
    expect(approvalIssues({ ...base, defaultUnit: 'su-bardagi', nutrition: nut }).join()).toContain('yoğunluk')
    expect(approvalIssues({ ...base, defaultUnit: 'adet', nutrition: nut }).join()).toContain('kaç gram')
    expect(approvalIssues({ ...base, defaultUnit: 'adet', nutrition: nut, unitWeights: { adet: 50 } })).toEqual([])
    expect(approvalIssues({ ...base, defaultUnit: 'tutam', nutrition: nut })).toEqual([])
  })
})
