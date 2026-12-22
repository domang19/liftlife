// LiftLife: tampilan dan alur aplikasi.
import {
  db, load, save, saveMany, remove, removeMany, setSetting, wipeAll, uid, exercise, setsOf,
  activeWorkout, finishedWorkouts, bwList, localDate, requestPersist
} from './store.js';
import { MUSCLES, TYPES } from './data.js';
import {
  e1rm, loadOf, workoutBw, setE1rm, prsFor, newRecords, avg7, weekStart, WEEK, muscleWeek,
  workoutStats, fmtKg, fmt1, fmtInt, parseNum, historySets
} from './calc.js';
import { FILES, buildFile, planImport, markExported, fmtDateTime } from './csv.js';
import {
  esc, $, toast, openSheet, closeSheet, ask, lineChart, download, fmtDate, fmtDay, fmtShort,
  fmtTime, fmtDur, monthLabel
} from './ui.js';

const ui = { hist: 'latihan', body: 'berat', weekOff: 0, bwRange: 90, picker: { q: '', m: '' } };
const app = $('#app');
const KIND_LABEL = { pemanasan: 'P', drop: 'D', gagal: 'G' };
const KIND_NAME = { biasa: 'Biasa', pemanasan: 'Pemanasan', drop: 'Drop set', gagal: 'Sampai gagal' };
const RPES = [6, 7, 7.5, 8, 8.5, 9, 9.5, 10];

