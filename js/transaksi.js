const rupiah = value => `Rp ${Number(value || 0).toLocaleString('id-ID')}`;
const STOCK_KEY = 'barang';
const state = { products: [], stock: [], cart: [], category: 'Semua', method: '' };
const toppingCategory = item => ['topping', 'toping'].includes(String(item.kategori || '').toLowerCase());
async function loadStock() {
  // Gunakan data dari Main Process agar stok tidak memakai salinan lama di peramban.
  try {
    const hasil = await window.electronAPI?.getBarang();
    const data = Array.isArray(hasil?.data) ? hasil.data : Array.isArray(hasil) ? hasil : [];
    if (data.length) {
      state.stock = data;
      localStorage.setItem(STOCK_KEY, JSON.stringify(data));
      return state.stock;
    }
  } catch (error) {
    console.warn('Stok dari Main Process gagal dimuat:', error.message);
  }
  const response = await fetch('../data/barang.json');
  if (!response.ok) throw new Error('Data stok gagal dimuat.');
  state.stock = await response.json();
  localStorage.setItem(STOCK_KEY, JSON.stringify(state.stock));
  return state.stock;
}
function saveStock() { localStorage.setItem(STOCK_KEY, JSON.stringify(state.stock)); }
const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
function productName(product) { return product.nama_menu || product.nama || product.name || 'Menu'; }
function productPrice(product) { return Number(product.harga ?? product.harga_jual ?? product.price ?? 0); }
function productImage(product) { return product.gambar_base64 || product.gambar || product.image || ''; }
function renderCategories(categories) {
  const names = ['Semua', ...categories.map(item => typeof item === 'string' ? item : item.name || item.nama || item.kategori).filter(Boolean)];
  document.getElementById('categories').innerHTML = [...new Set(names)].map(name => `<button class="category-btn ${name === state.category ? 'active' : ''}" data-category="${esc(name)}">${esc(name)}</button>`).join('');
}
function renderProducts() {
  const query = document.getElementById('searchInput').value.trim().toLowerCase();
  const products = state.products.filter(product => (state.category === 'Semua' || String(product.kategori || '').toLowerCase() === state.category.toLowerCase()) && productName(product).toLowerCase().includes(query));
  document.getElementById('productGrid').innerHTML = products.length ? products.map(product => {
    const image = productImage(product);
    const category = product.kategori || product.kategori_nama || 'Umum';
    return `<article class="product-card" data-product-id="${esc(product.id)}">
      <div class="product-card-image">
        ${image
          ? `<img src="${esc(image)}" alt="${esc(productName(product))}">`
          : '<div class="product-placeholder"><i class="fa-solid fa-utensils"></i><span>Gambar belum tersedia</span></div>'}
      </div>
      <div class="product-card-body">
        <h3>${esc(productName(product))}</h3>
        <small class="product-category">${esc(category)}</small>
        <p>${rupiah(productPrice(product))}</p>
        <div class="product-card-actions">
          <button type="button" class="add-product-btn" data-action="add-product" data-product-id="${esc(product.id)}">Tambah</button>
        </div>
      </div>
    </article>`;
  }).join('') : '<p>Menu tidak ditemukan.</p>';
}
function addToCart(product) { const item = state.cart.find(entry => String(entry.id) === String(product.id)); if (item) item.qty += 1; else state.cart.push({ id: product.id, name: productName(product), price: productPrice(product), qty: 1, toppings: [] }); renderCart(); }
function openToppingModal(menuId) { const menu = state.cart.find(item => String(item.id) === String(menuId)); if (!menu) return; const available = state.stock.filter(item => toppingCategory(item) && Number(item.stok || 0) > 0); document.getElementById('toppingList').innerHTML = available.length ? available.map(item => `<label class="topping-option"><span><strong>${esc(productName(item))}</strong><small>${rupiah(productPrice(item))} · stok ${Number(item.stok)}</small></span><input type="number" min="0" max="${Number(item.stok)}" value="0" data-topping-id="${esc(item.id)}"></label>`).join('') : '<p>Topping sedang tidak tersedia.</p>'; document.getElementById('toppingModal').dataset.menuId = menuId; document.getElementById('toppingModal').hidden = false; }
function saveToppings() { const modal = document.getElementById('toppingModal'); const menu = state.cart.find(item => String(item.id) === String(modal.dataset.menuId)); if (!menu) return; const toppings = [...modal.querySelectorAll('[data-topping-id]')].map(input => { const qty = Number(input.value || 0); const stock = state.stock.find(item => String(item.id) === String(input.dataset.toppingId)); return qty > 0 && stock ? { id: stock.id, name: productName(stock), price: productPrice(stock), qty } : null; }).filter(Boolean); if (toppings.some(item => item.qty > Number(state.stock.find(stock => String(stock.id) === String(item.id)).stok || 0))) return alert('Takaran topping melebihi stok.'); menu.toppings = toppings; modal.hidden = true; renderCart(); }
function closeToppingModal() { document.getElementById('toppingModal').hidden = true; }
function getTotals() { const subtotal = state.cart.reduce((sum, item) => sum + item.price * item.qty + (item.toppings || []).reduce((total, topping) => total + topping.price * topping.qty * item.qty, 0), 0); const tax = Math.round(subtotal * 0.1); const adminFee = subtotal ? 1000 : 0; return { subtotal, tax, adminFee, grandTotal: subtotal + tax + adminFee }; }
function updateCashChange() { const { grandTotal } = getTotals(); const received = Number(document.getElementById('cashReceived')?.value || 0); const difference = received - grandTotal; document.getElementById('changeAmount').textContent = `Kembalian: ${rupiah(Math.max(0, difference))}`; document.getElementById('cashWarning').textContent = received > 0 && difference < 0 ? `Uang kurang ${rupiah(Math.abs(difference))}` : ''; return { received, change: difference }; }
function renderCart() { const container = document.getElementById('cartItems'); container.innerHTML = state.cart.length ? state.cart.map(item => `<div class="cart-item"><div class="cart-line"><strong>${esc(item.name)}</strong><button class="delete-btn" data-action="delete" data-id="${esc(item.id)}" title="Hapus"><i class="fa-solid fa-trash"></i></button></div><div class="cart-line"><small>${rupiah(item.price)} × ${item.qty}</small><strong>${rupiah(item.price * item.qty)}</strong></div>${(item.toppings || []).map(topping => `<div class="cart-line"><small>+ ${esc(topping.name)} × ${topping.qty}</small><small>${rupiah(topping.price * topping.qty * item.qty)}</small></div>`).join('')}<button class="category-btn" data-action="topping" data-id="${esc(item.id)}">+ Tambah Topping</button><div class="qty"><button data-action="decrease" data-id="${esc(item.id)}">−</button><span>${item.qty}</span><button data-action="increase" data-id="${esc(item.id)}">+</button></div></div>`).join('') : '<p>Keranjang masih kosong.</p>'; const totals = getTotals(); document.getElementById('subtotal').textContent = rupiah(totals.subtotal); document.getElementById('tax').textContent = rupiah(totals.tax); document.getElementById('adminFee').textContent = rupiah(totals.adminFee); document.getElementById('grandTotal').textContent = rupiah(totals.grandTotal); updateCashChange(); }
function transactionId(records) { const max = records.reduce((highest, item) => Math.max(highest, Number(String(item.id || '').match(/TRX-(\d+)$/)?.[1] || 0)), 0); return `TRX-${String(max + 1).padStart(3, '0')}`; }
function resepMenu(product) {
  const varian = product?.varian_data || {};
  return varian.dine_in?.resep || varian.takeaway?.resep || varian.resep || [];
}

