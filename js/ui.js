// Alat bantu tampilan: escape teks, lembar bawah (sheet), dialog konfirmasi, toast, grafik garis.
export const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const $ = (sel, root = document) => root.querySelector(sel);

let toastTimer = null;
export function toast(msg, ms = 2600) {
  const el = $('#toast');
  el.textContent = msg;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, ms);
}

// Lembar bawah. html = isi, onMount(el) untuk memasang perilaku.
let sheetClose = null;
export function openSheet(html, onMount, opts = {}) {
  const wrap = $('#sheet');
  // Ganti elemen isi supaya pendengar klik dari lembar sebelumnya tidak ikut terbawa.
  const old = $('#sheet-body');
  const body = old.cloneNode(false);
  old.replaceWith(body);
  body.innerHTML = html;
  wrap.classList.toggle('tall', !!opts.tall);
  wrap.hidden = false;
  requestAnimationFrame(() => wrap.classList.add('open'));
  sheetClose = opts.onClose || null;
  if (onMount) onMount(body);
  return body;
}
export function closeSheet() {
  const wrap = $('#sheet');
  wrap.classList.remove('open');
  wrap.hidden = true;
  $('#sheet-body').innerHTML = '';
  const cb = sheetClose; sheetClose = null;
  if (cb) cb();
}
export const sheetOpen = () => !$('#sheet').hidden;

// Dialog konfirmasi buatan sendiri (bukan window.confirm)
export function ask(message, okLabel = 'Ya', danger = false, cancelLabel = 'Batal') {
  return new Promise(resolve => {
    const d = $('#dialog');
    d.innerHTML = `<div class="dlg" role="alertdialog" aria-modal="true">
      <p>${esc(message)}</p>
      <div class="row end">
        <button class="btn ghost" data-r="0">${esc(cancelLabel)}</button>
        <button class="btn ${danger ? 'danger' : 'primary'}" data-r="1">${esc(okLabel)}</button>
      </div></div>`;
    d.hidden = false;
    const done = v => { d.hidden = true; d.innerHTML = ''; resolve(v); };
    d.querySelectorAll('button').forEach(b => b.addEventListener('click', () => done(b.dataset.r === '1')));
    d.querySelector('[data-r="1"]').focus();
  });
}

// Grafik garis sederhana dalam SVG.
// series: [{ pts: [{x, y}], cls: 'line'|'dots'|'avg' }]
export function lineChart(series, { height = 160, yFmt = v => v, xFmt = v => v } = {}) {
  const all = series.flatMap(s => s.pts);
  if (all.length < 2) return '<p class="muted small">Grafik muncul setelah ada minimal 2 catatan.</p>';
  const W = 340, H = height, L = 40, R = 8, T = 10, B = 22;
  const xs = all.map(p => p.x), ys = all.map(p => p.y);
  let x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  if (x0 === x1) x1 = x0 + 1;
  const pad = (y1 - y0) * 0.1 || 1; y0 -= pad; y1 += pad;
  const sx = x => L + (x - x0) / (x1 - x0) * (W - L - R);
  const sy = y => T + (1 - (y - y0) / (y1 - y0)) * (H - T - B);
  const ticks = [y0 + pad, (y0 + y1) / 2, y1 - pad];
  let g = ticks.map(t => `<line class="grid" x1="${L}" x2="${W - R}" y1="${sy(t)}" y2="${sy(t)}"/><text class="ax" x="${L - 4}" y="${sy(t) + 4}" text-anchor="end">${esc(yFmt(t))}</text>`).join('');
  g += `<text class="ax" x="${L}" y="${H - 6}">${esc(xFmt(x0))}</text><text class="ax" x="${W - R}" y="${H - 6}" text-anchor="end">${esc(xFmt(x1))}</text>`;
  for (const s of series) {
    if (!s.pts.length) continue;
    if (s.cls === 'dots') {
      g += s.pts.map(p => `<circle class="dot" cx="${sx(p.x).toFixed(1)}" cy="${sy(p.y).toFixed(1)}" r="3"/>`).join('');
    } else {
      const d = s.pts.map((p, i) => (i ? 'L' : 'M') + sx(p.x).toFixed(1) + ' ' + sy(p.y).toFixed(1)).join(' ');
      g += `<path class="${s.cls}" d="${d}"/>`;
    }
  }
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img">${g}</svg>`;
}

export function download(name, text) {
  const blob = new Blob([text], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = name;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 1000);
}

const BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const HARI = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
export function fmtDate(ts, withDay = true) {
  const d = new Date(ts);
  return (withDay ? HARI[d.getDay()] + ', ' : '') + d.getDate() + ' ' + BULAN[d.getMonth()] + (d.getFullYear() !== new Date().getFullYear() ? ' ' + d.getFullYear() : '');
}
export function fmtDay(day) { return fmtDate(new Date(day + 'T12:00:00').getTime()); }
export function fmtShort(ts) { const d = new Date(ts); return d.getDate() + ' ' + BULAN[d.getMonth()]; }
export function fmtTime(ts) { const d = new Date(ts); return String(d.getHours()).padStart(2, '0') + '.' + String(d.getMinutes()).padStart(2, '0'); }
export function fmtDur(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), ss = s % 60;
  return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(ss).padStart(2, '0');
}
export function monthLabel(ts) { const d = new Date(ts); return ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'][d.getMonth()] + ' ' + d.getFullYear(); }

// Grafik batang sederhana (HTML). items: [{ label, v }]
export function barChart(items, { fmt = v => v, target = null, hl = -1 } = {}) {
  const max = Math.max(target || 0, ...items.map(i => i.v || 0)) || 1;
  const tl = target ? `<i class="bc-target" style="bottom:${(target / max * 100).toFixed(1)}%"></i>` : '';
  return `<div class="bc">${tl}${items.map((it, i) => `<div class="bc-col ${i === hl ? 'hl' : ''}"><span class="bc-v">${it.v ? esc(fmt(it.v)) : ''}</span><span class="bc-bar"><i style="height:${((it.v || 0) / max * 100).toFixed(1)}%"></i></span><span class="bc-l">${esc(it.label)}</span></div>`).join('')}</div>`;
}
