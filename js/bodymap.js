// Peta otot LiftLife: tubuh tampak depan dan belakang, digambar sendiri untuk LiftLife.
// Setiap bentuk digambar untuk sisi kiri gambar lalu dicerminkan ke kanan.
// Hijau = otot utama, merah = otot pendukung (mode gerakan). Mode "panas" memakai warna aksen.

// [otot, path] dalam kotak 120 x 240, garis tengah x = 60
const FRONT = [
  ['Trapezius', 'M54,31 L47,38 L39,42.5 L54,41 Z'],
  ['Bahu samping', 'M37,42.5 C30,43.5 24.5,48.5 24.5,57.5 L29,58.5 C29,51.5 31.5,46.5 37,42.5 Z'],
  ['Bahu depan', 'M37.5,43.5 C32.5,47 30,52 30,59 L34.5,61 C35.5,54.5 38.5,49 42.5,45.5 Z'],
  ['Dada', 'M43.5,45 C49,44 55,44.5 59,45.5 L59,66 C53,70 45,69.5 38,64.5 C36,58 38,50.5 43.5,45 Z'],
  ['Bisep', 'M29.5,61 L35.5,62.5 C36.5,72 35.5,82 33.5,90 L26.5,90 C24.5,80 25.5,70 29.5,61 Z'],
  ['Lengan bawah', 'M26.5,92.5 L33.5,92.5 C33.5,104 31.5,116 29.5,126 L22.5,126 C19.5,116 20.5,104 26.5,92.5 Z'],
  ['Perut', 'M46.5,71 L59,70 L59,111 L50.5,111 C48.5,99 47.5,85 46.5,71 Z'],
  ['Perut', 'M38.5,67.5 L45,71.5 C46,85 47,99 49,111 L42.5,109 C40,96 38.5,82 38.5,67.5 Z'],
  ['Paha depan', 'M38.5,123 L55,125 C55.5,141 54.5,160 52.5,176 L42.5,176 C38.5,161 36.5,141 38.5,123 Z'],
  ['Adduktor', 'M56,125 L59,124.5 L59,157 L54.5,152 C55.5,143 56,134 56,125 Z'],
  ['Betis', 'M40,186 L45.5,186 C45.5,200 45,212 44,222 L41,222 C38,210 38,196 40,186 Z']
];
const FRONT_BASE = [
  'M47,186 L53,186 C53,200 52,212 50.5,222 L45.5,222 C46.5,210 47,198 47,186 Z', // tulang kering
  'M38,112.5 L59,112.5 L59,123 L56,124 L38.5,121.5 Z', // pinggul
  'M42,178 L53,178 L52.5,184.5 L41,184.5 Z', // lutut
  'M40.5,224 L51,224 L52,231 L37.5,231 Z' // kaki
];
const BACK = [
  ['Trapezius', 'M60,30.5 L53,33 L39.5,42.5 L48,46.5 L60,64 Z'],
  ['Bahu samping', 'M37,42.5 C30,43.5 24.5,48.5 24.5,57.5 L29,58.5 C29,51.5 31.5,46.5 37,42.5 Z'],
  ['Bahu belakang', 'M38.5,44 C33.5,47 30.5,52 30,59 L34.5,61 C35.5,55 39,50 44.5,47.5 Z'],
  ['Trisep', 'M29.5,61 L35.5,62.5 C36.5,72 35.5,82 33.5,90 L26.5,90 C24.5,80 25.5,70 29.5,61 Z'],
  ['Lengan bawah', 'M26.5,92.5 L33.5,92.5 C33.5,104 31.5,116 29.5,126 L22.5,126 C19.5,116 20.5,104 26.5,92.5 Z'],
  ['Punggung', 'M46.5,49 L59,66.5 L59,89 C52.5,91 45.5,94.5 41,97.5 C37.5,86 37,71 39.5,58 C41.5,53.5 43.5,50.5 46.5,49 Z'],
  ['Punggung bawah', 'M48,95.5 L59,91.5 L59,113 L48.5,113 C47.5,107 47.5,101 48,95.5 Z'],
  ['Bokong', 'M42,115.5 L59,115.5 L59,142 C52,146 44,144.5 39,138.5 C38,130 39,122 42,115.5 Z'],
  ['Paha belakang', 'M39.5,142.5 C46,146.5 53,147.5 57.5,146.5 C56.5,160 55,170 53,178 L42.5,178 C38.5,166 37.5,154 39.5,142.5 Z'],
  ['Betis', 'M40,186 L54.5,186 C55.5,198 53.5,212 50.5,222 L43,222 C39,212 38,198 40,186 Z']
];
const BACK_BASE = [
  'M42,180 L53,180 L53.5,184.5 L41,184.5 Z',
  'M40.5,224 L51,224 L52,231 L37.5,231 Z'
];
const COMMON_BASE = [
  'M54.5,29 L65.5,29 L66,38 L54,38 Z' // leher (dua sisi sekaligus)
];

const MIRROR = 'matrix(-1 0 0 1 120 0)';
function figure(shapes, base, cls, title) {
  const both = (d, c) => `<path class="${c}" d="${d}"/><path class="${c}" d="${d}" transform="${MIRROR}"/>`;
  return `<g><circle class="bm-b" cx="60" cy="17" r="11"/>${COMMON_BASE.map(d => `<path class="bm-b" d="${d}"/>`).join('')}
    <ellipse class="bm-b" cx="25.5" cy="133.5" rx="4.6" ry="7"/><ellipse class="bm-b" cx="94.5" cy="133.5" rx="4.6" ry="7"/>
    ${base.map(d => both(d, 'bm-b')).join('')}
    ${shapes.map(([m, d]) => both(d, cls(m))).join('')}
    <text class="bm-t" x="60" y="239" text-anchor="middle">${title}</text></g>`;
}

// primary: string atau daftar otot utama; secondary: daftar otot pendukung.
// opts: { heat: {otot: 0..1}, size: 'sm' | 'md' | 'lg', label }
export function bodyMap(primary, secondary = [], opts = {}) {
  const P = new Set([].concat(primary || []).filter(m => m && m !== 'Lainnya'));
  const S = new Set((secondary || []).filter(m => !P.has(m)));
  const heat = opts.heat || null;
  const cls = m => {
    if (heat) { const v = heat[m] || 0; return v > 0 ? `bm-h bm-h${Math.min(4, Math.max(1, Math.ceil(v * 4)))}` : 'bm-n'; }
    return P.has(m) ? 'bm-p' : S.has(m) ? 'bm-s' : 'bm-n';
  };
  const label = opts.label || (heat ? 'Peta otot yang dilatih' : 'Otot yang dilatih: ' + [...P].join(', ') + (S.size ? '; pendukung: ' + [...S].join(', ') : ''));
  return `<svg class="bodymap ${opts.size || 'md'}" viewBox="0 0 250 244" role="img" aria-label="${label.replace(/"/g, '&quot;')}">
    ${figure(FRONT, FRONT_BASE, cls, opts.size === 'sm' ? '' : 'Depan')}
    <g transform="translate(130,0)">${figure(BACK, BACK_BASE, cls, opts.size === 'sm' ? '' : 'Belakang')}</g></svg>`;
}

// Otot yang tampil di peta (untuk uji: semua otot LiftLife selain "Lainnya" harus punya bentuk).
export const MAPPED = new Set([...FRONT, ...BACK].map(([m]) => m));

export function legendHtml() {
  return `<div class="bm-leg"><span><i class="bm-dot p"></i>Otot utama</span><span><i class="bm-dot s"></i>Otot pendukung</span></div>`;
}