async function selesaiTransaksi() {
  // Muat ulang stok terbaru sebelum pembayaran agar salinan lama tidak memblokir transaksi.
  await loadStock();
  const requirements = [];
  state.cart.forEach(item => {
    const product = state.products.find(entry => String(entry.id) === String(item.id));
    resepMenu(product).forEach(bahan => requirements.push({ id: bahan.id, qty: Number(bahan.jumlah || 0) * item.qty }));
    (item.toppings || []).forEach(topping => requirements.push({ id: topping.id, qty: topping.qty * item.qty }));
  });
  const totals = requirements.reduce((map, requirement) => {
    map[requirement.id] = (map[requirement.id] || 0) + requirement.qty;
    return map;
  }, {});
  const kekurangan = Object.entries(totals).find(([id, qty]) => {
    const stock = state.stock.find(item => String(item.id) === String(id));
    if (!stock) return true;
    // Gunakan jumlah terbesar ketika stok fisik dan stok sistem tidak sinkron.
    const stokTersedia = Math.max(Number(stock.stok_fisik || 0), Number(stock.stok || 0));
    return stokTersedia < qty;
  });
  if (kekurangan) {
    const stock = state.stock.find(item => String(item.id) === String(kekurangan[0]));
    alert(`Stok ${stock?.nama || 'bahan'} tidak mencukupi. Transaksi dibatalkan.`);
    return false;
  }
  Object.entries(totals).forEach(([id, qty]) => {
    const stock = state.stock.find(item => String(item.id) === String(id));
    const stokAwal = Math.max(Number(stock.stok_fisik || 0), Number(stock.stok || 0));
    const sisa = stokAwal - qty;
    stock.stok = sisa;
    stock.stok_fisik = sisa;
    stock.stok_sistem = sisa;
  });
  saveStock();
  return true;
}
async function saveTransaction() { const customer = document.getElementById('customerName').value.trim(); if (!state.cart.length || !customer || !state.method) return alert('Keranjang, nama pelanggan, dan metode pembayaran wajib diisi.'); const totals = getTotals(); const cash = updateCashChange(); if (state.method === 'Tunai' && cash.received < totals.grandTotal) return alert('Uang tunai pelanggan belum mencukupi.'); const existing = await window.electronAPI.getDetailTransactions(); if (!existing?.success) return alert(existing?.message || 'Data transaksi gagal dibaca.'); const now = new Date(); const session = JSON.parse(sessionStorage.getItem('currentUser') || '{}'); const transaction = { id: transactionId(existing.data), tanggal: now.toISOString().slice(0, 10), waktu: now.toTimeString().slice(0, 5), kasir: session.username || session.user || 'Kasir', pelanggan: customer, tambahan: document.getElementById('orderNote').value.trim(), metode: state.method, status: 'Selesai', items: state.cart.map(item => ({ nama: item.name, harga: item.price, jumlah: item.qty })), subtotal: totals.subtotal, pajak: totals.tax, biayaAdmin: totals.adminFee, total: totals.grandTotal, uang_tunai_pelanggan: state.method === 'Tunai' ? cash.received : null, uang_kembalian: state.method === 'Tunai' ? cash.change : null }; if (!await selesaiTransaksi()) return; const result = await window.electronAPI.saveTransaksi(transaction); if (!result?.success) return alert(result?.message || 'Transaksi gagal disimpan.'); alert('Transaksi berhasil disimpan.'); state.cart = []; state.method = ''; document.getElementById('customerName').value = ''; document.getElementById('orderNote').value = ''; document.getElementById('cashReceived').value = ''; document.getElementById('cashForm').classList.remove('visible'); document.querySelectorAll('.pay-btn').forEach(button => button.classList.remove('active')); renderCart(); }

