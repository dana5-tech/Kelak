/* =========================================================
   KELAK — script.js (Vanilla JavaScript)
   Daftar isi:
   1. Konstanta & utilitas      2. Penyimpanan (localStorage)
   3. Komponen UI umum          4. Validasi form
   5. Logika perhitungan        6. Grafik SVG
   7. Modul per halaman         8. Inisialisasi
   ========================================================= */
'use strict';

/* 1. KONSTANTA & UTILITAS ------------------------------- */
const KEYS = {
  plans: 'kelak_rencana',
  portfolio: 'kelak_portofolio',
  theme: 'kelak_tema',
  risk: 'kelak_profil_risiko',
  feedback: 'kelak_saran',
};

const COLORS = {
  lav: '#b79cff', mint: '#7fe3cb', pink: '#ff9ec8', peach: '#ffb98f',
  sky: '#8cc9ff', butter: '#ffe066',
};

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));

/** Membuat elemen DOM dengan aman (teks selalu lewat textContent, anti-XSS). */
function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (value === null || value === undefined || value === false) continue;
    if (key === 'class') el.className = value;
    else if (key === 'text') el.textContent = value;
    else if (key.startsWith('on') && typeof value === 'function') el.addEventListener(key.slice(2), value);
    else el.setAttribute(key, value === true ? '' : value);
  }
  for (const child of children.flat()) {
    if (child === null || child === undefined || child === false) continue;
    el.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return el;
}

const nf = new Intl.NumberFormat('id-ID');
const formatRupiah = (n) => (n < 0 ? '-Rp ' : 'Rp ') + nf.format(Math.round(Math.abs(n)));

/** Format ringkas: 1,5 jt / 2,3 M / 1,2 T. */
function formatShort(n) {
  const abs = Math.abs(n);
  const sign = n < 0 ? '-' : '';
  const f = (v, unit) => `${sign}Rp ${v.toLocaleString('id-ID', { maximumFractionDigits: v >= 100 ? 0 : 1 })} ${unit}`;
  if (abs >= 1e12) return f(abs / 1e12, 'T');
  if (abs >= 1e9) return f(abs / 1e9, 'M');
  if (abs >= 1e6) return f(abs / 1e6, 'jt');
  return `${sign}Rp ${nf.format(Math.round(abs))}`;
}

const parseRupiah = (text) => Number(String(text ?? '').replace(/\D/g, '')) || 0;
const formatPct = (n, d = 1) => `${n.toLocaleString('id-ID', { maximumFractionDigits: d })}%`;
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

/* 2. PENYIMPANAN (localStorage) ------------------------- */
const store = {
  get(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      const value = raw ? JSON.parse(raw) : fallback;
      return Array.isArray(fallback) && !Array.isArray(value) ? fallback : value;
    } catch (err) {
      return fallback;
    }
  },
  set(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (err) {
      toast('Penyimpanan browser penuh atau diblokir 😢', true);
      return false;
    }
  },
};

/* 3. KOMPONEN UI UMUM ----------------------------------- */
function toast(message, isError = false) {
  const wrap = $('#toast-wrap');
  if (!wrap) return;
  const node = h('div', { class: 'toast' + (isError ? ' err' : ''), text: message });
  wrap.append(node);
  setTimeout(() => node.classList.add('out'), 2600);
  setTimeout(() => node.remove(), 3000);
}

function initTheme() {
  const btn = $('#theme-toggle');
  const apply = (theme) => {
    document.documentElement.dataset.theme = theme;
    if (btn) {
      btn.textContent = theme === 'dark' ? '☀️' : '🌙';
      btn.setAttribute('aria-pressed', String(theme === 'dark'));
    }
  };
  const saved = store.get(KEYS.theme, null);
  const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
  apply(saved || (prefersDark ? 'dark' : 'light'));
  btn?.addEventListener('click', () => {
    const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    apply(next);
    store.set(KEYS.theme, next);
  });
}

function initNav() {
  const toggle = $('#nav-toggle');
  const menu = $('#nav-menu');
  if (!toggle || !menu) return;
  const close = () => {
    menu.classList.remove('open');
    toggle.setAttribute('aria-expanded', 'false');
    toggle.textContent = '☰';
  };
  toggle.addEventListener('click', () => {
    const open = menu.classList.toggle('open');
    toggle.setAttribute('aria-expanded', String(open));
    toggle.textContent = open ? '✕' : '☰';
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
  document.addEventListener('click', (e) => {
    if (!menu.contains(e.target) && !toggle.contains(e.target)) close();
  });
}

function initReveal() {
  const items = $$('.reveal');
  if (!('IntersectionObserver' in window)) { items.forEach((el) => el.classList.add('in')); return; }
  const io = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) { entry.target.classList.add('in'); io.unobserve(entry.target); }
    });
  }, { threshold: 0.12 });
  items.forEach((el) => io.observe(el));
}

/** Memformat input bertanda data-rupiah menjadi 1.234.567 saat diketik. */
function initRupiahInputs() {
  $$('input[data-rupiah]').forEach((input) => {
    const format = () => {
      const digits = input.value.replace(/\D/g, '').slice(0, 15);
      input.value = digits ? nf.format(Number(digits)) : '';
    };
    input.addEventListener('input', format);
    format();
  });
}

/* 4. VALIDASI FORM -------------------------------------- */
function setError(inputOrName, message, form = document) {
  const id = typeof inputOrName === 'string' ? inputOrName : inputOrName.id || inputOrName.name;
  const box = form.querySelector(`[data-error-for="${id}"]`);
  if (box) box.textContent = message || '';
  const input = typeof inputOrName === 'string'
    ? form.querySelector(`#${CSS.escape(id)}`) || form.querySelector(`[name="${CSS.escape(id)}"]`)
    : inputOrName;
  const holder = input?.closest('.field, .choice-group');
  holder?.classList.toggle('invalid', Boolean(message));
  if (input && input.setAttribute) input.setAttribute('aria-invalid', message ? 'true' : 'false');
}

function clearErrors(form) {
  $$('[data-error-for]', form).forEach((box) => { box.textContent = ''; });
  $$('.invalid', form).forEach((el) => el.classList.remove('invalid'));
  $$('[aria-invalid]', form).forEach((el) => el.setAttribute('aria-invalid', 'false'));
}

/**
 * Validasi satu aturan angka. Mengembalikan angka valid atau null (dan menampilkan pesan).
 * opsi: { min, max, label, integer, required }
 */
function validateNumber(input, form, { label, min = 0, max = Infinity, integer = false, required = true, rupiah = false }) {
  const raw = input.value.trim();
  if (raw === '') {
    if (required) { setError(input, `${label} wajib diisi ya.`, form); return null; }
    setError(input, '', form);
    return 0;
  }
  const value = rupiah ? parseRupiah(raw) : Number(raw);
  if (!Number.isFinite(value)) { setError(input, `${label} harus berupa angka.`, form); return null; }
  if (integer && !Number.isInteger(value)) { setError(input, `${label} harus bilangan bulat.`, form); return null; }
  if (value < min) { setError(input, `${label} minimal ${nf.format(min)}.`, form); return null; }
  if (value > max) { setError(input, `${label} maksimal ${nf.format(max)}.`, form); return null; }
  setError(input, '', form);
  return value;
}

