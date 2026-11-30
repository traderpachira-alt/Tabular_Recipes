// Temel Tarifler koleksiyonu: başka tariflerde malzeme olarak seçilebilen ara ürünler.
// Genel mutfak bilgisiyle yazıldı (standart oranlar); belirli bir kaynaktan alınmadı.
// Çıktı: scripts/seed/temel-tarifler.json  (node scripts/seed/temel-tarifler.mjs)
import { L, S, finish, newIngredient, recipe } from './lib.mjs'

const NEW = Object.fromEntries(
  [
    newIngredient({ id: 'taze-feslegen', name: 'Taze fesleğen', category: 'Baharat & Ot', defaultUnit: 'demet', unitWeights: { demet: 40 }, aliases: ['reyhan', 'basil'] }, 172232),
    newIngredient({ id: 'cam-fistigi', name: 'Çam fıstığı', category: 'Kuruyemiş & Tohum', defaultUnit: 'g', density: 0.57 }, 170591),
    newIngredient({ id: 'parmesan', name: 'Parmesan peyniri', category: 'Süt Ürünleri', defaultUnit: 'g' }, 170848),
    newIngredient({ id: 'yumurta-sarisi', name: 'Yumurta sarısı', category: 'Süt Ürünleri', defaultUnit: 'adet', unitWeights: { adet: 17 } }, 172184),
    newIngredient({ id: 'kereviz-sapi', name: 'Kereviz sapı', category: 'Sebze', defaultUnit: 'adet', unitWeights: { adet: 40 }, aliases: ['sap kereviz', 'celery'] }, 169988),
    newIngredient({ id: 'dana-incik', name: 'Dana incik (kemikli)', category: 'Et & Tavuk', defaultUnit: 'g', aliases: ['kemikli et'] }, 169441, 'Kemik ağırlığı hariç değerler'),
    newIngredient({ id: 'kombu', name: 'Kombu (kurutulmuş yosun)', category: 'Diğer', defaultUnit: 'g', aliases: ['kelp'] }, 168457, 'En yakın karşılık: çiğ kelp'),
    newIngredient(
      { id: 'katsuobushi', name: 'Katsuobushi (palamut talaşı)', category: 'Balık & Deniz Ürünleri', defaultUnit: 'g', aliases: ['bonito'] },
      { kcal: 330, protein: 75, carb: 0, fat: 3, sodium: 300, cholesterol: 180 },
      'USDA çiğ palamut (skipjack, 175156) değerlerinden kurutma (≈%15 nem) ile tahmin',
    ),
    newIngredient({ id: 'kisnis-tohumu', name: 'Kişniş tohumu', category: 'Baharat & Ot', defaultUnit: 'yemek-kasigi', density: 0.33 }, 170922),
    newIngredient({ id: 'karanfil', name: 'Karanfil', category: 'Baharat & Ot', defaultUnit: 'cay-kasigi', density: 0.45 }, 171321),
    newIngredient({ id: 'muskat', name: 'Muskat (hindistan cevizi)', category: 'Baharat & Ot', defaultUnit: 'tutam', density: 0.47 }, 171326),
    newIngredient({ id: 'kakule', name: 'Kakule', category: 'Baharat & Ot', defaultUnit: 'cay-kasigi', density: 0.4 }, 170919),
  ].map((i) => [i.id, i]),
)

const T = (o) => recipe({ category: 'Temel Tarif', collection: 'temel-tarifler', ...o })

