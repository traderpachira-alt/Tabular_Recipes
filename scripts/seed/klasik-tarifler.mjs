// Galeri için hazırlanmış klasik tarifler (genel mutfak bilgisiyle yazıldı; belirli bir kaynaktan alınmadı).
// Her tarif Yönetim'de "tarif önerisi" olarak incelenip onaylanır; doğrudan arşive yazılmaz.
// Çıktı: scripts/seed/klasik-tarifler.json  (node scripts/seed/klasik-tarifler.mjs)
import { readFileSync, writeFileSync } from 'node:fs'
import { approvalIssues, validateIngredient, validateRecipe } from '../../shared/schema.js'

const root = new URL('../../', import.meta.url)
const archive = JSON.parse(readFileSync(new URL('public/data/ingredients.json', root)))
const techniques = JSON.parse(readFileSync(new URL('public/data/techniques.json', root)))
const usda = JSON.parse(readFileSync(new URL('public/data/usda-index.json', root)))
const byFdc = new Map(usda.foods.map((r) => [r[0], r]))

/** Yeni malzeme: besin değerleri USDA kaydından */
function newIngredient(base, fdcId, note) {
  const r = byFdc.get(fdcId)
  if (!r) throw new Error(`USDA kaydı yok: ${fdcId}`)
  const keys = usda.fields.slice(2, 11)
  const nutrition = Object.fromEntries(keys.map((k, i) => [k, r[2 + i]]).filter(([, v]) => v !== null && v !== undefined))
  const item = { ...base, nutrition, nutritionSource: { db: 'usda-fdc', fdcId, description: r[1], ...(note ? { note } : {}) } }
  const errs = [...validateIngredient(item), ...approvalIssues(item)]
  if (errs.length) throw new Error(`${base.id}: ${errs.join('; ')}`)
  return item
}

const NEW = Object.fromEntries(
  [
    newIngredient({ id: 'taze-fasulye', name: 'Taze fasulye', category: 'Sebze', defaultUnit: 'g' }, 169961),
    newIngredient({ id: 'parmesan', name: 'Parmesan peyniri', category: 'Süt Ürünleri', defaultUnit: 'g' }, 170848),
    newIngredient({ id: 'risotto-pirinci', name: 'Risotto pirinci', category: 'Tahıl & Un', defaultUnit: 'su-bardagi', density: 0.82, aliases: ['arborio'] }, 168879, 'En yakın karşılık: orta taneli beyaz pirinç'),
    newIngredient({ id: 'taze-kisnis', name: 'Taze kişniş', category: 'Baharat & Ot', defaultUnit: 'demet', unitWeights: { demet: 50 } }, 169997),
    newIngredient({ id: 'zencefil', name: 'Zencefil (taze)', category: 'Baharat & Ot', defaultUnit: 'g' }, 169231),
    newIngredient({ id: 'zerdecal', name: 'Zerdeçal', category: 'Baharat & Ot', defaultUnit: 'cay-kasigi', density: 0.61 }, 172231),
    newIngredient({ id: 'siyah-zeytin', name: 'Siyah zeytin', category: 'Diğer', defaultUnit: 'adet', unitWeights: { adet: 4.4 } }, 169094),
  ].map((i) => [i.id, i]),
)

const L = (id, ingredientId, amount, unit, extra = {}) => ({ id, ingredientId, amount, unit, ...extra })
const S = (id, inputs, what, extra = {}) => ({ id, inputs, ...(what.startsWith('=') ? { label: what.slice(1) } : { techniqueId: what }), ...extra })
const now = '2026-11-29T12:00:00.000Z'
const R = (o) => ({ servings: 4, cuisine: 'turk', author: 'tabular-tarifler', createdAt: now, updatedAt: now, ...o })