function focusFirstInvalid(form) {
  const bad = form.querySelector('.invalid input, .invalid select, .invalid textarea');
  bad?.focus();
}

/* 5. LOGIKA PERHITUNGAN --------------------------------- */
/**
 * Perencana pensiun (bunga majemuk bulanan).
 * - kebutuhan = nilai kini (PV) pada usia pensiun dari pengeluaran bulanan yang naik karena inflasi
 *   dan dibiayai return pasca-pensiun, selama (harapan - pensiun) tahun.
 * - proyeksi  = saldo awal + setoran rutin yang bertumbuh dengan return pra-pensiun.
 */
function calcPension({ usia, pensiun, harapan, biaya, inflasi, rPra, rPasca, saldo, setoran }) {
  const years = pensiun - usia;
  const nMonths = years * 12;
  const mMonths = (harapan - pensiun) * 12;
  const monthly = (annualPct) => Math.pow(1 + annualPct / 100, 1 / 12) - 1;
  const iM = monthly(inflasi);
  const rPraM = monthly(rPra);
  const rPasM = monthly(rPasca);

  const expenseAtRetire = biaya * Math.pow(1 + inflasi / 100, years);

  let need = 0;
  for (let k = 0; k < mMonths; k++) {
    need += (expenseAtRetire * Math.pow(1 + iM, k)) / Math.pow(1 + rPasM, k);
  }

  let balance = saldo;
  const series = [{ age: usia, value: saldo }];
  for (let m = 1; m <= nMonths; m++) {
    balance = balance * (1 + rPraM) + setoran;
    if (m % 12 === 0) series.push({ age: usia + m / 12, value: balance });
  }
  const finalBalance = balance;

  const growthOfSaldo = saldo * Math.pow(1 + rPraM, nMonths);
  let pmt;
  if (rPraM === 0) pmt = Math.max(0, (need - saldo) / nMonths);
  else pmt = Math.max(0, ((need - growthOfSaldo) * rPraM) / (Math.pow(1 + rPraM, nMonths) - 1));

  let lastAge = pensiun;
  let remaining = finalBalance;
  const maxMonths = (110 - pensiun) * 12;
  for (let k = 0; k < maxMonths; k++) {
    const spend = expenseAtRetire * Math.pow(1 + iM, k);
    if (remaining < spend) break;
    remaining = (remaining - spend) * (1 + rPasM);
    lastAge = pensiun + (k + 1) / 12;
  }

  return {
    years, need, finalBalance, gap: need - finalBalance, pmt,
    expenseAtRetire, series, lastAge,
    ratio: need > 0 ? finalBalance / need : 1,
  };
}

/** Nilai akhir deterministik: modal + setoran bulanan dengan return tahunan tetap. */
function projectDeterministic({ modal, setoran, years, rate, inflasi, real }) {
  const rM = Math.pow(1 + rate / 100, 1 / 12) - 1;
  const out = [modal];
  let bal = modal;
  for (let m = 1; m <= years * 12; m++) {
    bal = bal * (1 + rM) + setoran;
    if (m % 12 === 0) {
      const y = m / 12;
      out.push(real ? bal / Math.pow(1 + inflasi / 100, y) : bal);
    }
  }
  return out;
}

