// Ekspor dan impor CSV. Angka memakai titik desimal supaya mudah dibaca spreadsheet dan aplikasi lain.
import { db, uid, saveMany, setSetting, localDate, setsOf } from './store.js';
import { MUSCLES } from './data.js';

const cell = v => {
  if (v === null || v === undefined) return '';
  const s = String(v);
  return /[",;\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
};
export function toCsv(header, rows) {
  return [header, ...rows].map(r => r.map(cell).join(',')).join('\r\n') + '\r\n';
}

export function parseCsv(text) {
  text = text.replace(/^\uFEFF/, '');
  const firstLine = text.split(/\r?\n/)[0] || '';
  const delim = (firstLine.split(';').length > firstLine.split(',').length) ? ';' : ',';
  const rows = [];
  let row = [], field = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"') { if (text[i + 1] === '"') { field += '"'; i++; } else q = false; }
      else field += c;
    } else if (c === '"') q = true;
    else if (c === delim) { row.push(field); field = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(field); field = '';
      if (row.some(x => x !== '')) rows.push(row);
      row = [];
    } else field += c;
  }
  row.push(field);
  if (row.some(x => x !== '')) rows.push(row);
  if (!rows.length) return { header: [], rows: [] };
  const header = rows[0].map(h => h.trim().toLowerCase());
  const objs = rows.slice(1).map(r => Object.fromEntries(header.map((h, i) => [h, (r[i] ?? '').trim()])));
  return { header, rows: objs };
}

const pad = n => String(n).padStart(2, '0');
export function fmtDateTime(ts) {
  const d = new Date(ts);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
function parseDateTime(s) {
  if (!s) return NaN;
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2})(?::(\d{2}))?)?/);
  if (!m) return NaN;
  return new Date(+m[1], +m[2] - 1, +m[3], +(m[4] || 12), +(m[5] || 0), +(m[6] || 0)).getTime();
}
const num = s => { if (s === '' || s === undefined) return null; const n = Number(String(s).replace(',', '.')); return isNaN(n) ? null : n; };
const exName = id => db.exercises.get(id)?.name || '';

// ---- Definisi file ----
export const FILES = {
  set: {
    file: 'liftlife-set.csv', label: 'Set latihan',
    header: ['id_latihan', 'mulai', 'selesai', 'nama_latihan', 'catatan_latihan', 'berat_badan_kg', 'gerakan', 'urutan_gerakan', 'urutan_set', 'jenis_set', 'beban_kg', 'repetisi', 'durasi_detik', 'rpe', 'waktu_dicatat'],
    rows() {
      const out = [];
      const ws = [...db.workouts.values()].filter(w => w.end).sort((a, b) => a.start - b.start);
      for (const w of ws) {
        const sets = setsOf(w.id).filter(s => s.done);
        for (const s of sets) {
          out.push([w.id, fmtDateTime(w.start), fmtDateTime(w.end), w.name || '', w.note || '', w.bw || '',
            exName(s.exId), (w.items || []).indexOf(s.exId) + 1, s.order, s.kind, s.kg ?? '', s.reps ?? '', s.sec ?? '', s.rpe ?? '',
            s.at ? fmtDateTime(s.at) : '']);
        }
      }
      return out;
    }
  },
  berat: {
    file: 'liftlife-berat.csv', label: 'Berat badan', header: ['tanggal', 'berat_kg'],
    rows: () => [...db.bodyweight.values()].sort((a, b) => a.date < b.date ? -1 : 1).map(e => [e.date, e.kg])
  },
  lingkar: {
    file: 'liftlife-lingkar.csv', label: 'Lingkar tubuh', header: ['tanggal', 'bagian', 'cm'],
    rows: () => [...db.measurements.values()].sort((a, b) => a.date < b.date ? -1 : 1).map(e => [e.date, e.site, e.cm])
  },
  template: {
    file: 'liftlife-template.csv', label: 'Template rutin', header: ['template', 'urutan', 'gerakan', 'jumlah_set', 'target_rep', 'target_rpe'],
    rows() {
      const out = [];
      for (const t of [...db.templates.values()].sort((a, b) => (a.order || 0) - (b.order || 0))) {
        t.items.forEach((it, i) => out.push([t.name, i + 1, exName(it.exId), it.sets, it.reps ?? '', it.rpe ?? '']));
      }
      return out;
    }
  },
  harian: {
    file: 'liftlife-harian.csv', label: 'Catatan harian', header: ['tanggal', 'tidur_jam', 'air_ml', 'protein_g', 'kalori_kkal', 'langkah', 'kebiasaan'],
    rows: () => [...db.daily.values()].sort((a, b) => a.date < b.date ? -1 : 1).map(d => [d.date, d.sleepH ?? '', d.waterMl ?? '', d.proteinG ?? '', d.kcal ?? '', d.steps ?? '',
      Object.keys(d.habits || {}).map(id => db.habits.get(id)?.name).filter(Boolean).join(';')])
  },
  kebiasaan: {
    file: 'liftlife-kebiasaan.csv', label: 'Kebiasaan', header: ['nama_kebiasaan', 'aktif', 'urutan'],
    rows: () => [...db.habits.values()].sort((a, b) => (a.order || 0) - (b.order || 0)).map(h => [h.name, h.active === false ? 0 : 1, h.order || 0])
  },
  makanan: {
    file: 'liftlife-makanan.csv', label: 'Catatan makanan', header: ['tanggal', 'makan', 'nama_makanan', 'gram', 'kalori_kkal', 'protein_g', 'karbo_g', 'lemak_g'],
    rows: () => [...db.meals.values()].sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : a.at - b.at).map(m => [m.date, m.meal, m.name, m.g, m.kcal, m.p, m.c, m.f])
  },
  makanansendiri: {
    file: 'liftlife-makanan-sendiri.csv', label: 'Makanan buatan sendiri', header: ['nama_makanan_sendiri', 'kalori_100g', 'protein_100g', 'karbo_100g', 'lemak_100g'],
    rows: () => [...db.foods.values()].map(f => [f.name, f.kcal, f.p, f.c, f.f])
  },
  gerakan: {
    file: 'liftlife-gerakan.csv', label: 'Daftar gerakan', header: ['nama', 'otot_utama', 'otot_pendukung', 'jenis', 'istirahat_detik', 'kustom', 'diarsipkan', 'catatan_cara_gerak', 'rep_min', 'rep_maks'],
    rows: () => [...db.exercises.values()].map(e => [e.name, e.primary, (e.secondary || []).join(';'), e.type, e.rest, e.custom ? 1 : 0, e.archived ? 1 : 0, e.howto || '', e.repLo || '', e.repHi || ''])
  }
};