// ================= Router =================
function parseHash() {
  const [view = 'beranda', arg = '', arg2 = ''] = location.hash.replace(/^#/, '').split('/');
  return { view, arg: decodeURIComponent(arg), arg2 };
}
export function go(hash) { if (location.hash === hash) render(); else location.hash = hash; }

function render() {
  const { view, arg, arg2 } = parseHash();
  const navKey = { beranda: 'beranda', latihan: 'latihan', w: 'riwayat', ex: 'riwayat', riwayat: 'riwayat', tubuh: 'tubuh', lainnya: 'lainnya', tpl: 'latihan' }[view] || 'beranda';
  document.querySelectorAll('#nav a').forEach(a => a.classList.toggle('on', a.dataset.nav === navKey));
  let html;
  try {
    switch (view) {
      case 'latihan': html = viewLatihan(); break;
      case 'riwayat': html = viewRiwayat(); break;
      case 'tubuh': html = viewTubuh(); break;
      case 'lainnya': html = viewLainnya(); break;
      case 'w': html = viewWorkout(arg, arg2); break;
      case 'ex': html = viewExercise(arg); break;
      case 'tpl': html = viewTemplate(arg); break;
      default: html = viewBeranda();
    }
  } catch (err) {
    console.error(err);
    html = `<section class="card"><p>Terjadi kesalahan saat menampilkan halaman ini.</p><p class="muted small">${esc(err.message)}</p></section>`;
  }
  app.innerHTML = html;
  const ps = $('#persist-st');
  if (ps && persistTxt) ps.textContent = persistTxt;
  tick();
}

// ================= Beranda =================
function viewBeranda() {
  const aw = activeWorkout();
  const ws = weekStart();
  const thisWeek = finishedWorkouts().filter(w => w.start >= ws);
  let sets = 0, vol = 0;
  for (const w of thisWeek) { const st = workoutStats(w, setsOf(w.id)); sets += st.n; vol += st.vol; }
  const bl = bwList();
  const last = bl[bl.length - 1];
  const a7 = avg7(localDate(), bl);
  const tpls = [...db.templates.values()].sort((a, b) => (a.order || 0) - (b.order || 0));
  const firstTs = Math.min(Infinity, ...[...db.workouts.values()].map(w => w.start), ...[...db.bodyweight.keys()].map(d => new Date(d + 'T12:00:00').getTime()));
  const since = Math.max(db.settings.lastExport || 0, isFinite(firstTs) ? firstTs : Date.now());
  const needBackup = (db.sets.size || db.bodyweight.size) && Date.now() - since > 7 * 864e5;
  return `
  <header class="top"><h1>LiftLife</h1><span class="muted">${esc(fmtDate(Date.now()))}</span></header>
  ${aw ? `<a class="banner" href="#latihan"><b>Latihan sedang berjalan</b><span>${esc(aw.name)} · <span id="elapsed" data-start="${aw.start}">${fmtDur(Date.now() - aw.start)}</span></span><span class="go">Lanjutkan</span></a>` : ''}
  ${needBackup ? `<a class="banner soft" href="#lainnya"><b>Cadangkan datamu</b><span>${db.settings.lastExport ? 'Ekspor CSV terakhir lebih dari 7 hari lalu.' : 'Datamu belum pernah diekspor.'}</span><span class="go">Ekspor</span></a>` : ''}
  <section class="card">
    <h2>Minggu ini</h2>
    <div class="stats"><div><b>${thisWeek.length}</b><span>latihan</span></div><div><b>${sets}</b><span>set</span></div><div><b>${fmtInt(vol)}</b><span>kg volume</span></div></div>
  </section>
  <section class="card">
    <h2>Berat badan</h2>
    <p class="big">${last ? fmtKg(last.kg) + ' kg' : '–'} <span class="muted small">${last ? esc(fmtDay(last.date)) : 'belum ada catatan'}</span></p>
    <p class="muted">Rata-rata 7 hari: <b>${a7 ? fmt1(a7) + ' kg' : 'butuh 3 catatan'}</b></p>
    <form class="row" data-form="bwQuick"><input id="bwq" class="inp" inputmode="decimal" placeholder="Berat hari ini (kg)" aria-label="Berat hari ini dalam kg"><button class="btn primary">Simpan</button></form>
  </section>
  <section class="card">
    <h2>Mulai latihan</h2>
    ${tpls.length ? tpls.map(t => `<div class="li"><div><b>${esc(t.name)}</b><span class="muted small">${t.items.length} gerakan${lastUsed(t.id)}</span></div><button class="btn" data-a="startTpl" data-id="${t.id}">Mulai</button></div>`).join('') : '<p class="muted">Belum ada template. Buat di menu Latihan, atau simpan latihan selesai sebagai template.</p>'}
    <button class="btn primary wide" data-a="startEmpty">Mulai latihan kosong</button>
  </section>`;
}
function lastUsed(tplId) {
  const w = finishedWorkouts().find(x => x.templateId === tplId);
  if (!w) return '';
  const days = Math.round((Date.now() - w.start) / 864e5);
  return ' · terakhir ' + (days <= 0 ? 'hari ini' : days + ' hari lalu');
}

// ================= Latihan & template =================
function viewLatihan() {
  const aw = activeWorkout();
  if (aw) return workoutEditor(aw, 'active');
  const tpls = [...db.templates.values()].sort((a, b) => (a.order || 0) - (b.order || 0));
  return `
  <header class="top"><h1>Latihan</h1></header>
  <button class="btn primary wide" data-a="startEmpty">Mulai latihan kosong</button>
  <section class="card">
    <h2>Template rutin</h2>
    ${tpls.map(t => `<div class="li">
        <a class="grow" href="#tpl/${t.id}"><b>${esc(t.name)}</b><span class="muted small">${esc(t.items.map(i => exercise(i.exId)?.name).filter(Boolean).slice(0, 3).join(', '))}${t.items.length > 3 ? ', …' : ''}</span></a>
        <button class="btn" data-a="startTpl" data-id="${t.id}">Mulai</button>
        <button class="icon" data-a="tplMenu" data-id="${t.id}" aria-label="Menu template">⋯</button>
      </div>`).join('') || '<p class="muted">Belum ada template.</p>'}
    <button class="btn wide" data-a="newTpl">+ Template baru</button>
  </section>`;
}

function viewTemplate(id) {
  const t = db.templates.get(id);
  if (!t) return `<section class="card"><p>Template tidak ditemukan.</p><a class="btn" href="#latihan">Kembali</a></section>`;
  return `
  <header class="top"><a class="back" href="#latihan" aria-label="Kembali">‹</a><h1>Ubah template</h1></header>
  <section class="card">
    <label class="lbl">Nama template<input class="inp" data-ch="tplName" data-id="${t.id}" value="${esc(t.name)}"></label>
    <p class="muted small">Perubahan tersimpan otomatis.</p>
  </section>
  ${t.items.map((it, i) => {
    const ex = exercise(it.exId);
    return `<section class="card tight">
      <div class="li"><b class="grow">${esc(ex?.name || 'Gerakan terhapus')}</b>
        <button class="icon" data-a="tplMove" data-id="${t.id}" data-i="${i}" data-d="-1" aria-label="Naikkan">↑</button>
        <button class="icon" data-a="tplMove" data-id="${t.id}" data-i="${i}" data-d="1" aria-label="Turunkan">↓</button>
        <button class="icon" data-a="tplDelItem" data-id="${t.id}" data-i="${i}" aria-label="Hapus gerakan">✕</button></div>
      <div class="grid3">
        <label class="lbl">Set<select class="inp" data-ch="tplItem" data-id="${t.id}" data-i="${i}" data-f="sets">${[1, 2, 3, 4, 5, 6, 7, 8].map(n => `<option ${n == it.sets ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
        <label class="lbl">${ex?.type === 'durasi' ? 'Detik' : 'Target rep'}<input class="inp" inputmode="numeric" data-ch="tplItem" data-id="${t.id}" data-i="${i}" data-f="reps" value="${it.reps ?? ''}"></label>
        <label class="lbl">Target RPE<select class="inp" data-ch="tplItem" data-id="${t.id}" data-i="${i}" data-f="rpe"><option value="">–</option>${RPES.map(r => `<option value="${r}" ${r == it.rpe ? 'selected' : ''}>${fmtKg(r)}</option>`).join('')}</select></label>
      </div></section>`;
  }).join('')}
  <button class="btn wide" data-a="tplAddEx" data-id="${t.id}">+ Tambah gerakan</button>
  <div class="row"><button class="btn primary grow" data-a="startTpl" data-id="${t.id}">Mulai latihan ini</button><button class="btn danger" data-a="delTpl" data-id="${t.id}">Hapus template</button></div>`;
}

// ---- Editor latihan (sedang berjalan atau mengubah latihan lama) ----
function lastSession(exId, beforeTs) {
  let best = null;
  for (const w of db.workouts.values()) {
    if (!w.end || w.start >= beforeTs || !(w.items || []).includes(exId)) continue;
    if (best && w.start <= best.w.start) continue;
    const ss = setsOf(w.id).filter(s => s.exId === exId && s.done);
    if (ss.length) best = { w, ss };
  }
  return best;
}
// Pasangkan baris sekarang dengan set sesi lalu: pemanasan ke pemanasan, kerja ke kerja.
function prevMap(rows, prev) {
  if (!prev) return {};
  const pw = prev.ss.filter(s => s.kind === 'pemanasan'), pk = prev.ss.filter(s => s.kind !== 'pemanasan');
  let iw = 0, ik = 0; const out = {};
  for (const r of rows) out[r.id] = r.kind === 'pemanasan' ? pw[iw++] : pk[ik++];
  return out;
}
function setText(s, ex) {
  if (!s) return '–';
  if (ex?.type === 'durasi') return (s.kg ? fmtKg(s.kg) + 'kg·' : '') + (s.sec || 0) + 'd';
  const kg = ex?.type === 'bb' ? (s.kg ? '+' + fmtKg(s.kg) : 'BB') : ex?.type === 'bantu' ? '-' + fmtKg(s.kg || 0) : fmtKg(s.kg);
  return kg + '×' + (s.reps ?? '–');
}

function workoutEditor(w, mode) {
  const sets = setsOf(w.id);
  const active = mode === 'active';
  const head = active
    ? `<header class="top sticky"><button class="title-btn" data-a="renameW" data-id="${w.id}">${esc(w.name)}</button><span id="elapsed" class="mono" data-start="${w.start}">${fmtDur(Date.now() - w.start)}</span><button class="btn primary" data-a="finish" data-id="${w.id}">Selesai</button></header>`
    : `<header class="top sticky"><a class="back" href="#w/${w.id}" aria-label="Kembali">‹</a><h1>Ubah latihan</h1><a class="btn primary" href="#w/${w.id}">Selesai</a></header>
       <section class="card"><label class="lbl">Nama<input class="inp" data-ch="wName" data-id="${w.id}" value="${esc(w.name)}"></label>
       <label class="lbl">Mulai<input class="inp" type="datetime-local" data-ch="wStart" data-id="${w.id}" value="${toLocalInput(w.start)}"></label>
       <label class="lbl">Durasi (menit)<input class="inp" inputmode="numeric" data-ch="wDur" data-id="${w.id}" value="${Math.round((w.end - w.start) / 60000)}"></label></section>`;
  const blocks = (w.items || []).map((exId, idx) => {
    const ex = exercise(exId);
    const rows = sets.filter(s => s.exId === exId);
    const prev = prevMap(rows, lastSession(exId, w.start));
    let n = 0;
    const repHead = ex?.type === 'durasi' ? 'Detik' : 'Rep';
    const kgHead = ex?.type === 'bb' ? '+kg' : ex?.type === 'bantu' ? '−kg' : 'kg';
    const note = (w.notes || {})[exId];
    return `<section class="card ex" data-ex="${exId}">
      <div class="ex-head"><a href="#ex/${exId}" class="grow"><b>${esc(ex?.name || 'Gerakan terhapus')}</b></a><button class="icon" data-a="exMenu" data-w="${w.id}" data-ex="${exId}" aria-label="Menu gerakan">⋯</button></div>
      ${note ? `<p class="note">${esc(note)}</p>` : ''}
      <div class="sets">
        <div class="sr hd"><span>Set</span><span>Lalu</span><span>${kgHead}</span><span>${repHead}</span><span>RPE</span><span></span></div>
        ${rows.map(s => {
          const lab = KIND_LABEL[s.kind] || String(++n);
          const repV = ex?.type === 'durasi' ? (s.sec ?? '–') : (s.reps ?? '–');
          const kgV = (s.kg === null || s.kg === undefined || s.kg === '') ? (ex?.type === 'bb' || ex?.type === 'durasi' ? '0' : '–') : fmtKg(s.kg);
          return `<div class="sr ${s.done ? 'done' : ''}" data-set="${s.id}">
            <button class="k k-${s.kind}" data-a="cycleKind" data-id="${s.id}" aria-label="Jenis set: ${KIND_NAME[s.kind]}">${lab}</button>
            <span class="prev">${esc(setText(prev[s.id], ex))}</span>
            <button class="v" data-a="editSet" data-id="${s.id}" data-f="kg">${kgV}</button>
            <button class="v" data-a="editSet" data-id="${s.id}" data-f="reps">${repV}</button>
            <button class="v rpe" data-a="editSet" data-id="${s.id}" data-f="rpe">${s.rpe ? fmtKg(s.rpe) : '·'}</button>
            <button class="tick" data-a="tickSet" data-id="${s.id}" aria-label="${s.done ? 'Batalkan centang' : 'Catat set'}">✓</button>
          </div>`;
        }).join('')}
      </div>
      <button class="btn ghost wide" data-a="addSet" data-w="${w.id}" data-ex="${exId}">+ Set</button>
    </section>`;
  }).join('');
  return `${head}
  ${blocks || '<p class="muted center">Belum ada gerakan. Tambahkan gerakan pertama.</p>'}
  <button class="btn wide" data-a="addEx" data-w="${w.id}">+ Tambah gerakan</button>
  ${active ? `<button class="btn danger-link wide" data-a="discardW" data-id="${w.id}">Batalkan latihan</button>` : `<button class="btn danger-link wide" data-a="delW" data-id="${w.id}">Hapus latihan ini</button>`}`;
}
function toLocalInput(ts) {
  const d = new Date(ts);
  const p = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

// Buat baris set untuk gerakan yang baru ditambahkan ke latihan.
function makeSets(w, exId, tplItem) {
  const prev = lastSession(exId, w.start);
  const existing = setsOf(w.id);
  let order = existing.length ? Math.max(...existing.map(s => s.order)) + 1 : 0;
  const out = [];
  const mk = (p, kind, reps) => ({ id: uid(), workoutId: w.id, exId, order: order++, kind, kg: p?.kg ?? null, reps: reps ?? p?.reps ?? null, sec: p?.sec ?? null, rpe: null, done: false, at: null });
  if (tplItem) {
    const work = prev ? prev.ss.filter(s => s.kind !== 'pemanasan') : [];
    for (let i = 0; i < (tplItem.sets || 3); i++) {
      const p = work[i] || work[work.length - 1];
      const s = mk(p, 'biasa', p ? p.reps : tplItem.reps);
      if (!p && exercise(exId)?.type === 'durasi') { s.sec = tplItem.reps ?? null; s.reps = null; }
      out.push(s);
    }
  } else if (prev) {
    for (const p of prev.ss) out.push(mk(p, p.kind === 'pemanasan' ? 'pemanasan' : 'biasa'));
  } else {
    for (let i = 0; i < 3; i++) out.push(mk(null, 'biasa'));
  }
  return out;
}

async function startWorkout(tpl) {
  if (activeWorkout()) { toast('Selesaikan latihan yang sedang berjalan dulu.'); go('#latihan'); return; }
  const w = { id: uid(), name: tpl ? tpl.name : 'Latihan ' + fmtDate(Date.now(), false), templateId: tpl?.id || null, start: Date.now(), end: null, note: '', items: [], notes: {}, bw: 0 };
  const bl = bwList(); if (bl.length) w.bw = bl[bl.length - 1].kg;
  const sets = [];
  if (tpl) for (const it of tpl.items) {
    if (!exercise(it.exId)) continue;
    w.items.push(it.exId);
    sets.push(...makeSets({ ...w }, it.exId, it));
    // urutan lanjut
    sets.forEach((s, i) => { s.order = i; });
  }
  await save('workouts', w);
  await saveMany('sets', sets);
  requestPersist();
  go('#latihan');
}

// ================= Riwayat =================
function viewRiwayat() {
  const seg = ['latihan', 'gerakan', 'otot'];
  const names = { latihan: 'Latihan', gerakan: 'Gerakan', otot: 'Otot' };
  let body = '';
  if (ui.hist === 'latihan') {
    const ws = finishedWorkouts();
    let month = '';
    body = ws.map(w => {
      const st = workoutStats(w, setsOf(w.id));
      const m = monthLabel(w.start);
      const hd = m !== month ? `<h3 class="month">${esc(m)}</h3>` : '';
      month = m;
      return `${hd}<a class="li card tight" href="#w/${w.id}"><div class="grow"><b>${esc(w.name)}</b><span class="muted small">${esc(fmtDate(w.start))} · ${fmtTime(w.start)} · ${Math.round((w.end - w.start) / 60000)} menit</span></div><div class="right"><b>${st.n}</b><span class="muted small">set</span></div><div class="right"><b>${fmtInt(st.vol)}</b><span class="muted small">kg</span></div></a>`;
    }).join('') || '<p class="muted center">Belum ada latihan selesai.</p>';
  } else if (ui.hist === 'gerakan') {
    const used = new Map();
    for (const s of db.sets.values()) if (s.done) used.set(s.exId, (used.get(s.exId) || 0) + 1);
    const list = [...used.keys()].map(id => exercise(id)).filter(Boolean).sort((a, b) => a.name.localeCompare(b.name));
    body = list.map(ex => {
      const pr = prsFor(ex.id);
      const best = ex.type === 'durasi' ? (pr.dur ? pr.dur.v + ' detik' : '–') : (pr.e1 ? '1RM est. ' + fmt1(pr.e1.v) + ' kg' : '–');
      return `<a class="li card tight" href="#ex/${ex.id}"><div class="grow"><b>${esc(ex.name)}</b><span class="muted small">${esc(ex.primary)} · ${used.get(ex.id)} set</span></div><span class="small">${esc(best)}</span></a>`;
    }).join('') || '<p class="muted center">Belum ada gerakan yang dicatat.</p>';
  } else {
    const from = weekStart() + ui.weekOff * WEEK, to = from + WEEK;
    const m = muscleWeek(from, to);
    const rows = Object.entries(m).sort((a, b) => b[1].sets - a[1].sets);
    const max = Math.max(1, ...rows.map(r => r[1].sets));
    body = `<div class="weeknav"><button class="icon" data-a="week" data-d="-1" aria-label="Minggu sebelumnya">‹</button><b>${esc(fmtShort(from))} – ${esc(fmtShort(to - 1))}</b><button class="icon" data-a="week" data-d="1" ${ui.weekOff >= 0 ? 'disabled' : ''} aria-label="Minggu berikutnya">›</button></div>
    <section class="card">${rows.map(([name, v]) => `<div class="bar-row"><span class="bar-l">${esc(name)}</span><span class="bar"><i style="width:${(v.sets / max * 100).toFixed(0)}%"></i></span><span class="bar-v">${fmtKg(v.sets)} set<br><span class="muted small">${fmtInt(v.vol)} kg</span></span></div>`).join('') || '<p class="muted">Tidak ada latihan pada minggu ini.</p>'}
    <p class="muted small">Otot utama dihitung penuh, otot pendukung setengah. Set pemanasan tidak dihitung.</p></section>`;
  }
  return `<header class="top"><h1>Riwayat</h1></header>
  <div class="seg">${seg.map(s => `<button class="${ui.hist === s ? 'on' : ''}" data-a="hist" data-v="${s}">${names[s]}</button>`).join('')}</div>
  ${body}`;
}

function viewWorkout(id, mode) {
  const w = db.workouts.get(id);
  if (!w) return `<section class="card"><p>Latihan tidak ditemukan.</p><a class="btn" href="#riwayat">Kembali</a></section>`;
  if (!w.end) { setTimeout(() => go('#latihan')); return ''; }
  if (mode === 'ubah') return workoutEditor(w, 'edit');
  const sets = setsOf(w.id);
  const st = workoutStats(w, sets);
  const blocks = (w.items || []).map(exId => {
    const ex = exercise(exId);
    const rows = sets.filter(s => s.exId === exId && s.done);
    if (!rows.length) return '';
    let n = 0;
    return `<section class="card tight"><a href="#ex/${exId}"><b>${esc(ex?.name || 'Gerakan terhapus')}</b></a>
      ${(w.notes || {})[exId] ? `<p class="note">${esc(w.notes[exId])}</p>` : ''}
      ${rows.map(s => { const lab = KIND_LABEL[s.kind] || String(++n); const e = setE1rm(s, ex, workoutBw(w)); return `<div class="li small"><span class="k k-${s.kind} sm">${lab}</span><span class="grow">${esc(setText(s, ex))}${s.rpe ? ' @' + fmtKg(s.rpe) : ''}</span><span class="muted">${e ? '1RM ' + fmt1(e) : ''}</span></div>`; }).join('')}
    </section>`;
  }).join('');
  return `<header class="top"><a class="back" href="#riwayat" aria-label="Kembali">‹</a><h1>${esc(w.name)}</h1></header>
  <section class="card"><p class="muted">${esc(fmtDate(w.start))} · ${fmtTime(w.start)}–${fmtTime(w.end)}</p>
  <div class="stats"><div><b>${Math.round((w.end - w.start) / 60000)}</b><span>menit</span></div><div><b>${st.n}</b><span>set</span></div><div><b>${fmtInt(st.vol)}</b><span>kg volume</span></div></div>
  ${w.note ? `<p class="note">${esc(w.note)}</p>` : ''}</section>
  ${blocks || '<p class="muted center">Tidak ada set tercatat.</p>'}
  <div class="row"><a class="btn grow" href="#w/${w.id}/ubah">Ubah</a><button class="btn grow" data-a="saveAsTpl" data-id="${w.id}">Simpan sebagai template</button></div>
  <button class="btn danger-link wide" data-a="delW" data-id="${w.id}">Hapus latihan ini</button>`;
}

function viewExercise(id) {
  const ex = exercise(id);
  if (!ex) return `<section class="card"><p>Gerakan tidak ditemukan.</p><a class="btn" href="#riwayat">Kembali</a></section>`;
  const pr = prsFor(id);
  const hist = historySets(id);
  // Nilai terbaik per latihan untuk grafik
  const perW = new Map();
  for (const { s, w } of hist) {
    const v = ex.type === 'durasi' ? (Number(s.sec) || 0) : setE1rm(s, ex, workoutBw(w));
    if (!v) continue;
    const cur = perW.get(w.id);
    if (!cur || v > cur.y) perW.set(w.id, { x: w.start, y: v });
  }
  const pts = [...perW.values()].sort((a, b) => a.x - b.x);
  const prLine = (label, p, f) => p ? `<div class="li small"><span class="grow">${label}</span><b>${f(p)}</b><span class="muted">${esc(fmtShort(p.w.start))}</span></div>` : '';
  const isDur = ex.type === 'durasi';
  const byW = [];
  const seen = new Map();
  for (const { s, w } of hist) { if (!seen.has(w.id)) { seen.set(w.id, []); byW.push(w); } seen.get(w.id).push(s); }
  byW.reverse();
  return `<header class="top"><a class="back" href="javascript:history.back()" aria-label="Kembali">‹</a><h1>${esc(ex.name)}</h1><button class="icon" data-a="editEx" data-id="${ex.id}" aria-label="Ubah gerakan">✎</button></header>
  <section class="card"><p class="muted">${esc(TYPES[ex.type])}<br>Otot utama: <b>${esc(ex.primary)}</b>${ex.secondary?.length ? ' · pendukung: ' + esc(ex.secondary.join(', ')) : ''}<br>Istirahat: ${ex.rest} detik</p></section>
  <section class="card"><h2>Rekor pribadi</h2>
    ${isDur ? prLine('Durasi terlama', pr.dur, p => p.v + ' detik') : `
    ${prLine('Beban terberat', pr.load, p => fmtKg(p.v) + ' kg × ' + p.s.reps)}
    ${prLine('Estimasi 1RM', pr.e1, p => fmt1(p.v) + ' kg')}
    ${prLine('Volume set terbesar', pr.vol, p => fmtInt(p.v) + ' kg')}
    ${prLine('Repetisi terbanyak', pr.reps, p => p.v + ' rep')}`}
    ${!hist.length ? '<p class="muted">Belum ada set tercatat.</p>' : ''}
  </section>
  <section class="card"><h2>${isDur ? 'Durasi terbaik per latihan' : 'Estimasi 1RM per latihan'}</h2>
    ${lineChart([{ pts, cls: 'line' }, { pts, cls: 'dots' }], { yFmt: v => fmtKg(Math.round(v)), xFmt: fmtShort })}</section>
  <section class="card"><h2>Riwayat</h2>
    ${byW.map(w => `<a class="li small" href="#w/${w.id}"><span>${esc(fmtShort(w.start))}</span><span class="grow">${seen.get(w.id).map(s => esc(setText(s, ex)) + (s.rpe ? '@' + fmtKg(s.rpe) : '')).join(', ')}</span></a>`).join('') || '<p class="muted">–</p>'}
  </section>`;
}

// ================= Tubuh =================
function viewTubuh() {
  const seg = `<div class="seg"><button class="${ui.body === 'berat' ? 'on' : ''}" data-a="body" data-v="berat">Berat badan</button><button class="${ui.body === 'lingkar' ? 'on' : ''}" data-a="body" data-v="lingkar">Lingkar tubuh</button></div>`;
  const today = localDate();
  if (ui.body === 'berat') {
    const bl = bwList();
    const last = bl[bl.length - 1];
    const a7 = avg7(today, bl);
    const since = localDate(Date.now() - ui.bwRange * 864e5);
    const inRange = bl.filter(e => e.date >= since);
    const toX = d => new Date(d + 'T12:00:00').getTime();
    const avgPts = inRange.map(e => ({ x: toX(e.date), y: avg7(e.date, bl) })).filter(p => p.y);
    return `<header class="top"><h1>Tubuh</h1></header>${seg}
    <section class="card">
      <form class="stack" data-form="bwAdd">
        <div class="grid2"><label class="lbl">Tanggal<input class="inp" type="date" id="bw-date" value="${today}" max="${today}"></label>
        <label class="lbl">Berat (kg)<input class="inp" id="bw-kg" inputmode="decimal" placeholder="mis. 72,4"></label></div>
        <button class="btn primary wide">Simpan berat</button>
      </form>
    </section>
    <section class="card">
      <div class="stats"><div><b>${last ? fmtKg(last.kg) : '–'}</b><span>terakhir (kg)</span></div><div><b>${a7 ? fmt1(a7) : '–'}</b><span>rata-rata 7 hari</span></div></div>
      <div class="seg sm">${[30, 90, 365].map(r => `<button class="${ui.bwRange === r ? 'on' : ''}" data-a="bwRange" data-v="${r}">${r === 365 ? '1 tahun' : r + ' hari'}</button>`).join('')}</div>
      ${lineChart([{ pts: inRange.map(e => ({ x: toX(e.date), y: e.kg })), cls: 'dots' }, { pts: avgPts, cls: 'avg' }], { yFmt: v => fmt1(v), xFmt: fmtShort })}
      <p class="muted small"><span class="key dot"></span> catatan harian <span class="key avg"></span> rata-rata 7 hari</p>
    </section>
    <section class="card"><h2>Catatan</h2>
      ${[...bl].reverse().slice(0, 60).map(e => { const a = avg7(e.date, bl); return `<div class="li"><span class="grow">${esc(fmtDay(e.date))}</span><b>${fmtKg(e.kg)} kg</b><span class="muted small">${a ? 'rata² ' + fmt1(a) : ''}</span><button class="icon" data-a="editBw" data-id="${e.date}" aria-label="Ubah">✎</button></div>`; }).join('') || '<p class="muted">Belum ada catatan.</p>'}
    </section>`;
  }
  // Lingkar
  const ms = [...db.measurements.values()].sort((a, b) => a.date < b.date ? 1 : a.date > b.date ? -1 : 0);
  const sites = db.settings.sites;
  const latest = sites.map(site => {
    const list = ms.filter(m => m.site === site);
    return { site, cur: list[0], prev: list[1] };
  }).filter(x => x.cur);
  return `<header class="top"><h1>Tubuh</h1></header>${seg}
  <section class="card">
    <form class="stack" data-form="measAdd">
      <label class="lbl">Bagian<select class="inp" id="m-site">${sites.map(s => `<option>${esc(s)}</option>`).join('')}<option value="__new">+ Bagian baru…</option></select></label>
      <div class="grid2"><label class="lbl">Tanggal<input class="inp" type="date" id="m-date" value="${today}" max="${today}"></label>
      <label class="lbl">Lingkar (cm)<input class="inp" id="m-cm" inputmode="decimal" placeholder="mis. 81,5"></label></div>
      <button class="btn primary wide">Simpan lingkar</button>
    </form>
  </section>
  <section class="card"><h2>Terakhir</h2>
    ${latest.map(x => { const d = x.prev ? x.cur.cm - x.prev.cm : null; return `<div class="li"><span class="grow">${esc(x.site)}</span><b>${fmtKg(x.cur.cm)} cm</b><span class="muted small">${d === null ? '' : (d > 0 ? '+' : '') + fmt1(d)}</span></div>`; }).join('') || '<p class="muted">Belum ada catatan.</p>'}
  </section>
  <section class="card"><h2>Semua catatan</h2>
    ${ms.slice(0, 100).map(m => `<div class="li"><span class="muted small">${esc(fmtShort(new Date(m.date + 'T12:00:00').getTime()))}</span><span class="grow">${esc(m.site)}</span><b>${fmtKg(m.cm)} cm</b><button class="icon" data-a="editMeas" data-id="${m.id}" aria-label="Ubah">✎</button></div>`).join('') || '<p class="muted">–</p>'}
  </section>`;
}

// ================= Lainnya =================
function viewLainnya() {
  const s = db.settings;
  const opt = (vals, cur, fmt = v => v) => vals.map(v => `<option value="${v}" ${v == cur ? 'selected' : ''}>${esc(fmt(v))}</option>`).join('');
  return `<header class="top"><h1>Lainnya</h1></header>
  <section class="card"><h2>Tampilan</h2>
    <div class="seg">${[['auto', 'Ikut HP'], ['light', 'Terang'], ['dark', 'Gelap']].map(([v, l]) => `<button class="${s.theme === v ? 'on' : ''}" data-a="theme" data-v="${v}">${l}</button>`).join('')}</div>
  </section>
  <section class="card"><h2>Latihan</h2>
    <label class="lbl">Kenaikan beban per ketukan<select class="inp" data-ch="setStep">${opt([0.5, 1, 1.25, 2, 2.5, 5], s.step, v => fmtKg(v) + ' kg')}</select></label>
    <label class="lbl">Istirahat bawaan gerakan baru<select class="inp" data-ch="setRest">${opt([30, 45, 60, 75, 90, 120, 150, 180, 240, 300], s.rest, v => fmtDur(v * 1000))}</select></label>
    <button class="btn wide" data-a="manageEx">Kelola daftar gerakan</button>
  </section>
  <section class="card"><h2>Data</h2>
    <p class="muted small">Semua data hanya tersimpan di HP ini. Ekspor terakhir: ${s.lastExport ? esc(fmtDate(s.lastExport)) : 'belum pernah'}.</p>
    <button class="btn primary wide" data-a="exportAll">Ekspor semua (CSV)</button>
    <div class="chips">${Object.entries(FILES).map(([k, f]) => `<button class="chip" data-a="export1" data-k="${k}">${esc(f.label)}</button>`).join('')}</div>
    <label class="btn wide filebtn">Impor CSV<input type="file" id="imp" accept=".csv,text/csv" multiple hidden></label>
    <p class="muted small" id="persist-st">Memeriksa penyimpanan permanen…</p>
    <button class="btn danger-link wide" data-a="wipe">Hapus semua data</button>
  </section>
  <section class="card"><h2>Privasi</h2><p class="muted small">LiftLife tidak memakai akun, server, iklan, atau analitik. Aplikasi tidak mengirim data ke mana pun; ekspor hanya membuat file di HP-mu. Data bisa hilang kalau data browser atau aplikasi ini dihapus, jadi ekspor secara rutin.</p>
  <p class="muted small">LiftLife versi 1.0 (Tahap 1)</p></section>`;
}

// ================= Lembar: pilih gerakan =================
function pickExercise(onPick) {
  const draw = body => {
    const q = ui.picker.q.toLowerCase(), m = ui.picker.m;
    const list = [...db.exercises.values()].filter(e => !e.archived && (!q || e.name.toLowerCase().includes(q)) && (!m || e.primary === m || (e.secondary || []).includes(m)))
      .sort((a, b) => a.name.localeCompare(b.name));
    body.querySelector('#pk-list').innerHTML = list.map(e => `<button class="li pick" data-pick="${e.id}"><b>${esc(e.name)}</b><span class="muted small">${esc(e.primary)}${e.custom ? ' · kustom' : ''}</span></button>`).join('') || '<p class="muted">Tidak ada yang cocok.</p>';
  };
  openSheet(`<h3>Pilih gerakan</h3>
    <input class="inp" id="pk-q" placeholder="Cari gerakan" value="${esc(ui.picker.q)}" aria-label="Cari gerakan">
    <div class="chips scroll">${['', ...MUSCLES].map(mu => `<button class="chip ${ui.picker.m === mu ? 'on' : ''}" data-mu="${esc(mu)}">${esc(mu || 'Semua')}</button>`).join('')}</div>
    <button class="btn wide" id="pk-new">+ Gerakan baru</button>
    <div id="pk-list" class="pk-list"></div>`, body => {
    draw(body);
    body.querySelector('#pk-q').addEventListener('input', e => { ui.picker.q = e.target.value; draw(body); });
    body.addEventListener('click', e => {
      const mu = e.target.closest('[data-mu]');
      if (mu) { ui.picker.m = mu.dataset.mu; body.querySelectorAll('[data-mu]').forEach(b => b.classList.toggle('on', b === mu)); draw(body); return; }
      const p = e.target.closest('[data-pick]');
      if (p) { closeSheet(); onPick(p.dataset.pick); return; }
      if (e.target.closest('#pk-new')) exerciseForm(null, id => onPick(id));
    });
  }, { tall: true });
}

// ================= Lembar: form gerakan =================
function exerciseForm(id, onSaved) {
  const ex = id ? exercise(id) : { name: ui.picker.q || '', primary: 'Dada', secondary: [], type: 'beban', rest: db.settings.rest, custom: true, archived: false };
  const used = id ? [...db.sets.values()].filter(s => s.exId === id).length : 0;
  openSheet(`<h3>${id ? 'Ubah gerakan' : 'Gerakan baru'}</h3>
    <label class="lbl">Nama<input class="inp" id="ef-name" value="${esc(ex.name)}"></label>
    <label class="lbl">Jenis<select class="inp" id="ef-type">${Object.entries(TYPES).map(([k, v]) => `<option value="${k}" ${k === ex.type ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select></label>
    <label class="lbl">Otot utama<select class="inp" id="ef-primary">${MUSCLES.map(m => `<option ${m === ex.primary ? 'selected' : ''}>${esc(m)}</option>`).join('')}</select></label>
    <p class="lbl">Otot pendukung</p>
    <div class="chips">${MUSCLES.filter(m => m !== 'Lainnya').map(m => `<button class="chip ${ex.secondary.includes(m) ? 'on' : ''}" data-sec="${esc(m)}">${esc(m)}</button>`).join('')}</div>
    <label class="lbl">Waktu istirahat<select class="inp" id="ef-rest">${[30, 45, 60, 75, 90, 120, 150, 180, 240, 300].map(v => `<option value="${v}" ${v == ex.rest ? 'selected' : ''}>${fmtDur(v * 1000)}</option>`).join('')}</select></label>
    <button class="btn primary wide" id="ef-save">Simpan</button>
    ${id ? `<button class="btn wide" id="ef-arch">${ex.archived ? 'Pulihkan dari arsip' : 'Arsipkan (sembunyikan dari daftar)'}</button>
    ${used ? `<p class="muted small">Gerakan ini dipakai di ${used} set, jadi hanya bisa diarsipkan supaya riwayatmu tetap utuh.</p>` : `<button class="btn danger-link wide" id="ef-del">Hapus gerakan</button>`}` : ''}`, body => {
    body.addEventListener('click', async e => {
      const sec = e.target.closest('[data-sec]');
      if (sec) { sec.classList.toggle('on'); return; }
      if (e.target.closest('#ef-save')) {
        const name = body.querySelector('#ef-name').value.trim();
        if (!name) { toast('Nama gerakan belum diisi.'); return; }
        const dup = [...db.exercises.values()].find(x => x.name.toLowerCase() === name.toLowerCase() && x.id !== id);
        if (dup) { toast('Nama itu sudah ada di daftar.'); return; }
        const obj = { ...ex, id: id || uid(), name, type: body.querySelector('#ef-type').value, primary: body.querySelector('#ef-primary').value,
          secondary: [...body.querySelectorAll('[data-sec].on')].map(b => b.dataset.sec), rest: Number(body.querySelector('#ef-rest').value) };
        obj.secondary = obj.secondary.filter(m => m !== obj.primary);
        await save('exercises', obj);
        closeSheet(); toast('Gerakan disimpan.'); render();
        if (onSaved) onSaved(obj.id);
      }
      if (e.target.closest('#ef-arch')) { await save('exercises', { ...ex, archived: !ex.archived }); closeSheet(); toast(ex.archived ? 'Gerakan dipulihkan.' : 'Gerakan diarsipkan.'); render(); }
      if (e.target.closest('#ef-del')) {
        if (!(await ask(`Hapus gerakan "${ex.name}"?`, 'Hapus', true))) return;
        await remove('exercises', id);
        for (const t of db.templates.values()) if (t.items.some(i => i.exId === id)) await save('templates', { ...t, items: t.items.filter(i => i.exId !== id) });
        closeSheet(); toast('Gerakan dihapus.');
        if (parseHash().view === 'ex') go('#riwayat'); else render();
      }
    });
  });
}

function manageExercises() {
  const draw = body => {
    const q = (body.querySelector('#me-q')?.value || '').toLowerCase();
    const list = [...db.exercises.values()].filter(e => !q || e.name.toLowerCase().includes(q)).sort((a, b) => a.archived - b.archived || a.name.localeCompare(b.name));
    body.querySelector('#me-list').innerHTML = list.map(e => `<button class="li pick" data-edit="${e.id}"><b>${esc(e.name)}</b><span class="muted small">${esc(e.primary)}${e.custom ? ' · kustom' : ''}${e.archived ? ' · diarsipkan' : ''}</span></button>`).join('');
  };
  openSheet(`<h3>Daftar gerakan</h3><input class="inp" id="me-q" placeholder="Cari" aria-label="Cari gerakan"><button class="btn wide" id="me-new">+ Gerakan baru</button><div id="me-list" class="pk-list"></div>`, body => {
    draw(body);
    body.querySelector('#me-q').addEventListener('input', () => draw(body));
    body.addEventListener('click', e => {
      const b = e.target.closest('[data-edit]');
      if (b) exerciseForm(b.dataset.edit);
      if (e.target.closest('#me-new')) exerciseForm(null);
    });
  }, { tall: true });
}

// ================= Lembar: ubah set (inti 3 ketukan) =================
function editSet(id, focus) {
  const s = db.sets.get(id);
  if (!s) return;
  const ex = exercise(s.exId);
  const w = db.workouts.get(s.workoutId);
  const step = Number(db.settings.step) || 2.5;
  const isDur = ex?.type === 'durasi';
  const kgLabel = ex?.type === 'bb' ? 'Beban tambahan (kg)' : ex?.type === 'bantu' ? 'Bantuan (kg)' : isDur ? 'Beban (kg, boleh kosong)' : 'Beban (kg)';
  const repLabel = isDur ? 'Durasi (detik)' : 'Repetisi';
  const repStep = isDur ? 5 : 1;
  let rpe = s.rpe || null;
  const rows = setsOf(s.workoutId).filter(x => x.exId === s.exId);
  const idx = rows.findIndex(x => x.id === id) + 1;
  openSheet(`<h3>${esc(ex?.name || '')} · set ${idx}</h3>
    <p class="lbl">${kgLabel}</p>
    <div class="stepper"><button class="stp" data-st="kg" data-d="${-step}">−${fmtKg(step)}</button><input class="inp num" id="es-kg" inputmode="decimal" value="${s.kg ?? ''}" aria-label="${kgLabel}"><button class="stp" data-st="kg" data-d="${step}">+${fmtKg(step)}</button></div>
    <p class="lbl">${repLabel}</p>
    <div class="stepper"><button class="stp" data-st="rep" data-d="${-repStep}">−${repStep}</button><input class="inp num" id="es-rep" inputmode="numeric" value="${(isDur ? s.sec : s.reps) ?? ''}" aria-label="${repLabel}"><button class="stp" data-st="rep" data-d="${repStep}">+${repStep}</button></div>
    <p class="lbl">RPE (seberat apa, 10 = tidak bisa tambah repetisi)</p>
    <div class="chips rpe-chips">${RPES.map(r => `<button class="chip ${r == rpe ? 'on' : ''}" data-rpe="${r}">${fmtKg(r)}</button>`).join('')}<button class="chip ${!rpe ? 'on' : ''}" data-rpe="">–</button></div>
    <button class="btn primary wide big-btn" id="es-save">${s.done ? 'Simpan' : 'Catat set'}</button>
    <button class="btn danger-link wide" id="es-del">Hapus set ini</button>`, body => {
    if (focus === 'kg' || focus === 'reps') { /* tanpa autofocus supaya keyboard tidak muncul */ }
    body.addEventListener('click', async e => {
      const st = e.target.closest('[data-st]');
      if (st) {
        const inp = body.querySelector(st.dataset.st === 'kg' ? '#es-kg' : '#es-rep');
        const cur = parseNum(inp.value);
        let v = (isNaN(cur) ? 0 : cur) + Number(st.dataset.d);
        v = Math.max(0, Math.round(v * 100) / 100);
        inp.value = String(v).replace('.', ',');
        return;
      }
      const rp = e.target.closest('[data-rpe]');
      if (rp) { rpe = rp.dataset.rpe ? Number(rp.dataset.rpe) : null; body.querySelectorAll('[data-rpe]').forEach(b => b.classList.toggle('on', b === rp)); return; }
      if (e.target.closest('#es-save')) {
        const kg = parseNum(body.querySelector('#es-kg').value);
        const rep = parseNum(body.querySelector('#es-rep').value);
        if (!isNaN(kg) && (kg < 0 || kg > 1000)) { toast('Beban tidak masuk akal.'); return; }
        if (isNaN(rep) || rep <= 0) { toast(isDur ? 'Isi durasi dalam detik.' : 'Isi jumlah repetisi.'); return; }
        if (!isDur && ex?.type === 'beban' && isNaN(kg)) { toast('Isi bebannya.'); return; }
        const wasDone = s.done;
        const upd = { ...s, kg: isNaN(kg) ? null : kg, rpe, done: true, at: s.at || Date.now() };
        if (isDur) { upd.sec = Math.round(rep); upd.reps = null; } else upd.reps = Math.round(rep);
        await save('sets', upd);
        closeSheet();
        await afterDone(upd, wasDone, w);
        render();
      }
      if (e.target.closest('#es-del')) {
        await remove('sets', id);
        closeSheet(); toast('Set dihapus.'); render();
      }
    });
  });
}

async function fillNext(s) {
  // Set berikutnya pada gerakan yang sama yang masih kosong diisi angka set ini, supaya cukup 1 ketukan.
  const empty = v => v === null || v === undefined || v === '';
  const later = setsOf(s.workoutId).filter(x => x.exId === s.exId && x.order > s.order && !x.done && x.kind === s.kind
    && (empty(x.kg) || (empty(x.reps) && empty(x.sec))));
  if (later.length) await saveMany('sets', later.map(x => ({
    ...x, kg: empty(x.kg) ? s.kg : x.kg,
    reps: empty(x.reps) && empty(x.sec) ? s.reps : x.reps, sec: empty(x.reps) && empty(x.sec) ? s.sec : x.sec
  })));
}
async function afterDone(s, wasDone, w) {
  if (!wasDone) await fillNext(s);
  if (!wasDone && w && !w.end) startRest(exercise(s.exId));
  const recs = newRecords(s);
  if (recs.length) toast('Rekor baru: ' + recs.join(', ') + '!', 3500);
}

// ================= Timer istirahat =================
let rest = JSON.parse(localStorage.getItem('ll-rest') || 'null');
function saveRest() { rest ? localStorage.setItem('ll-rest', JSON.stringify(rest)) : localStorage.removeItem('ll-rest'); }
function startRest(ex) {
  const sec = ex?.rest || db.settings.rest || 120;
  rest = { end: Date.now() + sec * 1000, total: sec, name: ex?.name || '', fired: false };
  saveRest(); tick();
}
let audioCtx = null;
function beep() {
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const o = audioCtx.createOscillator(), g = audioCtx.createGain();
    o.frequency.value = 880; g.gain.value = 0.15;
    o.connect(g); g.connect(audioCtx.destination);
    o.start(); o.stop(audioCtx.currentTime + 0.25);
  } catch (e) { /* abaikan */ }
}
let ready = false; // timer tidak boleh menilai latihan aktif sebelum data selesai dimuat
function tick() {
  if (!ready) return;
  const el = $('#elapsed');
  if (el) el.textContent = fmtDur(Date.now() - Number(el.dataset.start));
  const bar = $('#restbar');
  if (rest && !activeWorkout()) { rest = null; saveRest(); }
  if (!rest) { bar.hidden = true; document.body.classList.remove('has-rest'); return; }
  const left = rest.end - Date.now();
  bar.hidden = false; document.body.classList.add('has-rest');
  if (left <= 0) {
    if (!rest.fired) { rest.fired = true; saveRest(); try { navigator.vibrate && navigator.vibrate([200, 100, 200]); } catch (e) { } beep(); }
    $('#rest-t').textContent = 'Istirahat selesai';
    $('#rest-p').style.width = '100%';
    if (left < -8000) { rest = null; saveRest(); bar.hidden = true; document.body.classList.remove('has-rest'); }
    return;
  }
  $('#rest-t').textContent = 'Istirahat ' + fmtDur(left);
  $('#rest-p').style.width = (100 - left / (rest.total * 1000) * 100).toFixed(1) + '%';
}
setInterval(tick, 250);

