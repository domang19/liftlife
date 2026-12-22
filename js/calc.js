// Rumus: estimasi 1RM, volume, rekor pribadi, rata-rata 7 hari, volume per otot.
import { db, exercise, bwOn, localDate } from './store.js';


// Estimasi 1RM, rumus Epley. RPE menambah repetisi tersisa (10 - RPE).
// Hanya untuk set sampai 12 repetisi.
export function e1rm(load, reps, rpe) {
  if (!load || !reps || reps < 1 || reps > 12) return 0;
  const r = reps + (rpe ? Math.max(0, 10 - rpe) : 0);
  if (r <= 1) return load;
  return load * (1 + r / 30);
}

// Beban efektif sebuah set (kg), memperhitungkan berat badan.
export function loadOf(set, ex, bw) {
  const kg = Number(set.kg) || 0;
  if (!ex) return kg;
  if (ex.type === 'bb') return (bw || 0) + kg;
  if (ex.type === 'bantu') return Math.max(0, (bw || 0) - kg);
  return kg;
}

export function workoutBw(w) { return (w && w.bw) || bwOn(w ? w.start : Date.now()); }

export function setVolume(set, ex, bw) {
  if (!set.done || set.kind === 'pemanasan') return 0;
  if (ex && ex.type === 'durasi') return 0;
  return loadOf(set, ex, bw) * (Number(set.reps) || 0);
}

export function setE1rm(set, ex, bw) {
  if (!set.done || set.kind === 'pemanasan' || (ex && ex.type === 'durasi')) return 0;
  return e1rm(loadOf(set, ex, bw), Number(set.reps) || 0, set.rpe);
}

// Semua set selesai (bukan pemanasan) untuk satu gerakan, urut waktu.
export function historySets(exId, beforeTs = Infinity) {
  const out = [];
  for (const s of db.sets.values()) {
    if (s.exId !== exId || !s.done || s.kind === 'pemanasan') continue;
    const w = db.workouts.get(s.workoutId);
    if (!w) continue;
    const t = s.at || w.start;
    if (t >= beforeTs) continue;
    out.push({ s, w, t });
  }
  return out.sort((a, b) => a.t - b.t);
}

// Rekor pribadi satu gerakan
export function prsFor(exId) {
  const ex = exercise(exId);
  const pr = { load: null, e1: null, vol: null, reps: null, dur: null };
  for (const { s, w } of historySets(exId)) {
    const bw = workoutBw(w);
    if (ex && ex.type === 'durasi') {
      const d = Number(s.sec) || 0;
      if (!pr.dur || d > pr.dur.v) pr.dur = { v: d, s, w };
      continue;
    }
    const L = loadOf(s, ex, bw), r = Number(s.reps) || 0;
    if (!pr.load || L > pr.load.v || (L === pr.load.v && r > pr.load.s.reps)) pr.load = { v: L, s, w };
    const e = e1rm(L, r, s.rpe);
    if (e && (!pr.e1 || e > pr.e1.v)) pr.e1 = { v: e, s, w };
    const v = L * r;
    if (!pr.vol || v > pr.vol.v) pr.vol = { v, s, w };
    if (!pr.reps || r > pr.reps.v) pr.reps = { v: r, s, w };
  }
  return pr;
}

// Apakah set ini memecahkan rekor dibanding semua set sebelumnya? Mengembalikan daftar label.
export function newRecords(set) {
  const ex = exercise(set.exId);
  const w = db.workouts.get(set.workoutId);
  if (!ex || !w || !set.done || set.kind === 'pemanasan') return [];
  const before = historySets(set.exId, set.at || Date.now()).filter(x => x.s.id !== set.id);
  if (!before.length) return [];
  const bw = workoutBw(w);
  const out = [];
  if (ex.type === 'durasi') {
    const best = Math.max(...before.map(x => Number(x.s.sec) || 0));
    if ((Number(set.sec) || 0) > best) out.push('durasi terlama');
    return out;
  }
  const L = loadOf(set, ex, bw), r = Number(set.reps) || 0;
  const prevL = Math.max(...before.map(x => loadOf(x.s, ex, workoutBw(x.w))));
  const prevE = Math.max(...before.map(x => e1rm(loadOf(x.s, ex, workoutBw(x.w)), Number(x.s.reps) || 0, x.s.rpe)));
  const prevV = Math.max(...before.map(x => loadOf(x.s, ex, workoutBw(x.w)) * (Number(x.s.reps) || 0)));
  const sameL = before.filter(x => Math.abs(loadOf(x.s, ex, workoutBw(x.w)) - L) < 0.01);
  if (L > prevL) out.push('beban terberat');
  const e = e1rm(L, r, set.rpe);
  if (e && e > prevE + 0.01) out.push('estimasi 1RM');
  if (L * r > prevV) out.push('volume set');
  if (sameL.length && r > Math.max(...sameL.map(x => Number(x.s.reps) || 0))) out.push('repetisi di ' + fmtKg(L) + ' kg');
  return out;
}

// Rata-rata 7 hari berat badan untuk tanggal day (YYYY-MM-DD). Butuh minimal 3 catatan.
export function avg7(day, list) {
  const end = new Date(day + 'T12:00:00');
  const start = new Date(end); start.setDate(start.getDate() - 6);
  const s = localDate(start.getTime());
  const vals = list.filter(e => e.date >= s && e.date <= day).map(e => e.kg);
  if (vals.length < 3) return null;
  return vals.reduce((a, b) => a + b, 0) / vals.length;
}

