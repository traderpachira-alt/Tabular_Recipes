"""
Uygulamadaki "USDA'da ara ve doldur" için arama dosyası üretir (USDA FoodData Central, CC0).
Her kayıt: [fdcId, açıklama, kcal, protein, karb, yağ, lif, şeker, doymuş yağ, sodyum, kolesterol, [[porsiyon, gram], ...]]

Kullanım:
  python3 -I scripts/nutrition/build-search-index.py <SR_Legacy.json> <Foundation.json> public/data/usda-index.json
"""
import json, sys

IDS = {1008: 'kcal', 2048: 'kcal_atw', 1003: 'protein', 1005: 'carb', 1004: 'fat', 1079: 'fiber',
       2000: 'sugar', 1063: 'sugar_alt', 1258: 'satFat', 1093: 'sodium', 1253: 'cholesterol'}
ORDER = ['kcal', 'protein', 'carb', 'fat', 'fiber', 'sugar', 'satFat', 'sodium', 'cholesterol']
# Tarif ölçülerine çevrilebilecek porsiyonlar (hacim ve adet benzeri)
KEEP = ('cup', 'tbsp', 'tsp', 'fl oz', 'medium', 'large', 'small', 'slice', 'clove', 'piece', 'whole', 'each', 'item', 'sheet', 'leaf', 'stalk', 'fruit')

def r(v, k):
    if v is None: return None
    return round(max(0, v), 0 if k in ('kcal', 'sodium', 'cholesterol') else 2)

rows = []
for path, key in [(sys.argv[1], 'SRLegacyFoods'), (sys.argv[2], 'FoundationFoods')]:
    for f in json.load(open(path))[key]:
        n = {}
        for x in f.get('foodNutrients', []):
            name = IDS.get((x.get('nutrient') or {}).get('id'))
            if name and x.get('amount') is not None: n.setdefault(name, x['amount'])
        n['kcal'] = n.get('kcal', n.get('kcal_atw'))
        n['sugar'] = n.get('sugar', n.get('sugar_alt'))
        if n.get('kcal') is None: continue
        portions = []
        for p in f.get('foodPortions', []):
            unit = (p.get('measureUnit') or {}).get('name')
            label = ' '.join(str(s) for s in [p.get('amount') or '', unit if unit not in (None, 'undetermined') else '', p.get('modifier') or '', p.get('portionDescription') or ''] if s).strip()
            if p.get('gramWeight') and any(w in label.lower() for w in KEEP):
                portions.append([label[:40], round(p['gramWeight'], 1)])
        rows.append([f['fdcId'], f['description']] + [r(n.get(k), k) for k in ORDER] + [portions[:4]])
rows.sort(key=lambda x: (len(x[1]), x[1]))
json.dump({'source': 'USDA FoodData Central (SR Legacy 2018-04, Foundation 2026-10-29), CC0 1.0', 'fields': ['fdcId', 'description'] + ORDER + ['portions'], 'foods': rows},
          open(sys.argv[3], 'w'), ensure_ascii=False, separators=(',', ':'))
print(len(rows), 'kayıt')
