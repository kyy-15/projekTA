(() => {
  const rupiah = value => `Rp ${Math.round(Number(value) || 0).toLocaleString('id-ID')}`;
  const rupiahSingkat = value => {
    const jumlah = Number(value) || 0;
    if (jumlah >= 1000000) return `Rp ${(jumlah / 1000000).toFixed(1)} jt`;
    if (jumlah >= 1000) return `Rp ${(jumlah / 1000).toFixed(0)} rb`;
    return `Rp ${jumlah.toLocaleString('id-ID')}`;
  };
  const $ = id => document.getElementById(id);
  const startOfWeek = date => {
    const d = new Date(date);
    const day = d.getDay() || 7;
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - day + 1);
    return d;
  };

  function validDate(value) {
    const date = new Date(`${value}T00:00:00`);
    return Number.isNaN(date.getTime()) ? null : date;
  }

  async function loadDashboard() {
    const [transactionResult, stockResult] = await Promise.all([
      window.electronAPI.getDetailTransactions(),
      window.electronAPI.getBarang()
    ]);
    const transactions = transactionResult?.success && Array.isArray(transactionResult.data)
      ? transactionResult.data : [];
    semuaTransaksi = transactions;
    const stock = Array.isArray(stockResult) ? stockResult : [];
    const now = new Date();
    const weekStart = startOfWeek(now);
    const weekEnd = new Date(weekStart);
    weekEnd.setDate(weekEnd.getDate() + 7);
    const weekly = transactions.filter(item => {
      const date = validDate(item.tanggal);
      return date && date >= weekStart && date < weekEnd;
    });
    const lowStock = stock.filter(item => Number(item.stok_fisik ?? item.stok ?? 0) <= Number(item.minimal_stok ?? 0));

    $('dashboardDate').textContent = now.toLocaleDateString('id-ID', { day: '2-digit', month: '2-digit', year: 'numeric' });
    $('weeklyTransactions').textContent = weekly.length.toLocaleString('id-ID');
    $('weeklyRevenue').textContent = rupiah(weekly.reduce((sum, item) => sum + Number(item.total || 0), 0));
    $('lowStockCount').textContent = `${lowStock.length.toLocaleString('id-ID')} Barang`;
    $('stockAlertText').textContent = lowStock.length ? `${lowStock[0].nama} perlu diperiksa` : 'Tidak ada stok kritis';
    $('stockAlertCount').textContent = `stock : ${lowStock.length}`;

    const recent = transactions.slice().sort((a, b) => String(b.tanggal).localeCompare(String(a.tanggal))).slice(0, 5);
    $('recentTransactions').innerHTML = recent.length ? recent.map(item => `
      <div class="trx-item">
        <div class="trx-info"><strong>${item.id || '-'}</strong><span>${item.kasir || 'Kasir'}</span></div>
        <div class="trx-amount"><strong>${rupiah(item.total)}</strong></div>
      </div>`).join('') : '<p class="empty-dashboard-state">Belum ada transaksi.</p>';
  }

  let semuaTransaksi = [];
  let grafikPenjualan = null;
  let periodeLaporan = 'bulanan';
  let periodeMenu = 'bulanan';

  function awalPeriode(tanggal, periode) {
    const awal = new Date(tanggal);
    awal.setHours(0, 0, 0, 0);
    if (periode === 'harian') return awal;
    if (periode === 'mingguan') return startOfWeek(awal);
    awal.setDate(1);
    return awal;
  }

  // Menggunakan tanggal transaksi terbaru agar grafik tetap menampilkan data.
  function tanggalAcuan() {
    const tanggal = semuaTransaksi.map(item => validDate(item.tanggal)).filter(Boolean);
    return tanggal.length ? new Date(Math.max(...tanggal.map(item => item.getTime()))) : new Date();
  }

  function transaksiDalamPeriode(periode) {
    const acuan = tanggalAcuan();
    const awal = awalPeriode(acuan, periode);
    const akhir = new Date(awal);
    if (periode === 'harian') akhir.setDate(akhir.getDate() + 1);
    else if (periode === 'mingguan') akhir.setDate(akhir.getDate() + 7);
    else akhir.setMonth(akhir.getMonth() + 1);
    return semuaTransaksi.filter(item => {
      const tanggal = validDate(item.tanggal);
      return tanggal && tanggal >= awal && tanggal < akhir;
    });
  }

  function renderLaporanKeuangan() {
    const transaksi = transaksiDalamPeriode(periodeLaporan);
    const total = transaksi.reduce((jumlah, item) => jumlah + Number(item.total || 0), 0);
    const financeTransactions = $('financeTransactions');
    const financeRevenue = $('financeRevenue');
    if (financeTransactions) financeTransactions.textContent = transaksi.length.toLocaleString('id-ID');
    if (financeRevenue) financeRevenue.textContent = rupiah(total);
    const kelompok = {};
    transaksi.forEach(item => {
      const kunci = item.tanggal || '-';
      const pengeluaran = item.type === 'out' || item.jenis === 'pengeluaran' || item.kategori === 'pengeluaran';
      if (!kelompok[kunci]) kelompok[kunci] = { masuk: 0, keluar: 0 };
      kelompok[kunci][pengeluaran ? 'keluar' : 'masuk'] += Number(item.total || item.amount || 0);
    });
    const nilai = Object.entries(kelompok).slice(-7);
    const maksimum = Math.max(...nilai.flatMap(([, jumlah]) => [jumlah.masuk, jumlah.keluar]), 1);
    const yAxis = $('financeYAxis');
    if (yAxis) {
      yAxis.innerHTML = [maksimum, maksimum * .75, maksimum * .5, maksimum * .25, 0]
        .map(nilaiSumbu => `<span>${nilaiSumbu === 0 ? '0' : rupiahSingkat(nilaiSumbu)}</span>`).join('');
    }
    const financeChart = $('financeChart');
    if (!financeChart) return;
    financeChart.innerHTML = nilai.length ? nilai.map(([label, jumlah]) => `
      <div class="owner-group"><div class="owner-bars">
        <div class="owner-bar income" style="height:${Math.max(0, jumlah.masuk / maksimum * 100)}%" data-tip="Pemasukan: ${rupiah(jumlah.masuk)}"></div>
        <div class="owner-bar expense" style="height:${Math.max(0, jumlah.keluar / maksimum * 100)}%" data-tip="Pengeluaran: ${rupiah(jumlah.keluar)}"></div>
      </div><span class="owner-xlabel">${label.slice(5)}</span></div>`).join('') : '<p class="empty-dashboard-state">Belum ada transaksi pada periode ini.</p>';
  }

  function renderMenuTerlaris() {
    const transaksi = transaksiDalamPeriode(periodeMenu);
    const menu = {};
    transaksi.forEach(item => (item.items || []).forEach(detail => {
      const nama = detail.nama || 'Menu tanpa nama';
      if (!menu[nama]) menu[nama] = { jumlah: 0, harga: Number(detail.harga || 0) };
      menu[nama].jumlah += Number(detail.jumlah || 0);
    }));
    const terlaris = Object.entries(menu).sort((a, b) => b[1].jumlah - a[1].jumlah)[0];
    const bestSellerName = $('bestSellerName');
    const bestSellerPrice = $('bestSellerPrice');
    if (bestSellerName) bestSellerName.textContent = terlaris ? terlaris[0] : 'Belum ada menu';
    if (bestSellerPrice) bestSellerPrice.textContent = terlaris ? rupiah(terlaris[1].harga) : 'Rp 0';
    const jumlah = document.querySelector('.green-highlight');
    if (jumlah) jumlah.textContent = `${terlaris ? terlaris[1].jumlah : 0} pcs`;
  }

  function gambarGrafikPenjualan(tipeFilter) {
    const canvas = $('grafikPenjualan');
    if (!canvas) return;
    const konteks = canvas.getContext('2d');
    const lebar = canvas.clientWidth || 600;
    const tinggi = canvas.clientHeight || 280;
    const skala = window.devicePixelRatio || 1;
    canvas.width = lebar * skala;
    canvas.height = tinggi * skala;
    konteks.setTransform(skala, 0, 0, skala, 0, 0);
    konteks.clearRect(0, 0, lebar, tinggi);

    const namaBulan = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
    const namaHari = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];
    const sekarang = new Date();
    const tahun = sekarang.getFullYear();
    const data = tipeFilter === 'bulanan'
      ? namaBulan.map((label, bulan) => ({ label, nilai: semuaTransaksi.filter(t => { const d = validDate(t.tanggal); return d && d.getFullYear() === tahun && d.getMonth() === bulan; }).reduce((jumlah, t) => jumlah + Number(t.total || 0), 0) }))
      : tipeFilter === 'mingguan'
        ? namaHari.map((label, index) => ({ label, nilai: semuaTransaksi.filter(t => { const d = validDate(t.tanggal); const awal = startOfWeek(new Date()); return d && d >= awal && d < new Date(awal.getTime() + 7 * 86400000) && ((d.getDay() + 6) % 7) === index; }).reduce((jumlah, t) => jumlah + Number(t.total || 0), 0) }))
        : Array.from({ length: 12 }, (_, jam) => ({ label: `${String(jam + 8).padStart(2, '0')}.00`, nilai: semuaTransaksi.filter(t => { const d = validDate(t.tanggal); const waktu = String(t.waktu || '00:00').split(':')[0]; return d && d.toDateString() === sekarang.toDateString() && Number(waktu) === jam + 8; }).reduce((jumlah, t) => jumlah + Number(t.total || 0), 0) }));

    const nilaiMaksimum = Math.max(...data.map(item => item.nilai), 1);
    // Ruang kiri diperbesar agar label nilai Rupiah tidak terpotong oleh batas canvas.
    const kiri = 78, kanan = 18, atas = 20, bawah = 42;
    const areaLebar = lebar - kiri - kanan, areaTinggi = tinggi - atas - bawah;
    konteks.font = '11px Poppins, sans-serif';
    konteks.fillStyle = '#718078';
    konteks.strokeStyle = '#e2ebe4';
    konteks.textAlign = 'right';
    for (let i = 0; i <= 4; i += 1) {
      const nilai = nilaiMaksimum * (1 - i / 4);
      const y = atas + areaTinggi * i / 4;
      konteks.beginPath(); konteks.moveTo(kiri, y); konteks.lineTo(lebar - kanan, y); konteks.stroke();
      konteks.fillText(rupiahSingkat(nilai), kiri - 8, y + 4);
    }
    const lebarBatang = Math.max(8, areaLebar / data.length * 0.58);
    data.forEach((item, index) => {
      const x = kiri + areaLebar * (index + 0.5) / data.length;
      const tinggiBatang = item.nilai / nilaiMaksimum * areaTinggi;
      konteks.fillStyle = '#1f9d47';
      konteks.fillRect(x - lebarBatang / 2, atas + areaTinggi - tinggiBatang, lebarBatang, tinggiBatang);
      konteks.fillStyle = '#46564c';
      konteks.textAlign = 'center';
      konteks.fillText(item.label, x, tinggi - 14);
    });
  }

  async function perbaruiGrafik(tipeFilter = 'bulanan') {
    try {
      // Gunakan IPC analitik baru, lalu gunakan IPC lama sebagai cadangan untuk versi aplikasi yang belum dimulai ulang.
      let hasil = await window.apiLaporan?.ambilDataTransaksi();
      if (!hasil && window.electronAPI?.getDetailTransactions) {
        hasil = await window.electronAPI.getDetailTransactions();
      }
      semuaTransaksi = hasil?.success && Array.isArray(hasil.data) ? hasil.data : semuaTransaksi;
    } catch (error) {
      console.warn('IPC analitik belum tersedia, menggunakan data transaksi biasa:', error.message);
      try {
        const cadangan = await window.electronAPI?.getDetailTransactions();
        if (cadangan?.success && Array.isArray(cadangan.data)) semuaTransaksi = cadangan.data;
      } catch (cadanganError) {
        console.error('Gagal memuat data grafik penjualan:', cadanganError);
      }
    }
    gambarGrafikPenjualan(tipeFilter);
  }

  function ubahPeriodeLaporan(event) {
    periodeLaporan = event.target.value;
    renderLaporanKeuangan();
    perbaruiGrafik(periodeLaporan);
  }

  function ubahPeriodeMenu(event) {
    periodeMenu = event.target.value;
    renderMenuTerlaris();
  }

  document.addEventListener('DOMContentLoaded', () => {
    const financePeriod = $('filterGrafikPenjualan') || $('financePeriod');
    const bestSellerPeriod = $('bestSellerPeriod');
    if (financePeriod) financePeriod.addEventListener('change', ubahPeriodeLaporan);
    if (bestSellerPeriod) bestSellerPeriod.addEventListener('change', ubahPeriodeMenu);
    loadDashboard().then(() => {
      renderLaporanKeuangan();
      renderMenuTerlaris();
      perbaruiGrafik(financePeriod?.value || 'bulanan');
      window.renderDataDashboard = (data) => {
        semuaTransaksi = Array.isArray(data) ? data : [];
        renderLaporanKeuangan();
        renderMenuTerlaris();
        perbaruiGrafik(financePeriod?.value || 'bulanan');
      };
    }).catch(error => {
      console.error('Gagal memuat data dashboard:', error);
      $('recentTransactions').innerHTML = '<p class="empty-dashboard-state">Data dashboard gagal dimuat.</p>';
    });
  });
})();