// ================= Aksi (klik) =================
const A = {
  async startEmpty() { await startWorkout(null); },
  async startTpl(d) { const t = db.templates.get(d.id); if (t) await startWorkout(t); },
  async newTpl() {
    const t = { id: uid(), name: 'Template baru', order: db.templates.size, items: [] };
    await save('templates', t); go('#tpl/' + t.id);
  },
  tplMenu(d) {
    const t = db.templates.get(d.id);
    openSheet(`<h3>${esc(t.name)}</h3><a class="btn wide" href="#tpl/${t.id}" id="tm-edit">Ubah</a><button class="btn wide" id="tm-copy">Salin</button><button class="btn danger-link wide" id="tm-del">Hapus</button>`, body => {
      body.querySelector('#tm-edit').addEventListener('click', () => closeSheet());
      body.querySelector('#tm-copy').addEventListener('click', async () => {
        await save('templates', { ...t, id: uid(), name: t.name + ' (salinan)', order: db.templates.size, items: t.items.map(i => ({ ...i })) });
        closeSheet(); toast('Template disalin.'); render();
      });
      body.querySelector('#tm-del').addEventListener('click', async () => { closeSheet(); await A.delTpl(d); });
    });
  },
  async delTpl(d) {
    const t = db.templates.get(d.id);
    if (!(await ask(`Hapus template "${t.name}"? Riwayat latihan tidak ikut terhapus.`, 'Hapus', true))) return;
    await remove('templates', d.id); toast('Template dihapus.'); go('#latihan');
  },
  async tplMove(d) {
    const t = db.templates.get(d.id); const i = +d.i, j = i + +d.d;
    if (j < 0 || j >= t.items.length) return;
    const items = [...t.items];[items[i], items[j]] = [items[j], items[i]];
    await save('templates', { ...t, items }); render();
  },
  async tplDelItem(d) {
    const t = db.templates.get(d.id);
    await save('templates', { ...t, items: t.items.filter((_, k) => k !== +d.i) }); render();
  },
  tplAddEx(d) {
    pickExercise(async exId => {
      const t = db.templates.get(d.id);
      await save('templates', { ...t, items: [...t.items, { exId, sets: 3, reps: exercise(exId)?.type === 'durasi' ? 30 : 10, rpe: null }] });
      render();
    });
  },
  renameW(d) {
    const w = db.workouts.get(d.id);
    openSheet(`<h3>Nama latihan</h3><input class="inp" id="rn" value="${esc(w.name)}"><label class="lbl">Catatan latihan<textarea class="inp" id="rn-note" rows="3">${esc(w.note || '')}</textarea></label><button class="btn primary wide" id="rn-ok">Simpan</button>`, body => {
      body.querySelector('#rn-ok').addEventListener('click', async () => {
        await save('workouts', { ...w, name: body.querySelector('#rn').value.trim() || w.name, note: body.querySelector('#rn-note').value.trim() });
        closeSheet(); render();
      });
    });
  },
  async tickSet(d) {
    const s = db.sets.get(d.id); if (!s) return;
    const ex = exercise(s.exId);
    const w = db.workouts.get(s.workoutId);
    if (s.done) { await save('sets', { ...s, done: false }); render(); return; }
    const isDur = ex?.type === 'durasi';
    const okVal = isDur ? Number(s.sec) > 0 : (Number(s.reps) > 0 && (ex?.type !== 'beban' || (s.kg !== null && s.kg !== '' && s.kg !== undefined)));
    if (!okVal) { editSet(s.id, 'kg'); return; }
    const upd = { ...s, done: true, at: s.at || Date.now() };
    await save('sets', upd);
    await afterDone(upd, false, w);
    render();
  },
  editSet(d) { editSet(d.id, d.f); },
  async cycleKind(d) {
    const s = db.sets.get(d.id); const order = ['biasa', 'pemanasan', 'drop', 'gagal'];
    const next = order[(order.indexOf(s.kind) + 1) % order.length];
    await save('sets', { ...s, kind: next }); toast('Jenis set: ' + KIND_NAME[next], 1200); render();
  },
  async addSet(d) {
    const w = db.workouts.get(d.w);
    const all = setsOf(w.id);
    const rows = all.filter(s => s.exId === d.ex);
    const last = rows[rows.length - 1];
    await save('sets', { id: uid(), workoutId: w.id, exId: d.ex, order: all.length ? Math.max(...all.map(s => s.order)) + 1 : 0, kind: 'biasa', kg: last?.kg ?? null, reps: last?.reps ?? null, sec: last?.sec ?? null, rpe: null, done: false, at: null });
    render();
  },
  addEx(d) {
    pickExercise(async exId => {
      const w = db.workouts.get(d.w);
      if ((w.items || []).includes(exId)) { toast('Gerakan itu sudah ada di latihan ini.'); return; }
      const nw = { ...w, items: [...(w.items || []), exId] };
      await save('workouts', nw);
      const sets = makeSets(nw, exId, null);
      if (w.end) sets.forEach(s => { s.at = w.start; });
      await saveMany('sets', sets);
      render();
      setTimeout(() => document.querySelector(`[data-ex="${exId}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 50);
    });
  },
  exMenu(d) {
    const w = db.workouts.get(d.w); const ex = exercise(d.ex);
    const note = (w.notes || {})[d.ex] || '';
    openSheet(`<h3>${esc(ex?.name || '')}</h3>
      <label class="lbl">Catatan gerakan<textarea class="inp" id="em-note" rows="2" placeholder="mis. kursi di lubang 4">${esc(note)}</textarea></label>
      <button class="btn wide" id="em-save">Simpan catatan</button>
      <div class="row"><button class="btn grow" id="em-up">↑ Naikkan</button><button class="btn grow" id="em-down">↓ Turunkan</button></div>
      <button class="btn wide" id="em-ex">Lihat riwayat dan rekor</button>
      <button class="btn danger-link wide" id="em-del">Hapus gerakan dari latihan ini</button>`, body => {
      const mv = async dir => {
        const items = [...w.items]; const i = items.indexOf(d.ex), j = i + dir;
        if (j < 0 || j >= items.length) return;
        [items[i], items[j]] = [items[j], items[i]];
        await save('workouts', { ...w, items }); closeSheet(); render();
      };
      body.querySelector('#em-up').addEventListener('click', () => mv(-1));
      body.querySelector('#em-down').addEventListener('click', () => mv(1));
      body.querySelector('#em-ex').addEventListener('click', () => { closeSheet(); go('#ex/' + d.ex); });
      body.querySelector('#em-save').addEventListener('click', async () => {
        await save('workouts', { ...w, notes: { ...(w.notes || {}), [d.ex]: body.querySelector('#em-note').value.trim() } }); closeSheet(); render();
      });
      body.querySelector('#em-del').addEventListener('click', async () => {
        const n = setsOf(w.id).filter(s => s.exId === d.ex).length;
        closeSheet();
        if (!(await ask(`Hapus ${ex?.name || 'gerakan ini'} beserta ${n} set dari latihan ini?`, 'Hapus', true))) return;
        await removeMany('sets', setsOf(w.id).filter(s => s.exId === d.ex).map(s => s.id));
        await save('workouts', { ...w, items: w.items.filter(x => x !== d.ex) });
        render();
      });
    });
  },
  async finish(d) {
    const w = db.workouts.get(d.id); const sets = setsOf(w.id);
    const done = sets.filter(s => s.done), undone = sets.filter(s => !s.done);
    if (!done.length) {
      if (await ask('Belum ada set yang dicentang. Batalkan latihan ini?', 'Batalkan latihan', true, 'Kembali')) await discard(w);
      return;
    }
    if (undone.length && !(await ask(`${undone.length} set belum dicentang dan akan dihapus. Selesaikan latihan?`, 'Selesai'))) return;
    await removeMany('sets', undone.map(s => s.id));
    const items = w.items.filter(exId => done.some(s => s.exId === exId));
    await save('workouts', { ...w, end: Date.now(), items });
    rest = null; saveRest();
    const st = workoutStats(w, done);
    toast(`Latihan selesai: ${st.n} set, ${fmtInt(st.vol)} kg.`, 3500);
    go('#w/' + w.id);
  },
  async discardW(d) {
    const w = db.workouts.get(d.id);
    if (await ask('Batalkan dan hapus latihan yang sedang berjalan?', 'Batalkan latihan', true, 'Kembali')) await discard(w);
  },
  async delW(d) {
    const w = db.workouts.get(d.id);
    if (!(await ask(`Hapus latihan "${w.name}" (${fmtDate(w.start)})? Ini tidak bisa dibatalkan.`, 'Hapus', true))) return;
    await removeMany('sets', setsOf(w.id).map(s => s.id));
    await remove('workouts', w.id);
    toast('Latihan dihapus.'); go('#riwayat');
  },
  async saveAsTpl(d) {
    const w = db.workouts.get(d.id); const sets = setsOf(w.id).filter(s => s.done);
    const items = w.items.map(exId => {
      const work = sets.filter(s => s.exId === exId && s.kind !== 'pemanasan');
      const ex = exercise(exId);
      return { exId, sets: Math.max(1, work.length), reps: ex?.type === 'durasi' ? (work[0]?.sec ?? null) : (work[0]?.reps ?? null), rpe: null };
    });
    const t = { id: uid(), name: w.name, order: db.templates.size, items };
    await save('templates', t); toast('Template dibuat.'); go('#tpl/' + t.id);
  },
  hist(d) { ui.hist = d.v; render(); },
  week(d) { ui.weekOff = Math.min(0, ui.weekOff + +d.d); render(); },
  body(d) { ui.body = d.v; render(); },
  bwRange(d) { ui.bwRange = +d.v; render(); },
  editBw(d) {
    const e = db.bodyweight.get(d.id);
    openSheet(`<h3>Ubah berat badan</h3><label class="lbl">Tanggal<input class="inp" type="date" id="eb-date" value="${e.date}" max="${localDate()}"></label><label class="lbl">Berat (kg)<input class="inp" id="eb-kg" inputmode="decimal" value="${String(e.kg).replace('.', ',')}"></label><button class="btn primary wide" id="eb-save">Simpan</button><button class="btn danger-link wide" id="eb-del">Hapus catatan ini</button>`, body => {
      body.querySelector('#eb-save').addEventListener('click', async () => {
        const kg = parseNum(body.querySelector('#eb-kg').value), date = body.querySelector('#eb-date').value;
        if (!validBw(kg) || !date) return;
        if (date !== e.date) await remove('bodyweight', e.date);
        await save('bodyweight', { date, kg }); closeSheet(); toast('Berat badan diperbarui.'); render();
      });
      body.querySelector('#eb-del').addEventListener('click', async () => { await remove('bodyweight', e.date); closeSheet(); toast('Catatan dihapus.'); render(); });
    });
  },
  editMeas(d) {
    const m = db.measurements.get(d.id);
    openSheet(`<h3>Ubah lingkar</h3><label class="lbl">Bagian<select class="inp" id="em-site">${db.settings.sites.map(s => `<option ${s === m.site ? 'selected' : ''}>${esc(s)}</option>`).join('')}</select></label><label class="lbl">Tanggal<input class="inp" type="date" id="em-date" value="${m.date}" max="${localDate()}"></label><label class="lbl">Lingkar (cm)<input class="inp" id="em-cm" inputmode="decimal" value="${String(m.cm).replace('.', ',')}"></label><button class="btn primary wide" id="em-save2">Simpan</button><button class="btn danger-link wide" id="em-del2">Hapus catatan ini</button>`, body => {
      body.querySelector('#em-save2').addEventListener('click', async () => {
        const cm = parseNum(body.querySelector('#em-cm').value);
        if (isNaN(cm) || cm <= 0 || cm > 300) { toast('Isi lingkar dalam cm.'); return; }
        await save('measurements', { ...m, site: body.querySelector('#em-site').value, date: body.querySelector('#em-date').value, cm }); closeSheet(); toast('Lingkar diperbarui.'); render();
      });
      body.querySelector('#em-del2').addEventListener('click', async () => { await remove('measurements', m.id); closeSheet(); toast('Catatan dihapus.'); render(); });
    });
  },
  async theme(d) { await setSetting('theme', d.v); applyTheme(); render(); },
  manageEx() { manageExercises(); },
  editEx(d) { exerciseForm(d.id); },
  async export1(d) { const f = buildFile(d.k); download(f.name, f.text); await markExported(); render(); toast('File ' + f.name + ' dibuat.'); },
  async exportAll() {
    const kinds = Object.keys(FILES);
    for (let i = 0; i < kinds.length; i++) {
      const f = buildFile(kinds[i]);
      setTimeout(() => download(f.name, f.text), i * 500);
    }
    await markExported();
    toast('Membuat 5 file CSV. Kalau browser bertanya, izinkan unduhan beberapa file.', 4000);
    setTimeout(render, 2600);
  },
  async wipe() {
    if (!(await ask('Hapus SEMUA data LiftLife di HP ini? Ekspor dulu kalau ingin menyimpan cadangan.', 'Lanjut', true))) return;
    if (!(await ask('Yakin? Latihan, berat badan, lingkar, dan template akan hilang permanen.', 'Hapus semua', true))) return;
    await wipeAll(); rest = null; saveRest(); applyTheme(); toast('Semua data dihapus.'); go('#beranda');
  }
};
function validBw(kg) {
  if (isNaN(kg) || kg < 20 || kg > 400) { toast('Isi berat badan dalam kg, misalnya 72,4.'); return false; }
  return true;
}
async function discard(w) {
  await removeMany('sets', setsOf(w.id).map(s => s.id));
  await remove('workouts', w.id);
  rest = null; saveRest();
  toast('Latihan dibatalkan.'); go('#latihan');
}

// ================= Perubahan input (autosave) =================
const CH = {
  async tplName(el) { const t = db.templates.get(el.dataset.id); await save('templates', { ...t, name: el.value.trim() || 'Template' }); },
  async tplItem(el) {
    const t = db.templates.get(el.dataset.id); const i = +el.dataset.i; const f = el.dataset.f;
    const items = t.items.map(x => ({ ...x }));
    const v = el.value === '' ? null : Number(String(el.value).replace(',', '.'));
    items[i][f] = (v === null || isNaN(v)) ? (f === 'sets' ? 3 : null) : v;
    await save('templates', { ...t, items });
  },
  async wName(el) { const w = db.workouts.get(el.dataset.id); await save('workouts', { ...w, name: el.value.trim() || w.name }); },
  async wStart(el) {
    const w = db.workouts.get(el.dataset.id); const ts = new Date(el.value).getTime();
    if (isNaN(ts)) return;
    const shift = ts - w.start;
    await save('workouts', { ...w, start: ts, end: w.end + shift });
    await saveMany('sets', setsOf(w.id).map(s => ({ ...s, at: s.at ? s.at + shift : ts })));
    toast('Tanggal latihan diperbarui.');
  },
  async wDur(el) {
    const w = db.workouts.get(el.dataset.id); const m = parseNum(el.value);
    if (isNaN(m) || m <= 0 || m > 600) { toast('Isi durasi dalam menit.'); return; }
    await save('workouts', { ...w, end: w.start + m * 60000 });
  },
  async setStep(el) { await setSetting('step', Number(el.value)); toast('Kenaikan beban disimpan.'); },
  async setRest(el) { await setSetting('rest', Number(el.value)); toast('Istirahat bawaan disimpan.'); }
};

// ================= Form =================
const FORMS = {
  async bwQuick(form) {
    const kg = parseNum(form.querySelector('#bwq').value);
    if (!validBw(kg)) return;
    await save('bodyweight', { date: localDate(), kg }); requestPersist();
    toast('Berat hari ini disimpan.'); render();
  },
  async bwAdd(form) {
    const kg = parseNum(form.querySelector('#bw-kg').value), date = form.querySelector('#bw-date').value;
    if (!validBw(kg) || !date) return;
    const existed = db.bodyweight.has(date);
    await save('bodyweight', { date, kg }); requestPersist();
    toast(existed ? 'Berat pada tanggal itu diganti.' : 'Berat disimpan.'); render();
  },
  async measAdd(form) {
    let site = form.querySelector('#m-site').value;
    const cm = parseNum(form.querySelector('#m-cm').value), date = form.querySelector('#m-date').value;
    if (isNaN(cm) || cm <= 0 || cm > 300) { toast('Isi lingkar dalam cm, misalnya 81,5.'); return; }
    if (site === '__new') return;
    const cur = [...db.measurements.values()].find(m => m.date === date && m.site === site);
    await save('measurements', { id: cur ? cur.id : uid(), date, site, cm });
    toast(cur ? 'Lingkar pada tanggal itu diganti.' : 'Lingkar disimpan.'); render();
  }
};

// ================= Impor =================
async function handleImport(files) {
  const plans = [];
  for (const f of files) {
    const text = await f.text();
    const p = planImport(text);
    p.fileName = f.name;
    plans.push(p);
  }
  const order = ['gerakan', 'template', 'set', 'berat', 'lingkar'];
  plans.sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind));
  const ok = plans.filter(p => p.kind);
  const lines = plans.map(p => p.kind
    ? `<li><b>${esc(p.label)}</b> (${esc(p.fileName)}): ${p.add} baru${p.sets ? ` (${p.sets} set)` : ''}, ${p.update ? p.update + ' diganti, ' : ''}${p.skip} sudah ada dilewati${p.bad ? `, ${p.bad} baris tidak terbaca` : ''}${p.newEx ? `, ${p.newEx} gerakan baru dibuat` : ''}</li>`
    : `<li><b>${esc(p.fileName)}</b>: ${esc(p.error)}</li>`).join('');
  openSheet(`<h3>Impor CSV</h3><ul class="plain">${lines}</ul>
    ${ok.some(p => p.add || p.update) ? '<button class="btn primary wide" id="im-ok">Impor sekarang</button>' : '<p class="muted">Tidak ada data baru untuk dimasukkan.</p>'}
    <button class="btn wide" id="im-cancel">Batal</button>`, body => {
    body.querySelector('#im-cancel').addEventListener('click', closeSheet);
    body.querySelector('#im-ok')?.addEventListener('click', async () => {
      for (const p of ok) await p.apply();
      closeSheet(); toast('Impor selesai.'); render();
    });
  });
}

// ================= Tema =================
function applyTheme() {
  const t = db.settings.theme;
  if (t === 'auto') delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = t;
  const dark = t === 'dark' || (t === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.querySelector('meta[name="theme-color"]').content = dark ? '#121416' : '#f6f5f2';
}

// ================= Mulai =================
async function init() {
  try {
    await load();
  } catch (err) {
    app.innerHTML = `<section class="card"><h2>Penyimpanan tidak bisa dibuka</h2><p>LiftLife butuh penyimpanan browser (IndexedDB). Mode penyamaran atau pengaturan privasi browser bisa memblokirnya.</p><p class="muted small">${esc(err && err.message)}</p></section>`;
    return;
  }
  ready = true;
  applyTheme();
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyTheme);

  document.addEventListener('click', e => {
    const el = e.target.closest('[data-a]');
    if (!el) return;
    const fn = A[el.dataset.a];
    if (fn) { e.preventDefault(); fn(el.dataset, el); }
  });
  document.addEventListener('change', e => {
    const el = e.target;
    if (el.id === 'imp' && el.files?.length) { handleImport([...el.files]); el.value = ''; return; }
    if (el.id === 'm-site' && el.value === '__new') {
      openSheet(`<h3>Bagian baru</h3><input class="inp" id="ns" placeholder="mis. Lengan bawah kanan"><button class="btn primary wide" id="ns-ok">Tambah</button>`, body => {
        body.querySelector('#ns-ok').addEventListener('click', async () => {
          const v = body.querySelector('#ns').value.trim();
          if (!v) return;
          if (!db.settings.sites.includes(v)) await setSetting('sites', [...db.settings.sites, v]);
          closeSheet(); render();
          const sel = $('#m-site'); if (sel) sel.value = v;
        });
      });
      el.value = db.settings.sites[0];
      return;
    }
    const k = el.dataset.ch;
    if (k && CH[k]) CH[k](el);
  });
  document.addEventListener('submit', e => {
    const f = e.target.closest('[data-form]');
    if (!f) return;
    e.preventDefault();
    FORMS[f.dataset.form]?.(f);
  });
  $('#sheet-bg').addEventListener('click', closeSheet);
  $('#rest-plus').addEventListener('click', () => { if (rest) { rest.end = Math.max(rest.end, Date.now()) + 15000; rest.total += 15; rest.fired = false; saveRest(); tick(); } });
  $('#rest-skip').addEventListener('click', () => { rest = null; saveRest(); tick(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeSheet(); });
  window.addEventListener('hashchange', () => { closeSheet(); render(); window.scrollTo(0, 0); });

  render();
  updatePersistStatus();
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register('./sw.js').catch(err => console.warn('SW gagal', err));
  }
}
let persistTxt = '';
async function updatePersistStatus() {
  let txt = 'Penyimpanan permanen: tidak didukung browser ini.';
  try {
    if (navigator.storage?.persisted) {
      const p = await navigator.storage.persisted();
      txt = p ? 'Penyimpanan permanen: aktif. Browser tidak akan menghapus data ini sendiri.' : 'Penyimpanan permanen: belum aktif. Pasang aplikasi di layar utama supaya data lebih aman.';
    }
  } catch (e) { /* abaikan */ }
  persistTxt = txt;
  const el = $('#persist-st');
  if (el) el.textContent = txt;
}

init();