export function buildFile(kind) {
  const f = FILES[kind];
  return { name: f.file, text: '\uFEFF' + toCsv(f.header, f.rows()) };
}

export function detectKind(header) {
  const has = (...k) => k.every(x => header.includes(x));
  if (has('gerakan', 'urutan_set', 'beban_kg')) return 'set';
  if (has('tanggal', 'berat_kg')) return 'berat';
  if (has('tanggal', 'bagian', 'cm')) return 'lingkar';
  if (has('template', 'gerakan', 'jumlah_set')) return 'template';
  if (has('nama', 'otot_utama', 'jenis')) return 'gerakan';
  if (has('tanggal', 'air_ml', 'langkah')) return 'harian';
  if (has('nama_kebiasaan', 'aktif')) return 'kebiasaan';
  if (has('tanggal', 'makan', 'nama_makanan', 'gram')) return 'makanan';
  if (has('nama_makanan_sendiri', 'kalori_100g')) return 'makanansendiri';
  return null;
}

// Cari gerakan dengan nama; buat gerakan kustom kalau belum ada (dicatat di newEx).
function findOrMakeEx(name, newEx) {
  const n = name.trim().toLowerCase();
  for (const e of db.exercises.values()) if (e.name.toLowerCase() === n) return e.id;
  if (newEx[n]) return newEx[n].id;
  const e = { id: uid(), name: name.trim(), primary: 'Lainnya', secondary: [], type: 'beban', rest: db.settings.rest, custom: true, archived: false };
  newEx[n] = e;
  return e.id;
}

