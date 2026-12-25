// Daftar makanan umum per 100 g (siap makan, kecuali disebut lain) dan pengurai teks "100g nasi, 200g ayam".
// Angka adalah perkiraan rata-rata yang umum dipakai, disusun dari Tabel Komposisi Pangan Indonesia (TKPI)
// dan USDA FoodData Central. Nilai sebenarnya bisa berbeda karena resep, minyak, dan cara masak.
import { db, uid } from './store.js';

// [id, nama, alias (dipisah |), kkal, protein g, karbo g, lemak g, satuan opsional [nama, gram]]
const RAW = [
  // Makanan pokok
  ['f001', 'Nasi putih', 'nasi|nasi putih|rice', 130, 2.7, 28, 0.3, ['piring', 150]],
  ['f002', 'Nasi merah', 'nasi merah|beras merah', 110, 2.6, 23, 0.9, ['piring', 150]],
  ['f003', 'Nasi goreng', 'nasgor|nasi goreng', 170, 5.5, 22, 6.5, ['piring', 250]],
  ['f004', 'Nasi uduk', 'nasi uduk', 175, 3, 27, 6, ['piring', 150]],
  ['f005', 'Lontong / ketupat', 'lontong|ketupat', 140, 2.5, 31, 0.3],
  ['f006', 'Bubur nasi', 'bubur', 50, 1, 11, 0.1, ['mangkuk', 250]],
  ['f007', 'Roti tawar', 'roti|roti tawar|bread', 265, 9, 49, 3.2, ['lembar', 30]],
  ['f008', 'Roti gandum', 'roti gandum|whole wheat', 250, 12, 43, 3.5, ['lembar', 30]],
  ['f009', 'Mie telur rebus', 'mie|mi|mie rebus|noodle', 138, 4.5, 25, 2.1],
  ['f010', 'Mie instan goreng (dimasak)', 'mie instan|indomie|mie goreng', 200, 4, 26, 9, ['bungkus', 120]],
  ['f011', 'Kentang rebus', 'kentang|potato', 87, 1.9, 20, 0.1],
  ['f012', 'Ubi jalar rebus', 'ubi|ubi jalar|sweet potato', 86, 1.6, 20, 0.1],
  ['f013', 'Singkong rebus', 'singkong|cassava', 160, 1.4, 38, 0.3],
  ['f014', 'Jagung rebus', 'jagung|corn', 96, 3.4, 21, 1.5],
  ['f015', 'Oat (kering)', 'oat|oatmeal|havermut|havermout', 389, 17, 66, 7, ['sdm', 10]],
  ['f016', 'Pasta rebus', 'pasta|spaghetti|spageti', 158, 5.8, 31, 0.9],
  // Lauk hewani
  ['f020', 'Dada ayam tanpa kulit (masak)', 'ayam|dada ayam|chicken breast|ayam rebus|ayam panggang', 165, 31, 0, 3.6],
  ['f021', 'Ayam goreng dengan kulit', 'ayam goreng|fried chicken', 260, 27, 3, 15, ['potong', 100]],
  ['f022', 'Paha ayam (masak)', 'paha ayam|chicken thigh', 210, 26, 0, 11],
  ['f023', 'Telur ayam rebus', 'telur|telur rebus|egg', 155, 13, 1.1, 11, ['butir', 55]],
  ['f024', 'Telur dadar / ceplok', 'telur dadar|telur ceplok|telur goreng|omelet', 196, 13.6, 0.8, 15, ['butir', 60]],
  ['f025', 'Putih telur', 'putih telur|egg white', 52, 11, 0.7, 0.2, ['butir', 33]],
  ['f026', 'Daging sapi tanpa lemak (masak)', 'sapi|daging|daging sapi|beef', 250, 26, 0, 15],
  ['f027', 'Rendang daging', 'rendang', 195, 20, 5, 11],
  ['f028', 'Bakso sapi', 'bakso|pentol', 190, 11, 15, 10, ['butir', 20]],
  ['f029', 'Sate ayam (tanpa bumbu kacang)', 'sate|sate ayam|satay', 225, 23, 4, 13, ['tusuk', 25]],
  ['f030', 'Ikan nila / lele goreng', 'ikan goreng|lele|nila|lele goreng|nila goreng', 230, 20, 5, 14],
  ['f031', 'Ikan bakar / kukus', 'ikan|ikan bakar|ikan kukus|fish', 130, 24, 0, 3.5],
  ['f032', 'Tuna kaleng dalam air', 'tuna', 116, 26, 0, 1],
  ['f033', 'Salmon (masak)', 'salmon', 208, 20, 0, 13],
  ['f034', 'Udang rebus', 'udang|shrimp', 99, 24, 0.2, 0.3],
  ['f035', 'Sosis sapi', 'sosis|sausage', 300, 12, 3, 27, ['buah', 25]],
  // Lauk nabati
  ['f040', 'Tempe kukus / bacem', 'tempe|tempeh', 195, 19, 9, 11, ['potong', 25]],
  ['f041', 'Tempe goreng', 'tempe goreng|mendoan', 330, 20, 10, 24, ['potong', 25]],
  ['f042', 'Tahu kukus', 'tahu|tofu', 76, 8, 1.9, 4.8, ['potong', 40]],
  ['f043', 'Tahu goreng', 'tahu goreng', 270, 17, 10, 20, ['potong', 40]],
  ['f044', 'Kacang tanah sangrai', 'kacang|kacang tanah|peanut', 585, 24, 21, 50],
  ['f045', 'Selai kacang', 'selai kacang|peanut butter', 590, 25, 20, 50, ['sdm', 16]],
  ['f046', 'Kacang hijau rebus', 'kacang hijau|mung bean', 105, 7, 19, 0.4],
  ['f047', 'Edamame', 'edamame', 121, 12, 9, 5],
  // Susu dan suplemen (per 100 g atau 100 ml)
  ['f050', 'Susu sapi full cream', 'susu|milk', 61, 3.2, 4.8, 3.3, ['gelas', 250]],
  ['f051', 'Susu rendah lemak', 'susu low fat|susu rendah lemak|skim', 42, 3.4, 5, 1, ['gelas', 250]],
  ['f052', 'Susu kedelai', 'susu kedelai|soy milk', 45, 3.3, 3.5, 1.8, ['gelas', 250]],
  ['f053', 'Yogurt plain', 'yogurt|yoghurt', 61, 3.5, 4.7, 3.3],
  ['f054', 'Greek yogurt plain', 'greek yogurt', 97, 9, 3.9, 5],
  ['f055', 'Keju cheddar', 'keju|cheese', 400, 25, 1.3, 33, ['lembar', 20]],
  ['f056', 'Whey protein (bubuk)', 'whey|protein|whey protein', 400, 78, 8, 6, ['scoop', 30]],
  // Sayur
  ['f060', 'Bayam rebus', 'bayam|spinach', 23, 2.9, 3.6, 0.3],
  ['f061', 'Brokoli rebus', 'brokoli|broccoli', 35, 2.4, 7, 0.4],
  ['f062', 'Kangkung tumis', 'kangkung', 70, 3, 5, 4.5],
  ['f063', 'Wortel', 'wortel|carrot', 41, 0.9, 10, 0.2],
  ['f064', 'Sayur sop / sayur bening', 'sayur|sop|sayur sop|sayur bening', 30, 1.2, 5, 0.6, ['mangkuk', 200]],
  ['f065', 'Capcay', 'capcay|cap cay', 70, 3, 6, 4],
  ['f066', 'Gado-gado (dengan bumbu)', 'gado gado|gado-gado|pecel', 135, 6, 10, 8, ['porsi', 250]],
  ['f067', 'Timun', 'timun|mentimun|cucumber', 15, 0.7, 3.6, 0.1],
  ['f068', 'Tomat', 'tomat|tomato', 18, 0.9, 3.9, 0.2],
  ['f069', 'Selada', 'selada|lettuce', 15, 1.4, 2.9, 0.2],
  // Buah
  ['f070', 'Pisang', 'pisang|banana', 89, 1.1, 23, 0.3, ['buah', 100]],
  ['f071', 'Apel', 'apel|apple', 52, 0.3, 14, 0.2, ['buah', 180]],
  ['f072', 'Pepaya', 'pepaya|papaya', 43, 0.5, 11, 0.3],
  ['f073', 'Mangga', 'mangga|mango', 60, 0.8, 15, 0.4],
  ['f074', 'Jeruk', 'jeruk|orange', 47, 0.9, 12, 0.1, ['buah', 130]],
  ['f075', 'Semangka', 'semangka|watermelon', 30, 0.6, 8, 0.2],
  ['f076', 'Alpukat', 'alpukat|avocado', 160, 2, 9, 15],
  ['f077', 'Anggur', 'anggur|grape', 69, 0.7, 18, 0.2],
  ['f078', 'Nanas', 'nanas|pineapple', 50, 0.5, 13, 0.1],
  // Lainnya
  ['f080', 'Soto ayam (dengan kuah)', 'soto|soto ayam', 55, 4.5, 3, 2.8, ['mangkuk', 350]],
  ['f081', 'Mie ayam', 'mie ayam|mi ayam', 120, 6, 16, 3.5, ['mangkuk', 300]],
  ['f082', 'Martabak manis', 'martabak manis|terang bulan', 300, 6, 45, 11, ['potong', 70]],
  ['f083', 'Gorengan (bakwan / pisang goreng)', 'gorengan|bakwan|pisang goreng|bala bala', 280, 4, 30, 16, ['buah', 50]],
  ['f084', 'Kerupuk', 'kerupuk|krupuk', 500, 3, 70, 22],
  ['f085', 'Minyak goreng', 'minyak|oil', 884, 0, 0, 100, ['sdm', 13]],
  ['f086', 'Gula pasir', 'gula|sugar', 387, 0, 100, 0, ['sdt', 4]],
  ['f087', 'Madu', 'madu|honey', 304, 0.3, 82, 0, ['sdm', 21]],
  ['f088', 'Kecap manis', 'kecap|kecap manis', 230, 3, 55, 0, ['sdm', 18]],
  ['f089', 'Sambal', 'sambal', 90, 1.5, 9, 5, ['sdm', 15]],
  ['f090', 'Teh manis', 'teh manis|es teh', 35, 0, 9, 0, ['gelas', 250]],
  ['f091', 'Kopi susu gula aren', 'kopi susu|es kopi susu', 80, 1.6, 12, 2.8, ['gelas', 250]],
  ['f092', 'Kopi hitam tanpa gula', 'kopi|kopi hitam|coffee', 2, 0.3, 0, 0, ['gelas', 250]]
];