/** Distribusi normal baku via transformasi Box–Muller. */
function randn() {
  let u = 0, v = 0;
  while (u === 0) u = Math.random();
  while (v === 0) v = Math.random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

/**
 * Monte Carlo: return bulanan log-normal dengan rata-rata aritmetika tahunan = mean,
 * simpangan baku tahunan = sd. Mengembalikan persentil per tahun + seluruh nilai akhir.
 */
function monteCarlo({ modal, setoran, years, mean, sd, inflasi, real, runs = 1000 }) {
  const muLog = (Math.log(1 + mean / 100) - 0.5 * Math.pow(sd / 100, 2)) / 12;
  const sdM = (sd / 100) / Math.sqrt(12);
  const paths = Array.from({ length: years + 1 }, () => []);
  const finals = [];
  for (let r = 0; r < runs; r++) {
    let bal = modal;
    paths[0].push(modal);
    for (let m = 1; m <= years * 12; m++) {
      bal = bal * Math.exp(muLog + sdM * randn()) + setoran;
      if (m % 12 === 0) {
        const y = m / 12;
        paths[y].push(real ? bal / Math.pow(1 + inflasi / 100, y) : bal);
      }
    }
    finals.push(paths[years][r]);
  }
  const pct = (arr, p) => {
    const s = [...arr].sort((a, b) => a - b);
    const idx = (s.length - 1) * p;
    const lo = Math.floor(idx), hi = Math.ceil(idx);
    return s[lo] + (s[hi] - s[lo]) * (idx - lo);
  };
  const bands = paths.map((vals) => ({
    p10: pct(vals, 0.1), p25: pct(vals, 0.25), p50: pct(vals, 0.5), p75: pct(vals, 0.75), p90: pct(vals, 0.9),
  }));
  return { bands, finals };
}

/** Instrumen ilustrasi: return rata-rata & simpangan baku tahunan (asumsi edukatif). */
const INSTRUMENTS = [
  { id: 'deposito', name: 'Deposito', mean: 4.5, sd: 0.5, color: COLORS.sky },
  { id: 'pasaruang', name: 'Reksa Dana Pasar Uang', mean: 5, sd: 0.8, color: COLORS.mint },
  { id: 'sbn', name: 'Obligasi / SBN', mean: 6.5, sd: 3, color: COLORS.butter },
  { id: 'emas', name: 'Emas', mean: 8, sd: 14, color: COLORS.peach },
  { id: 'campuran', name: 'Reksa Dana Campuran', mean: 8.5, sd: 9, color: COLORS.pink },
  { id: 'saham', name: 'Saham / Indeks', mean: 11, sd: 18, color: COLORS.lav },
];

/* 6. GRAFIK SVG ----------------------------------------- */
const svgNS = 'http://www.w3.org/2000/svg';

function niceMax(v) {
  if (v <= 0) return 1;
  const pow = Math.pow(10, Math.floor(Math.log10(v)));
  const n = v / pow;
  const step = n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10;
  return step * pow;
}

/**
 * Grafik garis/area SVG.
 * opsi: { labels[], series:[{name,color,values[],dashed,dots}], bands:[{upper[],lower[],color,opacity}], xLabel }
 */
function drawLineChart(container, { labels, series, bands = [], height = 300 }) {
  const W = 640, H = height;
  const m = { t: 16, r: 16, b: 34, l: 62 };
  const iw = W - m.l - m.r, ih = H - m.t - m.b;
  const allValues = [
    ...series.flatMap((s) => s.values),
    ...bands.flatMap((b) => [...b.upper, ...b.lower]),
  ].filter((v) => Number.isFinite(v));
  const yMax = niceMax(Math.max(...allValues, 1) * 1.05);
  const n = labels.length;
  const x = (i) => m.l + (n === 1 ? iw / 2 : (i / (n - 1)) * iw);
  const y = (v) => m.t + ih - (Math.max(0, v) / yMax) * ih;

  let g = '';
  for (let i = 0; i <= 4; i++) {
    const v = (yMax / 4) * i;
    g += `<line class="grid-line" x1="${m.l}" x2="${W - m.r}" y1="${y(v)}" y2="${y(v)}"/>`;
    g += `<text x="${m.l - 8}" y="${y(v) + 4}" text-anchor="end">${formatShort(v).replace('Rp ', '')}</text>`;
  }
  const step = Math.max(1, Math.ceil(n / 8));
  labels.forEach((lab, i) => {
    if (i % step === 0 || i === n - 1) {
      g += `<text x="${x(i)}" y="${H - 10}" text-anchor="middle">${lab}</text>`;
    }
  });
  g += `<line class="axis" x1="${m.l}" x2="${W - m.r}" y1="${m.t + ih}" y2="${m.t + ih}"/>`;

  bands.forEach((b) => {
    const top = b.upper.map((v, i) => `${x(i)},${y(v)}`);
    const bottom = b.lower.map((v, i) => `${x(i)},${y(v)}`).reverse();
    g += `<polygon points="${[...top, ...bottom].join(' ')}" fill="${b.color}" opacity="${b.opacity ?? 0.35}"/>`;
  });

  series.forEach((s) => {
    const pts = s.values.map((v, i) => `${x(i)},${y(v)}`).join(' ');
    g += `<polyline points="${pts}" fill="none" stroke="${s.color}" stroke-width="${s.width || 4}" stroke-linecap="round" stroke-linejoin="round"${s.dashed ? ' stroke-dasharray="8 7"' : ''}/>`;
    if (s.dots) {
      s.values.forEach((v, i) => {
        if (i % step === 0 || i === n - 1) {
          g += `<circle class="dot" cx="${x(i)}" cy="${y(v)}" r="5" fill="${s.color}"><title>${s.name}, ${labels[i]}: ${formatRupiah(v)}</title></circle>`;
        }
      });
    }
  });
  container.innerHTML = `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet" aria-hidden="true">${g}</svg>`;
}

function drawLegend(list, items) {
  list.replaceChildren(...items.map((it) => h('li', {}, h('i', { style: `background:${it.color}` }), it.name)));
}

/** Donut (cincin) berbasis CSS conic-gradient, teks tengah berupa HTML. */
function drawDonut(container, items, centerTop = '', centerBottom = '') {
  const total = items.reduce((s, i) => s + i.value, 0);
  let background = 'var(--lav-soft)';
  if (total > 0) {
    let acc = 0;
    const stops = items.map((it) => {
      const start = acc;
      acc += (it.value / total) * 100;
      return `${it.color} ${start}% ${acc}%`;
    });
    background = `conic-gradient(${stops.join(', ')})`;
  }
  container.replaceChildren(
    h('div', { class: 'ring', style: `background:${background}` },
      h('div', { class: 'ring-center' },
        h('strong', { text: centerTop }),
        centerBottom ? h('span', { text: centerBottom }) : null,
      ),
    ),
  );
}

/* 7. MODUL PER HALAMAN ---------------------------------- */

/* ---------- BERANDA ---------- */
const TIPS = [
  'Mulai dari nominal kecil. Konsistensi lebih penting daripada besarnya setoran awal.',
  'Dana darurat 3–6× pengeluaran bulanan sebaiknya siap sebelum kamu mulai berinvestasi.',
  'Jangan taruh semua telur di satu keranjang: diversifikasi mengurangi risiko.',
  'Bunga majemuk bekerja paling hebat kalau kamu memberinya waktu. Mulai lebih awal!',
  'Cek inflasi: tabungan 3% saat inflasi 4% sebenarnya menggerus daya belimu.',
  'Investasi jangka panjang cocok dengan instrumen berisiko lebih tinggi, jangka pendek cocok yang stabil.',
  'Otomatiskan setoran tiap tanggal gajian supaya nggak keburu habis dipakai jajan.',
  'Kenali profil risikomu agar nggak panik saat pasar sedang turun.',
  'Hati-hati janji untung besar & cepat. Kalau terdengar terlalu bagus, biasanya memang begitu.',
];

function initHome() {
  const plans = store.get(KEYS.plans, []);
  $('#stat-plans').textContent = String(plans.length);
  if (plans.length) $('#stat-plans-note').textContent = `Terakhir: ${plans[0].nama}`;

  const assets = store.get(KEYS.portfolio, []);
  const total = assets.reduce((s, a) => s + a.nilai, 0);
  $('#stat-port').textContent = formatShort(total);
  if (assets.length) $('#stat-port-note').textContent = `${assets.length} aset tercatat`;

  const risk = store.get(KEYS.risk, null);
  if (risk) $('#stat-risk').textContent = risk.nama;

  let tipIdx = Math.floor(Math.random() * TIPS.length);
  const tipText = $('#tip-text');
  const showTip = () => { tipText.textContent = TIPS[tipIdx]; };
  showTip();
  $('#tip-btn').addEventListener('click', () => {
    tipIdx = (tipIdx + 1 + Math.floor(Math.random() * (TIPS.length - 1))) % TIPS.length;
    showTip();
  });

  const form = $('#quick-form');
  const result = $('#quick-result');
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    clearErrors(form);
    const usia = validateNumber($('#q-usia'), form, { label: 'Usia', min: 17, max: 57, integer: true });
    const biaya = validateNumber($('#q-biaya'), form, { label: 'Pengeluaran', min: 100000, rupiah: true });
    if (usia === null || biaya === null) { focusFirstInvalid(form); return; }
    const r = calcPension({ usia, pensiun: 58, harapan: 80, biaya, inflasi: 4, rPra: 7, rPasca: 5, saldo: 0, setoran: 0 });
    const perMonthNow = r.pmt;
    result.replaceChildren(
      h('h3', { text: 'Dana pensiun idealmu 🎉' }),
      h('p', { class: 'big result-hero', style: 'font-family:var(--font-display);font-size:2.2rem;font-weight:700;margin:.3rem 0', text: formatShort(r.need) }),
      h('p', { text: `Dengan pengeluaran ${formatRupiah(biaya)}/bulan hari ini, saat usia 58 kamu butuh sekitar ${formatRupiah(r.expenseAtRetire)}/bulan karena inflasi.` }),
      h('p', {}, 'Mulai dari nol, kamu perlu menabung kira-kira ', h('strong', { text: formatRupiah(perMonthNow) }), ` per bulan selama ${r.years} tahun.`),
      h('a', { class: 'btn small', href: 'pensiun.html', text: 'Atur detailnya →' }),
    );
  });
}

