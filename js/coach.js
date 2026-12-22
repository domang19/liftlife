// Tahap 3: saran progressive overload (double progression) dan ringkasan mingguan.
// Semua aturan tertulis di sini dan hanya memakai data di HP ini.
import { db, exercise, localDate, bwList } from './store.js';
import { historySets, workoutBw, loadOf, e1rm, weekSummary, muscleWeek, newRecords, avg7, addDays, WEEK, fmtKg, fmt1, fmtInt } from './calc.js';

const WORK = s => s.kind !== 'pemanasan' && s.kind !== 'drop';

// Kelompokkan riwayat satu gerakan per sesi, urut lama ke baru.
export function sessionsOf(exId, beforeTs = Infinity) {
  const map = new Map();
  for (const { s, w, t } of historySets(exId, beforeTs)) {
    if (!w.end || !WORK(s)) continue;
    if (!map.has(w.id)) map.set(w.id, { w, t: w.start, sets: [] });
    map.get(w.id).sets.push(s);
  }
  return [...map.values()].sort((a, b) => a.t - b.t);
}

function tplItemFor(exId, tplId) {
  const t = tplId && db.templates.get(tplId);
  return t ? t.items.find(i => i.exId === exId) : null;
}

// Rentang repetisi: pengaturan gerakan > template > bawaan.
export function repRange(ex, tplItem) {
  if (ex.repLo && ex.repHi) return { lo: ex.repLo, hi: ex.repHi, src: 'pengaturan gerakan' };
  if (tplItem && tplItem.reps) {
    const r = Number(tplItem.reps);
    return { lo: r, hi: r < 6 ? r : r + 2, src: 'target template' };
  }
  if (ex.type === 'bb' || ex.type === 'bantu') return { lo: 6, hi: 12, src: 'bawaan' };
  if ((ex.rest || 0) >= 150) return { lo: 5, hi: 8, src: 'bawaan' };
  return { lo: 8, hi: 12, src: 'bawaan' };
}

const roundTo = (v, step) => Math.round(v / step) * step;
const kgTxt = (ex, kg) => ex.type === 'bb' ? (kg ? '+' + fmtKg(kg) + ' kg' : 'berat badan') : ex.type === 'bantu' ? 'bantuan ' + fmtKg(kg) + ' kg' : fmtKg(kg) + ' kg';

