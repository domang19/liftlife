// Penyusun rencana latihan LiftLife: aturan tetap, berjalan di HP tanpa internet.
// Memilih gerakan sesuai tempat dan alat, tujuan, jumlah hari, dan waktu per sesi.
import { db, localDate, finishedWorkouts } from './store.js';
import { weekStart, WEEK } from './calc.js';

// ---- Alat yang dibutuhkan sebuah gerakan ----
const BAR_RE = /pull-up|chin-up|muscle-up|dead hang|hanging|^dips$|inverted row/i;
const DB_RE = /dumbel|dumbbell|goblet|arnold|concentration|kettlebell|kickback/i;
const GYM_RE = /back extension|ab wheel|barbel|barbell|mesin|kabel|cable|smith|landmine|ez-bar|ez\b|preacher|t-bar|pendlay|rack pull|skull|pulldown|face pull|leg press|hack squat|leg curl|leg extension|pec deck|calf raise$|seated calf|wrist curl|reverse curl/i;
export function equipOf(ex) {
  if (!ex) return 'gym';
  if (/dibantu \(mesin\)/i.test(ex.name)) return 'gym';
  if (BAR_RE.test(ex.name)) return 'palang';
  if (DB_RE.test(ex.name) && !/kabel|mesin/i.test(ex.name)) return 'dumbel';
  if (GYM_RE.test(ex.name)) return 'gym';
  if (ex.type === 'bb' || ex.type === 'durasi') return 'badan';
  return 'gym';
}
export const PLACES = [
  ['gym', 'Gym'],
  ['dumbel', 'Rumah, ada dumbel'],
  ['badan', 'Rumah, tanpa alat']
];
function allowed(place, bar) {
  const ok = new Set(['badan']);
  if (place === 'gym') { ok.add('gym'); ok.add('dumbel'); ok.add('palang'); }
  if (place === 'dumbel') ok.add('dumbel');
  if (bar) ok.add('palang');
  return ok;
}

// ---- Kelompok gerakan (urut dari yang paling disarankan) ----
const SLOTS = {
  squat: ['Back Squat (barbel)', 'Hack Squat (mesin)', 'Leg Press (mesin)', 'Goblet Squat (dumbel)', 'Bulgarian Split Squat (dumbel)', 'Squat berat badan', 'Pistol Squat'],
  squat2: ['Leg Press (mesin)', 'Front Squat (barbel)', 'Smith Machine Squat', 'Bulgarian Split Squat (dumbel)', 'Goblet Squat (dumbel)', 'Jump Squat', 'Squat berat badan'],
  hinge: ['Romanian Deadlift (barbel)', 'Deadlift (barbel)', 'Romanian Deadlift (dumbel)', 'Kettlebell Swing', 'Hip Thrust satu kaki', 'Glute Bridge'],
  lunge: ['Walking Lunge (dumbel)', 'Lunge (dumbel)', 'Step-up (dumbel)', 'Reverse Lunge', 'Lunge berat badan', 'Cossack Squat'],
  hamcurl: ['Lying Leg Curl (mesin)', 'Seated Leg Curl (mesin)', 'Romanian Deadlift (dumbel)', 'Nordic Curl', 'Glute Bridge'],
  quadiso: ['Leg Extension (mesin)', 'Sumo Squat (dumbel)', 'Wall Sit'],
  glute: ['Hip Thrust (barbel)', 'Hip Thrust satu kaki', 'Glute Bridge', 'Frog Pump'],
  calf: ['Standing Calf Raise', 'Seated Calf Raise', 'Calf Raise satu kaki'],
  hpress: ['Bench Press (barbel)', 'Bench Press (dumbel)', 'Chest Press (mesin)', 'Push-up', 'Push-up lutut'],
  ipress: ['Incline Bench Press (barbel)', 'Incline Press (dumbel)', 'Incline Chest Press (mesin)', 'Decline Push-up', 'Incline Push-up'],
  vpress: ['Overhead Press (barbel)', 'Shoulder Press (dumbel)', 'Shoulder Press (mesin)', 'Arnold Press (dumbel)', 'Pike Push-up'],
  chestiso: ['Chest Fly (kabel)', 'Pec Deck (mesin)', 'Dumbbell Fly', 'Push-up lebar'],
  lateral: ['Lateral Raise (dumbel)', 'Lateral Raise (kabel)', 'Lateral Raise (mesin)'],
  vpull: ['Lat Pulldown (kabel)', 'Pull-up', 'Pull-up dibantu (mesin)', 'Chin-up', 'Negative Pull-up', 'Row handuk di pintu'],
  hpull: ['Seated Cable Row', 'Barbell Row', 'Dumbbell Row (satu tangan)', 'Chest-Supported Row (dumbel)', 'Inverted Row', 'Row handuk di pintu'],
  hpull2: ['Dumbbell Row (satu tangan)', 'Row (mesin)', 'T-Bar Row', 'Chest-Supported Row (dumbel)', 'Inverted Row', 'Row handuk di pintu'],
  rear: ['Face Pull (kabel)', 'Reverse Pec Deck (mesin)', 'Rear Delt Fly (dumbel)'],
  biceps: ['Dumbbell Curl', 'Barbell Curl', 'Cable Curl', 'Incline Dumbbell Curl', 'Chin-up'],
  biceps2: ['Hammer Curl (dumbel)', 'Hammer Curl tali (kabel)', 'EZ-Bar Curl', 'Concentration Curl'],
  triceps: ['Triceps Pushdown (kabel)', 'Overhead Triceps Extension (dumbel)', 'Skull Crusher (barbel EZ)', 'Bench Dips', 'Diamond Push-up'],
  core: ['Hanging Leg Raise', 'Cable Crunch', 'Plank', 'Dead Bug', 'Hollow Body Hold', 'Crunch'],
  core2: ['Ab Wheel Rollout', 'Side Plank', 'Bicycle Crunch', 'Reverse Crunch', 'Lying Leg Raise'],
  cardio: ['Burpee', 'Mountain Climber', 'Jumping Jack', 'High Knees', 'Bear Crawl']
};
const COMPOUND = new Set(['squat', 'squat2', 'hinge', 'hpress', 'ipress', 'vpress', 'vpull', 'hpull', 'hpull2', 'lunge']);
const HARD = new Set(['Pistol Squat', 'Nordic Curl', 'Deadlift (barbel)']);