/* ---------- PENSIUN ---------- */
function initPension() {
  const form = $('#pension-form');
  let latest = null;
  const f = (id) => $(`#p-${id}`);

  function readAndValidate() {
    clearErrors(form);
    const usia = validateNumber(f('usia'), form, { label: 'Usia sekarang', min: 17, max: 80, integer: true });
    const pensiun = validateNumber(f('pensiun'), form, { label: 'Usia pensiun', min: 18, max: 90, integer: true });
    const harapan = validateNumber(f('harapan'), form, { label: 'Harapan hidup', min: 19, max: 110, integer: true });
    const biaya = validateNumber(f('biaya'), form, { label: 'Pengeluaran bulanan', min: 100000, rupiah: true });
    const saldo = validateNumber(f('saldo'), form, { label: 'Saldo awal', min: 0, rupiah: true, required: false });
    const setoran = validateNumber(f('setoran'), form, { label: 'Setoran bulanan', min: 0, rupiah: true, required: false });
    const inflasi = validateNumber(f('inflasi'), form, { label: 'Inflasi', min: 0, max: 30 });
    const rPra = validateNumber(f('rpra'), form, { label: 'Return pra-pensiun', min: 0, max: 40 });
    const rPasca = validateNumber(f('rpas'), form, { label: 'Return pasca-pensiun', min: 0, max: 40 });

    // validasi antar-field
    if (usia !== null && pensiun !== null && pensiun <= usia) setError(f('pensiun'), 'Usia pensiun harus lebih besar dari usia sekarang.', form);
    if (pensiun !== null && harapan !== null && harapan <= pensiun) setError(f('harapan'), 'Harapan hidup harus lebih besar dari usia pensiun.', form);

    if ($$('.invalid', form).length) return null;
    return { usia, pensiun, harapan, biaya, inflasi, rPra, rPasca, saldo, setoran };
  }

  function render(input, res) {
    $('#pension-empty').classList.add('hidden');
    $('#pension-output').classList.remove('hidden');
    $('#pension-chart-card').classList.remove('hidden');
    $('#save-card').classList.remove('hidden');

    $('#out-need').textContent = formatRupiah(res.need);
    const pct = Math.min(100, Math.round(res.ratio * 100));
    const bar = $('#out-progress');
    bar.style.width = `${pct}%`;
    bar.className = 'progress-bar' + (res.ratio >= 1 ? '' : res.ratio >= 0.6 ? ' warn' : ' low');
    $('#out-progress-wrap').setAttribute('aria-valuenow', String(pct));
    $('#out-progress-text').textContent = `${Math.round(res.ratio * 100)}% dari target terpenuhi`;

    const chip = $('#pension-status');
    const mood = $('#out-mood');
    if (res.ratio >= 1) { chip.textContent = '✅ Aman jaya'; chip.className = 'chip'; mood.textContent = 'Setoranmu sudah cukup. Pertahankan ya, jangan sampai bolong!'; }
    else if (res.ratio >= 0.6) { chip.textContent = '🌤️ Hampir sampai'; chip.className = 'chip butter'; mood.textContent = 'Dikit lagi! Naikkan setoran sedikit atau tunda pensiun beberapa tahun.'; }
    else { chip.textContent = '🚀 Perlu ngebut'; chip.className = 'chip pink'; mood.textContent = 'Tenang, masih bisa dikejar. Lihat setoran idealnya di bawah.'; }

    $('#out-final').textContent = formatShort(res.finalBalance);
    const surplus = res.gap <= 0;
    $('#out-gap').textContent = (surplus ? '+' : '-') + formatShort(Math.abs(res.gap));
    $('#out-gap').className = 'stat-value ' + (surplus ? 'pos' : 'neg');
    $('#out-gap-note').textContent = surplus ? 'Kelebihan dari target' : 'Kekurangan dari target';

    $('#out-pmt').textContent = formatRupiah(res.pmt);
    const diff = res.pmt - input.setoran;
    $('#out-pmt-note').textContent = diff > 0
      ? `Naikkan ${formatRupiah(diff)} dari setoranmu sekarang`
      : 'Setoran kamu sudah melebihi kebutuhan 🎉';

    const lastAge = Math.min(res.lastAge, 110);
    $('#out-last').textContent = `${Math.floor(lastAge)} tahun`;
    $('#out-last-note').textContent = lastAge >= input.harapan
      ? `Aman sampai harapan hidup (${input.harapan} th)`
      : `${(input.harapan - lastAge).toFixed(0)} tahun lebih cepat dari harapan hidup`;
    $('#out-expense').textContent = `Pengeluaran ${formatRupiah(input.biaya)}/bulan hari ini ≈ ${formatRupiah(res.expenseAtRetire)}/bulan pada usia ${input.pensiun} (inflasi ${formatPct(input.inflasi)}).`;

    const labels = res.series.map((s) => String(s.age));
    drawLineChart($('#pension-chart'), {
      labels,
      series: [
        { name: 'Proyeksi saldo', color: COLORS.lav, values: res.series.map((s) => s.value), dots: true },
        { name: 'Target dana', color: COLORS.pink, values: res.series.map(() => res.need), dashed: true, width: 3 },
      ],
    });
    drawLegend($('#pension-legend'), [
      { name: 'Proyeksi saldo (per usia)', color: COLORS.lav },
      { name: 'Target dana pensiun', color: COLORS.pink },
    ]);
  }

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const input = readAndValidate();
    if (!input) { focusFirstInvalid(form); toast('Ada isian yang perlu dicek dulu ya 👀', true); return; }
    const res = calcPension(input);
    latest = { input, res };
    render(input, res);
    $('#pension-result').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  });

  form.addEventListener('reset', () => {
    setTimeout(() => {
      clearErrors(form);
      initRupiahInputs();
      latest = null;
      $('#pension-empty').classList.remove('hidden');
      $('#pension-output').classList.add('hidden');
      $('#pension-chart-card').classList.add('hidden');
      $('#save-card').classList.add('hidden');
    }, 0);
  });

  /* ----- simpan & daftar rencana ----- */
  const saveForm = $('#save-form');
  const list = $('#plans-list');
  const empty = $('#plans-empty');
  const clearBtn = $('#plans-clear');

  function renderPlans() {
    const plans = store.get(KEYS.plans, []);
    list.replaceChildren(...plans.map((p) => h('li', { class: 'saved-item' },
      h('div', {},
        h('strong', { text: p.nama }),
        h('div', { class: 'muted', style: 'font-size:.85rem', text: `Target ${formatShort(p.need)} · proyeksi ${formatShort(p.final)} · ${new Date(p.date).toLocaleDateString('id-ID')}` }),
      ),
      h('div', { class: 'row' },
        h('button', { class: 'btn small mint', type: 'button', text: 'Muat', onclick: () => loadPlan(p) }),
        h('button', { class: 'btn small danger', type: 'button', text: 'Hapus', 'aria-label': `Hapus rencana ${p.nama}`, onclick: () => removePlan(p.id) }),
      ),
    )));
    empty.classList.toggle('hidden', plans.length > 0);
    clearBtn.classList.toggle('hidden', plans.length === 0);
  }

  function loadPlan(p) {
    const i = p.input;
    f('usia').value = i.usia; f('pensiun').value = i.pensiun; f('harapan').value = i.harapan;
    f('biaya').value = nf.format(i.biaya); f('saldo').value = nf.format(i.saldo); f('setoran').value = nf.format(i.setoran);
    f('inflasi').value = i.inflasi; f('rpra').value = i.rPra; f('rpas').value = i.rPasca;
    form.requestSubmit();
    toast(`Rencana "${p.nama}" dimuat ✨`);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function removePlan(id) {
    const plans = store.get(KEYS.plans, []).filter((p) => p.id !== id);
    store.set(KEYS.plans, plans);
    renderPlans();
    toast('Rencana dihapus 🗑️');
  }

  saveForm.addEventListener('submit', (e) => {
    e.preventDefault();
    clearErrors(saveForm);
    const nameInput = $('#s-nama');
    const name = nameInput.value.trim();
    if (!latest) { toast('Hitung rencana dulu sebelum menyimpan.', true); return; }
    if (name.length < 3) { setError(nameInput, 'Nama rencana minimal 3 karakter.', saveForm); nameInput.focus(); return; }
    const plans = store.get(KEYS.plans, []);
    if (plans.some((p) => p.nama.toLowerCase() === name.toLowerCase())) {
      setError(nameInput, 'Nama ini sudah dipakai, coba nama lain.', saveForm); nameInput.focus(); return;
    }
    plans.unshift({ id: uid(), nama: name, date: Date.now(), input: latest.input, need: latest.res.need, final: latest.res.finalBalance });
    if (store.set(KEYS.plans, plans)) {
      nameInput.value = '';
      renderPlans();
      toast('Rencana tersimpan 🎉');
    }
  });

  clearBtn.addEventListener('click', () => {
    if (confirm('Hapus semua rencana tersimpan?')) { store.set(KEYS.plans, []); renderPlans(); toast('Semua rencana dihapus'); }
  });

  renderPlans();
}

