/* ===== KONSTANTA & HELPER TANGGAL ===== */
const rupiah = n => 'Rp ' + Math.round(n).toLocaleString('id-ID');
const shortRp = n => n >= 1000000
  ? (Math.round(n / 100000) / 10).toString().replace('.', ',') + 'jt'
  : (Math.round(n / 100) / 10).toString().replace('.', ',') + 'rb';

const BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Ags', 'Sep', 'Okt', 'Nov', 'Des'];
const BULAN_PANJANG = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const HARI_SINGKAT = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

function dayStart(d) { return new Date(d.getFullYear(), d.getMonth(), d.getDate()); }
function addDays(d, n) { return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n); }
function sameDay(a, b) { return a.getDate() === b.getDate() && a.getMonth() === b.getMonth() && a.getFullYear() === b.getFullYear(); }
function dateKey(d) { return `${d.getDate()} ${BULAN[d.getMonth()]} ${d.getFullYear()}`; }
function weekRange(d) {
  const offset = (d.getDay() + 6) % 7; // Senin = 0
  const start = new Date(d.getFullYear(), d.getMonth(), d.getDate() - offset);
  return { start, end: addDays(start, 6) };
}
function monthRange(y, m) { return { start: new Date(y, m, 1), end: new Date(y, m + 1, 0) }; }

/* ===== DATA TRANSAKSI (dibuat otomatis) ===== */
const SALDO_AWAL = 0;
// Pola satu minggu (Senin..Minggu). Minggu 16-22 Nov 2026 = persis laporan mingguan:
// pemasukan Rp 6.550.000 dan pengeluaran Rp 2.010.000
const WEEK_INC = [800000, 750000, 900000, 850000, 1000000, 1300000, 950000];
const WEEK_EXP = [250000, 220000, 300000, 280000, 350000, 380000, 230000];
const DATA_START = new Date(2026, 0, 1);
const DATA_END = new Date(2026, 10, 22);

function buildTransactions() {
  const list = [];
  const lastMonday = weekRange(DATA_END).start;
  // dari tanggal terbaru mundur ke Januari, jadi hasilnya sudah urut terbaru di atas
  for (let d = new Date(DATA_END); d >= DATA_START; d = addDays(d, -1)) {
    const i = (d.getDay() + 6) % 7;
    const weeksBack = Math.round((lastMonday - weekRange(d).start) / 604800000);
    const f = Math.max(0.75, 1 - 0.006 * weeksBack); // makin lama makin kecil
    const inc = Math.round(WEEK_INC[i] * f / 10000) * 10000;
    const exp = Math.round(WEEK_EXP[i] * f / 10000) * 10000;
    const lain = Math.round(exp * 0.01 / 1000) * 1000;
    const kem = Math.round(exp * 0.16 / 1000) * 1000;
    const bahan = exp - kem - lain;
    const day = dayStart(d);
    const tgl = dateKey(day);
    list.push({ date: tgl, time: '21:00', desc: `Penjualan Es Pisang Ijo (${Math.round(inc / 13000)} porsi)`, cat: 'Penjualan', amount: inc, type: 'in', d: day });
    list.push({ date: tgl, time: '11:00', desc: 'Biaya operasional lain', cat: 'Lain-lain', amount: lain, type: 'out', d: day });
    list.push({ date: tgl, time: '10:15', desc: 'Beli cup dan kemasan', cat: 'Kemasan', amount: kem, type: 'out', d: day });
    list.push({ date: tgl, time: '09:30', desc: 'Beli pisang raja dan bahan baku', cat: 'Bahan Baku', amount: bahan, type: 'out', d: day });
  }
  return list;
}

let transactions = buildTransactions();

const catColors = ['#1f9d47', '#2fbf5b', '#7dd89a'];
const catOptions = {
  in: ['Penjualan', 'Lain-lain'],
  out: ['Bahan Baku', 'Kemasan', 'Lain-lain']
};

let currentPeriod = 'harian';
let currentFilter = 'all';
let rangeFilter = null; // { period, start, end } atau null = tampilan terbaru

const $ = id => document.getElementById(id);

function niceMax(max) {
  if (max <= 0) return 1000000;
  const pow = Math.pow(10, Math.floor(Math.log10(max)));
  const steps = [1, 1.5, 2, 2.5, 3, 4, 5, 8, 10];
  for (const s of steps) if (max <= s * pow) return s * pow;
  return 10 * pow;
}