const DAYS = {
  fullA: ['Full Body A', ['squat', 'hpress', 'hpull', 'hinge', 'vpress', 'core', 'biceps']],
  fullB: ['Full Body B', ['hinge', 'ipress', 'vpull', 'lunge', 'lateral', 'triceps', 'core2']],
  fullC: ['Full Body C', ['squat2', 'vpress', 'hpull2', 'hamcurl', 'chestiso', 'biceps2', 'calf']],
  upperA: ['Upper A', ['hpress', 'hpull', 'vpress', 'vpull', 'lateral', 'biceps', 'triceps']],
  upperB: ['Upper B', ['ipress', 'vpull', 'hpull2', 'chestiso', 'rear', 'triceps', 'biceps2']],
  lowerA: ['Lower A', ['squat', 'hinge', 'lunge', 'hamcurl', 'calf', 'core']],
  lowerB: ['Lower B', ['hinge', 'squat2', 'glute', 'quadiso', 'calf', 'core2']],
  push: ['Push', ['hpress', 'ipress', 'vpress', 'chestiso', 'lateral', 'triceps', 'core']],
  pull: ['Pull', ['vpull', 'hpull', 'hpull2', 'rear', 'biceps', 'biceps2', 'core2']],
  legs: ['Legs', ['squat', 'hinge', 'lunge', 'hamcurl', 'quadiso', 'calf', 'glute']]
};
function splitFor(days, level) {
  if (days <= 2) return [['fullA', 0], ['fullB', 0]];
  if (days === 3) return level === 'pemula' ? [['fullA', 0], ['fullB', 0], ['fullC', 0]] : [['push', 0], ['pull', 0], ['legs', 0]];
  if (days === 4) return [['upperA', 0], ['lowerA', 0], ['upperB', 0], ['lowerB', 0]];
  if (days === 5) return [['push', 0], ['pull', 0], ['legs', 0], ['upperA', 1], ['lowerB', 1]];
  return [['push', 0], ['pull', 0], ['legs', 0], ['push', 1], ['pull', 1], ['legs', 1]];
}
const SPLIT_NAME = { 2: 'Full body 2 hari', 3: { pemula: 'Full body 3 hari', menengah: 'Push, Pull, Legs' }, 4: 'Upper dan Lower', 5: 'Push, Pull, Legs, Upper, Lower', 6: 'Push, Pull, Legs dua kali' };

export const GOALS = [
  ['otot', 'Membesarkan otot'],
  ['kekuatan', 'Menambah kekuatan'],
  ['bugar', 'Kebugaran dan stamina']
];
function dose(goal, level, compound, ex) {
  if (ex.type === 'durasi') return { sets: 3, reps: goal === 'bugar' ? 40 : 30 };
  if (ex.type === 'bb' && equipOf(ex) === 'badan') return { sets: 3, reps: goal === 'kekuatan' ? 8 : goal === 'bugar' ? 15 : 12 };
  if (goal === 'kekuatan') return compound ? { sets: level === 'pemula' ? 3 : 4, reps: level === 'pemula' ? 6 : 5 } : { sets: 3, reps: 8 };
  if (goal === 'bugar') return { sets: compound ? 3 : 2, reps: compound ? 12 : 15 };
  return { sets: 3, reps: compound ? 8 : 12 };
}
const COUNT = { 30: 4, 45: 5, 60: 6, 75: 7 };
const DAY_LABEL = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'];
const SCHEDULE = { 2: [0, 3], 3: [0, 2, 4], 4: [0, 1, 3, 4], 5: [0, 1, 2, 4, 5], 6: [0, 1, 2, 3, 4, 5] };