/* ---------- INVESTASI ---------- */
function initInvest() {
  const form = $('#invest-form');
  const select = $('#i-instrumen');
  select.replaceChildren(...INSTRUMENTS.map((ins) => h('option', { value: ins.id, text: `${ins.name} (≈${ins.mean}%/th)` })));
  select.value = 'campuran';

  function run() {
    clearErrors(form);
    const modal = validateNumber($('#i-modal'), form, { label: 'Modal awal', min: 0, rupiah: true, required: false });
    const setoran = validateNumber($('#i-setoran'), form, { label: 'Investasi rutin', min: 0, rupiah: true, required: false });
    const years = validateNumber($('#i-tahun'), form, { label: 'Durasi', min: 1, max: 40, integer: true });
    const inflasi = validateNumber($('#i-inflasi'), form, { label: 'Inflasi', min: 0, max: 30 });
    const target = validateNumber($('#i-target'), form, { label: 'Target dana', min: 0, rupiah: true, required: false });
    if ([modal, setoran, years, inflasi, target].includes(null)) { focusFirstInvalid(form); toast('Cek lagi isianmu ya 👀', true); return; }
    if (modal + setoran === 0) {
      setError($('#i-modal'), 'Isi minimal modal awal atau investasi rutin.', form);
      focusFirstInvalid(form); return;
    }
    const real = $('#i-real').checked;
    const labels = Array.from({ length: years + 1 }, (_, i) => `Th ${i}`);

    // 1) perbandingan deterministik
    const results = INSTRUMENTS.map((ins) => ({
      ...ins,
      values: projectDeterministic({ modal, setoran, years, rate: ins.mean, inflasi, real }),
    }));
    const invested = modal + setoran * years * 12;
    drawLineChart($('#compare-chart'), {
      labels,
      series: results.map((r) => ({ name: r.name, color: r.color, values: r.values, dots: false })),
    });
    drawLegend($('#compare-legend'), results);
    $('#compare-note').textContent = `Total uang yang kamu setor: ${formatRupiah(invested)}${real ? ' (nilai riil disesuaikan inflasi)' : ''}.`;

    const ranked = [...results].sort((a, b) => b.values[years] - a.values[years]);
    $('#rank-body').replaceChildren(...ranked.map((r, idx) => h('tr', {},
      h('td', {}, idx === 0 ? '🏆 ' : '', r.name),
      h('td', { text: formatPct(r.mean) }),
      h('td', {}, h('strong', { text: formatShort(r.values[years]) })),
    )));
    $('#rank-wrap').classList.remove('hidden');

    // 2) Monte Carlo
    const ins = INSTRUMENTS.find((i) => i.id === select.value);
    const mc = monteCarlo({ modal, setoran, years, mean: ins.mean, sd: ins.sd, inflasi, real });
    drawLineChart($('#mc-chart'), {
      labels,
      bands: [
        { upper: mc.bands.map((b) => b.p90), lower: mc.bands.map((b) => b.p10), color: COLORS.lav, opacity: 0.3 },
        { upper: mc.bands.map((b) => b.p75), lower: mc.bands.map((b) => b.p25), color: COLORS.lav, opacity: 0.45 },
      ],
      series: [
        { name: 'Median (P50)', color: '#7a58e8', values: mc.bands.map((b) => b.p50), dots: true },
        { name: 'Total setoran', color: COLORS.pink, values: Array.from({ length: years + 1 }, (_, i) => modal + setoran * 12 * i), dashed: true, width: 3 },
      ],
    });
    drawLegend($('#mc-legend'), [
      { name: 'Median (P50)', color: '#7a58e8' },
      { name: 'Rentang P25–P75', color: '#d8c8ff' },
      { name: 'Rentang P10–P90', color: '#ebe0ff' },
      { name: 'Total uang disetor', color: COLORS.pink },
    ]);
    const last = mc.bands[years];
    $('#mc-p10').textContent = formatShort(last.p10);
    $('#mc-p50').textContent = formatShort(last.p50);
    $('#mc-p90').textContent = formatShort(last.p90);
    $('#mc-stats').classList.remove('hidden');
    $('#mc-note').textContent = `${ins.name}: rata-rata ≈ ${ins.mean}%/th, volatilitas ≈ ${ins.sd}%/th. Dari 1.000 simulasi, 80% hasil jatuh di antara skenario buruk (P10) dan bagus (P90).`;

    const prob = $('#mc-prob');
    if (target > 0) {
      const hit = mc.finals.filter((v) => v >= target).length / mc.finals.length;
      prob.textContent = `🎯 Peluang mencapai ${formatRupiah(target)} dalam ${years} tahun dengan ${ins.name}: sekitar ${formatPct(hit * 100, 0)}.`;
      prob.classList.remove('hidden');
    } else {
      prob.classList.add('hidden');
    }
  }

  form.addEventListener('submit', (e) => { e.preventDefault(); run(); });
  form.addEventListener('change', (e) => { if (e.target.matches('#i-instrumen, #i-real') && $('#rank-wrap:not(.hidden)')) run(); });
  run();
}

/* ---------- PORTOFOLIO ---------- */
const ASSET_TYPES = {
  'Saham': COLORS.lav, 'Reksa Dana': COLORS.mint, 'Obligasi/SBN': COLORS.butter,
  'Deposito': COLORS.sky, 'Emas': COLORS.peach, 'Kripto': COLORS.pink, 'Lainnya': '#d4d0e8',
};