export const BUILTIN_FOODS = RAW.map(([id, name, al, kcal, p, c, f, unit]) => ({
  id, name, aliases: al.split('|'), kcal, p, c, f, unit: unit ? { name: unit[0], g: unit[1] } : null, builtin: true
}));
export const FOOD_SOURCE = 'Perkiraan rata-rata dari Tabel Komposisi Pangan Indonesia (TKPI) dan USDA FoodData Central. Angka bisa berbeda tergantung resep dan cara masak.';

export function allFoods() {
  const own = [...db.foods.values()].map(f => ({ ...f, aliases: [f.name.toLowerCase()] }));
  return [...own, ...BUILTIN_FOODS];
}
export const foodById = id => db.foods.get(id) || BUILTIN_FOODS.find(f => f.id === id) || null;

const norm = s => s.toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();

// Cari makanan paling cocok; kembalikan daftar urut skor.
export function searchFoods(q, limit = 8) {
  const n = norm(q);
  if (!n) return allFoods().slice(0, limit);
  const out = [];
  for (const f of allFoods()) {
    let best = 0;
    for (const a of [norm(f.name), ...f.aliases.map(norm)]) {
      if (a === n) best = Math.max(best, 100);
      else if (a.startsWith(n + ' ') || a.startsWith(n)) best = Math.max(best, 70 - (a.length - n.length) / 10);
      else if (n.startsWith(a + ' ') || n.endsWith(' ' + a)) best = Math.max(best, 55 + a.length / 10);
      else if ((' ' + a).includes(' ' + n)) best = Math.max(best, 40);
      else if (n.split(' ').every(w => (' ' + a).includes(' ' + w))) best = Math.max(best, 35);
    }
    if (!f.builtin && best) best += 5; // makanan buatan sendiri didahulukan
    if (best) out.push({ f, score: best });
  }
  return out.sort((a, b) => b.score - a.score).slice(0, limit).map(x => x.f);
}