/* ===== HITUNG DARI TRANSAKSI ===== */
function latestDay() {
  return transactions.length ? transactions[0].d : dayStart(new Date());
}

// Rentang yang dipakai kartu angka & grafik: pilihan user, atau yang terbaru
function effectiveRange() {
  if (rangeFilter) return rangeFilter;
  const last = latestDay();
  if (currentPeriod === 'harian') return { period: 'harian', start: last, end: last };
  if (currentPeriod === 'mingguan') { const w = weekRange(last); return { period: 'mingguan', start: w.start, end: w.end }; }
  const m = monthRange(last.getFullYear(), last.getMonth());
  return { period: 'bulanan', start: m.start, end: m.end };
}

function sumRange(start, end) {
  const r = { inc: 0, exp: 0, cats: { 'Bahan Baku': 0, 'Kemasan': 0, 'Lain-lain': 0 } };
  transactions.forEach(t => {
    if (t.d < start || t.d > end) return;
    if (t.type === 'in') r.inc += t.amount;
    else {
      r.exp += t.amount;
      r.cats[t.cat] = (r.cats[t.cat] || 0) + t.amount;
    }
  });
  return r;
}

function getView() {
  const r = effectiveRange();
  const total = sumRange(r.start, r.end);
  const labels = [], inc = [], exp = [];
  const pushDay = d => {
    const s = sumRange(d, d);
    labels.push(HARI_SINGKAT[d.getDay()]); inc.push(s.inc); exp.push(s.exp);
  };

  if (currentPeriod === 'harian') {
    // 7 hari yang berakhir di tanggal terpilih
    for (let i = 6; i >= 0; i--) pushDay(addDays(r.start, -i));
  } else if (currentPeriod === 'mingguan') {
    // Senin - Minggu pada minggu terpilih
    for (let i = 0; i < 7; i++) pushDay(addDays(r.start, i));
  } else {
    // per minggu dalam bulan terpilih: Mg 1 = tgl 1-7, Mg 2 = 8-14, dst.
    const jumlahMinggu = Math.ceil(r.end.getDate() / 7); // 4 atau 5
    for (let w = 0; w < jumlahMinggu; w++) {
      const s0 = addDays(r.start, w * 7);
      let e0 = addDays(s0, 6);
      if (e0 > r.end) e0 = r.end;
      const s = sumRange(s0, e0);
      labels.push('Mg ' + (w + 1)); inc.push(s.inc); exp.push(s.exp);
    }
  }
  return { income: total.inc, expense: total.exp, labels, inc, exp, cats: total.cats };
}

function filteredTx() {
  return transactions.filter(t =>
    (currentFilter === 'all' || t.type === currentFilter) &&
    (!rangeFilter || (t.d >= rangeFilter.start && t.d <= rangeFilter.end)));
}

/* ===== IKON JENIS: DOMPET MASUK / KELUAR ===== */
(function () {
  const st = document.createElement('style');
  st.textContent = `
  .wlt{position:relative!important;display:inline-flex!important;align-items:center!important;justify-content:center!important;box-sizing:border-box!important;width:38px!important;height:34px!important;margin:0!important;padding:0!important;line-height:1!important;border-radius:11px!important;font-size:16px!important;flex:0 0 auto!important}
  .wlt.in{background:#e6f6ea!important;color:#1f9d47!important}
  .wlt.out{background:#fdeaea!important;color:#d93025!important}
  .wlt-badge{position:absolute!important;top:-6px!important;right:-6px!important;width:18px!important;height:18px!important;margin:0!important;padding:0!important;box-sizing:border-box!important;border:2px solid #fff!important;border-radius:50%!important;display:flex!important;align-items:center!important;justify-content:center!important;font-size:8px!important;line-height:1!important;color:#fff!important}
  .wlt.in .wlt-badge{background:#1f9d47!important}
  .wlt.out .wlt-badge{background:#d93025!important}
  .wlt.kartu{width:42px!important;height:38px!important;margin:0 4px!important}
  `;
  document.head.appendChild(st);
})();

function ikonJenis(type, besar) {
  const masuk = type === 'in';
  return `<span class="wlt ${masuk ? 'in' : 'out'}${besar ? ' kartu' : ''}" title="${masuk ? 'Uang masuk' : 'Uang keluar'}">
    <i class="fa-solid fa-wallet"></i>
    <span class="wlt-badge"><i class="fa-solid ${masuk ? 'fa-plus' : 'fa-minus'}"></i></span>
  </span>`;
}