const recipes = [
  R({
    id: 'mercimek-koftesi', title: 'Mercimek Köftesi', servings: 6, category: 'Salata & Meze', tags: ['vejetaryen', 'misafir', 'soğuk'], prepMin: 20, cookMin: 20,
    description: 'Kırmızı mercimek ve ince bulgurla, bol yeşillikli; marul yaprağıyla servis edilir.',
    ingredients: [
      L('i1', 'kirmizi-mercimek', 1, 'su-bardagi'), L('i2', 'sicak-su', 3, 'su-bardagi'), L('i3', 'bulgur', 1, 'su-bardagi', { note: 'köftelik ince bulgur' }),
      L('i4', 'zeytinyagi', 1, 'cay-bardagi'), L('i5', 'sogan', 1, 'adet'), L('i6', 'domates-salcasi', 1, 'yemek-kasigi'), L('i7', 'biber-salcasi', 1, 'yemek-kasigi'),
      L('i8', 'kimyon', 1, 'cay-kasigi'), L('i9', 'pul-biber', 1, 'cay-kasigi'), L('i10', 'tuz', 1, 'cay-kasigi'), L('i11', 'taze-sogan', 4, 'adet'),
      L('i12', 'maydanoz', 1, 'demet'), L('i13', 'limon-suyu', 2, 'yemek-kasigi'),
    ],
    steps: [
      S('s1', ['i1'], 'yika'), S('s2', ['s1', 'i2'], 'kisik-ateste-pisir', { durationMin: 15, note: 'suyunu çekene kadar' }),
      S('s3', ['s2', 'i3'], 'ekle-ve-karistir', { then: [{ techniqueId: 'dinlendir', durationMin: 15, note: 'kapağı kapalı' }] }),
      S('s4', ['i5'], 'ince-dogra'), S('s5', ['i4', 's4'], 'kavur', { heat: 'orta', durationMin: 5 }), S('s6', ['s5', 'i6', 'i7'], 'ekle-ve-karistir'),
      S('s7', ['i11', 'i12'], 'ince-dogra'), S('s8', ['s3', 's6', 's7', 'i8', 'i9', 'i10', 'i13'], 'yogur', { durationMin: 5 }),
      S('s9', ['s8'], 'sekil-ver', { note: 'avuç içinde sıkarak' }),
    ],
  }),
  R({
    id: 'ezogelin-corbasi', title: 'Ezogelin Çorbası', category: 'Çorba', tags: ['klasik', 'vejetaryen', 'kış'], prepMin: 10, cookMin: 40,
    description: 'Mercimek, bulgur ve pirinçle; naneli tereyağı gezdirilerek servis edilir.',
    ingredients: [
      L('i1', 'kirmizi-mercimek', 1, 'su-bardagi'), L('i2', 'bulgur', 2, 'yemek-kasigi'), L('i3', 'pirinc', 2, 'yemek-kasigi'), L('i4', 'sogan', 1, 'adet'),
      L('i5', 'tereyagi', 2, 'yemek-kasigi'), L('i6', 'domates-salcasi', 1, 'yemek-kasigi'), L('i7', 'biber-salcasi', 1, 'yemek-kasigi'), L('i8', 'sicak-su', 7, 'su-bardagi'),
      L('i9', 'tuz', 1, 'cay-kasigi'), L('i10', 'tereyagi', 1, 'yemek-kasigi'), L('i11', 'kuru-nane', 1, 'tatli-kasigi'), L('i12', 'pul-biber', 1, 'cay-kasigi'),
    ],
    steps: [
      S('s1', ['i1', 'i2', 'i3'], 'yika'), S('s2', ['i4'], 'ince-dogra'), S('s3', ['i5', 's2'], 'kavur', { heat: 'orta', durationMin: 4 }),
      S('s4', ['s3', 'i6', 'i7'], 'ekle-ve-karistir'), S('s5', ['s4', 's1', 'i8'], 'kisik-ateste-pisir', { durationMin: 35, note: 'ara ara karıştırarak' }),
      S('s6', ['s5', 'i9'], 'ekle-ve-karistir'), S('s7', ['i10', 'i11', 'i12'], 'erit', { heat: 'kisik', durationMin: 1, note: 'nane ve pul biberi kızdır' }),
      S('s8', ['s6', 's7'], 'uzerine-gezdir'),
    ],
  }),
  R({
    id: 'karniyarik', title: 'Karnıyarık', category: 'Ana Yemek', tags: ['klasik', 'fırın'], prepMin: 25, cookMin: 45,
    description: 'Kızartılmış patlıcanların içi kıymalı harçla doldurulup fırında pişirilir.',
    ingredients: [
      L('i1', 'patlican', 4, 'adet'), L('i2', 'aycicek-yagi', 1, 'su-bardagi', { note: 'kızartmalık', eatenPct: 25 }), L('i3', 'dana-kiyma', 250, 'g'),
      L('i4', 'sogan', 1, 'adet'), L('i5', 'sarimsak', 2, 'dis'), L('i6', 'sivri-biber', 4, 'adet'), L('i7', 'domates', 2, 'adet'),
      L('i8', 'domates-salcasi', 1, 'yemek-kasigi'), L('i9', 'tuz', 1, 'cay-kasigi'), L('i10', 'karabiber', 0.5, 'cay-kasigi'), L('i11', 'sicak-su', 1, 'su-bardagi'),
    ],
    steps: [
      S('s1', ['i1'], 'soy', { note: 'alacalı' }), S('s2', ['s1', 'i2'], 'derin-yagda-kizart', { tempC: 170, durationMin: 8, note: 'her yüzü kızarana kadar' }),
      S('s3', ['i4', 'i5'], 'ince-dogra'), S('s4', ['i3', 's3'], 'kavur', { heat: 'orta', durationMin: 8 }), S('s5', ['i7'], 'kup-dogra'),
      S('s6', ['s4', 's5', 'i9', 'i10'], 'ekle-ve-karistir', { then: [{ techniqueId: 'kisik-ateste-pisir', durationMin: 5 }] }),
      S('s7', ['s2', 's6'], 'doldur', { note: 'patlıcanları ortadan yarıp harcı doldur' }), S('s8', ['i6'], 'dogra', { note: 'uzunlamasına' }),
      S('s9', ['i8', 'i11'], 'karistir', { note: 'salçalı su' }),
      S('s10', ['s7', 's8', 's9'], 'firinda-pisir', { tempC: 180, durationMin: 30, note: 'biberleri üstüne diz, salçalı suyu gezdir' }),
    ],
  }),
  R({
    id: 'imam-bayildi', title: 'İmam Bayıldı', category: 'Zeytinyağlı', tags: ['vejetaryen', 'zeytinyağlı', 'yaz'], prepMin: 25, cookMin: 40,
    description: 'Zeytinyağında yumuşatılan patlıcanlar bol soğanlı, domatesli harçla pişirilir; ılık ya da soğuk yenir.',
    ingredients: [
      L('i1', 'patlican', 4, 'adet'), L('i2', 'zeytinyagi', 1, 'cay-bardagi', { note: 'patlıcanlar için', eatenPct: 40 }), L('i3', 'zeytinyagi', 0.5, 'cay-bardagi'),
      L('i4', 'sogan', 3, 'adet'), L('i5', 'sarimsak', 6, 'dis'), L('i6', 'domates', 3, 'adet'), L('i7', 'maydanoz', 0.5, 'demet'),
      L('i8', 'toz-seker', 1, 'tatli-kasigi'), L('i9', 'tuz', 1, 'tatli-kasigi'), L('i10', 'sicak-su', 1, 'su-bardagi'),
    ],
    steps: [
      S('s1', ['i1'], 'soy', { note: 'alacalı' }), S('s2', ['s1', 'i2'], 'tavada-pisir', { heat: 'orta', durationMin: 10, note: 'her yanı yumuşayana kadar' }),
      S('s3', ['i4'], 'julyen-dogra'), S('s4', ['i5'], 'dilimle'), S('s5', ['i3', 's3', 's4'], 'sotele', { heat: 'orta', durationMin: 8 }),
      S('s6', ['i6'], 'kup-dogra'), S('s7', ['i7'], 'ince-dogra'), S('s8', ['s5', 's6', 's7', 'i8', 'i9'], 'ekle-ve-karistir'),
      S('s9', ['s2', 's8'], 'doldur', { note: 'patlıcanları yarıp harçla doldur' }),
      S('s10', ['s9', 'i10'], 'kisik-ateste-pisir', { durationMin: 30, then: [{ techniqueId: 'sogut', note: 'ılık ya da soğuk servis' }] }),
    ],
  }),
  R({
    id: 'kuru-fasulye-tencere', title: 'Kuru Fasulye', category: 'Ana Yemek', tags: ['klasik', 'bakliyat', 'kış'], prepMin: 15, cookMin: 80,
    description: 'Bir gece ıslatılmış fasulye, tereyağı ve salçayla kısık ateşte ağır ağır pişer.',
    ingredients: [
      L('i1', 'kuru-fasulye', 2, 'su-bardagi'), L('i2', 'su', 6, 'su-bardagi', { note: 'ıslatma suyu' }), L('i3', 'sogan', 1, 'adet'), L('i4', 'tereyagi', 2, 'yemek-kasigi'),
      L('i5', 'domates-salcasi', 1, 'yemek-kasigi'), L('i6', 'biber-salcasi', 1, 'yemek-kasigi'), L('i7', 'sicak-su', 5, 'su-bardagi'), L('i8', 'tuz', 1, 'tatli-kasigi'),
      L('i9', 'pul-biber', 1, 'cay-kasigi'),
    ],
    steps: [
      S('s1', ['i1', 'i2'], 'islat', { durationMin: 720, note: 'bir gece' }), S('s2', ['s1'], 'hasla', { durationMin: 20, then: [{ techniqueId: 'suz' }] }),
      S('s3', ['i3'], 'ince-dogra'), S('s4', ['i4', 's3'], 'kavur', { heat: 'orta', durationMin: 5 }), S('s5', ['s4', 'i5', 'i6'], 'ekle-ve-karistir'),
      S('s6', ['s5', 's2', 'i7'], 'kisik-ateste-pisir', { durationMin: 60 }),
      S('s7', ['s6', 'i8', 'i9'], 'ekle-ve-karistir', { then: [{ techniqueId: 'dinlendir', durationMin: 10 }] }),
    ],
  }),
  R({
    id: 'tavuk-sote', title: 'Tavuk Sote', category: 'Ana Yemek', tags: ['pratik', 'tavuk'], prepMin: 15, cookMin: 25,
    description: 'Kuşbaşı tavuk göğsü, biber ve domatesle yüksek ateşte sotelenir.',
    ingredients: [
      L('i1', 'tavuk-gogsu', 500, 'g'), L('i2', 'zeytinyagi', 2, 'yemek-kasigi'), L('i3', 'tereyagi', 1, 'yemek-kasigi'), L('i4', 'sogan', 1, 'adet'),
      L('i5', 'sarimsak', 2, 'dis'), L('i6', 'kapya-biber', 1, 'adet'), L('i7', 'sivri-biber', 3, 'adet'), L('i8', 'domates', 2, 'adet'),
      L('i9', 'domates-salcasi', 1, 'yemek-kasigi'), L('i10', 'kekik', 1, 'cay-kasigi'), L('i11', 'karabiber', 0.5, 'cay-kasigi'), L('i12', 'tuz', 1, 'cay-kasigi'),
    ],
    steps: [
      S('s1', ['i1'], 'kup-dogra', { note: 'kuşbaşı' }), S('s2', ['s1', 'i2', 'i3'], 'sotele', { heat: 'yuksek', durationMin: 8, note: 'suyunu salıp çekene kadar' }),
      S('s3', ['i4', 'i5'], 'dogra'), S('s4', ['i6', 'i7'], 'dogra'), S('s5', ['i8'], 'kup-dogra'),
      S('s6', ['s2', 's3', 's4'], 'sotele', { heat: 'orta', durationMin: 5 }), S('s7', ['s6', 's5', 'i9'], 'kisik-ateste-pisir', { durationMin: 10 }),
      S('s8', ['s7', 'i10', 'i11', 'i12'], 'ekle-ve-karistir'),
    ],
  }),
  R({
    id: 'tereyagli-pirinc-pilavi', title: 'Tereyağlı Pirinç Pilavı', category: 'Ana Yemek', tags: ['klasik', 'pilav'], prepMin: 35, cookMin: 30,
    description: 'Islatılıp yıkanan pirinç tereyağında kavrulur, et suyuyla pişip demlenir; tane tane olur.',
    ingredients: [
      L('i1', 'pirinc', 2, 'su-bardagi'), L('i2', 'sicak-su', 4, 'su-bardagi', { note: 'ıslatma suyu' }), L('i3', 'tereyagi', 2, 'yemek-kasigi'),
      L('i4', 'et-suyu', 3, 'su-bardagi', { note: 'sıcak' }), L('i5', 'tuz', 1, 'tatli-kasigi'),
    ],
    steps: [
      S('s1', ['i1', 'i2'], 'islat', { durationMin: 30, note: 'ılık tuzlu suda' }), S('s2', ['s1'], 'yika', { note: 'suyu berraklaşana kadar', then: [{ techniqueId: 'suz' }] }),
      S('s3', ['i3', 's2'], 'kavur', { heat: 'orta', durationMin: 5, note: 'taneler şeffaflaşana kadar' }),
      S('s4', ['s3', 'i4', 'i5'], 'kisik-ateste-pisir', { durationMin: 15, note: 'kapak kapalı, suyunu çekene kadar' }),
      S('s5', ['s4'], 'demle', { durationMin: 15, note: 'kapağın altına kâğıt havlu koy' }),
    ],
  }),
  R({
    id: 'bulgur-pilavi', title: 'Bulgur Pilavı', category: 'Ana Yemek', tags: ['klasik', 'pilav', 'vejetaryen'], prepMin: 10, cookMin: 30,
    description: 'Domatesli, biberli, salçalı pilavlık bulgur.',
    ingredients: [
      L('i1', 'bulgur', 2, 'su-bardagi', { note: 'pilavlık' }), L('i2', 'sogan', 1, 'adet'), L('i3', 'sivri-biber', 2, 'adet'), L('i4', 'domates', 1, 'adet'),
      L('i5', 'tereyagi', 2, 'yemek-kasigi'), L('i6', 'domates-salcasi', 1, 'yemek-kasigi'), L('i7', 'et-suyu', 3, 'su-bardagi'), L('i8', 'tuz', 1, 'tatli-kasigi'),
      L('i9', 'karabiber', 0.5, 'cay-kasigi'),
    ],
    steps: [
      S('s1', ['i2', 'i3'], 'ince-dogra'), S('s2', ['i5', 's1'], 'kavur', { heat: 'orta', durationMin: 4 }), S('s3', ['i4'], 'rendele'),
      S('s4', ['s2', 's3', 'i6'], 'ekle-ve-karistir'), S('s5', ['s4', 'i1'], 'kavur', { durationMin: 2 }),
      S('s6', ['s5', 'i7', 'i8', 'i9'], 'kisik-ateste-pisir', { durationMin: 15 }), S('s7', ['s6'], 'demle', { durationMin: 10 }),
    ],
  }),
  R({
    id: 'zeytinyagli-taze-fasulye', title: 'Zeytinyağlı Taze Fasulye', category: 'Zeytinyağlı', tags: ['vejetaryen', 'zeytinyağlı', 'yaz'], prepMin: 20, cookMin: 45,
    description: 'Domates ve soğanla kendi suyunda pişen, soğuk servis edilen taze fasulye.',
    ingredients: [
      L('i1', 'taze-fasulye', 750, 'g'), L('i2', 'sogan', 2, 'adet'), L('i3', 'domates', 3, 'adet'), L('i4', 'zeytinyagi', 0.5, 'su-bardagi'),
      L('i5', 'toz-seker', 1, 'tatli-kasigi'), L('i6', 'tuz', 1, 'tatli-kasigi'), L('i7', 'sicak-su', 1, 'su-bardagi'),
    ],
    steps: [
      S('s1', ['i1'], 'ayikla', { note: 'uçlarını ve kılçıklarını al', then: [{ techniqueId: 'dogra', note: 'ortadan ikiye' }] }),
      S('s2', ['i2'], 'dilimle', { note: 'yarım ay' }), S('s3', ['i4', 's2'], 'kavur', { heat: 'orta', durationMin: 5 }), S('s4', ['i3'], 'rendele'),
      S('s5', ['s3', 's1', 's4', 'i5', 'i6', 'i7'], 'ekle-ve-karistir'),
      S('s6', ['s5'], 'kisik-ateste-pisir', { durationMin: 40, then: [{ techniqueId: 'sogut', note: 'soğuk servis' }] }),
    ],
  }),
  R({
    id: 'sutlac', title: 'Sütlaç', servings: 6, category: 'Tatlı', tags: ['klasik', 'sütlü tatlı'], prepMin: 10, cookMin: 40,
    description: 'Ocakta pişen, tarçınla servis edilen klasik pirinçli muhallebi.',
    ingredients: [
      L('i1', 'pirinc', 0.5, 'su-bardagi'), L('i2', 'su', 2, 'su-bardagi'), L('i3', 'sut', 1, 'l'), L('i4', 'toz-seker', 1, 'su-bardagi'),
      L('i5', 'misir-nisastasi', 2, 'yemek-kasigi'), L('i6', 'sut', 0.5, 'su-bardagi', { note: 'nişasta için soğuk' }), L('i7', 'vanilin', 1, 'paket'), L('i8', 'tarcin', 1, 'cay-kasigi'),
    ],
    steps: [
      S('s1', ['i1'], 'yika'), S('s2', ['s1', 'i2'], 'hasla', { durationMin: 15, note: 'suyunu çekene kadar' }), S('s3', ['s2', 'i3'], 'kaynat', { durationMin: 10 }),
      S('s4', ['i5', 'i6'], 'karistir', { note: 'topaksız' }),
      S('s5', ['s3', 's4', 'i4'], 'kisik-ateste-pisir', { durationMin: 10, note: 'sürekli karıştırarak koyulaşana kadar' }), S('s6', ['s5', 'i7'], 'ekle-ve-karistir'),
      S('s7', ['s6'], 'kaliba-dok', { note: 'kâselere paylaştır', then: [{ techniqueId: 'sogut', durationMin: 30 }, { techniqueId: 'buzdolabinda-beklet', durationMin: 120 }] }),
      S('s8', ['s7', 'i8'], 'uzerine-serp'),
    ],
  }),
  R({
    id: 'coban-salatasi', title: 'Çoban Salatası', category: 'Salata & Meze', tags: ['yaz', 'vejetaryen', 'pratik'], prepMin: 15, cookMin: 0,
    description: 'Domates, salatalık, biber ve soğan; zeytinyağı ve limonla.',
    ingredients: [
      L('i1', 'domates', 3, 'adet'), L('i2', 'salatalik', 2, 'adet'), L('i3', 'sivri-biber', 3, 'adet'), L('i4', 'sogan', 1, 'adet'),
      L('i5', 'maydanoz', 0.5, 'demet'), L('i6', 'zeytinyagi', 3, 'yemek-kasigi'), L('i7', 'limon-suyu', 2, 'yemek-kasigi'), L('i8', 'tuz', 1, 'cay-kasigi'),
    ],
    steps: [
      S('s1', ['i1', 'i2', 'i3'], 'kup-dogra'), S('s2', ['i4', 'i5'], 'ince-dogra'), S('s3', ['i6', 'i7', 'i8'], 'karistir', { note: 'sos' }),
      S('s4', ['s1', 's2', 's3'], 'karistir', { note: 'servisten hemen önce' }),
    ],
  }),
  R({
    id: 'kisir', title: 'Kısır', servings: 6, category: 'Salata & Meze', tags: ['vejetaryen', 'çay saati'], prepMin: 30, cookMin: 0,
    description: 'İnce bulgur, salça, nar ekşisi ve bol yeşillikle.',
    ingredients: [
      L('i1', 'bulgur', 2, 'su-bardagi', { note: 'köftelik ince bulgur' }), L('i2', 'sicak-su', 1.5, 'su-bardagi'), L('i3', 'domates-salcasi', 1, 'yemek-kasigi'),
      L('i4', 'biber-salcasi', 1, 'yemek-kasigi'), L('i5', 'zeytinyagi', 1, 'cay-bardagi'), L('i6', 'taze-sogan', 5, 'adet'), L('i7', 'maydanoz', 1, 'demet'),
      L('i8', 'taze-nane', 0.5, 'demet'), L('i9', 'nar-eksisi', 2, 'yemek-kasigi'), L('i10', 'limon-suyu', 2, 'yemek-kasigi'), L('i11', 'pul-biber', 1, 'tatli-kasigi'),
      L('i12', 'kimyon', 1, 'cay-kasigi'), L('i13', 'tuz', 1, 'tatli-kasigi'),
    ],
    steps: [
      S('s1', ['i1', 'i2'], 'islat', { durationMin: 20, note: 'üstünü kapatıp beklet' }), S('s2', ['s1', 'i3', 'i4', 'i5'], 'yogur', { durationMin: 5 }),
      S('s3', ['i6', 'i7', 'i8'], 'ince-dogra'), S('s4', ['s2', 's3', 'i9', 'i10', 'i11', 'i12', 'i13'], 'karistir'),
    ],
  }),
  R({
    id: 'humus', title: 'Humus', servings: 6, category: 'Salata & Meze', cuisine: 'ortadogu', tags: ['vejetaryen', 'meze'], prepMin: 15, cookMin: 60,
    description: 'Haşlanmış nohut, tahin, limon ve sarımsakla pürüzsüz ezme.',
    ingredients: [
      L('i1', 'nohut', 1, 'su-bardagi'), L('i2', 'su', 4, 'su-bardagi', { note: 'ıslatma suyu' }), L('i3', 'tahin', 4, 'yemek-kasigi'), L('i4', 'limon-suyu', 3, 'yemek-kasigi'),
      L('i5', 'sarimsak', 2, 'dis'), L('i6', 'kimyon', 1, 'cay-kasigi'), L('i7', 'tuz', 1, 'cay-kasigi'), L('i8', 'su', 4, 'yemek-kasigi', { note: 'buzlu' }),
      L('i9', 'zeytinyagi', 2, 'yemek-kasigi'), L('i10', 'toz-kirmizi-biber', 0.5, 'cay-kasigi'),
    ],
    steps: [
      S('s1', ['i1', 'i2'], 'islat', { durationMin: 720, note: 'bir gece' }), S('s2', ['s1'], 'hasla', { durationMin: 60, note: 'iyice yumuşayana kadar', then: [{ techniqueId: 'suz' }] }),
      S('s3', ['s2', 'i3', 'i4', 'i5', 'i6', 'i7', 'i8'], 'rondodan-gecir', { note: 'pürüzsüz olana kadar' }), S('s4', ['s3', 'i9', 'i10'], 'uzerine-gezdir'),
    ],
  }),
  R({
    id: 'yayla-corbasi', title: 'Yayla Çorbası', category: 'Çorba', tags: ['klasik', 'vejetaryen'], prepMin: 10, cookMin: 30,
    description: 'Yoğurtlu, pirinçli; terbiyesi ılıştırılarak kesilmeden pişirilir, naneli tereyağıyla.',
    ingredients: [
      L('i1', 'pirinc', 0.5, 'su-bardagi'), L('i2', 'sicak-su', 5, 'su-bardagi'), L('i3', 'yogurt', 2, 'su-bardagi'), L('i4', 'yumurta', 1, 'adet'),
      L('i5', 'bugday-unu', 2, 'yemek-kasigi'), L('i6', 'tuz', 1, 'tatli-kasigi'), L('i7', 'tereyagi', 2, 'yemek-kasigi'), L('i8', 'kuru-nane', 1, 'tatli-kasigi'),
    ],
    steps: [
      S('s1', ['i1'], 'yika'), S('s2', ['s1', 'i2'], 'hasla', { durationMin: 15 }), S('s3', ['i3', 'i4', 'i5'], 'cirp', { note: 'topaksız terbiye' }),
      S('s4', ['s2', 's3', 'i6'], '=Terbiyeyi ılıştırarak ekle', { note: 'sıcak sudan azar azar ekleyerek', then: [{ techniqueId: 'kisik-ateste-pisir', durationMin: 10, note: 'kaynayana kadar sürekli karıştır' }] }),
      S('s5', ['i7', 'i8'], 'erit', { heat: 'kisik', durationMin: 1 }), S('s6', ['s4', 's5'], 'uzerine-gezdir'),
    ],
  }),
  R({
    id: 'spaghetti-aglio-e-olio', title: 'Spaghetti Aglio e Olio', servings: 2, category: 'Ana Yemek', cuisine: 'italyan', tags: ['pratik', 'makarna', 'vejetaryen'], prepMin: 5, cookMin: 15,
    description: 'Sarımsaklı zeytinyağı, pul biber ve maydanozla; birkaç malzemeyle hızlı makarna.',
    ingredients: [
      L('i1', 'makarna', 200, 'g', { note: 'spagetti' }), L('i2', 'su', 2, 'l'), L('i3', 'tuz', 1, 'tatli-kasigi'), L('i4', 'zeytinyagi', 4, 'yemek-kasigi'),
      L('i5', 'sarimsak', 4, 'dis'), L('i6', 'pul-biber', 1, 'cay-kasigi'), L('i7', 'maydanoz', 0.5, 'demet'),
    ],
    steps: [
      S('s1', ['i1', 'i2', 'i3'], 'hasla', { durationMin: 9, note: 'diri kalacak kadar', then: [{ techniqueId: 'suz', note: 'bir kepçe suyunu ayır' }] }),
      S('s2', ['i5'], 'dilimle', { note: 'ince' }), S('s3', ['i4', 's2', 'i6'], 'sotele', { heat: 'kisik', durationMin: 2, note: 'sarımsak yanmadan' }),
      S('s4', ['i7'], 'ince-dogra'), S('s5', ['s1', 's3', 's4'], 'karistir', { note: 'tavada çevir, gerekirse makarna suyu ekle' }),
    ],
  }),
  R({
    id: 'mantarli-risotto', title: 'Mantarlı Risotto', category: 'Ana Yemek', cuisine: 'italyan', tags: ['vejetaryen', 'pirinç'], prepMin: 15, cookMin: 30,
    description: 'Et suyu kepçe kepçe eklenerek sürekli karıştırılan kremamsı İtalyan pirinç yemeği.',
    ingredients: [
      L('i1', 'risotto-pirinci', 1.5, 'su-bardagi'), L('i2', 'mantar', 250, 'g'), L('i3', 'sogan', 1, 'adet'), L('i4', 'tereyagi', 2, 'yemek-kasigi'),
      L('i5', 'zeytinyagi', 1, 'yemek-kasigi'), L('i6', 'et-suyu', 5, 'su-bardagi', { note: 'sıcak' }), L('i7', 'parmesan', 50, 'g'), L('i8', 'tereyagi', 1, 'yemek-kasigi'),
      L('i9', 'tuz', 1, 'cay-kasigi'), L('i10', 'karabiber', 0.5, 'cay-kasigi'),
    ],
    steps: [
      S('s1', ['i2'], 'dilimle'), S('s2', ['s1', 'i5'], 'sotele', { heat: 'yuksek', durationMin: 5 }), S('s3', ['i3'], 'ince-dogra'),
      S('s4', ['i4', 's3'], 'sotele', { heat: 'orta', durationMin: 4 }), S('s5', ['s4', 'i1'], 'kavur', { durationMin: 2, note: 'taneler parlayana kadar' }),
      S('s6', ['s5', 'i6'], '=Kepçe kepçe et suyu ekleyerek pişir', { kind: 'pisirme', durationMin: 18, note: 'sürekli karıştır' }), S('s7', ['i7'], 'rendele'),
      S('s8', ['s6', 's2', 's7', 'i8', 'i9', 'i10'], 'ekle-ve-karistir', { then: [{ techniqueId: 'dinlendir', durationMin: 2, note: 'kremamsı kıvam' }] }),
    ],
  }),
  R({
    id: 'guacamole', title: 'Guacamole', category: 'Sos', cuisine: 'meksika', tags: ['vegan', 'pratik', 'meze'], prepMin: 10, cookMin: 0,
    description: 'Ezilmiş avokado, limon, soğan, domates ve kişnişle.',
    ingredients: [
      L('i1', 'avokado', 2, 'adet'), L('i2', 'limon-suyu', 2, 'yemek-kasigi', { note: 'misket limonu olabilir' }), L('i3', 'sogan', 0.5, 'adet'),
      L('i4', 'domates', 1, 'adet'), L('i5', 'taze-kisnis', 0.25, 'demet'), L('i6', 'sivri-biber', 1, 'adet', { note: 'acı' }), L('i7', 'tuz', 0.5, 'cay-kasigi'),
    ],
    steps: [
      S('s1', ['i1'], '=Ortadan kes, çekirdeğini çıkar'), S('s2', ['s1', 'i2'], 'ez', { note: 'çatalla, iri parçalı' }),
      S('s3', ['i3', 'i4', 'i5', 'i6'], 'ince-dogra'), S('s4', ['s2', 's3', 'i7'], 'karistir'),
    ],
  }),
  R({
    id: 'amerikan-pankek', title: 'Amerikan Pankek', category: 'Kahvaltılık', cuisine: 'amerikan', tags: ['kahvaltı', 'tatlı'], prepMin: 10, cookMin: 15,
    description: 'Kabarık, yumuşak tava pankekleri.',
    ingredients: [
      L('i1', 'bugday-unu', 1.5, 'su-bardagi'), L('i2', 'kabartma-tozu', 1, 'paket'), L('i3', 'toz-seker', 2, 'yemek-kasigi'), L('i4', 'tuz', 1, 'tutam'),
      L('i5', 'sut', 1.25, 'su-bardagi'), L('i6', 'yumurta', 1, 'adet'), L('i7', 'tereyagi', 3, 'yemek-kasigi'), L('i8', 'tereyagi', 1, 'tatli-kasigi', { note: 'tava için' }),
    ],
    steps: [
      S('s1', ['i1', 'i2', 'i3', 'i4'], 'ele'), S('s2', ['i7'], 'erit', { heat: 'kisik' }), S('s3', ['i5', 'i6', 's2'], 'cirp'),
      S('s4', ['s1', 's3'], 'katla', { note: 'birkaç topak kalabilir', then: [{ techniqueId: 'dinlendir', durationMin: 5 }] }),
      S('s5', ['s4', 'i8'], 'tavada-pisir', { heat: 'orta', durationMin: 2, note: 'kabarcıklar çıkınca çevir' }),
    ],
  }),
  R({
    id: 'ratatouille', title: 'Ratatouille', category: 'Ana Yemek', cuisine: 'fransiz', tags: ['vegan', 'sebze', 'yaz'], prepMin: 20, cookMin: 45,
    description: 'Patlıcan, kabak, biber ve domatesle Provence usulü sebze yemeği.',
    ingredients: [
      L('i1', 'patlican', 1, 'adet'), L('i2', 'kabak', 2, 'adet'), L('i3', 'kapya-biber', 2, 'adet'), L('i4', 'sogan', 1, 'adet'), L('i5', 'sarimsak', 3, 'dis'),
      L('i6', 'domates', 4, 'adet'), L('i7', 'zeytinyagi', 4, 'yemek-kasigi'), L('i8', 'kekik', 1, 'tatli-kasigi'), L('i9', 'tuz', 1, 'tatli-kasigi'),
      L('i10', 'karabiber', 0.5, 'cay-kasigi'),
    ],
    steps: [
      S('s1', ['i1', 'i2', 'i3'], 'kup-dogra'), S('s2', ['s1', 'i7'], 'sotele', { heat: 'orta', durationMin: 8, note: 'parti parti' }),
      S('s3', ['i4', 'i5'], 'dogra'), S('s4', ['i6'], 'kup-dogra'),
      S('s5', ['s2', 's3', 's4', 'i8', 'i9', 'i10'], 'kisik-ateste-pisir', { durationMin: 35, note: 'kapak kapalı' }),
    ],
  }),
  R({
    id: 'teriyaki-tavuk', title: 'Teriyaki Tavuk', category: 'Ana Yemek', cuisine: 'japon', tags: ['tavuk', 'pratik'], prepMin: 15, cookMin: 15,
    description: 'Soya sosu, bal, sarımsak ve zencefilli parlak sosla tavada pişen tavuk.',
    ingredients: [
      L('i1', 'tavuk-pirzola-kemiksiz', 600, 'g'), L('i2', 'soya-sosu', 4, 'yemek-kasigi'), L('i3', 'bal', 2, 'yemek-kasigi'), L('i4', 'sarimsak', 2, 'dis'),
      L('i5', 'zencefil', 15, 'g'), L('i6', 'misir-nisastasi', 1, 'tatli-kasigi'), L('i7', 'su', 4, 'yemek-kasigi'), L('i8', 'aycicek-yagi', 1, 'yemek-kasigi'),
      L('i9', 'susam', 1, 'tatli-kasigi'), L('i10', 'taze-sogan', 2, 'adet'),
    ],
    steps: [
      S('s1', ['i4', 'i5'], 'rendele'), S('s2', ['i2', 'i3', 's1', 'i6', 'i7'], 'karistir', { note: 'sos' }), S('s3', ['i1'], 'dogra', { note: 'iri parçalar' }),
      S('s4', ['s3', 'i8'], 'tavada-pisir', { heat: 'yuksek', durationMin: 6, note: 'kızarana kadar' }),
      S('s5', ['s4', 's2'], 'kisik-ateste-pisir', { durationMin: 5, note: 'sos koyulaşıp parlayana kadar' }), S('s6', ['i10'], 'ince-dogra'),
      S('s7', ['s5', 's6', 'i9'], 'uzerine-serp'),
    ],
  }),
  R({
    id: 'dal', title: 'Dal (Hint Usulü Mercimek)', category: 'Ana Yemek', cuisine: 'hint', tags: ['vegan', 'bakliyat', 'baharatlı'], prepMin: 15, cookMin: 35,
    description: 'Zerdeçalla pişen kırmızı mercimek; baharatı tereyağında kızdırılan "tadka" ile tamamlanır.',
    ingredients: [
      L('i1', 'kirmizi-mercimek', 1, 'su-bardagi'), L('i2', 'su', 4, 'su-bardagi'), L('i3', 'zerdecal', 1, 'cay-kasigi'), L('i4', 'tuz', 1, 'tatli-kasigi'),
      L('i5', 'tereyagi', 2, 'yemek-kasigi'), L('i6', 'kimyon', 1, 'cay-kasigi'), L('i7', 'sogan', 1, 'adet'), L('i8', 'sarimsak', 3, 'dis'), L('i9', 'zencefil', 10, 'g'),
      L('i10', 'domates', 1, 'adet'), L('i11', 'pul-biber', 0.5, 'cay-kasigi'), L('i12', 'taze-kisnis', 0.25, 'demet'),
    ],
    steps: [
      S('s1', ['i1'], 'yika'), S('s2', ['s1', 'i2', 'i3', 'i4'], 'kisik-ateste-pisir', { durationMin: 25, note: 'mercimek dağılana kadar' }),
      S('s3', ['i7', 'i8', 'i9'], 'ince-dogra'), S('s4', ['i10'], 'kup-dogra'),
      S('s5', ['i5', 'i6', 'i11'], '=Baharatı yağda kızdır (tadka)', { kind: 'pisirme', heat: 'orta', durationMin: 1 }),
      S('s6', ['s5', 's3', 's4'], 'sotele', { heat: 'orta', durationMin: 6 }), S('s7', ['s2', 's6'], 'ekle-ve-karistir'),
      S('s8', ['s7', 'i12'], 'uzerine-serp', { note: 'kıyılmış kişniş' }),
    ],
  }),
  R({
    id: 'yunan-salatasi', title: 'Yunan Salatası (Horiatiki)', category: 'Salata & Meze', cuisine: 'yunan', tags: ['vejetaryen', 'yaz', 'pratik'], prepMin: 15, cookMin: 0,
    description: 'İri doğranmış sebzeler, zeytin ve bütün dilim beyaz peynirle; zeytinyağı ve kekikle.',
    ingredients: [
      L('i1', 'domates', 3, 'adet'), L('i2', 'salatalik', 1, 'adet'), L('i3', 'sivri-biber', 2, 'adet'), L('i4', 'sogan', 1, 'adet', { note: 'kırmızı soğan' }),
      L('i5', 'siyah-zeytin', 12, 'adet'), L('i6', 'beyaz-peynir', 150, 'g', { note: 'tek dilim' }), L('i7', 'zeytinyagi', 4, 'yemek-kasigi'), L('i8', 'kekik', 1, 'cay-kasigi'),
      L('i9', 'tuz', 0.5, 'cay-kasigi'),
    ],
    steps: [
      S('s1', ['i1', 'i2', 'i3'], 'dogra', { note: 'iri' }), S('s2', ['i4'], 'dilimle', { note: 'halka' }), S('s3', ['s1', 's2', 'i5', 'i9'], 'karistir'),
      S('s4', ['s3', 'i6', 'i7', 'i8'], 'uzerine-gezdir', { note: 'peyniri bütün halde üstüne koy, yağ ve kekik gezdir' }),
    ],
  }),
]

// Doğrulama: tablo yapısı, arşiv referansları ve yeni malzemeler
const catalog = { ingredients: new Set([...archive.map((i) => i.id), ...Object.keys(NEW)]), techniques: new Set(techniques.map((t) => t.id)) }
for (const r of recipes) {
  const used = new Set(r.ingredients.map((l) => l.ingredientId))
  const customs = Object.values(NEW).filter((i) => used.has(i.id))
  if (customs.length) r.customIngredients = customs
  const errs = validateRecipe(r, catalog)
  if (errs.length) throw new Error(`${r.id}: ${errs.join('; ')}`)
  const consumed = new Set(r.steps.flatMap((s) => s.inputs))
  const roots = [...r.ingredients.map((l) => l.id), ...r.steps.map((s) => s.id)].filter((id) => !consumed.has(id))
  if (roots.length !== 1) throw new Error(`${r.id}: tablo tek sonuçta birleşmiyor (${roots.join(', ')})`)
}
writeFileSync(new URL('klasik-tarifler.json', import.meta.url), JSON.stringify(recipes, null, 2) + '\n')
console.log(`${recipes.length} tarif, ${Object.keys(NEW).length} yeni malzeme`)