function initPortfolio() {
  const form = $('#asset-form');
  const list = $('#asset-list');
  const empty = $('#asset-empty');
  const todayISO = new Date().toISOString().slice(0, 10);
  $('#a-tanggal').max = todayISO;
  $('#a-tanggal').value = todayISO;

  const getAll = () => store.get(KEYS.portfolio, []);
  const saveAll = (items) => store.set(KEYS.portfolio, items);

  function setMode(editing) {
    $('#form-mode').textContent = editing ? 'Edit aset' : 'Tambah aset';
    $('#asset-submit').textContent = editing ? 'Simpan perubahan' : 'Simpan aset';
    $('#asset-cancel').classList.toggle('hidden', !editing);
  }

  function resetForm() {
    form.reset();
    $('#a-id').value = '';
    $('#a-tanggal').value = todayISO;
    clearErrors(form);
    setMode(false);
  }

  function visibleItems() {
    const q = $('#f-cari').value.trim().toLowerCase();
    const type = $('#f-jenis').value;
    const sort = $('#f-urut').value;
    const items = getAll().filter((a) => (!q || a.nama.toLowerCase().includes(q)) && (!type || a.jenis === type));
    const sorters = {
      baru: (a, b) => b.created - a.created,
      nilai: (a, b) => b.nilai - a.nilai,
      gain: (a, b) => (b.nilai - b.modal) - (a.nilai - a.modal),
      nama: (a, b) => a.nama.localeCompare(b.nama, 'id'),
    };
    return items.sort(sorters[sort]);
  }

  function renderSummary() {
    const all = getAll();
    const modal = all.reduce((s, a) => s + a.modal, 0);
    const nilai = all.reduce((s, a) => s + a.nilai, 0);
    const gain = nilai - modal;
    $('#pf-modal').textContent = formatShort(modal);
    $('#pf-nilai').textContent = formatShort(nilai);
    const gEl = $('#pf-gain');
    gEl.textContent = (gain >= 0 ? '+' : '') + formatShort(gain);
    gEl.className = 'stat-value ' + (gain >= 0 ? 'pos' : 'neg');
    $('#pf-gain-pct').textContent = modal ? `${gain >= 0 ? '+' : ''}${formatPct((gain / modal) * 100, 2)}` : '0%';
    $('#pf-count').textContent = String(all.length);

    const byType = {};
    all.forEach((a) => { byType[a.jenis] = (byType[a.jenis] || 0) + a.nilai; });
    const items = Object.entries(byType).map(([label, value]) => ({ label, value, color: ASSET_TYPES[label] || '#ccc' }));
        items.sort((a, b) => b.value - a.value);
    drawDonut($('#pf-donut'), items, String(all.length), 'aset');
    const total = items.reduce((s, i) => s + i.value, 0);
    $('#pf-legend').replaceChildren(...(items.length
      ? items.map((i) => {
        const pct = (i.value / total) * 100;
        return h('li', { class: 'alloc-row' },
          h('div', { class: 'alloc-head' },
            h('span', { class: 'alloc-dot', style: `background:${i.color}` }),
            h('span', { class: 'alloc-name', text: i.label }),
            h('b', { text: formatPct(pct) }),
          ),
          h('div', { class: 'alloc-track' },
            h('div', { class: 'alloc-fill', style: `width:${pct}%;background:${i.color}` }),
          ),
        );
      })
      : [h('li', { class: 'legend-empty', text: 'Tambah aset dulu untuk melihat alokasinya 🌱' })]));
  }

  function renderList() {
    const items = visibleItems();
    const total = getAll().length;
    list.replaceChildren(...items.map((a) => {
      const gain = a.nilai - a.modal;
      const pct = a.modal ? (gain / a.modal) * 100 : 0;
      return h('li', { class: 'asset' },
        h('h3', { text: a.nama }),
        h('div', { class: 'asset-meta' },
          h('span', { class: 'chip', style: `background:${ASSET_TYPES[a.jenis] || '#ddd'}`, text: a.jenis }),
          h('span', { class: 'chip lav', text: new Date(a.tanggal).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }) }),
        ),
        h('dl', {},
          h('dt', { text: 'Modal' }), h('dd', { text: formatRupiah(a.modal) }),
          h('dt', { text: 'Nilai kini' }), h('dd', { text: formatRupiah(a.nilai) }),
          h('dt', { text: 'Untung/rugi' }), h('dd', { class: gain >= 0 ? 'pos' : 'neg', text: `${gain >= 0 ? '+' : '-'}${formatRupiah(Math.abs(gain)).replace('-', '')} (${pct >= 0 ? '+' : ''}${formatPct(pct, 1)})` }),
        ),
        h('div', { class: 'asset-actions' },
          h('button', { class: 'btn small mint', type: 'button', text: '✏️ Edit', onclick: () => startEdit(a.id) }),
          h('button', { class: 'btn small danger', type: 'button', text: '🗑️ Hapus', 'aria-label': `Hapus ${a.nama}`, onclick: () => removeAsset(a.id) }),
        ),
      );
    }));
    empty.classList.toggle('hidden', items.length > 0);
    if (total > 0 && items.length === 0) {
      empty.querySelector('h3').textContent = 'Nggak ada yang cocok 🔍';
      empty.querySelector('p').textContent = 'Coba ubah kata kunci atau filter jenis.';
    } else {
      empty.querySelector('h3').textContent = 'Portofolio masih kosong';
      empty.querySelector('p').innerHTML = 'Tambah aset pertamamu, atau klik <strong>Isi data contoh</strong> untuk mencoba.';
    }
  }

  const refresh = () => { renderSummary(); renderList(); };

  function startEdit(id) {
    const a = getAll().find((x) => x.id === id);
    if (!a) return;
    $('#a-id').value = a.id;
    $('#a-nama').value = a.nama;
    $('#a-jenis').value = a.jenis;
    $('#a-modal').value = nf.format(a.modal);
    $('#a-nilai').value = nf.format(a.nilai);
    $('#a-tanggal').value = a.tanggal;
    setMode(true);
    $('#a-nama').focus();
    $('#form-aset-judul').scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  function removeAsset(id) {
    const a = getAll().find((x) => x.id === id);
    if (!a || !confirm(`Hapus "${a.nama}" dari portofolio?`)) return;
    saveAll(getAll().filter((x) => x.id !== id));
    if ($('#a-id').value === id) resetForm();
    refresh();
    toast('Aset dihapus 🗑️');
  }

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    clearErrors(form);
    const nama = $('#a-nama').value.trim();
    const jenis = $('#a-jenis').value;
    const tanggal = $('#a-tanggal').value;
    const editId = $('#a-id').value;
    if (nama.length < 2) setError($('#a-nama'), 'Nama aset minimal 2 karakter.', form);
    else if (getAll().some((a) => a.id !== editId && a.nama.toLowerCase() === nama.toLowerCase())) setError($('#a-nama'), 'Nama aset ini sudah ada.', form);
    if (!jenis) setError($('#a-jenis'), 'Pilih jenis aset dulu.', form);
    const modal = validateNumber($('#a-modal'), form, { label: 'Modal', min: 1, rupiah: true });
    const nilai = validateNumber($('#a-nilai'), form, { label: 'Nilai sekarang', min: 0, rupiah: true });
    if (!tanggal) setError($('#a-tanggal'), 'Tanggal beli wajib diisi.', form);
    else if (tanggal > todayISO) setError($('#a-tanggal'), 'Tanggal beli tidak boleh di masa depan.', form);
    if ($$('.invalid', form).length) { focusFirstInvalid(form); return; }

    const items = getAll();
    if (editId) {
      const idx = items.findIndex((x) => x.id === editId);
      if (idx > -1) items[idx] = { ...items[idx], nama, jenis, modal, nilai, tanggal };
      toast('Perubahan disimpan ✨');
    } else {
      items.push({ id: uid(), nama, jenis, modal, nilai, tanggal, created: Date.now() });
      toast('Aset ditambahkan 🎉');
    }
    if (saveAll(items)) { resetForm(); refresh(); }
  });

  $('#asset-cancel').addEventListener('click', resetForm);
  ['#f-cari', '#f-jenis', '#f-urut'].forEach((sel) => $(sel).addEventListener('input', renderList));

  $('#pf-sample').addEventListener('click', () => {
    const now = Date.now();
    const sample = [
      ['Reksa Dana Pasar Uang', 'Reksa Dana', 2000000, 2085000, '2025-03-10'],
      ['Saham Indeks LQ45', 'Saham', 3000000, 3420000, '2025-06-02'],
      ['SBN Ritel', 'Obligasi/SBN', 5000000, 5190000, '2025-01-20'],
      ['Emas Digital', 'Emas', 1500000, 1710000, '2025-08-15'],
      ['Deposito Mahasiswa', 'Deposito', 1000000, 1032000, '2025-09-01'],
    ].map(([nama, jenis, modal, nilai, tanggal], i) => ({ id: uid(), nama, jenis, modal, nilai, tanggal, created: now + i }));
    const existing = getAll();
    const fresh = sample.filter((s) => !existing.some((e) => e.nama === s.nama));
    if (!fresh.length) { toast('Data contoh sudah ada.', true); return; }
    saveAll([...existing, ...fresh]);
    refresh();
    toast('Data contoh ditambahkan ✨');
  });

  $('#pf-clear').addEventListener('click', () => {
    if (!getAll().length) { toast('Portofolio sudah kosong.', true); return; }
    if (confirm('Hapus SEMUA aset di portofolio?')) { saveAll([]); resetForm(); refresh(); toast('Portofolio dikosongkan'); }
  });

  $('#pf-export').addEventListener('click', () => {
    const items = getAll();
    if (!items.length) { toast('Belum ada data untuk diekspor.', true); return; }
    const esc = (v) => `"${String(v).replace(/"/g, '""')}"`;
    const rows = [['Nama', 'Jenis', 'Modal', 'Nilai Sekarang', 'Untung/Rugi', 'Tanggal Beli'],
      ...items.map((a) => [a.nama, a.jenis, a.modal, a.nilai, a.nilai - a.modal, a.tanggal])];
    const csv = '\uFEFF' + rows.map((r) => r.map(esc).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const link = h('a', { href: url, download: 'portofolio-kelak.csv' });
    document.body.append(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    toast('CSV diunduh ⬇️');
  });

  refresh();
}

/* ---------- BELAJAR ---------- */
const PROFILES = [
  { max: 9, nama: 'Konservatif 🐢', color: COLORS.sky, desc: 'Kamu mengutamakan keamanan modal. Cocok dengan instrumen stabil dan likuid, dengan pertumbuhan yang pelan tapi tenang.', alloc: [['Deposito/Pasar Uang', 50, COLORS.sky], ['Obligasi/SBN', 30, COLORS.butter], ['Emas', 10, COLORS.peach], ['Saham', 10, COLORS.lav]] },
  { max: 14, nama: 'Moderat 🦊', color: COLORS.mint, desc: 'Kamu siap menerima naik-turun demi hasil yang lebih baik. Campuran instrumen stabil dan bertumbuh paling pas.', alloc: [['Deposito/Pasar Uang', 20, COLORS.sky], ['Obligasi/SBN', 30, COLORS.butter], ['Emas', 15, COLORS.peach], ['Saham/Reksa Dana Saham', 35, COLORS.lav]] },
  { max: 18, nama: 'Agresif 🚀', color: COLORS.pink, desc: 'Kamu nyaman dengan risiko tinggi demi potensi pertumbuhan besar, terutama untuk tujuan jangka panjang. Tetap jaga dana darurat!', alloc: [['Deposito/Pasar Uang', 5, COLORS.sky], ['Obligasi/SBN', 15, COLORS.butter], ['Emas', 10, COLORS.peach], ['Saham/Reksa Dana Saham', 70, COLORS.lav]] },
];

const GLOSSARY = [
  { t: 'Inflasi', c: 'Dasar', d: 'Kenaikan harga barang dan jasa secara umum. Inflasi membuat nilai uang yang sama membeli lebih sedikit di masa depan.' },
  { t: 'Bunga majemuk', c: 'Dasar', d: 'Bunga yang dihitung dari pokok ditambah bunga sebelumnya, sehingga uang tumbuh makin cepat seiring waktu.' },
  { t: 'Dana darurat', c: 'Dasar', d: 'Simpanan 3–6× pengeluaran bulanan untuk keadaan mendesak, disimpan di instrumen yang mudah dicairkan.' },
  { t: 'Diversifikasi', c: 'Strategi', d: 'Menyebar investasi ke beberapa instrumen agar risiko tidak menumpuk pada satu aset.' },
  { t: 'Profil risiko', c: 'Strategi', d: 'Tingkat kenyamanan seseorang terhadap naik-turunnya nilai investasi: konservatif, moderat, atau agresif.' },
  { t: 'Dollar cost averaging', c: 'Strategi', d: 'Berinvestasi dengan nominal tetap secara berkala tanpa menebak waktu pasar, sehingga harga beli rata-rata lebih halus.' },
  { t: 'Saham', c: 'Instrumen', d: 'Bukti kepemilikan sebagian perusahaan. Potensi untung besar, tetapi harganya berfluktuasi.' },
  { t: 'Reksa dana', c: 'Instrumen', d: 'Wadah pengumpulan dana investor yang dikelola manajer investasi ke berbagai instrumen.' },
  { t: 'Obligasi / SBN', c: 'Instrumen', d: 'Surat utang. Kamu meminjamkan uang ke pemerintah atau perusahaan dan menerima kupon (bunga) berkala.' },
  { t: 'Deposito', c: 'Instrumen', d: 'Simpanan berjangka di bank dengan bunga tetap; dana tidak bebas ditarik sebelum jatuh tempo.' },
  { t: 'Likuiditas', c: 'Dasar', d: 'Seberapa cepat suatu aset bisa dijadikan uang tunai tanpa kehilangan banyak nilai.' },
  { t: 'Volatilitas', c: 'Statistika', d: 'Ukuran fluktuasi harga, biasanya berupa simpangan baku return. Makin tinggi, makin liar naik-turunnya.' },
  { t: 'Simpangan baku', c: 'Statistika', d: 'Ukuran sebaran data terhadap rata-ratanya. Dalam investasi dipakai sebagai ukuran risiko.' },
  { t: 'Persentil', c: 'Statistika', d: 'Nilai yang membagi data terurut ke dalam bagian 1–100%. P10 artinya 10% hasil berada di bawah angka itu.' },
  { t: 'Simulasi Monte Carlo', c: 'Statistika', d: 'Teknik mengacak variabel berulang kali (ribuan kali) untuk melihat sebaran kemungkinan hasil.' },
  { t: 'Return', c: 'Dasar', d: 'Imbal hasil investasi, biasanya dinyatakan dalam persen per tahun.' },
];

function initLearn() {
  /* ----- tab ----- */
  const tabs = $$('[data-tab]');
  tabs.forEach((btn) => btn.addEventListener('click', () => {
    tabs.forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
    $('#tab-kuis').classList.toggle('hidden', btn.dataset.tab !== 'kuis');
    $('#tab-kamus').classList.toggle('hidden', btn.dataset.tab !== 'kamus');
  }));

  /* ----- kuis ----- */
  const form = $('#quiz-form');
  const out = $('#quiz-result');

  function showProfile(profile, score) {
    const total = profile.alloc.reduce((s, a) => s + a[1], 0);
    const donut = h('div', { class: 'chart donut', role: 'img', 'aria-label': 'Donut alokasi yang disarankan' });
    out.replaceChildren(
      h('span', { class: 'chip', style: `background:${profile.color}`, text: score ? `Skor ${score}/18` : 'Hasil tersimpan' }),
      h('h2', { style: 'font-size:1.8rem;margin-top:.6rem', text: profile.nama }),
      h('p', { text: profile.desc }),
      h('h3', { style: 'font-size:1.05rem', text: 'Contoh alokasi ilustrasi' }),
      h('div', { class: 'donut-wrap' }, donut,
        h('ul', { class: 'legend', style: 'flex-direction:column' },
          profile.alloc.map(([label, pct, color]) => h('li', {}, h('i', { style: `background:${color}` }), `${label} · ${pct}%`)))),
      h('a', { class: 'btn small', href: 'investasi.html', text: 'Coba simulasi →' }),
    );
    drawDonut(donut, profile.alloc.map(([label, value, color]) => ({ label, value, color })), `${total}%`);
  }

  const savedRisk = store.get(KEYS.risk, null);
  if (savedRisk) {
    const p = PROFILES.find((x) => x.nama === savedRisk.nama);
    if (p) showProfile(p, savedRisk.score);
  }

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    clearErrors(form);
    let score = 0;
    let missing = 0;
    for (let i = 1; i <= 6; i++) {
      const picked = form.querySelector(`input[name="q${i}"]:checked`);
      if (!picked) { missing++; setError(`q${i}`, 'Pilih salah satu jawaban dulu ya.', form); $(`[data-q="${i}"]`).classList.add('invalid'); }
      else score += Number(picked.value);
    }
    const status = $('#quiz-status');
    if (missing) {
      status.textContent = `Masih ada ${missing} pertanyaan yang belum dijawab.`;
      status.className = 'form-status neg';
      form.querySelector('.choice-group.invalid')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    status.textContent = '';
    const profile = PROFILES.find((p) => score <= p.max);
    store.set(KEYS.risk, { nama: profile.nama, score });
    showProfile(profile, score);
    toast('Profil risikomu tersimpan 🎉');
  });

  form.addEventListener('change', (e) => {
    const group = e.target.closest('.choice-group');
    if (group) { group.classList.remove('invalid'); const box = group.querySelector('[data-error-for]'); if (box) box.textContent = ''; }
  });

  /* ----- kamus ----- */
  const search = $('#g-cari');
  const chipsBox = $('#g-chips');
  const listBox = $('#g-list');
  const countBox = $('#g-count');
  const cats = ['Semua', ...new Set(GLOSSARY.map((g) => g.c))];
  let activeCat = 'Semua';

  chipsBox.replaceChildren(...cats.map((c) => h('button', {
    class: 'chip chip-btn', type: 'button', 'aria-pressed': String(c === activeCat), text: c,
    onclick: (ev) => {
      activeCat = c;
      $$('.chip-btn', chipsBox).forEach((b) => b.setAttribute('aria-pressed', String(b === ev.currentTarget)));
      renderGlossary();
    },
  })));

  function highlight(text, q) {
    if (!q) return text;
    const idx = text.toLowerCase().indexOf(q);
    if (idx < 0) return text;
    return [text.slice(0, idx), h('mark', { text: text.slice(idx, idx + q.length) }), text.slice(idx + q.length)];
  }

  function renderGlossary() {
    const q = search.value.trim().toLowerCase();
    const items = GLOSSARY.filter((g) => (activeCat === 'Semua' || g.c === activeCat)
      && (!q || g.t.toLowerCase().includes(q) || g.d.toLowerCase().includes(q)));
    countBox.textContent = `${items.length} istilah ditemukan`;
    listBox.replaceChildren(...(items.length
      ? items.map((g) => h('details', { class: 'term' },
        h('summary', {}, h('span', {}, highlight(g.t, q)), h('span', { class: 'chip peach', text: g.c })),
        h('div', { text: g.d })))
      : [h('div', { class: 'card empty' }, h('p', { class: 'muted', style: 'margin:0', text: 'Istilah nggak ketemu. Coba kata lain 🔍' }))]));
  }
  search.addEventListener('input', renderGlossary);
  renderGlossary();
}