/* ===== RENDER ===== */
function renderSummary() {
  const p = getView();
  const profit = p.income - p.expense;
  const margin = p.income ? Math.round(profit / p.income * 100) : 0;
  $('saldo').textContent = rupiah(SALDO_AWAL + profit);
  $('saldoAwal').textContent = 'Saldo awal periode ' + rupiah(SALDO_AWAL);
  $('income').textContent = rupiah(p.income);
  $('expense').textContent = rupiah(p.expense);
  $('profit').textContent = rupiah(profit);
  $('margin').textContent = margin + '%';
}

function renderChart() {
  const p = getView();
  const top = niceMax(Math.max(...p.inc, ...p.exp));
  const ticks = [top, top * 0.75, top * 0.5, top * 0.25, 0];
  $('yAxis').innerHTML = ticks.map(t => `<span>${t === 0 ? '0' : shortRp(t)}</span>`).join('');

  $('plot').innerHTML = p.labels.map((l, i) => `
    <div class="group">
      <div class="bars">
        <div class="bar in"  style="height:0" data-h="${p.inc[i] / top * 100}" data-tip="${rupiah(p.inc[i])}"></div>
        <div class="bar out" style="height:0" data-h="${p.exp[i] / top * 100}" data-tip="${rupiah(p.exp[i])}"></div>
      </div>
      <div class="xlabel">${l}</div>
    </div>`).join('');

  requestAnimationFrame(() => {
    document.querySelectorAll('.bar').forEach(b => b.style.height = b.dataset.h + '%');
  });
}

function renderDonut() {
  const p = getView();
  const entries = Object.entries(p.cats);
  const total = entries.reduce((s, [, v]) => s + v, 0);

  if (total > 0) {
    let acc = 0;
    const stops = entries.map(([, v], i) => {
      const start = acc;
      acc += v / total * 100;
      return `${catColors[i]} ${start}% ${acc}%`;
    });
    $('donut').style.background = `conic-gradient(${stops.join(',')})`;
  } else {
    $('donut').style.background = '#e8eee9';
  }

  $('donutTotal').textContent = total.toLocaleString('id-ID');
  $('catList').innerHTML = entries.map(([name, v], i) => `
    <li>
      <i class="dot" style="background:${catColors[i]}"></i>
      <span class="name">${name}</span>
      <span class="pct">${total ? Math.round(v / total * 100) : 0}%</span>
    </li>`).join('');
}

const MAX_ROWS = 200;
function renderTable() {
  const all = filteredTx();
  const rows = all.slice(0, MAX_ROWS);
  let html = rows.map(t => `
    <tr>
      <td>${t.date} &nbsp;${t.time}</td>
      <td>${t.desc}</td>
      <td>${t.cat}</td>
      <td class="${t.type === 'in' ? 'amt-in' : 'amt-out'}">${t.type === 'in' ? '+' : '-'}${rupiah(t.amount)}</td>
      <td class="c">${ikonJenis(t.type)}</td>
    </tr>`).join('');
  if (all.length > MAX_ROWS) {
    html += `<tr><td colspan="5" class="empty">Menampilkan ${MAX_ROWS} dari ${all.length} transaksi. Pilih tanggal, minggu, atau bulan untuk mempersempit.</td></tr>`;
  }
  $('txBody').innerHTML = all.length ? html : '<tr><td colspan="5" class="empty">Belum ada transaksi</td></tr>';
}

function renderAll() {
  renderSummary(); renderChart(); renderDonut(); renderTable();
}

/* ===== POP-UP PILIH TANGGAL / MINGGU / BULAN ===== */
let viewYear = new Date().getFullYear();
let viewMonth = new Date().getMonth();

function rangeLabel(r) {
  const f = d => dateKey(d);
  if (r.period === 'harian') return f(r.start);
  if (r.period === 'mingguan') return `${f(r.start)} – ${f(r.end)}`;
  return `${BULAN_PANJANG[r.start.getMonth()]} ${r.start.getFullYear()}`;
}

