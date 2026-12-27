// LiftLife: tampilan dan alur aplikasi.
import {
  db, load, save, saveMany, remove, removeMany, setSetting, wipeAll, uid, exercise, setsOf,
  activeWorkout, finishedWorkouts, bwList, localDate, requestPersist, habitList, dayLog
} from './store.js';
import { MUSCLES, TYPES, isCal } from './data.js';
import { GUIDES, youtubeLink } from './guides.js';
import { figureSvg, animate } from './figure.js';
import {
  e1rm, loadOf, workoutBw, setE1rm, prsFor, newRecords, avg7, weekStart, WEEK, muscleWeek,
  workoutStats, fmtKg, fmt1, fmtInt, parseNum, historySets, METRICS, addDays, streak, weekSummary
} from './calc.js';
import { suggest, weeklyReport, hasWeekData, KIND_ICON } from './coach.js';
import { parseFoodText, searchFoods, foodById, nutrOf, makeEntry, MEALS, FOOD_SOURCE, ACTIVITY, calorieNeeds, allFoods, sortMeals, nextMealName, newMealName, cleanMealName } from './foods.js';
import { FILES, buildFile, planImport, markExported, fmtDateTime } from './csv.js';
import { bodyMap, legendHtml } from './bodymap.js';
import { buildPlan, planNotes, PLACES, GOALS, dayStreak, weekStreak, equipOf } from './plan.js';
import { AI_MODELS, SHARE_PARTS, DEFAULT_SHARE, SUGGESTIONS, buildContext, systemPrompt, buildUserMessage, askClaude, mdLite, copyPrompt } from './ai.js';
import {
  esc, $, toast, openSheet, closeSheet, ask, lineChart, download, fmtDate, fmtDay, fmtShort,
  fmtTime, fmtDur, monthLabel, barChart
} from './ui.js';

const ui = { hist: 'latihan', body: 'berat', weekOff: 0, dashOff: 0, bwRange: 90, picker: { q: '', m: '' }, gq: '', gm: '', chart: 'berat', chartRange: 90 };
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

let stopAnim = null, lastView = null;
function render() {
  const { view, arg, arg2 } = parseHash();
  const navKey = { beranda: 'beranda', latihan: 'latihan', w: 'riwayat', ex: 'riwayat', riwayat: 'riwayat', tubuh: 'tubuh', lainnya: 'beranda', tpl: 'latihan', harian: 'harian', panduan: 'latihan', ringkasan: 'beranda', coach: 'beranda', rencana: 'latihan' }[view] || 'beranda';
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
      case 'harian': html = viewHarian(arg); break;
      case 'panduan': html = viewPanduan(); break;
      case 'ringkasan': html = viewRingkasan(arg); break;
      case 'coach': html = viewCoach(); break;
      case 'rencana': html = viewRencana(); break;
      default: html = viewBeranda();
    }
  } catch (err) {
    console.error(err);
    html = `<section class="card"><p>Terjadi kesalahan saat menampilkan halaman ini.</p><p class="muted small">${esc(err.message)}</p></section>`;
  }
  if (stopAnim) { stopAnim(); stopAnim = null; }
  app.innerHTML = html;
  if (view !== lastView) {
    lastView = view;
    app.classList.remove('enter'); void app.offsetWidth; app.classList.add('enter');
    clearTimeout(render._t); render._t = setTimeout(() => app.classList.remove('enter'), 700);
  }
  const fig = $('#fig-anim');
  if (fig && !matchMedia('(prefers-reduced-motion: reduce)').matches) stopAnim = animate(fig, fig.dataset.p, { noProps: fig.dataset.np === '1' });
  const ps = $('#persist-st');
  if (ps && persistTxt) ps.textContent = persistTxt;
  tick();
}

// ================= Beranda =================
function viewBeranda() {
  const aw = activeWorkout();
  const bl = bwList();
  const last = bl[bl.length - 1];
  const a7 = avg7(localDate(), bl);
  const tpls = [...db.templates.values()].sort((a, b) => (a.order || 0) - (b.order || 0));
  const firstTs = Math.min(Infinity, ...[...db.workouts.values()].map(w => w.start), ...[...db.bodyweight.keys()].map(d => new Date(d + 'T12:00:00').getTime()));
  const since = Math.max(db.settings.lastExport || 0, isFinite(firstTs) ? firstTs : Date.now());
  const needBackup = (db.sets.size || db.bodyweight.size || db.daily.size) && Date.now() - since > 7 * 864e5;
  const today = dayLog(localDate());
  const tg = db.settings.targets || {};
  return `
  ${hero(today, tg)}
  ${aw ? `<a class="banner" href="#latihan"><b>Latihan sedang berjalan</b><span>${esc(aw.name)} · <span id="elapsed" data-start="${aw.start}">${fmtDur(Date.now() - aw.start)}</span></span><span class="go">Lanjutkan</span></a>` : ''}
  ${needBackup ? `<a class="banner soft" href="#lainnya"><b>Cadangkan datamu</b><span>${db.settings.lastExport ? 'Ekspor CSV terakhir lebih dari 7 hari lalu.' : 'Datamu belum pernah diekspor.'}</span><span class="go">Ekspor</span></a>` : ''}
  <section class="card">
    <h2>Mulai latihan</h2>
    ${tpls.length ? tpls.map(t => `<div class="li"><div class="grow"><b>${esc(t.name)}</b><span class="muted small">${t.items.length} gerakan${lastUsed(t.id)}</span></div><button class="btn" data-a="startTpl" data-id="${t.id}">Mulai</button></div>`).join('') : '<p class="muted">Belum ada template. Susun rencana latihan, atau simpan latihan selesai sebagai template.</p><a class="btn wide" href="#rencana">Susun rencana latihan</a>'}
    <button class="btn primary wide" data-a="startEmpty">Mulai latihan kosong</button>
  </section>
  <section class="card">
    <h2>Hari ini</h2>
    <div class="quick">
      <div><span class="muted small">Air</span><b>${fmtInt(today.waterMl || 0)}${tg.waterMl ? ' / ' + fmtInt(tg.waterMl) : ''} ml</b><button class="btn" data-a="addMetric" data-k="waterMl" data-v="250">+250 ml</button></div>
      <div><span class="muted small">Berat badan</span><b>${last ? fmtKg(last.kg) + ' kg' : '–'}</b><span class="muted small">${a7 ? 'rata-rata 7 hari ' + fmt1(a7) : 'rata-rata 7 hari butuh 3 catatan'}</span></div>
    </div>
    <form class="row" data-form="bwQuick"><input id="bwq" class="inp" inputmode="decimal" placeholder="Berat hari ini (kg)" aria-label="Berat hari ini dalam kg"><button class="btn primary">Simpan</button></form>
    <a class="btn wide" href="#harian">Catat tidur, protein, kalori, langkah, kebiasaan</a>
  </section>
  <a class="banner soft coach-b" href="#coach"><b>Tanya Coach AI</b><span>Tanya soal latihan dan makan, dijawab dengan melihat catatanmu.</span><span class="go">Buka</span></a>
  ${reportCard()}
  ${dashboard()}`;
}

function ring(v, target, label, unit, f = fmtInt) {
  const has = v !== undefined && v !== null && v !== '';
  const pct = target && has ? Math.min(1, v / target) : (has ? 1 : 0);
  const C = 2 * Math.PI * 26;
  return `<div class="ring"><svg viewBox="0 0 64 64" aria-hidden="true"><circle class="rg-bg" cx="32" cy="32" r="26"/><circle class="rg-fg${target ? '' : ' nt'}${pct ? '' : ' zero'}" cx="32" cy="32" r="26" stroke-dasharray="${(pct * C).toFixed(1)} ${C.toFixed(1)}"/></svg>
    <b>${has ? f(v) : '–'}</b><span>${label}${target ? ` / ${f(target)}` : ''} ${unit}</span></div>`;
}
function hero(today, tg) {
  const h = new Date().getHours();
  const greet = h < 11 ? 'Selamat pagi' : h < 15 ? 'Selamat siang' : h < 18 ? 'Selamat sore' : 'Selamat malam';
  const wk = weekSummary(weekStart());
  return `<section class="hero">
    <div class="hero-top"><div><span class="hero-k">${esc(fmtDate(Date.now()))}</span><h1>${greet}</h1></div><a class="icon hero-ic" href="#lainnya" aria-label="Lainnya dan pengaturan">⚙</a></div>
    <div class="hero-wk"><span><b>${wk.workouts}</b> latihan</span><span><b>${wk.sets}</b> set</span><span><b>${fmtInt(wk.vol)}</b> kg minggu ini</span></div>
    ${streakRow()}
    <a class="rings" href="#harian" aria-label="Buka catatan harian">${ring(today.kcal, tg.kcal, 'kkal', '')}${ring(today.proteinG, tg.proteinG, 'protein', 'g')}${ring(today.waterMl ? today.waterMl / 1000 : null, tg.waterMl ? tg.waterMl / 1000 : null, 'air', 'L', fmt1)}</a>
  </section>`;
}
const FLAME = '<svg class="flame" viewBox="0 0 24 24" aria-hidden="true"><path d="M12.5 2.5c.6 3.2-1 5-2.6 6.8C8.3 11 7 12.6 7 15a5 5 0 0 0 10 0c0-2.1-1-3.6-2-4.8.1 1.4-.4 2.6-1.5 3.1.4-3.6-.4-7.6-1-10.8z"/></svg>';
function streakRow() {
  const d = dayStreak(), w = weekStreak(db.settings.weekTarget || 3);
  const wk = `${w.thisWeek} dari ${w.target} latihan minggu ini`;
  return `<a class="streak" href="#riwayat" aria-label="Streak latihan">${FLAME}<span><b>${d}</b> hari beruntun</span><span class="sep"></span><span><b>${w.weeks}</b> minggu capai target</span><span class="muted-l">${esc(wk)}</span></a>`;
}
function reportCard() {
  const from = weekStart() - WEEK;
  if (!hasWeekData(from)) return '';
  const r = weeklyReport(from);
  const up = r.plan.filter(x => x.sg.kind === 'naik').length;
  const bits = [`${r.cur.workouts} latihan`, `${r.cur.sets} set`];
  if (r.prs.length) bits.push(`${r.prs.length} gerakan dengan rekor baru`);
  return `<a class="banner soft" href="#ringkasan/${from}"><b>Ringkasan minggu lalu</b><span>${esc(bits.join(', '))}${up ? ` · ${up} gerakan siap naik beban` : ''}</span><span class="go">Baca</span></a>`;
}