function byName() {
  const m = new Map();
  for (const e of db.exercises.values()) if (!e.archived) m.set(e.name, e);
  return m;
}

// opts: { goal, place, bar, days, minutes, level, seed }
export function buildPlan(opts) {
  const o = { goal: 'otot', place: 'gym', bar: false, days: 3, minutes: 60, level: 'pemula', seed: 0, ...opts };
  o.days = Math.max(2, Math.min(6, Number(o.days) || 3));
  const ok = allowed(o.place, o.bar);
  const names = byName();
  const avail = slot => (SLOTS[slot] || []).map(n => names.get(n)).filter(e => e && ok.has(equipOf(e)) && !(o.level === 'pemula' && HARD.has(e.name)));
  const used = new Map(); // gerakan yang sudah dipakai di rencana ini
  const n = COUNT[o.minutes] || 6;
  const days = splitFor(o.days, o.level).map(([key, alt], di) => {
    const [title, slots] = DAYS[key];
    const items = [], dayUsed = new Set();
    const list = o.goal === 'bugar' && n >= 5 ? [...slots.slice(0, n - 1), 'cardio'] : slots;
    for (const slot of list) {
      if (items.length >= n) break;
      const cands = avail(slot).filter(e => !dayUsed.has(e.id));
      if (!cands.length) continue;
      const k = (alt + o.seed + (used.get(slot) || 0)) % Math.min(cands.length, 3);
      const ex = cands[k];
      used.set(slot, (used.get(slot) || 0) + 1);
      dayUsed.add(ex.id);
      items.push({ exId: ex.id, slot, ...dose(o.goal, o.level, COMPOUND.has(slot), ex), rpe: null });
    }
    // isi sampai jumlah target dengan kelompok lain kalau alat terbatas
    for (const slot of ['core', 'core2', 'cardio', 'calf', 'glute']) {
      if (items.length >= Math.min(n, 4)) break;
      const c = avail(slot).find(e => !dayUsed.has(e.id));
      if (c) { dayUsed.add(c.id); items.push({ exId: c.id, slot, ...dose(o.goal, o.level, false, c), rpe: null }); }
    }
    const suffix = alt ? ' 2' : '';
    return { name: title + suffix, day: DAY_LABEL[SCHEDULE[o.days][di]], items };
  });
  const sn = SPLIT_NAME[o.days];
  return { opts: o, split: typeof sn === 'string' ? sn : sn[o.level], days };
}

export function planNotes(o) {
  const out = [];
  if (o.goal === 'kekuatan') out.push('Gerakan utama memakai repetisi rendah dengan istirahat lebih lama. Sisakan 1 sampai 2 repetisi di tiap set.');
  else if (o.goal === 'bugar') out.push('Jeda istirahat boleh lebih singkat. Akhiri dengan gerakan kardio kalau waktunya cukup.');
  else out.push('Naikkan beban sedikit begitu semua set mencapai repetisi target. Saran sesi berikutnya muncul otomatis di tiap gerakan.');
  if (o.level === 'pemula') out.push('Dua minggu pertama, pakai beban yang terasa ringan dulu supaya teknik rapi.');
  out.push('Istirahat minimal satu hari sebelum melatih otot yang sama dengan berat.');
  return out;
}

// ---- Streak ----
// Hari latihan beruntun: berakhir hari ini atau kemarin.
export function dayStreak(today = localDate()) {
  const days = new Set(finishedWorkouts().map(w => localDate(w.start)));
  const step = d => { const x = new Date(d + 'T12:00:00'); x.setDate(x.getDate() - 1); return localDate(x.getTime()); };
  let d = days.has(today) ? today : step(today);
  let n = 0;
  while (days.has(d)) { n++; d = step(d); }
  return n;
}
// Minggu beruntun yang mencapai target latihan per minggu. Minggu ini ikut dihitung kalau sudah tercapai.
export function weekStreak(target = 3, now = Date.now()) {
  const ws = finishedWorkouts();
  const count = from => new Set(ws.filter(w => w.start >= from && w.start < from + WEEK).map(w => localDate(w.start))).size;
  let from = weekStart(now);
  const thisWeek = count(from);
  let n = thisWeek >= target ? 1 : 0;
  from -= WEEK;
  for (let i = 0; i < 260; i++) { if (count(from) >= target) { n++; from -= WEEK; } else break; }
  return { weeks: n, thisWeek, target };
}
