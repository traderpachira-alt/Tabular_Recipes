// Türk mutfağı partisi: Dünya Ana Yemekleri setinin eksik üç Türk yemeği.
// (Çorbalar: Mercimek galeride; Ezogelin ve Yayla klasik-tarifler partisinde.)
// Genel mutfak bilgisiyle yazıldı; belirli bir kaynaktan alınmadı.
import { readFileSync } from 'node:fs'
import { baseIngredientIds } from '../../shared/schema.js'
import { L, S, finish, recipe } from './lib.mjs'

const bases = baseIngredientIds(JSON.parse(readFileSync(new URL('temel-tarifler.json', import.meta.url))))
const M = (o) => recipe({ category: 'Ana Yemek', cuisine: 'turk', collection: 'dunya-ana-yemekleri', ...o })

const recipes = [
  M({
    id: 'kayseri-mantisi', title: 'Mantı', region: 'ic-anadolu', tags: ['klasik', 'hamur', 'misafir'], prepMin: 90, cookMin: 15,
    description: 'Kıymalı küçük bohçalar; sarımsaklı yoğurt ve salçalı tereyağıyla.',
    ingredients: [
      L('i1', 'bugday-unu', 3, 'su-bardagi'), L('i2', 'yumurta', 1, 'adet'), L('i3', 'su', 0.75, 'su-bardagi'), L('i4', 'tuz', 1, 'cay-kasigi'),
      L('i5', 'dana-kiyma', 250, 'g'), L('i6', 'sogan', 1, 'adet'), L('i7', 'karabiber', 0.5, 'cay-kasigi'), L('i8', 'tuz', 0.5, 'cay-kasigi'),
      L('i9', 'su', 3, 'l', { note: 'haşlama suyu' }), L('i10', 'tarif--sarimsakli-yogurt', 400, 'g'),
      L('i11', 'tereyagi', 3, 'yemek-kasigi'), L('i12', 'domates-salcasi', 1, 'tatli-kasigi'), L('i13', 'pul-biber', 1, 'tatli-kasigi'), L('i14', 'kuru-nane', 1, 'cay-kasigi'),
    ],
    steps: [
      S('s1', ['i1', 'i2', 'i3', 'i4'], 'yogur', { note: 'sert bir hamur', then: [{ techniqueId: 'dinlendir', durationMin: 30 }] }),
      S('s2', ['i6'], 'rendele', { note: 'suyunu sık' }), S('s3', ['i5', 's2', 'i7', 'i8'], 'yogur', { note: 'iç harç' }),
      S('s4', ['s1'], '=İnce aç, 2 cm kareler kes', { note: 'merdane ile' }),
      S('s5', ['s4', 's3'], 'doldur', { note: 'her kareye nohut kadar iç koy, dört ucunu birleştir' }),
      S('s6', ['s5', 'i9'], 'hasla', { durationMin: 10, note: 'tuzlu suda, yüzeye çıkana kadar', then: [{ techniqueId: 'suz' }] }),
      S('s7', ['i11', 'i12', 'i13', 'i14'], 'erit', { heat: 'kisik', durationMin: 2, note: 'salçalı sos' }),
      S('s8', ['s6', 'i10', 's7'], 'uzerine-gezdir', { note: 'tabağa mantı, üstüne yoğurt, en üste sos' }),
    ],
  }),
  M({
    id: 'hunkar-begendi', title: 'Hünkâr Beğendi', region: 'marmara', tags: ['klasik', 'saray mutfağı', 'misafir'], prepMin: 30, cookMin: 90,
    description: 'Domatesli kuzu yahnisi, közlenmiş patlıcanlı peynirli beğendinin üzerinde.',
    ingredients: [
      L('i1', 'kuzu-eti', 600, 'g', { note: 'kuşbaşı' }), L('i2', 'tereyagi', 2, 'yemek-kasigi'), L('i3', 'sogan', 2, 'adet'), L('i4', 'sarimsak', 2, 'dis'),
      L('i5', 'domates', 2, 'adet'), L('i6', 'domates-salcasi', 1, 'yemek-kasigi'), L('i7', 'sivri-biber', 2, 'adet'), L('i8', 'sicak-su', 2, 'su-bardagi'),
      L('i9', 'tuz', 1, 'tatli-kasigi'), L('i10', 'karabiber', 0.5, 'cay-kasigi'),
      L('i11', 'patlican', 4, 'adet'), L('i12', 'limon-suyu', 1, 'yemek-kasigi'), L('i13', 'tarif--besamel-sos', 400, 'ml'), L('i14', 'kasar-peyniri', 80, 'g'),
    ],
    steps: [
      S('s1', ['i1', 'i2'], 'kavur', { heat: 'yuksek', durationMin: 10, note: 'suyunu salıp çekene kadar' }), S('s2', ['i3', 'i4'], 'ince-dogra'),
      S('s3', ['s1', 's2'], 'sotele', { heat: 'orta', durationMin: 5 }), S('s4', ['i5', 'i7'], 'kup-dogra'),
      S('s5', ['s3', 'i6', 's4', 'i8', 'i9', 'i10'], 'kisik-ateste-pisir', { durationMin: 75, note: 'et yumuşayana kadar' }),
      S('s6', ['i11'], 'kozle', { durationMin: 20, note: 'ocak ateşinde, kabukları kararana kadar' }),
      S('s7', ['s6', 'i12'], '=Kabuğunu soy, limonlu suda beklet, ince kıy', { then: [{ techniqueId: 'ez' }] }),
      S('s8', ['i14'], 'rendele'), S('s9', ['s7', 'i13', 's8'], 'kisik-ateste-pisir', { durationMin: 5, note: 'beğendi: peynir eriyene kadar karıştır' }),
      S('s10', ['s9', 's5'], 'uzerine-gezdir', { note: 'tabağa beğendi, ortasına yahni' }),
    ],
  }),
  M({
    id: 'izmir-kofte', title: 'İzmir Köfte', region: 'ege', tags: ['klasik', 'fırın', 'köfte'], prepMin: 30, cookMin: 45,
    description: 'Kızartılmış köfte, patates ve biberler domates soslu fırında.',
    ingredients: [
      L('i1', 'dana-kiyma', 500, 'g'), L('i2', 'galeta-unu', 0.5, 'su-bardagi'), L('i3', 'yumurta', 1, 'adet'), L('i4', 'sogan', 1, 'adet'), L('i5', 'sarimsak', 2, 'dis'),
      L('i6', 'maydanoz', 0.25, 'demet'), L('i7', 'kimyon', 1, 'cay-kasigi'), L('i8', 'tuz', 1, 'tatli-kasigi'), L('i9', 'karabiber', 0.5, 'cay-kasigi'),
      L('i10', 'patates', 4, 'adet'), L('i11', 'aycicek-yagi', 1.5, 'su-bardagi', { note: 'kızartmalık', eatenPct: 15 }), L('i12', 'sivri-biber', 4, 'adet'),
      L('i13', 'domates', 2, 'adet'), L('i14', 'domates-salcasi', 1, 'yemek-kasigi'), L('i15', 'sicak-su', 1.5, 'su-bardagi'),
    ],
    steps: [
      S('s1', ['i4'], 'rendele'), S('s2', ['i5', 'i6'], 'ince-dogra'),
      S('s3', ['i1', 'i2', 'i3', 's1', 's2', 'i7', 'i8', 'i9'], 'yogur', { durationMin: 5, then: [{ techniqueId: 'sekil-ver', note: 'parmak köfte' }] }),
      S('s4', ['i10'], 'soy', { then: [{ techniqueId: 'dogra', note: 'kalın elma dilim' }] }),
      S('s5', ['s3', 's4', 'i11'], 'derin-yagda-kizart', { tempC: 170, durationMin: 10, note: 'köfte ve patatesi ayrı ayrı, hafif renk alana kadar' }),
      S('s6', ['i13'], 'dilimle', { note: 'halka' }), S('s7', ['i14', 'i15'], 'karistir', { note: 'salçalı su' }),
      S('s8', ['s5', 'i12', 's6', 's7'], 'firinda-pisir', { tempC: 190, durationMin: 30, note: 'tepsiye sırayla diz, salçalı suyu gezdir' }),
    ],
  }),
]

finish('mutfak-turk.json', recipes, {}, bases)