function renderCal() {
  const r = effectiveRange();
  const today = new Date();
  const monthly = currentPeriod === 'bulanan';
  const title = monthly ? String(viewYear) : `${BULAN_PANJANG[viewMonth]} ${viewYear}`;

  let html = `
    <div class="cal-head">
      <button type="button" class="cal-nav" data-nav="-1"><i class="fa-solid fa-chevron-left"></i></button>
      <strong>${title}</strong>
      <button type="button" class="cal-nav" data-nav="1"><i class="fa-solid fa-chevron-right"></i></button>
    </div>`;

  if (monthly) {
    html += '<div class="cal-months">' + BULAN_PANJANG.map((nama, i) => {
      const sel = r.start.getFullYear() === viewYear && r.start.getMonth() === i;
      const now = today.getFullYear() === viewYear && today.getMonth() === i;
      return `<button type="button" class="cal-month${sel ? ' sel' : ''}${now ? ' now' : ''}" data-month="${i}">${nama.slice(0, 3)}</button>`;
    }).join('') + '</div>';
  } else {
    const first = (new Date(viewYear, viewMonth, 1).getDay() + 6) % 7;
    const days = new Date(viewYear, viewMonth + 1, 0).getDate();
    html += '<div class="cal-grid">' +
      ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'].map(h => `<span class="cal-dow">${h}</span>`).join('');
    for (let i = 0; i < first; i++) html += '<span></span>';
    for (let d = 1; d <= days; d++) {
      const dt = new Date(viewYear, viewMonth, d);
      let cls = 'cal-day';
      if (sameDay(dt, today)) cls += ' today';
      if (currentPeriod === 'harian' && sameDay(dt, r.start)) cls += ' sel';
      if (currentPeriod === 'mingguan' && dt >= r.start && dt <= r.end) cls += ' inweek';
      html += `<button type="button" class="${cls}" data-day="${d}">${d}</button>`;
    }
    html += '</div>';
  }

  const nowLabel = currentPeriod === 'harian' ? 'Hari ini' : currentPeriod === 'mingguan' ? 'Minggu ini' : 'Bulan ini';
  html += `
    <div class="cal-info">${rangeLabel(r)}${rangeFilter ? '' : ' (terbaru)'}</div>
    <div class="cal-foot">
      <button type="button" data-act="now">${nowLabel}</button>
      <button type="button" data-act="all">Terbaru</button>
    </div>`;
  $('calPop').innerHTML = html;
}

function isCalOpen() { return $('calPop').classList.contains('open'); }
function closeCal() { $('calPop').classList.remove('open'); }

function openCal(anchor) {
  const r = effectiveRange();
  viewYear = r.start.getFullYear();
  viewMonth = r.start.getMonth();
  renderCal();
  const pop = $('calPop');
  pop.classList.add('open');
  const b = anchor.getBoundingClientRect();
  pop.style.top = (b.bottom + 8) + 'px';
  pop.style.left = Math.max(8, Math.min(b.left, window.innerWidth - pop.offsetWidth - 8)) + 'px';
}

function applyRange(start, end) {
  rangeFilter = { period: currentPeriod, start: dayStart(start), end: dayStart(end) };
  renderAll(); // kartu angka, grafik, donut, dan tabel ikut berubah
  closeCal();
}

$('calPop').addEventListener('click', e => {
  const nav = e.target.closest('[data-nav]');
  const day = e.target.closest('[data-day]');
  const mon = e.target.closest('[data-month]');
  const act = e.target.closest('[data-act]');

  if (nav) {
    const step = parseInt(nav.dataset.nav, 10);
    if (currentPeriod === 'bulanan') {
      viewYear += step;
    } else {
      viewMonth += step;
      if (viewMonth < 0) { viewMonth = 11; viewYear--; }
      if (viewMonth > 11) { viewMonth = 0; viewYear++; }
    }
    renderCal();
  } else if (day) {
    const d = new Date(viewYear, viewMonth, parseInt(day.dataset.day, 10));
    if (currentPeriod === 'mingguan') { const w = weekRange(d); applyRange(w.start, w.end); }
    else applyRange(d, d);
  } else if (mon) {
    const m = monthRange(viewYear, parseInt(mon.dataset.month, 10));
    applyRange(m.start, m.end);
  } else if (act) {
    if (act.dataset.act === 'all') {
      rangeFilter = null;
      renderAll();
      closeCal();
    } else {
      const t = new Date();
      if (currentPeriod === 'harian') applyRange(t, t);
      else if (currentPeriod === 'mingguan') { const w = weekRange(t); applyRange(w.start, w.end); }
      else { const m = monthRange(t.getFullYear(), t.getMonth()); applyRange(m.start, m.end); }
    }
  }
});