/* ---------- TENTANG ---------- */
const TEAM = [
  { nama: 'Zuleyka Adiyah Salwah', nim: '05103425007', color: COLORS.lav },
  { nama: 'Nuzulul Rizkiyah Managuang', nim: '051034250016', color: COLORS.mint },
  { nama: 'Revalina Nusi', nim: '05103425025', color: COLORS.pink },
  { nama: 'Sabrina Putri Maku', nim: '05103425037', color: COLORS.peach },
  { nama: 'Rahmat Maulana Umar', nim: '05103425057', color: COLORS.sky },
];

function initAbout() {
  $('#team-grid').replaceChildren(...TEAM.map((m) => h('article', { class: 'card team hover reveal' },
    h('div', { class: 'avatar', style: `background:${m.color}`, 'aria-hidden': 'true', text: m.nama.charAt(0) }),
    h('h3', { style: 'font-size:1.05rem', text: m.nama }),
    h('span', { class: 'chip lav', text: `NIM: ${m.nim}` }),
  )));
  initReveal();

  const form = $('#feedback-form');
  const list = $('#feedback-list');
  const empty = $('#feedback-empty');

  function render() {
    const items = store.get(KEYS.feedback, []);
    list.replaceChildren(...items.map((s) => h('li', { class: 'saved-item' },
      h('div', { style: 'flex:1 1 200px' },
        h('strong', { text: s.nama }),
        h('div', { class: 'muted', style: 'font-size:.82rem', text: `${s.email} · ${new Date(s.date).toLocaleDateString('id-ID')}` }),
        h('p', { style: 'margin:.4rem 0 0', text: s.pesan }),
      ),
      h('button', { class: 'btn small danger', type: 'button', text: 'Hapus', 'aria-label': `Hapus saran dari ${s.nama}`, onclick: () => {
        store.set(KEYS.feedback, store.get(KEYS.feedback, []).filter((x) => x.id !== s.id));
        render();
      } }),
    )));
    empty.classList.toggle('hidden', items.length > 0);
  }

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    clearErrors(form);
    const nama = $('#k-nama').value.trim();
    const email = $('#k-email').value.trim();
    const pesan = $('#k-pesan').value.trim();
    if (nama.length < 2) setError($('#k-nama'), 'Nama minimal 2 karakter.', form);
    if (!email) setError($('#k-email'), 'Email wajib diisi.', form);
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) setError($('#k-email'), 'Format email belum benar, contoh: nama@email.com', form);
    if (pesan.length < 10) setError($('#k-pesan'), `Pesan minimal 10 karakter (sekarang ${pesan.length}).`, form);
    if ($$('.invalid', form).length) { focusFirstInvalid(form); return; }
    const items = store.get(KEYS.feedback, []);
    items.unshift({ id: uid(), nama, email, pesan, date: Date.now() });
    if (store.set(KEYS.feedback, items)) { form.reset(); render(); toast('Makasih sarannya! 💜'); }
  });

  render();
}

/* 8. INISIALISASI --------------------------------------- */
const PAGES = {
  home: initHome, pensiun: initPension, investasi: initInvest,
  portofolio: initPortfolio, belajar: initLearn, tentang: initAbout,
};

document.addEventListener('DOMContentLoaded', () => {
  initTheme();
  initNav();
  initRupiahInputs();
  PAGES[document.body.dataset.page]?.();
  if (document.body.dataset.page !== 'tentang') initReveal();
});