function dashboard() {
  const from = weekStart() + ui.dashOff * WEEK;
  const cur = weekSummary(from), prev = weekSummary(from - WEEK);
  const tg = db.settings.targets || {};
  const diff = (a, b, f, unit = '') => (a === null || b === null || b === undefined) ? '' : `<span class="delta">${a - b > 0 ? '+' : ''}${f(a - b)}${unit} dari minggu lalu</span>`;
  const todayIdx = cur.days.indexOf(localDate());
  const dayL = ['S', 'S', 'R', 'K', 'J', 'S', 'M'];
  const mcard = k => {
    const m = METRICS[k], c = cur.metrics[k], p = prev.metrics[k];
    const f = k === 'sleepH' ? fmt1 : fmtInt;
    return `<div class="dcard"><span class="muted small">${m.label} · rata-rata</span><b>${c.avg === null ? '–' : f(c.avg) + ' ' + m.unit}</b>${diff(c.avg, p.avg, f)}
      ${barChart(c.perDay.map((v, i) => ({ label: dayL[i], v })), { fmt: v => k === 'steps' ? fmtInt(v / 1000) + 'rb' : k === 'waterMl' ? fmt1(v / 1000) + 'L' : f(v), target: tg[k] || null, hl: todayIdx })}</div>`;
  };
  return `<section class="card">
    <div class="weeknav"><button class="icon" data-a="dash" data-d="-1" aria-label="Minggu sebelumnya">‹</button><h2 class="m0">Minggu ${esc(fmtShort(from))} – ${esc(fmtShort(from + WEEK - 1))}</h2><button class="icon" data-a="dash" data-d="1" ${ui.dashOff >= 0 ? 'disabled' : ''} aria-label="Minggu berikutnya">›</button></div>
    <div class="stats"><div><b>${cur.workouts}</b><span>latihan</span></div><div><b>${cur.sets}</b><span>set</span></div><div><b>${fmtInt(cur.vol)}</b><span>kg volume</span></div></div>
    <p class="small muted">${prev.workouts || prev.vol ? `Minggu lalu: ${prev.workouts} latihan, ${fmtInt(prev.vol)} kg.` : ''}</p>
    <div class="dgrid">
      <div class="dcard"><span class="muted small">Berat badan · rata-rata</span><b>${cur.bwAvg ? fmt1(cur.bwAvg) + ' kg' : '–'}</b>${diff(cur.bwAvg, prev.bwAvg, fmt1, ' kg')}</div>
      <div class="dcard"><span class="muted small">Kebiasaan tercapai</span><b>${cur.habitPct === null ? '–' : Math.round(cur.habitPct * 100) + '%'}</b><span class="delta">${cur.hTotal ? cur.hDone + ' dari ' + cur.hTotal : 'atur kebiasaan di Harian'}</span></div>
      ${['sleepH', 'waterMl', 'proteinG', 'kcal', 'steps'].map(mcard).join('')}
    </div>
    ${muscleHeatCard(from)}
    <a class="btn wide" href="#ringkasan/${from}">Baca ringkasan minggu ini</a>
    <a class="btn wide" href="#riwayat" data-a="hist" data-v="grafik">Lihat grafik progres</a>
  </section>`;
}
function muscleHeatCard(from) {
  const mw = muscleWeek(from, from + WEEK);
  const heat = {};
  for (const [m, v] of Object.entries(mw)) heat[m] = Math.min(1, v.sets / 10);
  const top = Object.entries(mw).filter(([m, v]) => m !== 'Lainnya' && v.sets >= 1).sort((x, y) => y[1].sets - x[1].sets);
  return `<div class="heat-card"><p class="lbl">Otot yang dilatih minggu ini</p>${bodyMap([], [], { heat, size: 'md' })}
    <p class="muted small">${top.length ? top.slice(0, 6).map(([m, v]) => `${esc(m)} ${fmt1(v.sets)} set`).join(' · ') : 'Belum ada set kerja minggu ini.'}</p>
    <p class="muted small">Makin pekat warnanya, makin banyak set kerja. Penuh di 10 set per minggu; otot pendukung dihitung setengah.</p></div>`;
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
  <a class="banner soft plan-b" href="#rencana"><b>Susun rencana latihan</b><span>Gym atau di rumah, sesuai tujuan dan waktumu.</span><span class="go">Buka</span></a>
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
       <section class="card"><label class="lbl">Judul latihan<input class="inp" data-ch="wName" data-id="${w.id}" value="${esc(w.name)}" maxlength="60"></label>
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
      ${active ? sugLine(suggest(exId, { beforeTs: w.start, tplId: w.templateId }), w.id, exId) : ''}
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
  ${active ? titleCard(w) : ''}
  ${blocks || '<p class="muted center">Belum ada gerakan. Tambahkan gerakan pertama.</p>'}
  <button class="btn wide" data-a="addEx" data-w="${w.id}">+ Tambah gerakan</button>
  ${active ? `<button class="btn danger-link wide" data-a="discardW" data-id="${w.id}">Batalkan latihan</button>` : `<button class="btn danger-link wide" data-a="delW" data-id="${w.id}">Hapus latihan ini</button>`}`;
}
function sugLine(sg, wId, exId) {
  if (!sg) return '';
  return `<button class="sug sug-${sg.kind}" data-a="sug" data-w="${wId}" data-ex="${exId}"><span class="sg-i" aria-hidden="true">${KIND_ICON[sg.kind] || '•'}</span><span class="grow">Saran: ${esc(sg.short)}</span><span class="sg-why">Kenapa?</span></button>`;
}
function sugBody(sg) {
  return `<p class="sg-title"><span class="sg-i sug-${sg.kind}" aria-hidden="true">${KIND_ICON[sg.kind] || '•'}</span> <b>${esc(sg.title)}</b>${sg.target ? ` · ${esc(sg.short)}${sg.target.sets ? ' · ' + sg.target.sets + ' set' : ''}` : ''}</p>
    <ul class="steps">${sg.reasons.map(r => `<li>${esc(r)}</li>`).join('')}</ul>
    ${sg.notes.length ? `<ul class="avoid">${sg.notes.map(r => `<li>${esc(r)}</li>`).join('')}</ul>` : ''}`;
}
const TITLE_PRESETS = ['Push Day', 'Pull Day', 'Leg Day', 'Upper Body', 'Lower Body', 'Full Body', 'Kalistenik', 'Kardio ringan'];
function titleChoices(w) {
  const recent = [];
  for (const x of finishedWorkouts()) {
    const n = (x.name || '').trim();
    if (!n || /^Latihan \d/.test(n) || recent.includes(n)) continue;
    recent.push(n);
    if (recent.length >= 5) break;
  }
  return [...new Set([...recent, ...TITLE_PRESETS])].filter(n => n !== w.name).slice(0, 10);
}
function titleCard(w) {
  return `<section class="card title-card">
    <label class="lbl">Judul latihan hari ini<input class="inp title-inp" data-ch="wName" data-id="${w.id}" value="${esc(w.name)}" maxlength="60" placeholder="mis. Push Day" enterkeyhint="done" onfocus="this.select()"></label>
    <div class="chips scroll">${titleChoices(w).map(n => `<button class="chip" data-a="setTitle" data-id="${w.id}" data-v="${esc(n)}">${esc(n)}</button>`).join('')}</div>
  </section>`;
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
  const seg = ['latihan', 'gerakan', 'otot', 'grafik'];
  const names = { latihan: 'Latihan', gerakan: 'Gerakan', otot: 'Otot', grafik: 'Grafik' };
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
  } else if (ui.hist === 'grafik') {
    body = viewGrafik();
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

function viewGrafik() {
  const used = [...new Set([...db.sets.values()].filter(x => x.done).map(x => x.exId))].map(id => exercise(id)).filter(e => e && e.type !== 'durasi').sort((a, b) => a.name.localeCompare(b.name));
  const sites = [...new Set([...db.measurements.values()].map(m => m.site))];
  const opts = [['berat', 'Berat badan'], ...sites.map(x => ['lingkar:' + x, 'Lingkar ' + x]), ['volume', 'Volume mingguan'], ...used.map(e => ['1rm:' + e.id, '1RM ' + e.name]),
    ...Object.entries(METRICS).map(([k, m]) => [k, m.label]), ['kebiasaan', 'Kebiasaan mingguan']];
  if (!opts.some(o => o[0] === ui.chart)) ui.chart = 'berat';
  const since = localDate(Date.now() - ui.chartRange * 864e5);
  const toX = d => new Date(d + 'T12:00:00').getTime();
  const c = ui.chart;
  let chart = '';
  if (c === 'berat') {
    const bl = bwList(); const r = bl.filter(e => e.date >= since);
    chart = lineChart([{ pts: r.map(e => ({ x: toX(e.date), y: e.kg })), cls: 'dots' }, { pts: r.map(e => ({ x: toX(e.date), y: avg7(e.date, bl) })).filter(p => p.y), cls: 'avg' }], { yFmt: v => fmt1(v), xFmt: fmtShort })
      + '<p class="muted small"><span class="key dot"></span> catatan <span class="key avg"></span> rata-rata 7 hari</p>';
  } else if (c.startsWith('lingkar:')) {
    const site = c.slice(8);
    const r = [...db.measurements.values()].filter(m => m.site === site && m.date >= since).sort((a, b) => a.date < b.date ? -1 : 1);
    chart = lineChart([{ pts: r.map(m => ({ x: toX(m.date), y: m.cm })), cls: 'line' }, { pts: r.map(m => ({ x: toX(m.date), y: m.cm })), cls: 'dots' }], { yFmt: v => fmt1(v), xFmt: fmtShort });
  } else if (c.startsWith('1rm:')) {
    const id = c.slice(4), ex = exercise(id); const per = new Map();
    for (const { s: st, w } of historySets(id)) { if (localDate(w.start) < since) continue; const v = setE1rm(st, ex, workoutBw(w)); if (v && (!per.get(w.id) || v > per.get(w.id).y)) per.set(w.id, { x: w.start, y: v }); }
    const pts = [...per.values()].sort((a, b) => a.x - b.x);
    chart = lineChart([{ pts, cls: 'line' }, { pts, cls: 'dots' }], { yFmt: v => fmtKg(Math.round(v)), xFmt: fmtShort });
  } else if (c === 'volume' || c === 'kebiasaan') {
    const n = Math.max(4, Math.min(26, Math.round(ui.chartRange / 7)));
    const items = [];
    for (let i = n - 1; i >= 0; i--) {
      const f = weekStart() - i * WEEK; const sm = weekSummary(f);
      items.push({ label: fmtShort(f).split(' ')[0], v: c === 'volume' ? sm.vol : (sm.habitPct === null ? 0 : Math.round(sm.habitPct * 100)) });
    }
    chart = barChart(items, { fmt: v => c === 'volume' ? (v >= 1000 ? fmt1(v / 1000) + 'rb' : fmtInt(v)) : v + '%', hl: items.length - 1 })
      + `<p class="muted small">${c === 'volume' ? 'Volume per minggu dalam kg, set pemanasan tidak dihitung.' : 'Persen kebiasaan yang dicentang per minggu.'} Label = tanggal Senin.</p>`;
  } else {
    const r = [...db.daily.values()].filter(d => d.date >= since && d[c] !== undefined && d[c] !== null).sort((a, b) => a.date < b.date ? -1 : 1);
    const tg = (db.settings.targets || {})[c];
    const pts = r.map(d => ({ x: toX(d.date), y: d[c] }));
    const tpts = tg && pts.length ? [{ x: pts[0].x, y: tg }, { x: pts[pts.length - 1].x, y: tg }] : [];
    chart = lineChart([{ pts: tpts, cls: 'tgt' }, { pts, cls: 'line' }, { pts, cls: 'dots' }], { yFmt: v => c === 'sleepH' ? fmt1(v) : fmtInt(v), xFmt: fmtShort }) + (tg ? '<p class="muted small">Garis putus-putus = targetmu.</p>' : '');
  }
  return `<section class="card">
    <label class="lbl">Tampilkan<select class="inp" data-ch="chart">${opts.map(([v, l]) => `<option value="${esc(v)}" ${v === c ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></label>
    <div class="seg sm">${[30, 90, 365].map(r => `<button class="${ui.chartRange === r ? 'on' : ''}" data-a="chartRange" data-v="${r}">${r === 365 ? '1 tahun' : r + ' hari'}</button>`).join('')}</div>
    ${chart}</section>`;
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
  <section class="card"><h2>Otot yang dilatih</h2>${bodyMap(ex.primary, ex.secondary || [], { size: 'lg' })}${legendHtml()}
    <p class="muted"><span class="mk p"></span>Utama: <b>${esc(ex.primary)}</b>${ex.secondary?.length ? `<br><span class="mk s"></span>Pendukung: ${esc(ex.secondary.join(', '))}` : ''}</p>
    <p class="muted small">${esc(TYPES[ex.type])} · istirahat ${ex.rest} detik · ${esc(EQUIP_LABEL[equipOf(ex)])}</p></section>
  ${(() => {
    const lastW = finishedWorkouts().find(w => (w.items || []).includes(id));
    const sg = suggest(id, { tplId: lastW?.templateId });
    return sg ? `<section class="card" id="sug-card"><h2>Saran sesi berikutnya</h2>${sugBody(sg)}<p class="muted small">Saran ini memakai aturan tetap (double progression) dari catatanmu. Kamu yang memutuskan; dengarkan badanmu.</p></section>` : '';
  })()}
  ${guideSection(ex)}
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

// ================= Ringkasan mingguan =================
function viewRingkasan(arg) {
  let from = Number(arg);
  if (!from) from = weekStart() - WEEK;
  from = weekStart(from + 12 * 3600e3);
  const r = weeklyReport(from);
  const c = r.cur, p = r.prev;
  const isNow = from === weekStart();
  const sign = v => (v > 0 ? '+' : '') + v;
  const mLine = (k, f) => {
    const m = METRICS[k], a = c.metrics[k].avg, b = p.metrics[k].avg;
    if (a === null) return '';
    return `<div class="li small"><span class="grow">${m.label}</span><b>${f(a)} ${m.unit}</b><span class="muted">${b === null ? '' : 'minggu lalu ' + f(b)}</span></div>`;
  };
  const head = `<header class="top"><a class="back" href="#beranda" aria-label="Kembali">‹</a><h1>Ringkasan mingguan</h1></header>
  <div class="weeknav"><a class="icon" href="#ringkasan/${from - WEEK}" aria-label="Minggu sebelumnya">‹</a><h2 class="m0">${esc(fmtShort(from))} – ${esc(fmtShort(from + WEEK - 1))}${isNow ? ' (berjalan)' : ''}</h2>${from + WEEK <= weekStart() ? `<a class="icon" href="#ringkasan/${from + WEEK}" aria-label="Minggu berikutnya">›</a>` : '<span class="icon"></span>'}</div>`;
  if (!hasWeekData(from)) return head + '<section class="card"><p class="muted">Belum ada catatan di minggu ini.</p></section>';
  const lead = c.workouts
    ? `${c.workouts} latihan di ${r.trainDays} hari, ${c.sets} set, ${fmtInt(c.vol)} kg volume${r.volPct !== null ? ` (${sign(r.volPct)}% dari minggu lalu)` : ''}.`
    : 'Belum ada latihan beban tercatat minggu ini.';
  return `${head}
  <section class="card"><h2>Latihan</h2><p>${esc(lead)}</p>
    ${r.ws.map(w => `<a class="li small" href="#w/${w.id}"><span>${esc(fmtDate(w.start))}</span><span class="grow">${esc(w.name)}</span></a>`).join('')}
  </section>
  ${r.prs.length ? `<section class="card"><h2>Rekor baru</h2>${r.prs.map(x => `<a class="li small" href="#ex/${x.ex.id}"><span class="grow"><b>${esc(x.ex.name)}</b><span class="muted small">${esc([...x.labels].join(', '))}</span></span><span>${esc(setText(x.best.s, x.ex))}</span></a>`).join('')}</section>` : ''}
  ${r.muscles.length || r.missed.length ? `<section class="card"><h2>Set per otot</h2>
    ${r.muscles.map(([m, v]) => `<div class="li small"><span class="grow">${esc(m)}</span><b>${fmt1(v.sets)} set</b></div>`).join('')}
    ${r.missed.length ? `<p class="muted small">Biasanya dilatih, tapi belum ada set minggu ini: ${esc(r.missed.join(', '))}.</p>` : ''}
    <p class="muted small">Otot pendukung dihitung setengah set.</p></section>` : ''}
  <section class="card"><h2>Gaya hidup</h2>
    ${r.bw.a0 ? `<div class="li small"><span class="grow">Berat badan (rata-rata 7 hari)</span><b>${fmt1(r.bw.a0)} kg</b><span class="muted">${r.bw.a1 ? 'minggu lalu ' + fmt1(r.bw.a1) : ''}</span></div>` : ''}
    ${c.hTotal ? `<div class="li small"><span class="grow">Kebiasaan tercapai</span><b>${Math.round(c.habitPct * 100)}%</b><span class="muted">${c.hDone} dari ${c.hTotal}</span></div>` : ''}
    ${mLine('sleepH', fmt1)}${mLine('waterMl', fmtInt)}${mLine('proteinG', fmtInt)}${mLine('kcal', fmtInt)}${mLine('steps', fmtInt)}
    ${r.bwNote ? `<p class="note">${esc(r.bwNote)}</p>` : ''}
    <p class="muted small">LiftLife hanya mencatat dan tidak memberi saran diet.</p>
  </section>
  ${r.plan.length ? `<section class="card"><h2>Untuk sesi berikutnya</h2>
    ${r.plan.map(x => `<a class="li small" href="#ex/${x.ex.id}"><span class="sg-i sug-${x.sg.kind}" aria-hidden="true">${KIND_ICON[x.sg.kind]}</span><span class="grow"><b>${esc(x.ex.name)}</b><span class="muted small">${esc(x.sg.title)}</span></span><span>${esc(x.sg.short)}</span></a>`).join('')}
    <p class="muted small">Ketuk gerakan untuk melihat alasannya.</p></section>` : ''}`;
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

// ================= Harian (Tahap 2) =================
function viewHarian(arg) {
  const today = localDate();
  const day = /^\d{4}-\d{2}-\d{2}$/.test(arg) && arg <= today ? arg : today;
  const log = dayLog(day);
  const tg = db.settings.targets || {};
  const habits = habitList().filter(h => h.active !== false);
  const row = k => {
    const m = METRICS[k], v = log[k];
    const f = k === 'sleepH' ? fmt1 : fmtInt;
    const pct = tg[k] && v ? Math.min(100, v / tg[k] * 100) : 0;
    return `<div class="mrow">
      <button class="mval" data-a="editMetric" data-k="${k}" data-d="${day}"><span class="muted small">${m.label}</span><b>${v === undefined || v === null ? '–' : f(v)} <small>${m.unit}</small></b>${tg[k] ? `<span class="muted small">target ${f(tg[k])}</span>` : ''}</button>
      ${m.quick.map(q => `<button class="btn" data-a="addMetric" data-k="${k}" data-v="${q}" data-d="${day}">+${fmtInt(q)}</button>`).join('')}
      ${tg[k] ? `<span class="pbar"><i style="width:${pct.toFixed(0)}%"></i></span>` : ''}
    </div>`;
  };
  return `<header class="top"><h1>Harian</h1></header>
  <div class="weeknav"><a class="icon" href="#harian/${addDays(day, -1)}" aria-label="Hari sebelumnya">‹</a><b>${day === today ? 'Hari ini, ' : ''}${esc(fmtDay(day))}</b>${day < today ? `<a class="icon" href="#harian/${addDays(day, 1)}" aria-label="Hari berikutnya">›</a>` : '<span class="icon"></span>'}</div>
  <section class="card">${['waterMl', 'sleepH', 'proteinG', 'kcal', 'steps'].map(row).join('')}
    <button class="btn ghost wide" data-a="editTargets">Atur target harian</button>
  </section>
  ${mealsCard(day)}
  <section class="card"><h2>Kebiasaan</h2>
    ${habits.map(h => { const on = !!(log.habits || {})[h.id]; const st = streak(h.id, today); return `<button class="habit ${on ? 'on' : ''}" data-a="toggleHabit" data-id="${h.id}" data-d="${day}" aria-pressed="${on}"><span class="hk">✓</span><span class="grow">${esc(h.name)}</span><span class="muted small">${st ? st + ' hari beruntun' : ''}</span></button>`; }).join('') || '<p class="muted">Belum ada kebiasaan. Tambahkan yang ingin kamu jaga, misalnya peregangan 10 menit.</p>'}
    <button class="btn ghost wide" data-a="manageHabits">Atur kebiasaan</button>
  </section>
  <p class="muted small center">LiftLife hanya mencatat. Untuk target makan atau berat badan, ikuti saran dokter atau ahli gizi.</p>`;
}

function mealsOf(day) { return [...db.meals.values()].filter(m => m.date === day).sort((a, b) => a.at - b.at); }
function mealsCard(day) {
  const list = mealsOf(day);
  const groups = sortMeals([...MEALS, ...list.map(m => m.meal)]).map(name => ({ name, items: list.filter(m => m.meal === name) })).filter(g => g.items.length);
  const sum = a => a.reduce((t, m) => ({ kcal: t.kcal + (m.kcal || 0), p: t.p + (m.p || 0) }), { kcal: 0, p: 0 });
  const tot = sum(list);
  return `<section class="card" id="meals"><div class="card-h"><h2>Makanan</h2>${list.length ? `<span class="pill">${fmtInt(tot.kcal)} kkal · ${fmtInt(tot.p)} g protein</span>` : ''}</div>
    ${groups.map(g => { const st = sum(g.items); return `<div class="meal"><div class="meal-h"><b>${esc(g.name)}</b><span class="muted small">${fmtInt(st.kcal)} kkal · ${fmt1(st.p)} g protein</span></div>
      ${g.items.map(m => `<button class="food-row" data-a="editMeal" data-id="${m.id}"><span class="grow">${esc(m.name)}<span class="muted small">${fmtInt(m.g)} g</span></span><span class="mono">${fmtInt(m.kcal)} kkal</span></button>`).join('')}</div>`; }).join('') || '<p class="muted">Belum ada makanan tercatat. Tulis misalnya "100g nasi, 200g ayam", LiftLife menghitung perkiraan kalori dan proteinnya.</p>'}
    <button class="btn primary wide" data-a="addFood" data-d="${day}">+ Catat makanan</button>
    <div class="grid2"><button class="btn ghost" data-a="calc">Kalkulator kalori</button><button class="btn ghost" data-a="customFood">Makanan sendiri</button></div>
    <p class="muted small">Kalori dan protein dari makanan ikut menambah angka harian di atas. ${esc(FOOD_SOURCE)}</p>
  </section>`;
}
async function addToDaily(day, dk, dp) {
  const log = dayLog(day);
  const n = { ...log, date: day, habits: log.habits || {} };
  const k = Math.max(0, Math.round((n.kcal || 0) + dk)), pr = Math.max(0, Math.round(((n.proteinG || 0) + dp) * 10) / 10);
  if (k) n.kcal = k; else delete n.kcal;
  if (pr) n.proteinG = Math.round(pr); else delete n.proteinG;
  await save('daily', n);
}
function nextMeal(day) {
  return nextMealName(mealsOf(day).map(m => m.meal));
}
// Pilihan makan untuk satu hari: bawaan, yang sudah dipakai, dan yang sedang dipilih.
function mealChoices(day, cur) {
  return sortMeals([...MEALS, ...mealsOf(day).map(m => m.meal), cur]);
}
function mealChips(day, cur, st) {
  const names = mealChoices(day, cur);
  return `<div class="chips">${names.map(m => `<button class="chip ${m === cur ? 'on' : ''}" data-ml="${esc(m)}">${esc(m)}</button>`).join('')}
    <button class="chip add" data-ml="${esc(newMealName(names))}">+ ${esc(newMealName(names))}</button>
    <button class="chip add" data-mlnew="1" aria-expanded="${st.naming ? 'true' : 'false'}">+ Nama lain</button></div>
    ${st.naming ? `<div class="row"><input class="inp grow" id="ml-name" maxlength="30" placeholder="mis. Sebelum latihan" aria-label="Nama makan"><button class="btn" id="ml-ok">Pakai</button></div>` : ''}`;
}
// Tangani klik pada pilihan makan. Hasil true kalau klik sudah ditangani.
function mealChipClick(e, st, body, draw) {
  const ml = e.target.closest('[data-ml]'); if (ml) { st.meal = ml.dataset.ml; st.naming = false; draw(body); return true; }
  if (e.target.closest('[data-mlnew]')) { st.naming = !st.naming; draw(body); if (st.naming) body.querySelector('#ml-name').focus(); return true; }
  if (e.target.closest('#ml-ok')) {
    const v = cleanMealName(body.querySelector('#ml-name').value);
    if (!v) { toast('Tulis nama makannya, mis. Sebelum latihan.'); return true; }
    st.meal = v; st.naming = false; draw(body); return true;
  }
  return false;
}
function foodSheet(day, meal) {
  const st = { meal: meal || nextMeal(day), items: [], text: '', naming: false };
  const recent = [];
  const seen = new Set();
  for (const m of [...db.meals.values()].sort((a, b) => b.at - a.at)) {
    const f = m.foodId && foodById(m.foodId);
    const k = m.foodId + '|' + m.g;
    if (!f || seen.has(k)) continue;
    seen.add(k); recent.push({ f, g: m.g });
    if (recent.length >= 6) break;
  }
  const itemHtml = (it, i) => {
    const opts = [...new Map([...(it.food ? [it.food] : []), ...it.cands].map(f => [f.id, f])).values()];
    const n = it.food && it.g ? nutrOf(it.food, it.g) : null;
    return `<div class="fitem">
      <select class="inp" data-fi="${i}" aria-label="Makanan untuk ${esc(it.text || it.name)}">${it.food ? '' : '<option value="">Pilih makanan…</option>'}${opts.map(f => `<option value="${f.id}" ${it.food && f.id === it.food.id ? 'selected' : ''}>${esc(f.name)}</option>`).join('')}</select>
      <div class="row"><input class="inp num-sm" data-fg="${i}" inputmode="decimal" value="${it.g ?? ''}" aria-label="Gram"><span class="muted">g</span><span class="grow mono right-t">${n ? `${fmtInt(n.kcal)} kkal · ${fmt1(n.p)} g protein` : (it.food ? 'isi gram' : `"${esc(it.name)}" belum ada di daftar`)}</span><button class="icon" data-fx="${i}" aria-label="Hapus baris">✕</button></div>
    </div>`;
  };
  const draw = body => {
    const valid = st.items.filter(it => it.food && it.g > 0);
    const tot = valid.reduce((t, it) => { const n = nutrOf(it.food, it.g); return { kcal: t.kcal + n.kcal, p: t.p + n.p }; }, { kcal: 0, p: 0 });
    body.innerHTML = `<h3>Catat makanan · ${esc(fmtDay(day))}</h3>
      ${mealChips(day, st.meal, st)}
      <label class="lbl">Tulis makanan dan beratnya<textarea class="inp" id="fd-txt" rows="2" placeholder="mis. 100g nasi, 200g ayam, 2 butir telur">${esc(st.text)}</textarea></label>
      <button class="btn wide" id="fd-parse">Hitung kalori</button>
      ${recent.length ? `<p class="lbl">Sering dicatat</p><div class="chips">${recent.map((r, i) => `<button class="chip" data-rc="${i}">${esc(r.f.name)} ${fmtInt(r.g)} g</button>`).join('')}</div>` : ''}
      <div id="fd-items">${st.items.map(itemHtml).join('')}</div>
      ${st.items.length ? `<div class="ftot"><span>Total</span><b>${fmtInt(tot.kcal)} kkal</b><span class="muted">${fmt1(tot.p)} g protein</span></div>` : ''}
      ${valid.length ? `<button class="btn primary wide big-btn" id="fd-save">Simpan ke ${esc(st.meal)}</button>` : ''}
      <p class="muted small">${esc(FOOD_SOURCE)} Makanan yang tidak ada bisa ditambahkan lewat "Makanan sendiri".</p>`;
  };
  openSheet('', body => {
    draw(body);
    body.addEventListener('keydown', e => { if (e.target.id === 'ml-name' && e.key === 'Enter') { e.preventDefault(); body.querySelector('#ml-ok').click(); } });
    body.addEventListener('input', e => {
      if (e.target.id === 'fd-txt') st.text = e.target.value;
      if (e.target.dataset.fg !== undefined) {
        const it = st.items[+e.target.dataset.fg]; const v = parseNum(e.target.value);
        it.g = isNaN(v) ? null : v;
        const row = e.target.closest('.fitem');
        const n = it.food && it.g ? nutrOf(it.food, it.g) : null;
        row.querySelector('.right-t').textContent = n ? `${fmtInt(n.kcal)} kkal · ${fmt1(n.p)} g protein` : 'isi gram';
      }
    });
    body.addEventListener('change', e => {
      if (e.target.dataset.fi !== undefined) { st.items[+e.target.dataset.fi].food = foodById(e.target.value); draw(body); }
      if (e.target.dataset.fg !== undefined) draw(body);
    });
    body.addEventListener('click', async e => {
      if (mealChipClick(e, st, body, draw)) return;
      const rc = e.target.closest('[data-rc]'); if (rc) { const r = recent[+rc.dataset.rc]; st.items.push({ text: r.f.name, name: r.f.name, food: r.f, g: r.g, cands: [] }); draw(body); return; }
      const fx = e.target.closest('[data-fx]'); if (fx) { st.items.splice(+fx.dataset.fx, 1); draw(body); return; }
      if (e.target.closest('#fd-parse')) {
        const txt = body.querySelector('#fd-txt').value.trim();
        if (!txt) { toast('Tulis dulu makanannya, mis. 100g nasi.'); return; }
        st.items.push(...parseFoodText(txt)); st.text = ''; draw(body); return;
      }
      if (e.target.closest('#fd-save')) {
        const entries = st.items.filter(it => it.food && it.g > 0).map(it => makeEntry(day, st.meal, it.food, it.g));
        if (!entries.length) return;
        await saveMany('meals', entries);
        const k = entries.reduce((t, m) => t + m.kcal, 0), pr = entries.reduce((t, m) => t + m.p, 0);
        await addToDaily(day, k, pr);
        closeSheet(); toast(`${st.meal}: ${fmtInt(k)} kkal, ${fmtInt(pr)} g protein dicatat.`); render();
      }
    });
  });
}
function mealEntrySheet(id) {
  const m = db.meals.get(id); if (!m) return;
  const st = { meal: m.meal, naming: false };
  const drawMeal = b => { b.querySelector('#me-ml').innerHTML = mealChips(m.date, st.meal, st); };
  openSheet(`<h3>${esc(m.name)}</h3><p class="muted small">${esc(fmtDay(m.date))}</p>
    <p class="lbl">Masuk ke</p><div id="me-ml">${mealChips(m.date, st.meal, st)}</div>
    <p class="lbl">Berat (gram)</p>
    <div class="stepper"><button class="stp" data-st="-10">−10</button><input class="inp num" id="me-g" inputmode="decimal" value="${m.g}" aria-label="Gram"><button class="stp" data-st="10">+10</button></div>
    <p class="muted" id="me-n">${fmtInt(m.kcal)} kkal · ${fmt1(m.p)} g protein</p>
    <button class="btn primary wide big-btn" id="me-save">Simpan</button>
    <button class="btn danger-link wide" id="me-del">Hapus dari catatan</button>`, body => {
    const calc = g => { const f = m.foodId && foodById(m.foodId); if (f) return nutrOf(f, g); const k = g / m.g; return { kcal: Math.round(m.kcal * k), p: Math.round(m.p * k * 10) / 10, c: Math.round(m.c * k * 10) / 10, f: Math.round(m.f * k * 10) / 10 }; };
    const inp = body.querySelector('#me-g');
    const upd = () => { const g = parseNum(inp.value); if (g > 0) { const n = calc(g); body.querySelector('#me-n').textContent = `${fmtInt(n.kcal)} kkal · ${fmt1(n.p)} g protein`; } };
    body.addEventListener('input', e => { if (e.target.id === 'me-g') upd(); });
    body.addEventListener('keydown', e => { if (e.target.id === 'ml-name' && e.key === 'Enter') { e.preventDefault(); body.querySelector('#ml-ok').click(); } });
    body.addEventListener('click', async e => {
      if (mealChipClick(e, st, body, drawMeal)) return;
      const stp = e.target.closest('[data-st]');
      if (stp) { const g = parseNum(inp.value) || 0; inp.value = Math.max(1, g + +stp.dataset.st); upd(); return; }
      if (e.target.closest('#me-save')) {
        const g = parseNum(inp.value);
        if (!(g > 0 && g <= 5000)) { toast('Isi berat dalam gram, mis. 150.'); return; }
        const n = calc(g);
        await save('meals', { ...m, meal: st.meal, g: Math.round(g), ...n });
        await addToDaily(m.date, n.kcal - m.kcal, n.p - m.p);
        closeSheet(); toast(st.meal !== m.meal ? 'Dipindah ke ' + st.meal + '.' : 'Catatan makanan diubah.'); render();
      }
      if (e.target.closest('#me-del')) {
        await remove('meals', m.id);
        await addToDaily(m.date, -m.kcal, -m.p);
        closeSheet(); toast('Makanan dihapus dari catatan.'); render();
      }
    });
  });
}
function customFoodSheet() {
  const draw = body => {
    const own = [...db.foods.values()].sort((a, b) => a.name.localeCompare(b.name));
    body.innerHTML = `<h3>Makanan sendiri</h3>
      <p class="muted small">Isi nilai per 100 g, biasanya ada di label kemasan.</p>
      <label class="lbl">Nama<input class="inp" id="cf-name" placeholder="mis. Nasi bakar warung"></label>
      <div class="grid2">
        <label class="lbl">Kalori (kkal)<input class="inp" id="cf-k" inputmode="decimal"></label>
        <label class="lbl">Protein (g)<input class="inp" id="cf-p" inputmode="decimal"></label>
        <label class="lbl">Karbohidrat (g)<input class="inp" id="cf-c" inputmode="decimal"></label>
        <label class="lbl">Lemak (g)<input class="inp" id="cf-f" inputmode="decimal"></label>
      </div>
      <button class="btn primary wide" id="cf-save">Simpan makanan</button>
      ${own.map(f => `<div class="li"><span class="grow"><b>${esc(f.name)}</b><span class="muted small">${fmtInt(f.kcal)} kkal · ${fmt1(f.p)} g protein per 100 g</span></span><button class="icon" data-cfd="${f.id}" aria-label="Hapus ${esc(f.name)}">✕</button></div>`).join('')}`;
  };
  openSheet('', body => {
    draw(body);
    body.addEventListener('click', async e => {
      if (e.target.closest('#cf-save')) {
        const name = body.querySelector('#cf-name').value.trim();
        const v = id => { const x = parseNum(body.querySelector(id).value); return isNaN(x) ? 0 : x; };
        const kcal = parseNum(body.querySelector('#cf-k').value);
        if (!name) { toast('Nama makanan belum diisi.'); return; }
        if (isNaN(kcal) || kcal < 0 || kcal > 950) { toast('Isi kalori per 100 g, antara 0 dan 950.'); return; }
        if ([...db.foods.values()].some(f => f.name.toLowerCase() === name.toLowerCase())) { toast('Nama itu sudah ada.'); return; }
        await save('foods', { id: uid(), name, kcal, p: v('#cf-p'), c: v('#cf-c'), f: v('#cf-f'), unit: null });
        toast('Makanan disimpan.'); draw(body);
      }
      const d = e.target.closest('[data-cfd]');
      if (d) { const f = db.foods.get(d.dataset.cfd); if (await ask(`Hapus "${f.name}" dari daftar? Catatan yang sudah ada tetap tersimpan.`, 'Hapus', true)) { await remove('foods', f.id); draw(body); } }
    });
  });
}
function calcSheet() {
  const pr = { age: '', sex: 'p', cm: '', act: 1.375, ...(db.settings.profile || {}) };
  const bl = bwList(); const kg0 = bl.length ? bl[bl.length - 1].kg : '';
  openSheet(`<h3>Kalkulator kebutuhan kalori</h3>
    <div class="seg" id="cc-sex"><button data-sx="p" class="${pr.sex === 'p' ? 'on' : ''}">Pria</button><button data-sx="w" class="${pr.sex === 'w' ? 'on' : ''}">Wanita</button></div>
    <div class="grid3">
      <label class="lbl">Usia<input class="inp" id="cc-age" inputmode="numeric" value="${pr.age}" placeholder="tahun"></label>
      <label class="lbl">Tinggi<input class="inp" id="cc-cm" inputmode="decimal" value="${pr.cm}" placeholder="cm"></label>
      <label class="lbl">Berat<input class="inp" id="cc-kg" inputmode="decimal" value="${kg0}" placeholder="kg"></label>
    </div>
    <label class="lbl">Aktivitas<select class="inp" id="cc-act">${ACTIVITY.map(([v, n, d]) => `<option value="${v}" ${v == pr.act ? 'selected' : ''}>${esc(n)}: ${esc(d)}</option>`).join('')}</select></label>
    <div id="cc-out"></div>
    <p class="muted small">Perkiraan dengan rumus Mifflin-St Jeor. Kebutuhan tiap orang bisa berbeda. Untuk program makan, ikuti saran dokter atau ahli gizi.</p>`, body => {
    let sex = pr.sex;
    const val = id => parseNum(body.querySelector(id).value);
    const run = async () => {
      const inp = { age: val('#cc-age'), sex, cm: val('#cc-cm'), kg: val('#cc-kg'), act: Number(body.querySelector('#cc-act').value) };
      const r = calorieNeeds(inp);
      const out = body.querySelector('#cc-out');
      if (!r) { out.innerHTML = '<p class="muted">Isi usia (15–90), tinggi, dan berat untuk melihat hasilnya.</p>'; return; }
      await setSetting('profile', { age: inp.age, sex, cm: inp.cm, act: inp.act });
      const tg = (db.settings.targets || {}).kcal;
      out.innerHTML = `<div class="calc-res"><div><span class="muted small">Metabolisme basal (BMR)</span><b>${fmtInt(r.bmr)} kkal</b></div><div><span class="muted small">Total per hari (TDEE)</span><b>${fmtInt(r.tdee)} kkal</b></div></div>
        ${r.options.map(o => `<div class="li"><span class="grow"><b>${fmtInt(o.kcal)} kkal</b><span class="muted small">${esc(o.label)}</span></span><button class="btn" data-tg="${o.kcal}">${tg === o.kcal ? 'Target ✓' : 'Jadikan target'}</button></div>`).join('')}`;
    };
    run();
    body.addEventListener('input', run);
    body.addEventListener('change', run);
    body.addEventListener('click', async e => {
      const sx = e.target.closest('[data-sx]');
      if (sx) { sex = sx.dataset.sx; body.querySelectorAll('[data-sx]').forEach(b => b.classList.toggle('on', b === sx)); run(); return; }
      const t = e.target.closest('[data-tg]');
      if (t) { await setSetting('targets', { ...(db.settings.targets || {}), kcal: Number(t.dataset.tg) }); toast('Target kalori harian: ' + fmtInt(t.dataset.tg) + ' kkal.'); run(); render(); }
    });
  });
}

// ================= Panduan gerakan =================
function viewPanduan() {
  const q = ui.gq.toLowerCase(), m = ui.gm;
  const list = [...db.exercises.values()].filter(e => !e.archived && (!q || e.name.toLowerCase().includes(q)) && (!m || (m === 'cal' ? isCal(e) : e.primary === m)))
    .sort((a, b) => a.name.localeCompare(b.name));
  return `<header class="top"><a class="back" href="javascript:history.back()" aria-label="Kembali">‹</a><h1>Panduan gerakan</h1></header>
  <p class="muted small">${list.length} gerakan. Ketuk satu gerakan untuk melihat animasi, langkah, dan peta otot. <span class="mk p"></span>otot utama <span class="mk s"></span>otot pendukung</p>
  <input class="inp" data-ch="gq" placeholder="Cari gerakan" value="${esc(ui.gq)}" aria-label="Cari gerakan">
  <div class="chips scroll">${[['', 'Semua'], ['cal', 'Kalistenik'], ...MUSCLES.filter(x => x !== 'Lainnya').map(x => [x, x])].map(([v, l]) => `<button class="chip ${m === v ? 'on' : ''}" data-a="gm" data-v="${esc(v)}">${esc(l)}</button>`).join('')}</div>
  <section class="card tight">${list.map(e => { const g = GUIDES[e.id]; return `<a class="li" href="#ex/${e.id}">${g ? `<span class="thumb">${figureSvg(g[0], 1, 'sm', { noProps: g[3] === 1 })}</span>` : '<span class="thumb"></span>'}<div class="grow"><b>${esc(e.name)}</b><span class="muted small"><span class="mk p"></span>${esc(e.primary)}${e.secondary?.length ? ` <span class="mk s"></span>${esc(e.secondary.slice(0, 2).join(', '))}` : ''}${isCal(e) ? ' · kalistenik' : ''}${e.custom ? ' · kustom' : ''}</span></div></a>`; }).join('') || '<p class="muted">Tidak ada yang cocok.</p>'}</section>`;
}

function guideSection(ex) {
  const g = GUIDES[ex.id];
  const yt = `<a class="btn wide" href="${esc(youtubeLink(ex.name))}" target="_blank" rel="noopener">Cari video contoh di YouTube (butuh internet)</a>`;
  if (!g) {
    return `<section class="card"><h2>Cara melakukan</h2>${ex.howto ? `<p class="pre">${esc(ex.howto)}</p>` : '<p class="muted">Belum ada panduan untuk gerakan ini. Kamu bisa menulis catatan cara gerak lewat tombol ubah (✎).</p>'}${yt}</section>`;
  }
  const [pat, steps, avoid, np] = g;
  const o = { noProps: np === 1 };
  return `<section class="card"><h2>Cara melakukan</h2>
    <div class="fig-main" id="fig-anim" data-p="${pat}" data-np="${np === 1 ? 1 : 0}">${figureSvg(pat, 0, 'lg', o)}</div>
    <div class="fig-pair"><figure>${figureSvg(pat, 0, '', o)}<figcaption>Posisi awal</figcaption></figure><figure>${figureSvg(pat, 1, '', o)}<figcaption>Posisi akhir</figcaption></figure></div>
    <ol class="steps">${steps.map(t => `<li>${esc(t)}</li>`).join('')}</ol>
    ${avoid.length ? `<p class="lbl">Hindari</p><ul class="avoid">${avoid.map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}
    ${ex.howto ? `<p class="lbl">Catatanmu</p><p class="pre">${esc(ex.howto)}</p>` : ''}
    <p class="muted small">Animasi ini gambaran umum. Kalau terasa nyeri, hentikan dan tanyakan pelatih.</p>
    ${yt}</section>`;
}

// ================= Lainnya =================
function viewLainnya() {
  const s = db.settings;
  const opt = (vals, cur, fmt = v => v) => vals.map(v => `<option value="${v}" ${v == cur ? 'selected' : ''}>${esc(fmt(v))}</option>`).join('');
  return `<header class="top"><a class="back" href="#beranda" aria-label="Kembali">‹</a><h1>Lainnya</h1></header>
  <section class="card"><h2>Tampilan</h2>
    <div class="seg">${[['auto', 'Ikut HP'], ['light', 'Terang'], ['dark', 'Gelap']].map(([v, l]) => `<button class="${s.theme === v ? 'on' : ''}" data-a="theme" data-v="${v}">${l}</button>`).join('')}</div>
  </section>
  <section class="card"><h2>Latihan</h2>
    <label class="lbl">Kenaikan beban per ketukan<select class="inp" data-ch="setStep">${opt([0.5, 1, 1.25, 2, 2.5, 5], s.step, v => fmtKg(v) + ' kg')}</select></label>
    <label class="lbl">Target latihan per minggu (untuk streak)<select class="inp" data-ch="setWeekTarget">${opt([1, 2, 3, 4, 5, 6, 7], s.weekTarget || 3, v => v + ' kali')}</select></label>
    <a class="btn wide" href="#rencana">Susun rencana latihan</a>
    <label class="lbl">Istirahat bawaan gerakan baru<select class="inp" data-ch="setRest">${opt([30, 45, 60, 75, 90, 120, 150, 180, 240, 300], s.rest, v => fmtDur(v * 1000))}</select></label>
    <button class="btn wide" data-a="manageEx">Kelola daftar gerakan</button>
    <a class="btn wide" href="#panduan">Panduan gerakan</a>
  </section>
  <section class="card"><h2>Harian</h2>
    <button class="btn wide" data-a="editTargets">Atur target harian</button>
    <button class="btn wide" data-a="calc">Kalkulator kalori</button>
    <button class="btn wide" data-a="customFood">Makanan sendiri</button>
    <button class="btn wide" data-a="manageHabits">Atur kebiasaan</button>
  </section>
  <section class="card"><h2>Coach AI</h2>
    <p class="muted small">${db.settings.aiKey ? 'Kunci API Claude tersimpan di HP ini.' : 'Belum ada kunci API. Coach memakai kunci Claude milikmu sendiri.'}</p>
    <a class="btn wide" href="#coach">Buka Coach AI</a>
    <button class="btn wide" data-a="aiSettings">Pengaturan coach</button>
  </section>
  <section class="card"><h2>Data</h2>
    <p class="muted small">Semua data hanya tersimpan di HP ini. Ekspor terakhir: ${s.lastExport ? esc(fmtDate(s.lastExport)) : 'belum pernah'}.</p>
    <button class="btn primary wide" data-a="exportAll">Ekspor semua (CSV)</button>
    <div class="chips">${Object.entries(FILES).map(([k, f]) => `<button class="chip" data-a="export1" data-k="${k}">${esc(f.label)}</button>`).join('')}</div>
    <label class="btn wide filebtn">Impor CSV<input type="file" id="imp" accept=".csv,text/csv" multiple hidden></label>
    <p class="muted small" id="persist-st">Memeriksa penyimpanan permanen…</p>
    <button class="btn danger-link wide" data-a="wipe">Hapus semua data</button>
  </section>
  <section class="card"><h2>Privasi</h2><p class="muted small">LiftLife tidak memakai akun, server, iklan, atau analitik. Aplikasi tidak mengirim data ke mana pun, kecuali saat kamu sendiri bertanya ke Coach AI memakai kunci API-mu; yang dikirim bisa kamu lihat dan pilih dulu. Ekspor hanya membuat file di HP-mu. Data bisa hilang kalau data browser atau aplikasi ini dihapus, jadi ekspor secara rutin.</p>
  <p class="muted small">LiftLife versi 1.5</p></section>`;
}

// ================= Rencana latihan =================
const EQUIP_LABEL = { gym: 'butuh alat gym', dumbel: 'cukup dumbel', palang: 'butuh palang', badan: 'tanpa alat' };
function planOpts() { return { goal: 'otot', place: 'gym', bar: false, days: 3, minutes: 60, level: 'pemula', seed: 0, ...(db.settings.planOpts || {}), ...(ui.plan || {}) }; }
function viewRencana() {
  const o = planOpts();
  const seg = (k, vals) => `<div class="seg wrap">${vals.map(([v, l]) => `<button class="${String(o[k]) === String(v) ? 'on' : ''}" data-a="planSet" data-k="${k}" data-v="${v}">${esc(l)}</button>`).join('')}</div>`;
  const plan = ui.planShown ? buildPlan(o) : null;
  return `<header class="top"><a class="back" href="#latihan" aria-label="Kembali">‹</a><h1>Rencana latihan</h1></header>
  <section class="card"><h2>Sesuaikan</h2>
    <p class="lbl">Tujuan</p>${seg('goal', GOALS)}
    <p class="lbl">Tempat</p>${seg('place', PLACES)}
    ${o.place !== 'gym' ? `<label class="tgl"><input type="checkbox" data-ch="planBar" ${o.bar ? 'checked' : ''}><span class="grow"><b>Ada palang pull-up</b><span class="muted small">Membuka gerakan seperti pull-up dan hanging leg raise</span></span></label>` : ''}
    <p class="lbl">Latihan per minggu</p>${seg('days', [2, 3, 4, 5, 6].map(d => [d, d + ' hari']))}
    <p class="lbl">Waktu per sesi</p>${seg('minutes', [30, 45, 60, 75].map(m => [m, m + ' menit']))}
    <p class="lbl">Pengalaman</p>${seg('level', [['pemula', 'Pemula'], ['menengah', 'Sudah rutin']])}
    <button class="btn primary wide big-btn" data-a="planMake">${plan ? 'Susun ulang' : 'Susun rencana'}</button>
  </section>
  ${plan ? planHtml(plan) : '<p class="muted small center">Rencana disusun dengan aturan tetap di HP ini dari daftar gerakan LiftLife, tanpa internet.</p>'}`;
}
function planHtml(plan) {
  return `<section class="card"><h2>${esc(plan.split)}</h2>
    <p class="muted small">Jadwal contoh: ${esc(plan.days.map(d => d.day).join(', '))}. Hari boleh digeser asal ada jeda istirahat.</p>
    <ul class="avoid">${planNotes(plan.opts).map(t => `<li>${esc(t)}</li>`).join('')}</ul>
    <div class="row"><button class="btn grow" data-a="planShuffle">Ganti variasi gerakan</button><button class="btn grow" data-a="planCoach">Minta Coach meninjau</button></div>
  </section>
  ${plan.days.map((d, i) => {
    const P = new Set(), S = new Set();
    for (const it of d.items) { const ex = exercise(it.exId); if (!ex) continue; P.add(ex.primary); }
    for (const it of d.items) { const ex = exercise(it.exId); if (!ex) continue; for (const s of ex.secondary || []) if (!P.has(s)) S.add(s); }
    return `<section class="card plan-day"><div class="card-h"><h2>${esc(d.name)}</h2><span class="pill">${esc(d.day)}</span></div>
      <div class="plan-grid"><div class="plan-map">${bodyMap([...P], [...S], { size: 'sm', label: 'Otot yang dilatih pada ' + d.name })}</div>
      <div class="grow">${d.items.map(it => { const ex = exercise(it.exId); return `<a class="li small" href="#ex/${it.exId}"><span class="grow"><b>${esc(ex.name)}</b><span class="muted small"><span class="mk p"></span>${esc(ex.primary)}</span></span><span class="mono">${it.sets}×${ex.type === 'durasi' ? it.reps + ' dtk' : it.reps}</span></a>`; }).join('')}</div></div>
    </section>`;
  }).join('')}
  <button class="btn primary wide big-btn" data-a="planSave">Simpan ${plan.days.length} template</button>
  <p class="muted small center">Template bisa diubah kapan saja di menu Latihan. Target streak ikut menjadi ${plan.opts.days} latihan per minggu.</p>`;
}

// ================= Coach AI =================
const aiRun = { busy: false, ctrl: null, text: '' };
const aiShare = () => ({ ...DEFAULT_SHARE, ...(db.settings.aiShare || {}) });
const aiModel = () => AI_MODELS.find(m => m.id === db.settings.aiModel) || AI_MODELS[0];
const aiChat = () => Array.isArray(db.settings.aiChat) ? db.settings.aiChat : [];
const shareNames = s => SHARE_PARTS.filter(([k]) => s[k]).map(([, l]) => l.toLowerCase());
const maskKey = k => k ? k.slice(0, 7) + '…' + k.slice(-4) : '';
function scrollChat() { const c = $('#ai-chat'); if (c && c.lastElementChild) c.lastElementChild.scrollIntoView({ block: 'end' }); }

function bubble(m) {
  if (m.role === 'user') return `<div class="bub me"><p>${esc(m.text)}</p></div>`;
  if (m.err) return `<div class="bub ai err"><p>${esc(m.err)}</p></div>`;
  return `<div class="bub ai">${mdLite(m.text)}</div>`;
}
function viewCoach() {
  const key = db.settings.aiKey, chat = aiChat(), names = shareNames(aiShare());
  return `<header class="top"><a class="back" href="#beranda" aria-label="Kembali">‹</a><h1>Coach AI</h1><button class="icon" data-a="aiSettings" aria-label="Pengaturan coach">⚙</button></header>
  ${key ? '' : `<section class="card"><h2>Siapkan coach</h2>
    <p>Coach AI menjawab pertanyaan soal latihan dan makan sambil melihat catatanmu di LiftLife.</p>
    <p class="muted small">LiftLife tidak punya server, jadi coach memakai kunci API Claude milikmu sendiri. Kunci hanya disimpan di HP ini dan tidak ikut ekspor CSV. Biayanya dipotong dari saldo akun Claude API-mu (${esc(aiModel().name)}: ${esc(aiModel().note)}).</p>
    <ol class="steps"><li>Buka platform.claude.com, buat akun, lalu isi saldo.</li><li>Buat kunci baru di menu API Keys, lalu salin.</li><li>Tempel kuncinya di sini.</li></ol>
    <form class="row" data-form="aiKey"><input class="inp grow" id="ai-key" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="sk-ant-…" aria-label="Kunci API Claude"><button class="btn primary">Simpan</button></form>
    <p class="muted small">Belum mau pakai kunci? Tulis pertanyaan di bawah, tekan "Salin untuk Claude", lalu tempel di aplikasi Claude.</p></section>`}
  <section class="chat" id="ai-chat">
    ${chat.length ? chat.map(bubble).join('') : `<div class="card"><p class="muted small">Contoh pertanyaan</p><div class="chips col">${SUGGESTIONS.map(q => `<button class="chip" data-a="aiSuggest" data-q="${esc(q)}">${esc(q)}</button>`).join('')}</div></div>`}
    ${aiRun.busy ? `<div class="bub ai" id="ai-live">${aiRun.text ? mdLite(aiRun.text) : '<p class="muted">Coach sedang berpikir…</p>'}</div>` : ''}
  </section>
  <section class="card composer">
    <textarea class="inp" id="ai-q" rows="2" maxlength="2000" placeholder="Tanya soal latihan atau makan…" aria-label="Pertanyaan untuk coach">${esc(ui.aiDraft || '')}</textarea>
    <div class="row">${aiRun.busy ? '<button class="btn grow" data-a="aiStop">Berhenti</button>' : `<button class="btn primary grow" data-a="aiSend"${key ? '' : ' disabled'}>Kirim</button>`}<button class="btn ghost" data-a="aiCopy">Salin untuk Claude</button></div>
    <p class="muted small">Saat kamu tekan Kirim, pertanyaan dan ringkasan ${names.length ? esc(names.join(', ')) : '(tanpa data)'} dikirim ke Anthropic, pembuat Claude, lewat kuncimu. <button class="linkbtn" data-a="aiPreview">Lihat datanya</button></p>
    ${chat.length && !aiRun.busy ? '<button class="btn danger-link wide" data-a="aiClear">Hapus percakapan</button>' : ''}
    <p class="muted small">Coach bisa keliru. Untuk nyeri, cedera, atau masalah kesehatan, tanyakan dokter, fisioterapis, atau ahli gizi.</p>
  </section>`;
}
function shareToggles(share) {
  return SHARE_PARTS.map(([k, l, d]) => `<label class="tgl"><input type="checkbox" data-sh="${k}" ${share[k] ? 'checked' : ''}><span class="grow"><b>${esc(l)}</b><span class="muted small">${esc(d)}</span></span></label>`).join('');
}
function previewHtml(share) {
  return `<pre class="pv">${esc(buildContext(share))}</pre>`;
}
// Persetujuan sekali di awal: apa yang dikirim, ke mana, dan pilihan datanya.
function aiConsentSheet(onOk) {
  const share = aiShare();
  openSheet(`<h3>Sebelum bertanya ke coach</h3>
    <p>Pertanyaanmu dan ringkasan data yang kamu centang akan dikirim ke Anthropic, pembuat Claude, memakai kunci API-mu. LiftLife tidak punya server, jadi tidak ada pihak lain yang ikut menerima.</p>
    <p class="muted small">Data hanya dikirim saat kamu menekan Kirim. Cara Anthropic memproses data API diatur oleh ketentuan akun Claude API-mu. Pilihan ini bisa diubah kapan saja di pengaturan coach.</p>
    <p class="lbl">Data yang boleh dipakai coach</p>${shareToggles(share)}
    <button class="btn wide" id="cs-pv">Lihat data yang akan dikirim</button><div id="cs-pvbox"></div>
    <button class="btn primary wide big-btn" id="cs-ok">Setuju dan kirim</button>
    <button class="btn ghost wide" id="cs-no">Batal</button>`, body => {
    body.addEventListener('change', e => { const k = e.target.dataset.sh; if (k) { share[k] = e.target.checked; const b = body.querySelector('#cs-pvbox'); if (b.innerHTML) b.innerHTML = previewHtml(share); } });
    body.addEventListener('click', async e => {
      if (e.target.closest('#cs-pv')) { body.querySelector('#cs-pvbox').innerHTML = previewHtml(share); return; }
      if (e.target.closest('#cs-no')) { closeSheet(); return; }
      if (e.target.closest('#cs-ok')) { await setSetting('aiShare', share); await setSetting('aiConsent', Date.now()); closeSheet(); onOk(); }
    });
  });
}
function aiPreviewSheet() {
  openSheet(`<h3>Data yang dikirim ke coach</h3><p class="muted small">Ini persis ringkasan yang ikut terkirim bersama pertanyaanmu, berdasarkan pilihan di pengaturan coach. Nama dan kontakmu tidak pernah ikut.</p>${previewHtml(aiShare())}<button class="btn wide" id="pv-set">Ubah pilihan data</button>`, body => {
    body.querySelector('#pv-set').addEventListener('click', () => { closeSheet(); aiSettingsSheet(); });
  });
}
function aiSettingsSheet() {
  const s = db.settings, share = aiShare();
  openSheet(`<h3>Pengaturan coach</h3>
    <p class="lbl">Kunci API Claude</p>
    ${s.aiKey ? `<div class="li"><span class="grow mono">${esc(maskKey(s.aiKey))}</span><button class="btn danger-link" id="st-delkey">Hapus kunci</button></div>` : ''}
    <div class="row"><input class="inp grow" id="st-key" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="${s.aiKey ? 'Ganti dengan kunci baru' : 'sk-ant-…'}" aria-label="Kunci API Claude"><button class="btn" id="st-savekey">Simpan</button></div>
    <p class="muted small">Kunci hanya disimpan di HP ini, tidak ikut ekspor CSV, dan ikut terhapus saat "Hapus semua data". Buat dan atur kunci di platform.claude.com.</p>
    <label class="lbl">Model<select class="inp" id="st-model">${AI_MODELS.map(m => `<option value="${m.id}" ${m.id === aiModel().id ? 'selected' : ''}>${esc(m.name)}: ${esc(m.note)}</option>`).join('')}</select></label>
    <p class="muted small">Biaya per pertanyaan hanya perkiraan dan bergantung pada panjang jawaban. Pemakaian dan saldo terlihat di platform.claude.com.</p>
    <p class="lbl">Data yang boleh dipakai coach</p>${shareToggles(share)}
    <button class="btn wide" id="st-pv">Lihat data yang akan dikirim</button><div id="st-pvbox"></div>`, body => {
    body.addEventListener('change', async e => {
      const k = e.target.dataset.sh;
      if (k) { share[k] = e.target.checked; await setSetting('aiShare', { ...share }); const b = body.querySelector('#st-pvbox'); if (b.innerHTML) b.innerHTML = previewHtml(share); if (parseHash().view === 'coach') render(); return; }
      if (e.target.id === 'st-model') { await setSetting('aiModel', e.target.value); toast('Model coach: ' + aiModel().name + '.'); if (parseHash().view === 'coach') render(); }
    });
    body.addEventListener('click', async e => {
      if (e.target.closest('#st-pv')) { body.querySelector('#st-pvbox').innerHTML = previewHtml(share); return; }
      if (e.target.closest('#st-savekey')) { if (await saveAiKey(body.querySelector('#st-key').value)) { closeSheet(); render(); } return; }
      if (e.target.closest('#st-delkey')) {
        if (!(await ask('Hapus kunci API dari HP ini? Coach tidak bisa menjawab sampai kunci baru disimpan.', 'Hapus', true))) return;
        await setSetting('aiKey', ''); toast('Kunci API dihapus dari HP ini.'); render();
      }
    });
  });
}
async function saveAiKey(v) {
  const k = String(v || '').trim();
  if (!/^sk-ant-[A-Za-z0-9_-]{16,}$/.test(k)) { toast('Kunci API Claude diawali "sk-ant-". Salin ulang dari platform.claude.com.'); return false; }
  await setSetting('aiKey', k); toast('Kunci disimpan di HP ini.'); return true;
}

// ================= Lembar: pilih gerakan =================
function pickExercise(onPick) {
  const draw = body => {
    const q = ui.picker.q.toLowerCase(), m = ui.picker.m;
    const list = [...db.exercises.values()].filter(e => !e.archived && (!q || e.name.toLowerCase().includes(q)) && (!m || (m === 'cal' ? isCal(e) : (e.primary === m || (e.secondary || []).includes(m)))))
      .sort((a, b) => a.name.localeCompare(b.name));
    body.querySelector('#pk-list').innerHTML = list.map(e => `<button class="li pick" data-pick="${e.id}"><b>${esc(e.name)}</b><span class="muted small"><span class="mk p"></span>${esc(e.primary)}${e.secondary?.length ? ` <span class="mk s"></span>${esc(e.secondary.slice(0, 2).join(', '))}` : ''}${isCal(e) ? ' · kalistenik' : ''}${e.custom ? ' · kustom' : ''}</span></button>`).join('') || '<p class="muted">Tidak ada yang cocok.</p>';
  };
  openSheet(`<h3>Pilih gerakan</h3>
    <input class="inp" id="pk-q" placeholder="Cari gerakan" value="${esc(ui.picker.q)}" aria-label="Cari gerakan">
    <div class="chips scroll">${['', 'cal', ...MUSCLES].map(mu => `<button class="chip ${ui.picker.m === mu ? 'on' : ''}" data-mu="${esc(mu)}">${esc(mu === 'cal' ? 'Kalistenik' : mu || 'Semua')}</button>`).join('')}</div>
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
    <label class="lbl">Catatan cara gerak (opsional)<textarea class="inp" id="ef-howto" rows="3" placeholder="mis. kursi di lubang 4, genggaman lebar">${esc(ex.howto || '')}</textarea></label>
    <p class="lbl">Rentang repetisi untuk saran (opsional)</p>
    <div class="row"><input class="inp" id="ef-lo" inputmode="numeric" placeholder="min, mis. 8" aria-label="Repetisi minimum" value="${ex.repLo || ''}"><input class="inp" id="ef-hi" inputmode="numeric" placeholder="maks, mis. 12" aria-label="Repetisi maksimum" value="${ex.repHi || ''}"></div>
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
          secondary: [...body.querySelectorAll('[data-sec].on')].map(b => b.dataset.sec), rest: Number(body.querySelector('#ef-rest').value), howto: body.querySelector('#ef-howto').value.trim() };
        obj.secondary = obj.secondary.filter(m => m !== obj.primary);
        const lo = parseNum(body.querySelector('#ef-lo').value), hi = parseNum(body.querySelector('#ef-hi').value);
        if ((lo || hi) && !(lo >= 1 && hi >= lo && hi <= 50)) { toast('Rentang repetisi tidak valid. Isi minimum dan maksimum, mis. 8 dan 12.'); return; }
        if (lo && hi) { obj.repLo = Math.round(lo); obj.repHi = Math.round(hi); } else { delete obj.repLo; delete obj.repHi; }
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

// ================= Lembar: Tahap 2 =================
function metricSheet(k, day) {
  const m = METRICS[k]; const log = dayLog(day); const cur = log[k];
  openSheet(`<h3>${m.label} · ${esc(fmtDay(day))}</h3>
    <p class="lbl">${m.label} (${m.unit})</p>
    <div class="stepper"><button class="stp" data-st="-1">−${String(m.step).replace('.', ',')}</button><input class="inp num" id="ms-v" inputmode="decimal" value="${cur ?? ''}" aria-label="${m.label}"><button class="stp" data-st="1">+${String(m.step).replace('.', ',')}</button></div>
    <button class="btn primary wide big-btn" id="ms-save">Simpan</button>
    ${cur !== undefined && cur !== null ? '<button class="btn danger-link wide" id="ms-del">Hapus nilai hari ini</button>' : ''}`, body => {
    body.addEventListener('click', async e => {
      const st = e.target.closest('[data-st]');
      const inp = body.querySelector('#ms-v');
      if (st) { const c = parseNum(inp.value); inp.value = String(Math.max(0, Math.round(((isNaN(c) ? 0 : c) + m.step * +st.dataset.st) * 100) / 100)).replace('.', ','); return; }
      if (e.target.closest('#ms-save')) {
        const v = parseNum(inp.value);
        if (isNaN(v) || v < 0 || v > m.max) { toast('Isi angka yang masuk akal untuk ' + m.label.toLowerCase() + '.'); return; }
        await save('daily', { ...log, date: day, habits: log.habits || {}, [k]: v }); closeSheet(); render();
      }
      if (e.target.closest('#ms-del')) { const n = { ...log }; delete n[k]; await save('daily', n); closeSheet(); render(); }
    });
  });
}

function targetsSheet() {
  const tg = db.settings.targets || {};
  openSheet(`<h3>Target harian</h3>
    <p class="muted small">Semua boleh kosong. Isi sesuai kebutuhanmu atau saran dokter, ahli gizi, atau pelatih. LiftLife tidak memberi saran diet.</p>
    ${Object.entries(METRICS).map(([k, m]) => `<label class="lbl">${m.label} (${m.unit})<input class="inp" inputmode="decimal" data-tg="${k}" value="${tg[k] ?? ''}"></label>`).join('')}
    <button class="btn primary wide" id="tg-save">Simpan target</button>`, body => {
    body.querySelector('#tg-save').addEventListener('click', async () => {
      const out = {};
      for (const inp of body.querySelectorAll('[data-tg]')) {
        const v = parseNum(inp.value); const m = METRICS[inp.dataset.tg];
        if (inp.value.trim() === '') continue;
        if (isNaN(v) || v <= 0 || v > m.max) { toast('Target ' + m.label.toLowerCase() + ' tidak masuk akal.'); return; }
        out[inp.dataset.tg] = v;
      }
      await setSetting('targets', out); closeSheet(); toast('Target disimpan.'); render();
    });
  });
}

function habitsSheet() {
  const draw = body => {
    const hs = habitList();
    body.querySelector('#hb-list').innerHTML = hs.map((h, i) => `<div class="li"><input class="inp" data-hname="${h.id}" value="${esc(h.name)}" aria-label="Nama kebiasaan"><button class="icon" data-hmv="${h.id}" data-d="-1" aria-label="Naikkan" ${i === 0 ? 'disabled' : ''}>↑</button><button class="icon" data-hact="${h.id}" aria-label="${h.active === false ? 'Aktifkan' : 'Arsipkan'}">${h.active === false ? '↺' : '⏸'}</button><button class="icon" data-hdel="${h.id}" aria-label="Hapus">✕</button></div>${h.active === false ? '<p class="muted small">Diarsipkan, tidak muncul di Harian.</p>' : ''}`).join('') || '<p class="muted">Belum ada kebiasaan.</p>';
  };
  openSheet(`<h3>Kebiasaan harian</h3>
    <form class="row" id="hb-form"><input class="inp" id="hb-new" placeholder="mis. Peregangan 10 menit"><button class="btn primary">Tambah</button></form>
    <div id="hb-list"></div>`, body => {
    draw(body);
    body.querySelector('#hb-form').addEventListener('submit', async e => {
      e.preventDefault(); const v = body.querySelector('#hb-new').value.trim(); if (!v) return;
      await save('habits', { id: uid(), name: v, active: true, order: db.habits.size, since: localDate() }); body.querySelector('#hb-new').value = ''; draw(body); render();
    });
    body.addEventListener('change', async e => {
      const id = e.target.dataset.hname; if (!id) return;
      const h = db.habits.get(id); const v = e.target.value.trim(); if (!v) return;
      await save('habits', { ...h, name: v }); render();
    });
    body.addEventListener('click', async e => {
      const t = e.target.closest('button'); if (!t) return;
      if (t.dataset.hact) { const h = db.habits.get(t.dataset.hact); await save('habits', { ...h, active: h.active === false }); draw(body); render(); }
      if (t.dataset.hmv) {
        const hs = habitList(); const i = hs.findIndex(h => h.id === t.dataset.hmv); if (i < 1) return;
        [hs[i - 1], hs[i]] = [hs[i], hs[i - 1]];
        await saveMany('habits', hs.map((h, k) => ({ ...h, order: k }))); draw(body); render();
      }
      if (t.dataset.hdel) {
        const h = db.habits.get(t.dataset.hdel);
        closeSheet();
        if (!(await ask(`Hapus kebiasaan "${h.name}"? Centang lamanya ikut hilang. Pilih arsipkan kalau ingin menyimpan riwayatnya.`, 'Hapus', true))) { habitsSheet(); return; }
        await remove('habits', h.id);
        const logs = [...db.daily.values()].filter(d => d.habits && d.habits[h.id]).map(d => { const hb = { ...d.habits }; delete hb[h.id]; return { ...d, habits: hb }; });
        await saveMany('daily', logs); render(); habitsSheet();
      }
    });
  });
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
  async setTitle(d) {
    const w = db.workouts.get(d.id); if (!w) return;
    await save('workouts', { ...w, name: d.v });
    toast('Judul latihan: ' + d.v); render();
  },
  renameW(d) {
    const w = db.workouts.get(d.id);
    openSheet(`<h3>Judul latihan</h3><input class="inp" id="rn" value="${esc(w.name)}" maxlength="60" placeholder="mis. Push Day"><label class="lbl">Catatan latihan<textarea class="inp" id="rn-note" rows="3">${esc(w.note || '')}</textarea></label><button class="btn primary wide" id="rn-ok">Simpan</button>`, body => {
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
      <button class="btn wide" id="em-ex">Cara melakukan, rekor, dan riwayat</button>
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
  hist(d) { ui.hist = d.v; if (parseHash().view !== 'riwayat') go('#riwayat'); else render(); },
  dash(d) { ui.dashOff = Math.min(0, ui.dashOff + +d.d); render(); },
  gm(d) { ui.gm = d.v; render(); },
  chartRange(d) { ui.chartRange = +d.v; render(); },
  async addMetric(d) {
    const day = d.d || localDate(); const log = dayLog(day);
    const v = Math.max(0, (Number(log[d.k]) || 0) + Number(d.v));
    await save('daily', { ...log, date: day, habits: log.habits || {}, [d.k]: v });
    toast(METRICS[d.k].label + ': ' + fmtInt(v) + ' ' + METRICS[d.k].unit, 1500); render();
  },
  editMetric(d) { metricSheet(d.k, d.d || localDate()); },
  async toggleHabit(d) {
    const day = d.d || localDate(); const log = dayLog(day);
    const habits = { ...(log.habits || {}) };
    if (habits[d.id]) delete habits[d.id]; else habits[d.id] = true;
    await save('daily', { ...log, date: day, habits }); render();
  },
  manageHabits() { habitsSheet(); },
  editTargets() { targetsSheet(); },
  addFood(d) { foodSheet(d.d || localDate()); },
  editMeal(d) { mealEntrySheet(d.id); },
  customFood() { customFoodSheet(); },
  calc() { calcSheet(); },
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
  sug(d) {
    const w = db.workouts.get(d.w); if (!w) return;
    const sg = suggest(d.ex, { beforeTs: w.start, tplId: w.templateId });
    if (!sg) return;
    const ex = exercise(d.ex);
    const open = setsOf(w.id).filter(s => s.exId === d.ex && !s.done && s.kind !== 'pemanasan' && s.kind !== 'drop');
    openSheet(`<h3>${esc(ex.name)}</h3>${sugBody(sg)}
      ${sg.target && open.length ? `<button class="btn primary wide" id="sg-use">Pakai untuk ${open.length} set yang belum dicentang</button>` : ''}
      <p class="muted small">Saran memakai aturan tetap dari catatanmu. Kamu yang memutuskan; kalau terasa nyeri, berhenti.</p>`, body => {
      const b = body.querySelector('#sg-use');
      if (b) b.addEventListener('click', async () => {
        const t = sg.target;
        await saveMany('sets', open.map(s => ex.type === 'durasi' ? { ...s, sec: t.sec } : { ...s, kg: t.kg, reps: t.reps }));
        closeSheet(); toast('Saran dipakai. Kamu tetap bisa mengubah tiap set.'); render();
      });
    });
  },
  async export1(d) { const f = buildFile(d.k); download(f.name, f.text); await markExported(); render(); toast('File ' + f.name + ' dibuat.'); },
  async exportAll() {
    const kinds = Object.keys(FILES);
    for (let i = 0; i < kinds.length; i++) {
      const f = buildFile(kinds[i]);
      setTimeout(() => download(f.name, f.text), i * 500);
    }
    await markExported();
    toast('Membuat ' + kinds.length + ' file CSV. Kalau browser bertanya, izinkan unduhan beberapa file.', 4000);
    setTimeout(render, 2600);
  },
  async wipe() {
    if (!(await ask('Hapus SEMUA data LiftLife di HP ini? Ekspor dulu kalau ingin menyimpan cadangan.', 'Lanjut', true))) return;
    if (!(await ask('Yakin? Latihan, berat badan, lingkar, catatan harian, makanan, kebiasaan, template, serta kunci dan percakapan Coach AI akan hilang permanen.', 'Hapus semua', true))) return;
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
Object.assign(A, {
  async planSet(d) { ui.plan = { ...planOpts(), [d.k]: ['days', 'minutes'].includes(d.k) ? Number(d.v) : d.v, seed: 0 }; if (d.k === 'place' && d.v === 'gym') ui.plan.bar = false; await setSetting('planOpts', { ...ui.plan, seed: 0 }); render(); },
  planMake() { ui.planShown = true; render(); const c = $('.plan-day'); if (c && c.previousElementSibling) c.previousElementSibling.scrollIntoView({ block: 'start' }); },
  planShuffle() { ui.plan = { ...planOpts(), seed: (planOpts().seed || 0) + 1 }; render(); },
  planCoach() {
    const plan = buildPlan(planOpts());
    const txt = plan.days.map(d => `${d.name}: ${d.items.map(it => `${exercise(it.exId).name} ${it.sets}x${it.reps}`).join(', ')}`).join('\n');
    const goal = GOALS.find(g => g[0] === plan.opts.goal)[1].toLowerCase();
    ui.aiDraft = `Tolong tinjau rencana latihanku (${plan.split}, tujuan ${goal}, ${plan.opts.minutes} menit per sesi). Apa yang perlu diubah?\n${txt}`;
    go('#coach');
  },
  async planSave() {
    const plan = buildPlan(planOpts());
    const old = [...db.templates.values()].filter(t => t.plan);
    if (old.length && !(await ask(`Ganti ${old.length} template rencana lama dengan ${plan.days.length} template baru? Template buatanmu sendiri tidak diubah.`, 'Ganti', true))) return;
    if (old.length) await removeMany('templates', old.map(t => t.id));
    const base = Math.max(-1, ...[...db.templates.values()].map(t => t.order || 0)) + 1;
    await saveMany('templates', plan.days.map((d, i) => ({ id: uid(), name: d.name, order: base + i, plan: true, items: d.items.map(({ exId, sets, reps, rpe }) => ({ exId, sets, reps, rpe })) })));
    await setSetting('weekTarget', plan.opts.days);
    ui.planShown = false;
    toast(`${plan.days.length} template disimpan. Target: ${plan.opts.days} latihan per minggu.`);
    go('#latihan');
  }
});
Object.assign(A, {
  aiSuggest(d) { const t = $('#ai-q'); if (t) { t.value = d.q; t.focus(); } },
  aiSettings() { aiSettingsSheet(); },
  aiPreview() { aiPreviewSheet(); },
  aiStop() { if (aiRun.ctrl) aiRun.ctrl.abort(); },
  async aiClear() {
    if (!(await ask('Hapus seluruh percakapan dengan coach dari HP ini?', 'Hapus', true))) return;
    await setSetting('aiChat', []); render();
  },
  async aiCopy() {
    const q = ($('#ai-q')?.value || '').trim();
    const txt = copyPrompt(q, buildContext(aiShare()));
    try { await navigator.clipboard.writeText(txt); toast('Tersalin. Tempel di aplikasi Claude.'); }
    catch (err) {
      openSheet(`<h3>Salin untuk Claude</h3><p class="muted small">Tekan lama teks di bawah, pilih semua, lalu salin.</p><textarea class="inp" rows="10" readonly>${esc(txt)}</textarea>`);
    }
  },
  async aiSend() {
    if (aiRun.busy) return;
    const t = $('#ai-q'); const q = (t ? t.value : '').trim();
    if (!db.settings.aiKey) { toast('Simpan dulu kunci API Claude-mu.'); return; }
    if (!q) { toast('Tulis dulu pertanyaannya.'); if (t) t.focus(); return; }
    if (!db.settings.aiConsent) { ui.aiDraft = q; aiConsentSheet(() => A.aiSend()); return; }
    const history = aiChat();
    await setSetting('aiChat', [...history, { role: 'user', text: q, at: Date.now() }].slice(-40));
    ui.aiDraft = '';
    aiRun.busy = true; aiRun.text = ''; aiRun.ctrl = new AbortController();
    render(); scrollChat();
    let reply = null;
    try {
      const r = await askClaude({
        key: db.settings.aiKey, model: aiModel().id,
        system: systemPrompt(buildContext(aiShare())), userText: buildUserMessage(history, q), signal: aiRun.ctrl.signal,
        onText: txt => { aiRun.text = txt; const el = $('#ai-live'); if (el) el.innerHTML = mdLite(txt); }
      });
      reply = { role: 'ai', text: r.text, at: Date.now() };
    } catch (err) {
      if (err && err.name === 'AbortError') reply = aiRun.text ? { role: 'ai', text: aiRun.text + '\n\n(Dihentikan.)', at: Date.now() } : null;
      else reply = { role: 'ai', err: err.message || 'Terjadi kesalahan.', at: Date.now() };
    }
    aiRun.busy = false; aiRun.ctrl = null; aiRun.text = '';
    const d = $('#ai-q'); if (d) ui.aiDraft = d.value;
    if (reply) await setSetting('aiChat', [...aiChat(), reply].slice(-40));
    if (parseHash().view === 'coach') { render(); scrollChat(); }
    else if (reply && !reply.err) toast('Coach sudah menjawab. Buka Coach AI untuk membaca.');
  }
});
const CH = {
  async planBar(el) { ui.plan = { ...planOpts(), bar: el.checked, seed: 0 }; await setSetting('planOpts', { ...ui.plan }); render(); },
  async tplName(el) { const t = db.templates.get(el.dataset.id); await save('templates', { ...t, name: el.value.trim() || 'Template' }); },
  async tplItem(el) {
    const t = db.templates.get(el.dataset.id); const i = +el.dataset.i; const f = el.dataset.f;
    const items = t.items.map(x => ({ ...x }));
    const v = el.value === '' ? null : Number(String(el.value).replace(',', '.'));
    items[i][f] = (v === null || isNaN(v)) ? (f === 'sets' ? 3 : null) : v;
    await save('templates', { ...t, items });
  },
  async wName(el) { const w = db.workouts.get(el.dataset.id); const v = el.value.trim().slice(0, 60); if (!v || v === w.name) { el.value = w.name; return; } await save('workouts', { ...w, name: v }); toast('Judul latihan disimpan.'); render(); },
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
  gq(el) { ui.gq = el.value; render(); const i = document.querySelector('[data-ch="gq"]'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } },
  chart(el) { ui.chart = el.value; render(); },
  async setStep(el) { await setSetting('step', Number(el.value)); toast('Kenaikan beban disimpan.'); },
  async setRest(el) { await setSetting('rest', Number(el.value)); toast('Istirahat bawaan disimpan.'); },
  async setWeekTarget(el) { await setSetting('weekTarget', Number(el.value)); toast('Target: ' + el.value + ' latihan per minggu.'); }
};

// ================= Form =================
const FORMS = {
  async aiKey(f) { if (await saveAiKey(f.querySelector('#ai-key').value)) render(); },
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
  const order = ['gerakan', 'makanansendiri', 'kebiasaan', 'template', 'set', 'berat', 'lingkar', 'harian', 'makanan'];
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
  document.addEventListener('input', e => { if (e.target.id === 'ai-q') ui.aiDraft = e.target.value; });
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