document.addEventListener('click', event => {
  const category = event.target.closest('[data-category]');
  if (category) { state.category = category.dataset.category; renderCategories([...new Set(state.products.map(product => product.kategori).filter(Boolean))].map(name => ({ name }))); renderProducts(); return; }
  const productAction = event.target.closest('[data-action="add-product"], [data-action="add-topping"]');
  if (productAction) {
    const product = state.products.find(item => String(item.id) === productAction.dataset.productId);
    if (!product) return;
    addToCart(product);
    if (productAction.dataset.action === 'add-topping') openToppingModal(product.id);
    return;
  }
  const productCard = event.target.closest('[data-product-id]');
  if (productCard) {
    const product = state.products.find(item => String(item.id) === productCard.dataset.productId);
    if (product) addToCart(product);
    return;
  }
  const cartAction = event.target.closest('[data-action]');
  if (cartAction) { if (cartAction.dataset.action === 'topping') { openToppingModal(cartAction.dataset.id); return; } const item = state.cart.find(entry => String(entry.id) === cartAction.dataset.id); if (!item) return; if (cartAction.dataset.action === 'increase') { const stock = state.stock.find(entry => String(entry.id) === String(item.id)); if (Number(stock?.stok || 0) <= item.qty) return alert('Stok menu tidak mencukupi.'); item.qty += 1; } if (cartAction.dataset.action === 'decrease') item.qty -= 1; if (cartAction.dataset.action === 'delete' || item.qty < 1) state.cart = state.cart.filter(entry => String(entry.id) !== cartAction.dataset.id); renderCart(); }
});
document.addEventListener('DOMContentLoaded', async () => {
  if (!document.getElementById('productGrid')) return;
  document.getElementById('dateText').textContent = new Intl.DateTimeFormat('id-ID', { day: '2-digit', month: '2-digit', year: 'numeric' }).format(new Date()).replace(/\//g, '-');
  document.getElementById('searchInput').addEventListener('input', renderProducts);
  document.getElementById('paymentMethods').addEventListener('click', event => { const button = event.target.closest('[data-method]'); if (!button) return; state.method = button.dataset.method; const isCash = state.method === 'Tunai'; document.getElementById('cashForm').classList.toggle('visible', isCash); if (!isCash) { document.getElementById('cashReceived').value = ''; document.getElementById('cashWarning').textContent = ''; } document.querySelectorAll('.pay-btn').forEach(item => item.classList.toggle('active', item === button)); updateCashChange(); });
  document.getElementById('cashReceived').addEventListener('input', updateCashChange);
  document.getElementById('payButton').addEventListener('click', saveTransaction);
  document.getElementById('saveTopping').addEventListener('click', saveToppings);
  document.querySelectorAll('[data-close-topping]').forEach(button => button.addEventListener('click', closeToppingModal));
  try { await loadStock(); const [products, categories] = await Promise.all([window.electronAPI.getAllMenu(), window.electronAPI.getCategories()]); state.products = Array.isArray(products?.data) ? products.data : Array.isArray(products) ? products : []; const categoryData = Array.isArray(categories?.data) ? categories.data : Array.isArray(categories) ? categories : []; renderCategories(categoryData); renderProducts(); renderCart(); } catch (error) { document.getElementById('productGrid').textContent = 'Data menu gagal dimuat.'; }
});
/* Riwayat transaksi menggunakan halaman riwayat-transaksi.html. */
/* legacy history code below is intentionally not executed on halaman kasir. */
/*
const dateOnly = value => String(value || '').slice(0, 10);
const totalItems = tx => tx.porsi ?? (tx.items || []).reduce((sum, item) => sum + Number(item.quantity || item.jumlah || 0), 0);
let transactions = [], filteredTransactions = [], currentPage = 1;
const pageSize = 7;
async function loadTransactions() { try { const result = await window.electronAPI.getDetailTransactions(); if (!result.success) throw new Error(result.message); transactions = result.data; applyFilters(); } catch (error) { document.getElementById('errorMessage').textContent = error.message || 'Data transaksi gagal dibaca.'; } }
function applyFilters() { const query = document.getElementById('searchInput').value.trim().toLowerCase(); const start = document.getElementById('startDate').value; const end = document.getElementById('endDate').value; filteredTransactions = transactions.filter(tx => { const date = dateOnly(tx.tanggal || tx.date); const searchable = `${tx.id || tx.kode || ''} ${tx.kasir || ''}`.toLowerCase(); return (!query || searchable.includes(query)) && (!start || date >= start) && (!end || date <= end); }); currentPage = 1; render(); }
function renderSummary() { const today = new Date().toISOString().slice(0,10); const totals = {tunai:0,qris:0,transfer:0}; filteredTransactions.forEach(tx => { const method = String(tx.metode || tx.method || '').toLowerCase(); const amount = Number(tx.total || tx.totalPembayaran || 0); if (method.includes('tunai') || method.includes('cash')) totals.tunai += amount; else if (method.includes('qris')) totals.qris += amount; else if (method.includes('transfer')) totals.transfer += amount; }); document.getElementById('cashTotal').textContent=rupiah(totals.tunai); document.getElementById('qrisTotal').textContent=rupiah(totals.qris); document.getElementById('transferTotal').textContent=rupiah(totals.transfer); document.getElementById('todayTotal').textContent=rupiah(transactions.filter(tx=>dateOnly(tx.tanggal||tx.date)===today).reduce((s,tx)=>s+Number(tx.total||tx.totalPembayaran||0),0)); }
function render() { renderSummary(); const start=(currentPage-1)*pageSize, rows=filteredTransactions.slice(start,start+pageSize); document.getElementById('transactionBody').innerHTML=rows.length?rows.map(tx=>`<tr><td>${tx.id||tx.kode||'-'}</td><td>${tx.tanggal||tx.date||'-'}</td><td>${tx.kasir||'-'}</td><td>${tx.metode||'-'}</td><td>${totalItems(tx)}</td><td>${rupiah(tx.total||tx.totalPembayaran)}</td><td><span class="status">${tx.status||'Selesai'}</span></td><td><button class="detail-btn" data-id="${encodeURIComponent(tx.id||tx.kode)}">Detail</button></td></tr>`).join(''):'<tr><td colspan="8">Belum ada data transaksi.</td></tr>'; document.getElementById('pageStatus').textContent=transactions.length?`Menampilkan ${start+1}-${Math.min(start+pageSize,transactions.length)} dari ${transactions.length} data`:'Tidak ada data'; const pages=Math.max(1,Math.ceil(transactions.length/pageSize)); document.getElementById('pagination').innerHTML=Array.from({length:pages},(_,i)=>`<button class="${i+1===currentPage?'active':''}" data-page="${i+1}">${i+1}</button>`).join(''); }
document.addEventListener('click',event=>{ const detail=event.target.closest('.detail-btn'); if(detail){ window.location.href=`detail-transaksi.html?id=${detail.dataset.id}`; } const page=event.target.closest('[data-page]'); if(page){currentPage=Number(page.dataset.page);render();} });
async function logCompletedTransaction(code) { const session = JSON.parse(sessionStorage.getItem('currentUser') || '{}'); if (window.electronAPI?.logActivity) await window.electronAPI.logActivity(session.user || 'Sistem', session.role || 'kasir', `Menyelesaikan transaksi ${code}`); }

async function exportReport(format) { const start = document.getElementById('startDate').value || 'Semua'; const end = document.getElementById('endDate').value || 'tanggal'; const result = await window.electronAPI.exportTransactions({ format, period: `${start} - ${end}`, records: filteredTransactions.map(tx => ({ ...tx, porsi: totalItems(tx) })) }); if (result?.success) alert(`Laporan berhasil disimpan di ${result.filePath}`); else if (!result?.canceled) alert(result?.message || 'Ekspor gagal.'); }
document.addEventListener('click', event => { const detail = event.target.closest('.detail-btn'); if (detail) window.location.href = `detail-transaksi.html?id=${detail.dataset.id}`; const page = event.target.closest('[data-page]'); if (page) { currentPage = Number(page.dataset.page); render(); } });
document.addEventListener('DOMContentLoaded', () => { ['searchInput', 'startDate', 'endDate'].forEach(id => document.getElementById(id)?.addEventListener('input', applyFilters)); document.getElementById('exportPdf')?.addEventListener('click', () => exportReport('pdf')); document.getElementById('exportExcel')?.addEventListener('click', () => exportReport('xlsx')); if (document.getElementById('transactionBody')) loadTransactions(); });
*/