const UNIT_G = { g: 1, gr: 1, gram: 1, grm: 1, ml: 1, kg: 1000 };
const GENERIC_UNIT = { sdm: 15, sdt: 5, gelas: 250, piring: 150, mangkuk: 250, porsi: 200, potong: 50, buah: 100, butir: 55, lembar: 30, scoop: 30, bungkus: 100, tusuk: 25 };

// Urai "100g nasi, 200 g ayam dan 2 butir telur" menjadi daftar item.
export function parseFoodText(text) {
  const parts0 = text.split(/\s*(?:,|;|\n|\+| dan | and | & )\s*/i).map(s => s.trim()).filter(Boolean);
  // "100g nasi 200g ayam" tanpa koma: pisah sebelum angka berikutnya bila bagian diawali angka
  const parts = parts0.flatMap(p => /^\d/.test(p) ? p.split(/\s+(?=\d)/) : [p]);
  const items = [];
  for (const raw of parts) {
    let m = raw.match(/^(\d+(?:[.,]\d+)?)\s*([a-zA-Z]+)?\s+(.+)$/) || raw.match(/^(\d+(?:[.,]\d+)?)([a-zA-Z]+)\s*(.+)$/);
    let qty, unit, name;
    if (m) { qty = parseFloat(m[1].replace(',', '.')); unit = (m[2] || '').toLowerCase(); name = m[3]; }
    else {
      m = raw.match(/^(.+?)\s+(\d+(?:[.,]\d+)?)\s*([a-zA-Z]+)?$/);
      if (m) { name = m[1]; qty = parseFloat(m[2].replace(',', '.')); unit = (m[3] || '').toLowerCase(); }
      else { name = raw; qty = null; unit = ''; }
    }
    // "100 nasi": angka kecil tanpa satuan berarti jumlah porsi/butir, angka besar berarti gram
    if (unit && !UNIT_G[unit] && !GENERIC_UNIT[unit]) { name = unit + ' ' + name; unit = ''; }
    const cands = searchFoods(name, 6);
    const f = cands[0] || null;
    let g = null;
    if (qty !== null) {
      if (UNIT_G[unit]) g = qty * UNIT_G[unit];
      else if (unit) g = qty * (f && f.unit && f.unit.name === unit ? f.unit.g : GENERIC_UNIT[unit]);
      else if (f && f.unit && qty <= 10) { g = qty * f.unit.g; unit = f.unit.name; }
      else g = qty;
    } else if (f) g = f.unit ? f.unit.g : 100;
    items.push({ text: raw, name: name.trim(), g: g ? Math.round(g) : null, food: f, cands });
  }
  return items;
}