// Saran untuk sesi berikutnya. opts: { beforeTs, tplId, today }
export function suggest(exId, opts = {}) {
  const ex = exercise(exId);
  if (!ex) return null;
  const step = Number(db.settings.step) || 2.5;
  const ses = sessionsOf(exId, opts.beforeTs ?? Infinity);
  const tplItem = tplItemFor(exId, opts.tplId);
  const range = repRange(ex, tplItem);
  const today = opts.today || localDate();
  const notes = [];
  const sleep = db.daily.get(today)?.sleepH;
  if (sleep !== undefined && sleep !== null && sleep < 6) notes.push(`Tidurmu tercatat ${fmt1(sleep)} jam hari ini. Kalau badan terasa berat, wajar mengulang beban yang sama.`);

  if (!ses.length) {
    const what = ex.type === 'durasi' ? 'tahan selama yang bisa dengan posisi tetap rapi, lalu catat detiknya'
      : `pilih beban yang bisa diangkat ${range.lo}–${range.hi} kali dengan sisa 2–3 repetisi (RPE 7–8)`;
    return { kind: 'baru', title: 'Belum ada catatan', short: 'Sesi pertama: cari beban awal', reasons: [`Belum ada sesi sebelumnya untuk gerakan ini. Untuk sesi pertama, ${what}.`], notes, range, target: null };
  }

  const last = ses[ses.length - 1];
  const nSets = (tplItem && tplItem.sets) || last.sets.length;
  const daysAgo = Math.floor((Date.now() - last.t) / 864e5);
  const when = daysAgo <= 0 ? 'hari ini' : daysAgo === 1 ? 'kemarin' : daysAgo + ' hari lalu';

  // Gerakan durasi: tambah detik sedikit demi sedikit.
  if (ex.type === 'durasi') {
    const secs = last.sets.map(s => Number(s.sec) || 0);
    const best = Math.max(...secs), worst = Math.min(...secs);
    const add = best >= 60 ? 10 : 5;
    if (worst >= best * 0.9) return { kind: 'naik', title: 'Tambah durasi', short: `${best + add} detik`, target: { sec: best + add, sets: nSets }, range, notes,
      reasons: [`Sesi lalu (${when}) semua set bertahan sekitar ${best} detik dengan rapi.`, `Coba tambah ${add} detik per set. Kalau posisi mulai rusak, berhenti di situ.`] };
    return { kind: 'tetap', title: 'Ulangi durasi', short: `${best} detik tiap set`, target: { sec: best, sets: nSets }, range, notes,
      reasons: [`Sesi lalu set terlama ${best} detik, set terpendek ${worst} detik.`, 'Samakan dulu semua set di durasi itu sebelum menambah.'] };
  }

  // Beban acuan: set terberat (untuk "dibantu", bantuan paling kecil).
  const assisted = ex.type === 'bantu';
  const kgs = last.sets.map(s => Number(s.kg) || 0);
  const W = assisted ? Math.min(...kgs) : Math.max(...kgs);
  const top = last.sets.filter(s => (Number(s.kg) || 0) === W);
  const reps = top.map(s => Number(s.reps) || 0);
  const minR = Math.min(...reps);
  const rpes = top.map(s => Number(s.rpe)).filter(Boolean);
  const rpeMax = rpes.length ? Math.max(...rpes) : null;
  const lastTxt = `${kgTxt(ex, W)} × ${reps.join(', ')}${rpeMax ? ' (RPE tertinggi ' + fmtKg(rpeMax) + ')' : ''}`;
  const base = `Sesi lalu (${when}): ${lastTxt}. Rentang target ${range.lo}–${range.hi} repetisi (${range.src}).`;
  if (!rpes.length) notes.push('Isi RPE saat mencatat supaya saran lebih tepat.');
  const out = (kind, title, kg, r, reasons) => ({ kind, title, short: `${kgTxt(ex, kg)} × ${r}`, target: { kg, reps: r, sets: nSets }, range, notes, reasons: [base, ...reasons] });

  // Lama tidak latihan: jangan naik dulu.
  if (daysAgo > 14) {
    const kg = assisted ? W + step : ex.type === 'bb' ? W : Math.max(0, roundTo(W * 0.9, step));
    return out('tetap', 'Mulai lagi pelan-pelan', kg, range.lo, [`Sesi terakhir ${daysAgo} hari lalu. Mulai sedikit lebih ringan, lalu naik lagi minggu berikutnya.`]);
  }

  // Tiga sesi terakhir di beban sama tanpa kemajuan repetisi: macet.
  const atW = ses.slice(-3).filter(x => x.sets.some(s => (Number(s.kg) || 0) === W));
  if (atW.length === 3) {
    const tot = atW.map(x => x.sets.filter(s => (Number(s.kg) || 0) === W).reduce((a, s) => a + (Number(s.reps) || 0), 0));
    if (tot[2] <= tot[1] && tot[1] <= tot[0] && minR < range.hi) {
      const kg = assisted ? W + step : ex.type === 'bb' ? W : Math.max(0, roundTo(W * 0.9, step));
      return out('turun', 'Macet 3 sesi: ringankan sebentar', kg, range.hi, [
        `Tiga sesi terakhir di ${kgTxt(ex, W)} total repetisinya tidak bertambah (${tot.join(' → ')}).`,
        ex.type === 'bb' ? 'Coba variasi yang sedikit lebih mudah selama 1–2 sesi, lalu kembali.' : 'Turunkan sekitar 10% selama 1–2 sesi dengan repetisi di batas atas, lalu naik lagi. Cek juga tidur dan waktu istirahat antar set.'
      ]);
    }
  }

  // Semua set mencapai batas atas.
  if (minR >= range.hi) {
    if (rpeMax !== null && rpeMax >= 9.5) {
      return out('tetap', 'Ulangi beban yang sama', W, range.hi, [`Semua set sudah ${range.hi} repetisi, tapi terasa sangat berat (RPE ${fmtKg(rpeMax)}).`, 'Ulangi beban ini sampai terasa lebih ringan (RPE 9 ke bawah), baru naik.']);
    }
    if (assisted) {
      const kg = Math.max(0, W - step);
      return out('naik', 'Kurangi bantuan', kg, range.lo, [`Semua set mencapai ${range.hi} repetisi.`, `Kurangi bantuan ${fmtKg(step)} kg dan mulai lagi dari ${range.lo} repetisi.`]);
    }
    if (ex.type === 'bb') {
      return out('naik', W ? 'Tambah beban' : 'Tambah beban atau variasi', W + step, range.lo, [`Semua set mencapai ${range.hi} repetisi.`, W ? `Tambah ${fmtKg(step)} kg dan mulai lagi dari ${range.lo} repetisi.` : `Tambah beban ${fmtKg(step)} kg (rompi atau sabuk), atau pindah ke variasi yang lebih sulit, lalu mulai lagi dari ${range.lo} repetisi.`]);
    }
    const jump = W ? step / W : 0;
    if (jump > 0.1 && range.hi + 3 <= 20 && minR < range.hi + 3) {
      return out('tambahrep', 'Tambah repetisi dulu', W, Math.min(minR + 1, range.hi + 3), [`Semua set mencapai ${range.hi} repetisi.`, `Kenaikan ${fmtKg(step)} kg berarti +${Math.round(jump * 100)}% untuk beban ini. Tambah repetisi dulu sampai ${range.hi + 3}, baru naik beban.`]);
    }
    return out('naik', 'Naikkan beban', W + step, range.lo, [`Semua set mencapai ${range.hi} repetisi${rpeMax !== null ? ' dengan RPE ' + fmtKg(rpeMax) + ' ke bawah' : ''}.`, `Naik ${fmtKg(step)} kg dan mulai lagi dari ${range.lo} repetisi.`]);
  }

  // Ada set di bawah batas bawah.
  if (minR < range.lo) {
    const prev = ses[ses.length - 2];
    const prevLow = prev && prev.sets.some(s => (Number(s.kg) || 0) === W && (Number(s.reps) || 0) < range.lo);
    if (prevLow && ex.type !== 'bb') {
      const kg = assisted ? W + step : Math.max(0, roundTo(W * 0.9, step));
      return out('turun', 'Ringankan beban', kg, range.lo, [`Dua sesi berturut-turut ada set di bawah ${range.lo} repetisi di ${kgTxt(ex, W)}.`, assisted ? `Tambah bantuan ${fmtKg(step)} kg supaya semua set masuk rentang.` : 'Turunkan sekitar 10% supaya semua set masuk rentang dengan teknik rapi.']);
    }
    return out('tetap', 'Tetap di beban ini', W, range.lo, [`Ada set di bawah ${range.lo} repetisi.`, `Ulangi ${kgTxt(ex, W)} dan usahakan semua set mencapai ${range.lo} repetisi.`]);
  }

  // Di dalam rentang: tambah satu repetisi.
  const r = Math.min(range.hi, minR + 1);
  return out('tambahrep', 'Tambah 1 repetisi', W, r, [`Repetisi masih di dalam rentang.`, `Tetap di ${kgTxt(ex, W)} dan coba ${r} repetisi di set yang paling sedikit. Setelah semua set mencapai ${range.hi}, beban naik.`]);
}