// Awal minggu (Senin 00:00) untuk waktu ts
export function weekStart(ts = Date.now()) {
  const d = new Date(ts);
  d.setHours(0, 0, 0, 0);
  const dow = (d.getDay() + 6) % 7; // Senin = 0
  d.setDate(d.getDate() - dow);
  return d.getTime();
}
export const WEEK = 7 * 864e5;

// Volume dan jumlah set per otot pada rentang waktu [from, to)
export function muscleWeek(from, to) {
  const m = {};
  const add = (name, vol, sets) => {
    if (!m[name]) m[name] = { vol: 0, sets: 0 };
    m[name].vol += vol; m[name].sets += sets;
  };
  for (const s of db.sets.values()) {
    if (!s.done || s.kind === 'pemanasan') continue;
    const w = db.workouts.get(s.workoutId);
    if (!w || !w.end) continue;
    const t = s.at || w.start;
    if (t < from || t >= to) continue;
    const ex = exercise(s.exId);
    if (!ex) continue;
    const v = setVolume(s, ex, workoutBw(w));
    add(ex.primary, v, 1);
    for (const sec of ex.secondary || []) add(sec, v / 2, 0.5);
  }
  return m;
}

export function workoutStats(w, sets) {
  let vol = 0, n = 0;
  for (const s of sets) {
    if (!s.done) continue;
    const ex = exercise(s.exId);
    if (s.kind !== 'pemanasan') n++;
    vol += setVolume(s, ex, workoutBw(w));
  }
  return { vol, n };
}

// ---- Format angka Indonesia ----
export function fmtKg(v) {
  if (v === null || v === undefined || v === '' || isNaN(v)) return '–';
  const r = Math.round(Number(v) * 100) / 100;
  return r.toLocaleString('id-ID', { maximumFractionDigits: 2 });
}
export function fmt1(v) { return fmtKg(Math.round(Number(v) * 10 + 1e-6) / 10); }
export function fmtInt(v) { return Math.round(Number(v) || 0).toLocaleString('id-ID'); }
export function parseNum(str) {
  if (str === null || str === undefined) return NaN;
  const s = String(str).trim().replace(/\s/g, '').replace(',', '.');
  if (s === '') return NaN;
  return Number(s);
}

// ================= Tahap 2: catatan harian =================
export const METRICS = {
  sleepH: { label: 'Tidur', unit: 'jam', step: 0.5, max: 24, quick: [] },
  waterMl: { label: 'Air', unit: 'ml', step: 250, max: 10000, quick: [250, 500] },
  proteinG: { label: 'Protein', unit: 'g', step: 10, max: 600, quick: [10, 25] },
  kcal: { label: 'Kalori', unit: 'kkal', step: 50, max: 10000, quick: [] },
  steps: { label: 'Langkah', unit: 'langkah', step: 500, max: 100000, quick: [] }
};

export function addDays(day, n) {
  const d = new Date(day + 'T12:00:00'); d.setDate(d.getDate() + n);
  return localDate(d.getTime());
}

// Hari beruntun sebuah kebiasaan sampai hari ini (kalau hari ini belum, dihitung sampai kemarin)
export function streak(habitId, today = localDate()) {
  let day = today, n = 0;
  const done = d => !!(db.daily.get(d)?.habits || {})[habitId];
  if (!done(day)) day = addDays(day, -1);
  while (done(day) && n < 3650) { n++; day = addDays(day, -1); }
  return n;
}

// Ringkasan satu minggu (Senin–Minggu) mulai dari ts awal minggu
export function weekSummary(from) {
  const to = from + WEEK;
  const days = [];
  for (let i = 0; i < 7; i++) days.push(localDate(from + i * 864e5 + 12 * 3600e3));
  const today = localDate();
  const elapsed = days.filter(d => d <= today);
  const ws = [...db.workouts.values()].filter(w => w.end && w.start >= from && w.start < to);
  let sets = 0, vol = 0;
  for (const w of ws) {
    for (const s of db.sets.values()) {
      if (s.workoutId !== w.id || !s.done) continue;
      const ex = exercise(s.exId);
      if (s.kind !== 'pemanasan') sets++;
      vol += setVolume(s, ex, workoutBw(w));
    }
  }
  const bws = days.map(d => db.bodyweight.get(d)?.kg).filter(Boolean);
  const metrics = {};
  for (const k of Object.keys(METRICS)) {
    const vals = days.map(d => db.daily.get(d)?.[k]).filter(v => v !== undefined && v !== null && v !== '');
    metrics[k] = { avg: vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null, n: vals.length, perDay: days.map(d => db.daily.get(d)?.[k] ?? null) };
  }
  const habits = [...db.habits.values()].filter(h => h.active !== false);
  let hDone = 0;
  // Hari sebelum kebiasaan dibuat tidak dihitung, kecuali hari itu sudah dicentang.
  let hTotal = 0;
  for (const d of elapsed) for (const h of habits) {
    const done = !!(db.daily.get(d)?.habits || {})[h.id];
    if (done) hDone++;
    if (done || !h.since || d >= h.since) hTotal++;
  }
  return {
    days, workouts: ws.length, sets, vol, bwAvg: bws.length ? bws.reduce((a, b) => a + b, 0) / bws.length : null,
    metrics, habitPct: hTotal ? hDone / hTotal : null, hDone, hTotal
  };
}