document.addEventListener('click', e => {
  if (!e.target.closest('#calPop') && !e.target.closest('.tab')) closeCal();
});
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeCal(); });
window.addEventListener('resize', closeCal);

/* ===== EVENTS ===== */
// Tab periode
$('tabs').addEventListener('click', e => {
  const btn = e.target.closest('.tab');
  if (!btn) return;
  const same = btn.dataset.period === currentPeriod;

  document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
  btn.classList.add('active');
  currentPeriod = btn.dataset.period;

  if (!same) rangeFilter = null; // ganti periode: kembali ke tampilan terbaru
  renderAll();

  if (same && isCalOpen()) closeCal();
  else openCal(btn);
});

// Filter transaksi
$('chips').addEventListener('click', e => {
  const btn = e.target.closest('.chip');
  if (!btn) return;
  document.querySelectorAll('.chip').forEach(c => c.classList.remove('active'));
  btn.classList.add('active');
  currentFilter = btn.dataset.filter;
  renderTable();
});

// Sidebar dimuat secara dinamis oleh sidebar.js. Jangan memasang handler pada
// elemen sidebar sebelum proses pemuatan selesai.
document.addEventListener('click', e => {
  const link = e.target.closest('#sidebar-container a.menu-item');
  if (!link) return;
  document.querySelectorAll('#sidebar-container a.menu-item').forEach(item => item.classList.remove('active'));
  link.classList.add('active');
});

/* ===== EXPORT EXCEL (.xlsx) - tanpa library ===== */
const xmlEsc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const XML_HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const NS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const NS_R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
// style: 1 = header hijau, 2 = format Rp, 3 = persen, 4 = judul

function sheetXml(rows, widths, opts = {}) {
  const cols = '<cols>' + widths.map((w, i) =>
    `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('') + '</cols>';
  const data = rows.map((row, r) => `<row r="${r + 1}">` + row.map((c, i) => {
    if (c === null || c === undefined) return '';
    const cell = typeof c === 'object' ? c : { v: c };
    const ref = String.fromCharCode(65 + i) + (r + 1);
    const s = cell.s ? ` s="${cell.s}"` : '';
    return typeof cell.v === 'number'
      ? `<c r="${ref}"${s}><v>${cell.v}</v></c>`
      : `<c r="${ref}"${s} t="inlineStr"><is><t>${xmlEsc(cell.v)}</t></is></c>`;
  }).join('') + '</row>').join('');
  const view = opts.freeze
    ? '<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>'
    : '';
  const filter = opts.filter ? `<autoFilter ref="${opts.filter}"/>` : '';
  return `${XML_HEAD}<worksheet xmlns="${NS}">${view}${cols}<sheetData>${data}</sheetData>${filter}</worksheet>`;
}

const STYLES_XML = `${XML_HEAD}<styleSheet xmlns="${NS}">
<numFmts count="1"><numFmt numFmtId="164" formatCode="&quot;Rp&quot; #,##0"/></numFmts>
<fonts count="3"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font><font><b/><sz val="14"/><name val="Calibri"/></font></fonts>
<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF1F9D47"/><bgColor indexed="64"/></patternFill></fill></fills>
<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="5">
<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
<xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/>
<xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>
<xf numFmtId="9" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>
<xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"/>
</cellXfs></styleSheet>`;

// ZIP sederhana (tanpa kompresi) supaya .xlsx bisa dibuat tanpa library
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
    t[n] = c >>> 0;
  }
  return t;
})();
const crc32 = b => {
  let c = 0xFFFFFFFF;
  for (let i = 0; i < b.length; i++) c = CRC_TABLE[(c ^ b[i]) & 0xFF] ^ (c >>> 8);
  return (c ^ 0xFFFFFFFF) >>> 0;
};

function makeZip(files) {
  const enc = new TextEncoder();
  const chunks = [], central = [];
  let offset = 0;
  files.forEach(f => {
    const name = enc.encode(f.name), data = enc.encode(f.data), crc = crc32(data);
    const lh = new DataView(new ArrayBuffer(30));
    lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(6, 0x0800, true);
    lh.setUint16(8, 0, true); lh.setUint16(10, 0, true); lh.setUint16(12, 0x21, true);
    lh.setUint32(14, crc, true); lh.setUint32(18, data.length, true); lh.setUint32(22, data.length, true);
    lh.setUint16(26, name.length, true); lh.setUint16(28, 0, true);
    chunks.push(new Uint8Array(lh.buffer), name, data);

    const ch = new DataView(new ArrayBuffer(46));
    ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true);
    ch.setUint16(8, 0x0800, true); ch.setUint16(10, 0, true); ch.setUint16(12, 0, true); ch.setUint16(14, 0x21, true);
    ch.setUint32(16, crc, true); ch.setUint32(20, data.length, true); ch.setUint32(24, data.length, true);
    ch.setUint16(28, name.length, true); ch.setUint32(42, offset, true);
    central.push(new Uint8Array(ch.buffer), name);
    offset += 30 + name.length + data.length;
  });
  const cdSize = central.reduce((s, c) => s + c.length, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, files.length, true); end.setUint16(10, files.length, true);
  end.setUint32(12, cdSize, true); end.setUint32(16, offset, true);
  return new Blob([...chunks, ...central, new Uint8Array(end.buffer)],
    { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}

function buildXlsx(sheet1, sheet2) {
  return makeZip([
    { name: '[Content_Types].xml', data: `${XML_HEAD}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/worksheets/sheet2.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>` },
    { name: '_rels/.rels', data: `${XML_HEAD}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${NS_R}/officeDocument" Target="xl/workbook.xml"/></Relationships>` },
    { name: 'xl/workbook.xml', data: `${XML_HEAD}<workbook xmlns="${NS}" xmlns:r="${NS_R}"><sheets><sheet name="Ringkasan" sheetId="1" r:id="rId1"/><sheet name="Transaksi" sheetId="2" r:id="rId2"/></sheets></workbook>` },
    { name: 'xl/_rels/workbook.xml.rels', data: `${XML_HEAD}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${NS_R}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${NS_R}/worksheet" Target="worksheets/sheet2.xml"/><Relationship Id="rId3" Type="${NS_R}/styles" Target="styles.xml"/></Relationships>` },
    { name: 'xl/styles.xml', data: STYLES_XML },
    { name: 'xl/worksheets/sheet1.xml', data: sheet1 },
    { name: 'xl/worksheets/sheet2.xml', data: sheet2 }
  ]);
}