export function nutrOf(food, g) {
  const k = (g || 0) / 100;
  const r = v => Math.round((v || 0) * k * 10) / 10;
  return { kcal: Math.round((food.kcal || 0) * k), p: r(food.p), c: r(food.c), f: r(food.f) };
}

export function makeEntry(date, meal, food, g) {
  const n = nutrOf(food, g);
  return { id: uid(), date, meal, foodId: food.id, name: food.name, g: Math.round(g), ...n, at: Date.now() };
}

export const MEALS = ['Makan 1', 'Makan 2', 'Makan 3', 'Camilan'];

// Nomor "Makan N" (0 kalau bukan pola itu).
export const mealNo = name => { const m = /^Makan (\d{1,2})$/.exec(String(name || '').trim()); return m ? Number(m[1]) : 0; };
// Urutan tampil: Makan 1, 2, 3, ... lalu Camilan, lalu nama sendiri (abjad).
export function sortMeals(names) {
  const rank = n => mealNo(n) ? [0, mealNo(n), ''] : n === 'Camilan' ? [1, 0, ''] : [2, 0, String(n).toLowerCase()];
  return [...new Set(names.filter(Boolean))].sort((a, b) => {
    const x = rank(a), y = rank(b);
    return x[0] - y[0] || x[1] - y[1] || (x[2] < y[2] ? -1 : x[2] > y[2] ? 1 : 0);
  });
}
// Makan berikutnya yang belum dipakai hari itu: Makan 1, 2, 3, 4, ...
export function nextMealName(used) {
  const set = new Set(used);
  for (let k = 1; k < 100; k++) if (!set.has('Makan ' + k)) return 'Makan ' + k;
  return 'Camilan';
}
// Nomor "Makan N" baru setelah yang terbesar (minimal Makan 4).
export function newMealName(names) {
  const max = Math.max(3, ...names.map(mealNo));
  return 'Makan ' + (max + 1);
}
// Rapikan nama makan yang diketik sendiri.
export function cleanMealName(s) {
  const t = String(s || '').replace(/\s+/g, ' ').trim().slice(0, 30);
  if (!t) return '';
  const n = mealNo(t.replace(/^makan/i, 'Makan'));
  return n ? 'Makan ' + n : t.charAt(0).toUpperCase() + t.slice(1);
}