const recipes = [
  T({
    id: 'besamel-sos', title: 'Beşamel Sos', cuisine: 'fransiz', tags: ['sos', 'temel'], prepMin: 2, cookMin: 15,
    yield: { amount: 1, unit: 'l' }, cookedWeightG: 1050,
    description: 'Tereyağı ve undan meyane, üzerine süt: lazanya, musakka, fırın yemekleri için beyaz sos.',
    ingredients: [
      L('i1', 'tereyagi', 50, 'g'), L('i2', 'bugday-unu', 50, 'g'), L('i3', 'sut', 1, 'l', { note: 'ılık' }),
      L('i4', 'tuz', 1, 'cay-kasigi'), L('i5', 'karabiber', 1, 'tutam', { note: 'beyaz biber olabilir' }), L('i6', 'muskat', 1, 'tutam'),
    ],
    steps: [
      S('s1', ['i1'], 'erit', { heat: 'kisik' }), S('s2', ['s1', 'i2'], 'kavur', { heat: 'kisik', durationMin: 2, note: 'renk almadan, meyane' }),
      S('s3', ['s2', 'i3'], '=Sütü azar azar ekleyerek çırp', { kind: 'pisirme', note: 'topaklanmadan' }),
      S('s4', ['s3', 'i4', 'i5', 'i6'], 'kisik-ateste-pisir', { durationMin: 10, note: 'kaşığın arkasını kaplayana kadar' }),
    ],
  }),
  T({
    id: 'domates-sosu', title: 'Domates Sosu', cuisine: 'italyan', tags: ['sos', 'temel', 'vegan'], prepMin: 15, cookMin: 40,
    yield: { amount: 1, unit: 'l' }, cookedWeightG: 1000,
    description: 'Zeytinyağında sarımsak ve soğanla ağır ağır koyulaşan sade domates sosu; makarna ve pizza için.',
    ingredients: [
      L('i1', 'domates', 1.5, 'kg', { note: 'olgun' }), L('i2', 'zeytinyagi', 4, 'yemek-kasigi'), L('i3', 'sogan', 1, 'adet'), L('i4', 'sarimsak', 3, 'dis'),
      L('i5', 'tuz', 1, 'tatli-kasigi'), L('i6', 'toz-seker', 1, 'cay-kasigi', { note: 'ekşiliği dengeler' }), L('i7', 'taze-feslegen', 0.25, 'demet'),
    ],
    steps: [
      S('s1', ['i1'], 'rendele', { note: 'kabukları ayır' }), S('s2', ['i3', 'i4'], 'ince-dogra'),
      S('s3', ['i2', 's2'], 'sotele', { heat: 'orta', durationMin: 5 }), S('s4', ['s3', 's1', 'i5', 'i6'], 'kisik-ateste-pisir', { durationMin: 35, note: 'koyulaşana kadar' }),
      S('s5', ['s4', 'i7'], 'ekle-ve-karistir', { note: 'yaprakları elle kopar' }),
    ],
  }),
  T({
    id: 'bolonez-sos', title: 'Bolonez Sos (Ragù)', cuisine: 'italyan', tags: ['sos', 'temel', 'et'], prepMin: 20, cookMin: 120,
    yield: { amount: 1300, unit: 'g' }, cookedWeightG: 1300,
    description: 'Kıymanın sebzeler, domates ve sütle iki saat kısık ateşte piştiği klasik ragù; lazanya ve makarna için.',
    ingredients: [
      L('i1', 'zeytinyagi', 3, 'yemek-kasigi'), L('i2', 'sogan', 1, 'adet'), L('i3', 'havuc', 1, 'adet'), L('i4', 'kereviz-sapi', 1, 'adet'),
      L('i5', 'dana-kiyma', 500, 'g'), L('i6', 'domates-salcasi', 2, 'yemek-kasigi'), L('i7', 'domates', 800, 'g'), L('i8', 'sut', 1, 'su-bardagi'),
      L('i9', 'et-suyu', 1, 'su-bardagi'), L('i10', 'tuz', 1, 'tatli-kasigi'), L('i11', 'karabiber', 0.5, 'cay-kasigi'),
    ],
    steps: [
      S('s1', ['i2', 'i3', 'i4'], 'ince-dogra', { note: 'soffritto' }), S('s2', ['i1', 's1'], 'sotele', { heat: 'orta', durationMin: 8 }),
      S('s3', ['s2', 'i5'], 'kavur', { heat: 'yuksek', durationMin: 8, note: 'suyunu çekip kızarana kadar' }), S('s4', ['i7'], 'rendele'),
      S('s5', ['s3', 'i6', 's4', 'i8', 'i9', 'i10', 'i11'], 'kisik-ateste-pisir', { durationMin: 120, note: 'kapak aralık, ara ara karıştır' }),
    ],
  }),
  T({
    id: 'pesto-sos', title: 'Pesto (Cenova Usulü)', cuisine: 'italyan', tags: ['sos', 'temel', 'vejetaryen'], prepMin: 10, cookMin: 0,
    yield: { amount: 240, unit: 'g' }, cookedWeightG: 240,
    description: 'Fesleğen, çam fıstığı, parmesan, sarımsak ve zeytinyağı; makarna, sandviç ve çorbalar için.',
    ingredients: [
      L('i1', 'taze-feslegen', 1.25, 'demet', { note: 'yalnız yaprakları' }), L('i2', 'cam-fistigi', 30, 'g'), L('i3', 'sarimsak', 1, 'dis'),
      L('i4', 'parmesan', 50, 'g'), L('i5', 'zeytinyagi', 120, 'ml'), L('i6', 'tuz', 1, 'tutam'),
    ],
    steps: [
      S('s1', ['i2'], 'kavur', { heat: 'kisik', durationMin: 3, note: 'yağsız tavada, hafif renk alana kadar' }), S('s2', ['i4'], 'rendele'),
      S('s3', ['i1', 's1', 'i3', 's2', 'i6'], 'rondodan-gecir', { note: 'kısa aralıklarla' }), S('s4', ['s3', 'i5'], '=Zeytinyağını ince akıtarak karıştır'),
    ],
  }),
  T({
    id: 'tavuk-suyu', title: 'Tavuk Suyu', cuisine: 'dunya', tags: ['et suyu', 'temel'], prepMin: 10, cookMin: 120,
    yield: { amount: 2, unit: 'l' }, cookedWeightG: 2000,
    description: 'Kemikli tavuk ve sebzelerle kısık ateşte demlenen berrak et suyu; çorba, pilav ve soslar için.',
    ingredients: [
      L('i1', 'tavuk-but', 1, 'kg', { note: 'kemikli', eatenPct: 20 }), L('i2', 'su', 3, 'l', { note: 'soğuk' }), L('i3', 'sogan', 1, 'adet', { eatenPct: 10 }),
      L('i4', 'havuc', 1, 'adet', { eatenPct: 10 }), L('i5', 'kereviz-sapi', 1, 'adet', { eatenPct: 10 }), L('i6', 'defne-yapragi', 2, 'adet'),
      L('i7', 'karabiber', 1, 'tutam', { note: 'tane' }), L('i8', 'tuz', 1, 'tatli-kasigi'),
    ],
    steps: [
      S('s1', ['i1', 'i2'], 'kaynat', { note: 'köpüğünü al' }), S('s2', ['i3', 'i4', 'i5'], 'dogra', { note: 'iri' }),
      S('s3', ['s1', 's2', 'i6', 'i7', 'i8'], 'kisik-ateste-pisir', { durationMin: 120, note: 'kaynamadan, hafif fokurdayarak' }),
      S('s4', ['s3'], 'suz', { note: 'ince süzgeçten', then: [{ techniqueId: 'sogut' }] }),
    ],
  }),
  T({
    id: 'sebze-suyu', title: 'Sebze Suyu', cuisine: 'dunya', tags: ['et suyu', 'temel', 'vegan'], prepMin: 10, cookMin: 45,
    yield: { amount: 2, unit: 'l' }, cookedWeightG: 2000,
    description: 'Soğan, havuç, kereviz ve otlarla hafif sebze suyu; vejetaryen çorba ve risotto için.',
    ingredients: [
      L('i1', 'sogan', 2, 'adet', { eatenPct: 30 }), L('i2', 'havuc', 2, 'adet', { eatenPct: 30 }), L('i3', 'kereviz-sapi', 2, 'adet', { eatenPct: 30 }),
      L('i4', 'mantar', 100, 'g', { eatenPct: 30 }), L('i5', 'zeytinyagi', 1, 'yemek-kasigi'), L('i6', 'su', 2.5, 'l'), L('i7', 'maydanoz', 0.5, 'demet', { note: 'sapları da olur', eatenPct: 30 }),
      L('i8', 'defne-yapragi', 2, 'adet'), L('i9', 'tuz', 1, 'tatli-kasigi'),
    ],
    steps: [
      S('s1', ['i1', 'i2', 'i3', 'i4'], 'dogra', { note: 'iri' }), S('s2', ['i5', 's1'], 'sotele', { heat: 'orta', durationMin: 5 }),
      S('s3', ['s2', 'i6', 'i7', 'i8', 'i9'], 'kisik-ateste-pisir', { durationMin: 40 }), S('s4', ['s3'], 'suz', { then: [{ techniqueId: 'sogut' }] }),
    ],
  }),
  T({
    id: 'kemik-suyu', title: 'Kemik Suyu (Dana)', cuisine: 'dunya', tags: ['et suyu', 'temel'], prepMin: 15, cookMin: 240,
    yield: { amount: 2.5, unit: 'l' }, cookedWeightG: 2500,
    description: 'Fırında kızartılan kemikli incik ve sebzelerle uzun süre demlenen koyu et suyu; çorbalar ve soslar için.',
    ingredients: [
      L('i1', 'dana-incik', 1.5, 'kg', { eatenPct: 25 }), L('i2', 'sogan', 1, 'adet', { eatenPct: 10 }), L('i3', 'havuc', 2, 'adet', { eatenPct: 10 }),
      L('i4', 'kereviz-sapi', 1, 'adet', { eatenPct: 10 }), L('i5', 'domates-salcasi', 1, 'yemek-kasigi'), L('i6', 'su', 4, 'l', { note: 'soğuk' }),
      L('i7', 'defne-yapragi', 2, 'adet'), L('i8', 'tuz', 1, 'tatli-kasigi'),
    ],
    steps: [
      S('s1', ['i2', 'i3', 'i4'], 'dogra', { note: 'iri' }), S('s2', ['i1', 's1', 'i5'], 'firinda-pisir', { tempC: 220, durationMin: 40, note: 'kemikler kızarana kadar' }),
      S('s3', ['s2', 'i6', 'i7', 'i8'], 'kisik-ateste-pisir', { durationMin: 200, note: 'köpüğünü alarak' }),
      S('s4', ['s3'], 'suz', { then: [{ techniqueId: 'sogut' }, { techniqueId: 'buzdolabinda-beklet', note: 'üstte donan yağı al' }] }),
    ],
  }),
  T({
    id: 'dashi', title: 'Dashi', cuisine: 'japon', tags: ['et suyu', 'temel'], prepMin: 30, cookMin: 15,
    yield: { amount: 1, unit: 'l' }, cookedWeightG: 950,
    description: 'Kombu ve palamut talaşıyla Japon mutfağının temel suyu; miso çorbası, ramen ve soslar için.',
    ingredients: [L('i1', 'su', 1.1, 'l'), L('i2', 'kombu', 10, 'g', { eatenPct: 20 }), L('i3', 'katsuobushi', 15, 'g', { eatenPct: 20 })],
    steps: [
      S('s1', ['i1', 'i2'], 'islat', { durationMin: 30 }),
      S('s2', ['s1'], 'kisik-ateste-pisir', { durationMin: 10, note: 'kaynamadan hemen önce kombuyu çıkar' }),
      S('s3', ['s2', 'i3'], 'demle', { durationMin: 5, note: 'ocaktan al, talaş dibe çökene kadar' }), S('s4', ['s3'], 'suz', { note: 'sıkmadan' }),
    ],
  }),
  T({
    id: 'mayonez-ev', title: 'Mayonez', cuisine: 'fransiz', tags: ['sos', 'temel', 'soğuk'], prepMin: 10, cookMin: 0,
    yield: { amount: 240, unit: 'ml' }, cookedWeightG: 220,
    description: 'Yumurta sarısına yağı damla damla ekleyerek yapılan ev mayonezi.',
    ingredients: [
      L('i1', 'yumurta-sarisi', 1, 'adet', { note: 'oda sıcaklığında' }), L('i2', 'hardal', 1, 'cay-kasigi'), L('i3', 'limon-suyu', 1, 'yemek-kasigi'),
      L('i4', 'aycicek-yagi', 200, 'ml'), L('i5', 'tuz', 1, 'tutam'),
    ],
    steps: [
      S('s1', ['i1', 'i2', 'i5'], 'cirp'), S('s2', ['s1', 'i4'], '=Yağı damla damla ekleyerek çırp', { note: 'koyulaşınca ince akıt' }),
      S('s3', ['s2', 'i3'], 'ekle-ve-karistir', { then: [{ techniqueId: 'buzdolabinda-beklet', note: '2–3 gün içinde tüket' }] }),
    ],
  }),
  T({
    id: 'vinegret', title: 'Vinegret', cuisine: 'fransiz', tags: ['sos', 'temel', 'vegan', 'salata'], prepMin: 5, cookMin: 0,
    yield: { amount: 125, unit: 'ml' }, cookedWeightG: 117,
    description: 'Üç ölçü yağa bir ölçü sirke, hardalla bağlanan klasik salata sosu.',
    ingredients: [L('i1', 'zeytinyagi', 6, 'yemek-kasigi'), L('i2', 'sirke', 2, 'yemek-kasigi'), L('i3', 'hardal', 1, 'cay-kasigi'), L('i4', 'tuz', 0.5, 'cay-kasigi'), L('i5', 'karabiber', 1, 'tutam')],
    steps: [S('s1', ['i2', 'i3', 'i4', 'i5'], 'karistir'), S('s2', ['s1', 'i1'], 'cirp', { note: 'yağı yavaşça ekleyerek' })],
  }),
  T({
    id: 'hollandez-sos', title: 'Hollandez Sos', cuisine: 'fransiz', tags: ['sos', 'temel'], prepMin: 5, cookMin: 10,
    yield: { amount: 200, unit: 'ml' }, cookedWeightG: 210,
    description: 'Benmari üzerinde yumurta sarısı ve eritilmiş tereyağıyla; Benedict yumurta, kuşkonmaz ve balık için.',
    ingredients: [
      L('i1', 'tereyagi', 150, 'g'), L('i2', 'yumurta-sarisi', 3, 'adet'), L('i3', 'su', 1, 'yemek-kasigi'), L('i4', 'limon-suyu', 1, 'yemek-kasigi'),
      L('i5', 'tuz', 1, 'tutam'),
    ],
    steps: [
      S('s1', ['i1'], 'erit', { heat: 'kisik', note: 'sıcak tut' }), S('s2', ['i2', 'i3'], 'cirp', { note: 'benmari üzerinde, koyulaşıp açılana kadar' }),
      S('s3', ['s2', 's1'], '=Tereyağını ince akıtarak çırp', { kind: 'pisirme', heat: 'kisik', note: 'benmari, kesilmemesi için' }),
      S('s4', ['s3', 'i4', 'i5'], 'ekle-ve-karistir', { note: 'hemen kullan' }),
    ],
  }),
  T({
    id: 'sarimsakli-yogurt', title: 'Sarımsaklı Yoğurt', cuisine: 'turk', tags: ['sos', 'temel', 'vejetaryen'], prepMin: 5, cookMin: 0,
    yield: { amount: 510, unit: 'g' }, cookedWeightG: 510,
    description: 'Mantı, çılbır, kızartma ve meze için ezilmiş sarımsaklı yoğurt.',
    ingredients: [L('i1', 'yogurt', 500, 'g', { note: 'süzme olursa daha koyu' }), L('i2', 'sarimsak', 2, 'dis'), L('i3', 'tuz', 0.5, 'cay-kasigi')],
    steps: [S('s1', ['i2', 'i3'], 'ez', { note: 'tuzla birlikte' }), S('s2', ['i1', 's1'], 'cirp', { note: 'pürüzsüz olana kadar' })],
  }),
  T({
    id: 'pizza-hamuru', title: 'Pizza Hamuru', cuisine: 'italyan', tags: ['hamur', 'temel', 'vegan'], prepMin: 20, cookMin: 0,
    yield: { amount: 2, unit: 'adet' }, cookedWeightG: 870,
    description: 'İnce tabanlı iki adet 30 cm pizza için mayalı hamur.',
    ingredients: [
      L('i1', 'bugday-unu', 500, 'g'), L('i2', 'kuru-maya', 7, 'g'), L('i3', 'toz-seker', 1, 'cay-kasigi'), L('i4', 'su', 325, 'ml', { note: 'ılık' }),
      L('i5', 'tuz', 10, 'g'), L('i6', 'zeytinyagi', 2, 'yemek-kasigi'),
    ],
    steps: [
      S('s1', ['i2', 'i3', 'i4'], 'karistir', { then: [{ techniqueId: 'dinlendir', durationMin: 10, note: 'köpürene kadar' }] }),
      S('s2', ['i1', 'i5', 's1', 'i6'], 'yogur', { durationMin: 10, note: 'pürüzsüz ve elastik olana kadar' }),
      S('s3', ['s2'], 'mayalandir', { durationMin: 90, note: 'iki katına çıkana kadar' }),
      S('s4', ['s3'], '=İkiye böl, top yap', { then: [{ techniqueId: 'dinlendir', durationMin: 20 }] }),
    ],
  }),
  T({
    id: 'tart-hamuru', title: 'Tart Hamuru (Brisé)', cuisine: 'fransiz', tags: ['hamur', 'temel'], prepMin: 15, cookMin: 0,
    yield: { amount: 1, unit: 'adet' }, cookedWeightG: 438,
    description: 'Tuzlu tartlar (kiş) ve turtalar için 26 cm kalıba bir adet gevrek hamur.',
    ingredients: [
      L('i1', 'bugday-unu', 250, 'g'), L('i2', 'tereyagi', 125, 'g', { note: 'soğuk, küp' }), L('i3', 'tuz', 0.5, 'cay-kasigi'), L('i4', 'su', 60, 'ml', { note: 'buz gibi' }),
    ],
    steps: [
      S('s1', ['i1', 'i3', 'i2'], '=Parmak uçlarıyla kum gibi ovala'),
      S('s2', ['s1', 'i4'], 'yogur', { note: 'toparlanana kadar, fazla yoğurmadan' }),
      S('s3', ['s2'], 'buzdolabinda-beklet', { durationMin: 30, note: 'streç filme sarılı' }),
    ],
  }),
  T({
    id: 'garam-masala', title: 'Garam Masala', cuisine: 'hint', tags: ['baharat', 'temel', 'vegan'], prepMin: 5, cookMin: 5,
    yield: { amount: 6, unit: 'yemek-kasigi' }, cookedWeightG: 38,
    description: 'Kavrulup öğütülen bütün baharatlarla Hint mutfağının sıcak baharat karışımı.',
    ingredients: [
      L('i1', 'kisnis-tohumu', 2, 'yemek-kasigi'), L('i2', 'kimyon', 2, 'yemek-kasigi', { note: 'tane' }), L('i3', 'karabiber', 1, 'yemek-kasigi', { note: 'tane' }),
      L('i4', 'kakule', 1, 'yemek-kasigi', { note: 'tohumları' }), L('i5', 'karanfil', 1, 'cay-kasigi', { note: 'bütün' }), L('i6', 'tarcin', 1, 'tatli-kasigi', { note: 'çubuk tarçının kırığı' }),
    ],
    steps: [
      S('s1', ['i1', 'i2', 'i3', 'i4', 'i5', 'i6'], 'kavur', { heat: 'orta', durationMin: 3, note: 'yağsız tavada, kokusu çıkana kadar' }),
      S('s2', ['s1'], 'sogut'), S('s3', ['s2'], 'blenderdan-gecir', { note: 'baharat değirmeninde ince toz' }),
    ],
  }),
]

finish('temel-tarifler.json', recipes, NEW)