export const KIND_ICON = { naik: '↑', tambahrep: '+1', tetap: '=', turun: '↓', baru: '•' };

// ---------------- Ringkasan mingguan ----------------
export function weeklyReport(from) {
  const to = from + WEEK;
  const cur = weekSummary(from), prev = weekSummary(from - WEEK);
  const ws = [...db.workouts.values()].filter(w => w.end && w.start >= from && w.start < to).sort((a, b) => a.start - b.start);
  const trainDays = new Set(ws.map(w => localDate(w.start))).size;

  // Rekor baru minggu ini (satu baris per gerakan, label digabung)
  const prs = new Map();
  for (const s of db.sets.values()) {
    if (!s.done || s.kind === 'pemanasan') continue;
    const w = db.workouts.get(s.workoutId);
    if (!w || !w.end || w.start < from || w.start >= to) continue;
    const labs = newRecords(s);
    if (!labs.length) continue;
    const ex = exercise(s.exId);
    if (!ex) continue;
    const cur2 = prs.get(s.exId) || { ex, labels: new Set(), best: null };
    labs.forEach(l => cur2.labels.add(l.startsWith('repetisi') ? 'repetisi' : l));
    const L = loadOf(s, ex, workoutBw(w));
    if (!cur2.best || L > cur2.best.L || (L === cur2.best.L && (s.reps || 0) > cur2.best.s.reps)) cur2.best = { s, L };
    prs.set(s.exId, cur2);
  }

  // Otot: set minggu ini, dan otot yang biasa dilatih (4 minggu sebelumnya) tapi belum minggu ini
  const mw = muscleWeek(from, to);
  const past = muscleWeek(from - 4 * WEEK, from);
  const muscles = Object.entries(mw).filter(([, v]) => v.sets >= 1).sort((a, b) => b[1].sets - a[1].sets);
  const missed = Object.entries(past).filter(([m, v]) => v.sets >= 4 && !(mw[m] && mw[m].sets >= 1)).map(([m]) => m);

  // Berat badan: rata-rata 7 hari di akhir minggu ini, minggu lalu, dua minggu lalu
  const bl = bwList();
  const endDay = d => localDate(d + 6 * 864e5 + 12 * 3600e3);
  const a0 = avg7(endDay(from), bl), a1 = avg7(endDay(from - WEEK), bl), a2 = avg7(endDay(from - 2 * WEEK), bl);
  let bwNote = null;
  if (a0 && a1 && a2 && (a1 - a0) / a1 > 0.01 && (a2 - a1) / a2 > 0.01) {
    bwNote = 'Rata-rata berat badanmu turun lebih dari 1% per minggu selama 2 minggu. Kalau ini tidak disengaja atau latihan terasa makin berat, sebaiknya bicarakan dengan dokter atau ahli gizi.';
  }

  // Rencana minggu depan: gerakan yang dilatih minggu ini
  const exIds = [...new Set(ws.flatMap(w => w.items || []))];
  const plan = exIds.map(id => ({ ex: exercise(id), sg: suggest(id, { tplId: [...ws].reverse().find(w => (w.items || []).includes(id))?.templateId }) }))
    .filter(x => x.ex && x.sg && x.sg.target);
  const order = { naik: 0, turun: 1, tambahrep: 2, tetap: 3 };
  plan.sort((a, b) => (order[a.sg.kind] ?? 9) - (order[b.sg.kind] ?? 9));

  const pct = (a, b) => b ? Math.round((a - b) / b * 100) : null;
  return { from, to, cur, prev, ws, trainDays, prs: [...prs.values()], muscles, missed, bw: { a0, a1 }, bwNote, plan, volPct: pct(cur.vol, prev.vol) };
}

export function hasWeekData(from) {
  const s = weekSummary(from);
  return s.workouts > 0 || s.bwAvg !== null || Object.values(s.metrics).some(m => m.n) || s.hDone > 0;
}