// ---- Kalkulator kebutuhan kalori (rumus Mifflin-St Jeor) ----
export const ACTIVITY = [
  [1.2, 'Jarang bergerak', 'kerja duduk, sedikit atau tanpa olahraga'],
  [1.375, 'Ringan', 'olahraga 1–3 kali per minggu'],
  [1.465, 'Sedang', 'olahraga 4–5 kali per minggu'],
  [1.55, 'Aktif', 'olahraga setiap hari, atau berat 3–4 kali per minggu'],
  [1.725, 'Sangat aktif', 'olahraga berat 6–7 kali per minggu'],
  [1.9, 'Ekstra aktif', 'olahraga sangat berat setiap hari atau kerja fisik']
];
export function calorieNeeds({ age, sex, cm, kg, act }) {
  if (!(age >= 15 && age <= 90 && cm >= 120 && cm <= 230 && kg >= 30 && kg <= 300 && act)) return null;
  const bmr = 10 * kg + 6.25 * cm - 5 * age + (sex === 'p' ? 5 : -161);
  const tdee = bmr * act;
  const out = { bmr: Math.round(bmr), tdee: Math.round(tdee), options: [] };
  out.options.push({ key: 'tetap', label: 'Mempertahankan berat', kcal: Math.round(tdee / 10) * 10 });
  if (tdee - 250 >= bmr) out.options.push({ key: 'turun', label: 'Turun perlahan (sekitar 0,25 kg per minggu)', kcal: Math.round((tdee - 250) / 10) * 10 });
  out.options.push({ key: 'naik', label: 'Naik perlahan (sekitar 0,25 kg per minggu)', kcal: Math.round((tdee + 250) / 10) * 10 });
  return out;
}