// Rencana impor: hitung dulu, simpan setelah dikonfirmasi.
export function planImport(text) {
  const { header, rows } = parseCsv(text);
  const kind = detectKind(header);
  if (!kind) return { kind: null, error: 'Baris judul file tidak dikenali. Pakai file hasil ekspor LiftLife.' };
  const plan = { kind, label: FILES[kind].label, add: 0, update: 0, skip: 0, bad: 0, apply: null };
  const newEx = {};

  if (kind === 'berat') {
    const puts = [];
    for (const r of rows) {
      const kg = num(r.berat_kg);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(r.tanggal) || !kg || kg < 20 || kg > 400) { plan.bad++; continue; }
      const cur = db.bodyweight.get(r.tanggal);
      if (cur && cur.kg === kg) { plan.skip++; continue; }
      cur ? plan.update++ : plan.add++;
      puts.push({ date: r.tanggal, kg });
    }
    plan.apply = () => saveMany('bodyweight', puts);
  }

  if (kind === 'lingkar') {
    const puts = [];
    const existing = [...db.measurements.values()];
    for (const r of rows) {
      const cm = num(r.cm);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(r.tanggal) || !r.bagian || !cm || cm <= 0 || cm > 300) { plan.bad++; continue; }
      const cur = existing.find(m => m.date === r.tanggal && m.site.toLowerCase() === r.bagian.toLowerCase());
      if (cur && cur.cm === cm) { plan.skip++; continue; }
      cur ? plan.update++ : plan.add++;
      puts.push({ id: cur ? cur.id : uid(), date: r.tanggal, site: r.bagian, cm });
    }
    const sites = [...new Set(rows.map(r => r.bagian).filter(Boolean))];
    plan.apply = async () => {
      await saveMany('measurements', puts);
      const known = db.settings.sites.map(s => s.toLowerCase());
      const extra = sites.filter(s => !known.includes(s.toLowerCase()));
      if (extra.length) await setSetting('sites', [...db.settings.sites, ...extra]);
    };
  }

  if (kind === 'gerakan') {
    const puts = [];
    for (const r of rows) {
      if (!r.nama) { plan.bad++; continue; }
      const exists = [...db.exercises.values()].find(e => e.name.toLowerCase() === r.nama.toLowerCase());
      const lo = num(r.rep_min), hi = num(r.rep_maks);
      const rr = lo && hi && lo >= 1 && hi >= lo && hi <= 50 ? { repLo: lo, repHi: hi } : {};
      if (exists) {
        if (rr.repLo && (exists.repLo !== rr.repLo || exists.repHi !== rr.repHi)) { plan.update++; puts.push({ ...exists, ...rr }); } else plan.skip++;
        continue;
      }
      plan.add++;
      puts.push({
        id: uid(), name: r.nama, primary: MUSCLES.includes(r.otot_utama) ? r.otot_utama : 'Lainnya',
        secondary: (r.otot_pendukung || '').split(';').map(x => x.trim()).filter(x => MUSCLES.includes(x)),
        type: ['beban', 'bb', 'bantu', 'durasi'].includes(r.jenis) ? r.jenis : 'beban',
        rest: num(r.istirahat_detik) || db.settings.rest, custom: true, archived: r.diarsipkan === '1', howto: r.catatan_cara_gerak || '', ...rr
      });
    }
    plan.apply = () => saveMany('exercises', puts);
  }

  if (kind === 'kebiasaan') {
    const puts = []; let order = db.habits.size;
    for (const r of rows) {
      if (!r.nama_kebiasaan) { plan.bad++; continue; }
      if ([...db.habits.values()].some(h => h.name.toLowerCase() === r.nama_kebiasaan.toLowerCase())) { plan.skip++; continue; }
      plan.add++; puts.push({ id: uid(), name: r.nama_kebiasaan, active: r.aktif !== '0', order: order++ });
    }
    plan.apply = () => saveMany('habits', puts);
  }

  if (kind === 'makanan') {
    // Total kalori dan protein harian sudah ada di file harian, jadi impor ini hanya memulihkan rinciannya.
    const puts = [];
    const key = m => [m.date, m.meal, m.name.toLowerCase(), m.g].join('|');
    const have = new Set([...db.meals.values()].map(key));
    let t = Date.now();
    for (const r of rows) {
      const g = num(r.gram), kcal = num(r.kalori_kkal);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(r.tanggal) || !r.nama_makanan || !g || g <= 0 || kcal === null || kcal < 0) { plan.bad++; continue; }
      const m = { id: uid(), date: r.tanggal, meal: r.makan || 'Makan 1', foodId: null, name: r.nama_makanan, g, kcal, p: num(r.protein_g) || 0, c: num(r.karbo_g) || 0, f: num(r.lemak_g) || 0, at: t++ };
      if (have.has(key(m))) { plan.skip++; continue; }
      have.add(key(m)); plan.add++; puts.push(m);
    }
    plan.apply = () => saveMany('meals', puts);
  }

  if (kind === 'makanansendiri') {
    const puts = [];
    for (const r of rows) {
      const kcal = num(r.kalori_100g);
      if (!r.nama_makanan_sendiri || kcal === null || kcal < 0 || kcal > 950) { plan.bad++; continue; }
      if ([...db.foods.values()].some(f => f.name.toLowerCase() === r.nama_makanan_sendiri.toLowerCase())) { plan.skip++; continue; }
      plan.add++;
      puts.push({ id: uid(), name: r.nama_makanan_sendiri, kcal, p: num(r.protein_100g) || 0, c: num(r.karbo_100g) || 0, f: num(r.lemak_100g) || 0, unit: null });
    }
    plan.apply = () => saveMany('foods', puts);
  }

  if (kind === 'harian') {
    const KEYS = [['tidur_jam', 'sleepH'], ['air_ml', 'waterMl'], ['protein_g', 'proteinG'], ['kalori_kkal', 'kcal'], ['langkah', 'steps']];
    const hName = id => (db.habits.get(id)?.name || '').toLowerCase();
    const items = [];
    for (const r of rows) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(r.tanggal)) { plan.bad++; continue; }
      const vals = {};
      for (const [col, k] of KEYS) { const v = num(r[col]); if (v !== null && v >= 0) vals[k] = v; }
      const names = [...new Set((r.kebiasaan || '').split(';').map(x => x.trim()).filter(Boolean))];
      const cur = db.daily.get(r.tanggal);
      if (cur) {
        const curNames = Object.keys(cur.habits || {}).filter(id => cur.habits[id]).map(hName).filter(Boolean).sort();
        const same = KEYS.every(([, k]) => (cur[k] ?? null) === (vals[k] ?? null)) && JSON.stringify(curNames) === JSON.stringify(names.map(n => n.toLowerCase()).sort());
        if (same) { plan.skip++; continue; }
      }
      cur ? plan.update++ : plan.add++;
      items.push({ date: r.tanggal, vals, names });
    }
    // Nama kebiasaan dicocokkan saat impor dijalankan, supaya kebiasaan dari file kebiasaan tidak terduplikasi.
    plan.apply = async () => {
      const newH = {};
      const habitId = name => {
        const n = name.toLowerCase();
        for (const h of db.habits.values()) if (h.name.toLowerCase() === n) return h.id;
        if (!newH[n]) newH[n] = { id: uid(), name, active: true, order: db.habits.size + Object.keys(newH).length };
        return newH[n].id;
      };
      const puts = items.map(({ date, vals, names }) => {
        const cur = db.daily.get(date) || { date, habits: {} };
        const habits = { ...(cur.habits || {}) };
        for (const nm of names) habits[habitId(nm)] = true;
        return { ...cur, ...vals, habits };
      });
      await saveMany('habits', Object.values(newH));
      await saveMany('daily', puts);
    };
  }

  if (kind === 'template') {
    const byName = {};
    for (const r of rows) {
      if (!r.template || !r.gerakan) { plan.bad++; continue; }
      (byName[r.template] = byName[r.template] || []).push(r);
    }
    const puts = [];
    let order = db.templates.size;
    for (const [name, items] of Object.entries(byName)) {
      if ([...db.templates.values()].some(t => t.name.toLowerCase() === name.toLowerCase())) { plan.skip++; continue; }
      plan.add++;
      items.sort((a, b) => (num(a.urutan) || 0) - (num(b.urutan) || 0));
      puts.push({
        id: uid(), name, order: order++,
        items: items.map(r => ({ exId: findOrMakeEx(r.gerakan, newEx), sets: num(r.jumlah_set) || 3, reps: num(r.target_rep), rpe: num(r.target_rpe) }))
      });
    }
    plan.newEx = Object.keys(newEx).length;
    plan.apply = async () => { await saveMany('exercises', Object.values(newEx)); await saveMany('templates', puts); };
  }

  if (kind === 'set') {
    const byW = {};
    for (const r of rows) {
      if (!r.id_latihan || !r.gerakan || isNaN(parseDateTime(r.mulai))) { plan.bad++; continue; }
      (byW[r.id_latihan] = byW[r.id_latihan] || []).push(r);
    }
    const ws = [], ss = [];
    for (const [wid, list] of Object.entries(byW)) {
      if (db.workouts.has(wid)) { plan.skip++; continue; }
      plan.add++;
      const f = list[0];
      const start = parseDateTime(f.mulai);
      const end = parseDateTime(f.selesai);
      const items = [];
      list.sort((a, b) => (num(a.urutan_gerakan) || 0) - (num(b.urutan_gerakan) || 0) || (num(a.urutan_set) || 0) - (num(b.urutan_set) || 0));
      list.forEach((r, i) => {
        const exId = findOrMakeEx(r.gerakan, newEx);
        if (!items.includes(exId)) items.push(exId);
        const at = parseDateTime(r.waktu_dicatat);
        ss.push({
          id: uid() + i, workoutId: wid, exId, order: num(r.urutan_set) ?? i,
          kind: ['pemanasan', 'biasa', 'drop', 'gagal'].includes(r.jenis_set) ? r.jenis_set : 'biasa',
          kg: num(r.beban_kg), reps: num(r.repetisi), sec: num(r.durasi_detik), rpe: num(r.rpe),
          done: true, at: isNaN(at) ? start : at
        });
      });
      ws.push({ id: wid, name: f.nama_latihan || 'Latihan', note: f.catatan_latihan || '', start, end: isNaN(end) ? start + 3600e3 : end, bw: num(f.berat_badan_kg) || 0, items, notes: {} });
    }
    plan.newEx = Object.keys(newEx).length;
    plan.sets = ss.length;
    plan.apply = async () => { await saveMany('exercises', Object.values(newEx)); await saveMany('workouts', ws); await saveMany('sets', ss); };
  }
  return plan;
}

export async function markExported() { await setSetting('lastExport', Date.now()); }
export { localDate };