// Export Excel (sesuai filter yang sedang tampil)
$('btnExport').addEventListener('click', () => {
  const p = getView();
  const profit = p.income - p.expense;
  const margin = p.income ? profit / p.income : 0;
  const periodeNama = currentPeriod.charAt(0).toUpperCase() + currentPeriod.slice(1);

  const ringkasan = [
    [{ v: 'Laporan Keuangan - Es Pisang Ijo Omah', s: 4 }],
    ['Periode', `${periodeNama}: ${rangeLabel(effectiveRange())}`],
    [],
    [{ v: 'Keterangan', s: 1 }, { v: 'Nilai', s: 1 }],
    ['Saldo awal periode', { v: SALDO_AWAL, s: 2 }],
    ['Pemasukan', { v: p.income, s: 2 }],
    ['Pengeluaran', { v: p.expense, s: 2 }],
    ['Laba', { v: profit, s: 2 }],
    ['Saldo Kas', { v: SALDO_AWAL + profit, s: 2 }],
    ['Margin Laba', { v: margin, s: 3 }]
  ];

  const transaksi = [
    ['Tanggal', 'Jam', 'Keterangan', 'Kategori', 'Jumlah', 'Jenis'].map(v => ({ v, s: 1 })),
    ...filteredTx().map(t => [
      t.date, t.time, t.desc, t.cat,
      { v: t.type === 'in' ? t.amount : -t.amount, s: 2 },
      t.type === 'in' ? 'Pemasukan' : 'Pengeluaran'
    ])
  ];

  const blob = buildXlsx(
    sheetXml(ringkasan, [26, 36]),
    sheetXml(transaksi, [14, 8, 40, 16, 18, 14], { freeze: true, filter: `A1:F${transaksi.length}` })
  );

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `laporan-keuangan-${currentPeriod}.xlsx`;
  a.click();
  URL.revokeObjectURL(url);
});

