// Penyimpanan: IndexedDB di HP, dengan salinan di memori untuk tampilan cepat.
// Setiap perubahan langsung ditulis ke IndexedDB (write-through).
import { SEED_EXERCISES, SEED_VERSION, DEFAULT_SETTINGS } from './data.js';

const DB_NAME = 'liftlife';
const DB_VERSION = 3;
const STORES = {
  exercises: 'id', templates: 'id', workouts: 'id', sets: 'id',
  bodyweight: 'date', measurements: 'id', settings: 'key',
  daily: 'date', habits: 'id', meals: 'id', foods: 'id'
};

let dbPromise = null;
function openDb() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const r = indexedDB.open(DB_NAME, DB_VERSION);
    r.onupgradeneeded = () => {
      const d = r.result;
      for (const [name, key] of Object.entries(STORES)) {
        if (!d.objectStoreNames.contains(name)) d.createObjectStore(name, { keyPath: key });
      }
    };
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
  return dbPromise;
}
const reqP = r => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
const txDone = t => new Promise((res, rej) => { t.oncomplete = () => res(); t.onerror = t.onabort = () => rej(t.error); });

async function getAll(store) {
  const d = await openDb();
  return reqP(d.transaction(store).objectStore(store).getAll());
}
async function write(store, puts = [], dels = []) {
  const d = await openDb();
  const t = d.transaction(store, 'readwrite');
  const s = t.objectStore(store);
  for (const v of puts) s.put(v);
  for (const k of dels) s.delete(k);
  await txDone(t);
}

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

// Salinan di memori
export const db = {
  exercises: new Map(), templates: new Map(), workouts: new Map(), sets: new Map(),
  bodyweight: new Map(), measurements: new Map(), settings: { ...DEFAULT_SETTINGS },
  daily: new Map(), habits: new Map(), meals: new Map(), foods: new Map()
};

export async function load() {
  for (const name of Object.keys(STORES)) {
    const rows = await getAll(name);
    if (name === 'settings') {
      for (const r of rows) db.settings[r.key] = r.value;
    } else {
      db[name] = new Map(rows.map(r => [r[STORES[name]], r]));
    }
  }
  if (!db.settings.seeded) {
    await saveMany('exercises', SEED_EXERCISES.filter(e => !db.exercises.has(e.id)));
    await setSetting('seeded', true);
    await setSetting('seedVersion', SEED_VERSION);
  } else if ((db.settings.seedVersion || 1) < SEED_VERSION) {
    // tambahkan gerakan bawaan versi baru tanpa mengubah yang sudah ada
    const cur = db.settings.seedVersion || 1;
    await saveMany('exercises', SEED_EXERCISES.filter(e => e.seedVer > cur && !db.exercises.has(e.id)));
    await setSetting('seedVersion', SEED_VERSION);
  }
}

export async function save(store, obj) {
  db[store].set(obj[STORES[store]], obj);
  await write(store, [obj]);
  return obj;
}
export async function saveMany(store, list) {
  for (const o of list) db[store].set(o[STORES[store]], o);
  if (list.length) await write(store, list);
}
export async function remove(store, key) {
  db[store].delete(key);
  await write(store, [], [key]);
}
export async function removeMany(store, keys) {
  for (const k of keys) db[store].delete(k);
  if (keys.length) await write(store, [], keys);
}
export async function setSetting(key, value) {
  db.settings[key] = value;
  await write('settings', [{ key, value }]);
}
export async function wipeAll() {
  const d = await openDb();
  const t = d.transaction(Object.keys(STORES), 'readwrite');
  for (const name of Object.keys(STORES)) t.objectStore(name).clear();
  await txDone(t);
  for (const name of Object.keys(STORES)) {
    if (name === 'settings') db.settings = { ...DEFAULT_SETTINGS };
    else db[name] = new Map();
  }
  await load();
}

// ---- Kueri bantu ----
export const exercise = id => db.exercises.get(id);
export const setsOf = workoutId => [...db.sets.values()].filter(s => s.workoutId === workoutId)
  .sort((a, b) => a.order - b.order);
export const activeWorkout = () => [...db.workouts.values()].find(w => !w.end) || null;
export const finishedWorkouts = () => [...db.workouts.values()].filter(w => w.end)
  .sort((a, b) => b.start - a.start);
export const habitList = () => [...db.habits.values()].sort((a, b) => (a.order || 0) - (b.order || 0));
export const dayLog = date => db.daily.get(date) || { date, habits: {} };
export const bwList = () => [...db.bodyweight.values()].sort((a, b) => a.date < b.date ? -1 : 1);
export function bwOn(ts) {
  // berat badan terakhir pada atau sebelum waktu ts
  const day = localDate(ts);
  const list = bwList();
  let v = 0;
  for (const e of list) { if (e.date <= day) v = e.kg; else break; }
  if (!v && list.length) v = list[0].kg;
  return v;
}

// tanggal lokal YYYY-MM-DD
export function localDate(ts = Date.now()) {
  const d = new Date(ts);
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

export async function requestPersist() {
  try {
    if (navigator.storage && navigator.storage.persist) {
      if (await navigator.storage.persisted()) return true;
      return await navigator.storage.persist();
    }
  } catch (e) { /* abaikan */ }
  return false;
}