/* ===== MODAL CATAT TRANSAKSI ===== */
const modal = $('modal');
function fillCats() {
  $('fCat').innerHTML = catOptions[$('fType').value].map(c => `<option>${c}</option>`).join('');
}
fillCats();
$('fType').addEventListener('change', fillCats);
$('btnAdd').addEventListener('click', () => modal.classList.add('open'));
$('btnCancel').addEventListener('click', () => modal.classList.remove('open'));
modal.addEventListener('click', e => { if (e.target === modal) modal.classList.remove('open'); });

$('txForm').addEventListener('submit', e => {
  e.preventDefault();
  const now = new Date();
  transactions.unshift({
    date: dateKey(now),
    time: now.toTimeString().slice(0, 5),
    desc: $('fDesc').value.trim(),
    cat: $('fCat').value,
    amount: parseInt($('fAmount').value, 10),
    type: $('fType').value,
    d: dayStart(now)
  });
  e.target.reset(); fillCats();
  modal.classList.remove('open');
  renderAll(); // semua angka dihitung ulang dari daftar transaksi
});

/* ===== POP-UP LIHAT SEMUA TRANSAKSI ===== */
(function () {
  // --- gaya popup (disisipkan otomatis) ---
  const st = document.createElement('style');
  st.textContent = `
  .lsx-overlay{position:fixed;inset:0;background:rgba(0,0,0,.45);display:none;align-items:center;justify-content:center;z-index:9999;padding:20px}
  .lsx-overlay.open{display:flex}
  .lsx-box{background:#fff;border-radius:18px;width:min(960px,100%);max-height:90vh;display:flex;flex-direction:column;box-shadow:0 20px 60px rgba(0,0,0,.3);overflow:hidden}
  .lsx-head{display:flex;align-items:center;justify-content:space-between;padding:18px 24px;border-bottom:1px solid #e8eee9}
  .lsx-head h3{margin:0;font-size:20px;color:#14532d}
  .lsx-close{border:0;background:#eef5ef;width:36px;height:36px;border-radius:50%;font-size:20px;cursor:pointer;color:#14532d}
  .lsx-close:hover{background:#d8ecdc}
  .lsx-tools{display:flex;flex-wrap:wrap;gap:10px;align-items:center;padding:14px 24px}
  .lsx-chip{border:1px solid #cfe3d3;background:#fff;padding:7px 18px;border-radius:999px;cursor:pointer;font:inherit;color:#14532d}
  .lsx-chip.active{background:#1f9d47;border-color:#1f9d47;color:#fff}
  .lsx-search{flex:1;min-width:180px;padding:8px 14px;border:1px solid #cfe3d3;border-radius:999px;font:inherit;outline:none}
  .lsx-search:focus{border-color:#1f9d47}
  .lsx-sum{display:flex;flex-wrap:wrap;gap:12px;padding:0 24px 12px}
  .lsx-sum div{flex:1;min-width:150px;background:#f3f9f4;border-radius:12px;padding:10px 14px}
  .lsx-sum small{display:block;color:#5b6b60}
  .lsx-sum strong{font-size:17px}
  .lsx-wrap{overflow:auto;padding:0 24px 20px}
  .lsx-wrap table{width:100%;border-collapse:collapse}
  .lsx-wrap th{position:sticky;top:0;background:#fff;text-align:left;padding:10px 8px;border-bottom:2px solid #e8eee9;z-index:1}
  .lsx-wrap td{padding:10px 8px;border-bottom:1px solid #eef2ee}
  .lsx-in{color:#1f9d47;font-weight:600}
  .lsx-out{color:#d93025;font-weight:600}
  .lsx-empty{text-align:center;color:#7a8a7e;padding:30px 0}
  `;
  document.head.appendChild(st);

  // --- kerangka popup ---
  const ov = document.createElement('div');
  ov.className = 'lsx-overlay';
  ov.innerHTML = `
    <div class="lsx-box" role="dialog" aria-modal="true">
      <div class="lsx-head">
        <h3>Semua Riwayat Transaksi</h3>
        <button type="button" class="lsx-close" id="lsxClose" aria-label="Tutup">&times;</button>
      </div>
      <div class="lsx-tools">
        <button type="button" class="lsx-chip active" data-f="all">Semua</button>
        <button type="button" class="lsx-chip" data-f="in">Pemasukan</button>
        <button type="button" class="lsx-chip" data-f="out">Pengeluaran</button>
        <input type="text" class="lsx-search" id="lsxSearch" placeholder="Cari keterangan / kategori / tanggal...">
      </div>
      <div class="lsx-sum">
        <div><small>Total Pemasukan</small><strong class="lsx-in" id="lsxIn"></strong></div>
        <div><small>Total Pengeluaran</small><strong class="lsx-out" id="lsxOut"></strong></div>
        <div><small>Selisih</small><strong id="lsxNet"></strong></div>
        <div><small>Jumlah Transaksi</small><strong id="lsxCount"></strong></div>
      </div>
      <div class="lsx-wrap">
        <table>
          <thead><tr><th>Tanggal</th><th>Keterangan</th><th>Kategori</th><th>Jumlah</th><th style="text-align:center">Jenis</th></tr></thead>
          <tbody id="lsxBody"></tbody>
        </table>
      </div>
    </div>`;
  document.body.appendChild(ov);

  const q = id => document.getElementById(id);
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  let filter = 'all';

  function render() {
    const kw = q('lsxSearch').value.trim().toLowerCase();
    const list = transactions.filter(t =>
      (filter === 'all' || t.type === filter) &&
      (!kw || `${t.desc} ${t.cat} ${t.date}`.toLowerCase().includes(kw)));

    let inc = 0, out = 0;
    list.forEach(t => { if (t.type === 'in') inc += t.amount; else out += t.amount; });

    q('lsxIn').textContent = rupiah(inc);
    q('lsxOut').textContent = rupiah(out);
    q('lsxNet').textContent = rupiah(inc - out);
    q('lsxCount').textContent = list.length.toLocaleString('id-ID');

    q('lsxBody').innerHTML = list.length ? list.map(t => `
      <tr>
        <td>${t.date} &nbsp;${t.time}</td>
        <td>${esc(t.desc)}</td>
        <td>${esc(t.cat)}</td>
        <td class="${t.type === 'in' ? 'lsx-in' : 'lsx-out'}">${t.type === 'in' ? '+' : '-'}${rupiah(t.amount)}</td>
        <td style="text-align:center">${ikonJenis(t.type)}</td>
      </tr>`).join('')
      : '<tr><td colspan="5" class="lsx-empty">Tidak ada transaksi</td></tr>';
  }

  function openAll() {
    filter = 'all';
    q('lsxSearch').value = '';
    ov.querySelectorAll('.lsx-chip').forEach(c => c.classList.toggle('active', c.dataset.f === 'all'));
    render();
    ov.classList.add('open');
    ov.querySelector('.lsx-wrap').scrollTop = 0;
  }
  function closeAll() { ov.classList.remove('open'); }

  ov.addEventListener('click', e => {
    if (e.target === ov || e.target.closest('#lsxClose')) return closeAll();
    const chip = e.target.closest('.lsx-chip');
    if (chip) {
      filter = chip.dataset.f;
      ov.querySelectorAll('.lsx-chip').forEach(c => c.classList.toggle('active', c === chip));
      render();
    }
  });
  q('lsxSearch').addEventListener('input', render);
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeAll(); });

  // --- pasang ke tombol "Lihat Semua" (dicari otomatis dari tulisannya) ---
  document.addEventListener('click', e => {
    const el = e.target.closest('a, button, span, [role="button"]');
    if (el && !ov.contains(el) && /^Lihat Semua/i.test(el.textContent.trim())) {
      e.preventDefault();
      openAll();
    }
  });
})();

/* ===== IKON KARTU ATAS (Pemasukan & Pengeluaran) ===== */
(function () {
  [['income', 'in'], ['expense', 'out']].forEach(([id, type]) => {
    const nilai = $(id);
    if (!nilai) return;

    // naik dari angka ke atas sampai ketemu kartu yang punya ikon panah
    let node = nilai.parentElement, icon = null;
    for (let n = 0; n < 5 && node && !icon; n++, node = node.parentElement) {
      icon = [...node.querySelectorAll('i')].find(i => /fa-arrow-(up|down)/.test(i.className));
    }
    if (!icon) return console.warn('Ikon panah kartu ' + id + ' tidak ditemukan.');

    // kalau ikon dibungkus lingkaran, ganti seluruh lingkarannya
    const wadah = icon.parentElement;
    const target = wadah && wadah.children.length === 1 && !wadah.contains(nilai) ? wadah : icon;

    const holder = document.createElement('span');
    holder.innerHTML = ikonJenis(type, true);
    target.replaceWith(holder.firstElementChild);
  });
})();

/* ===== MULAI ===== */
renderAll();