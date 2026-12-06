let daftarPengguna = [];
let penggunaDiedit = null;

const labelPeran = { kasir: 'Kasir', 'pembuat pesanan': 'Pembuat pesanan', bersih: 'Bersih', 'pengelola stok': 'Pengelola stok' };
const escapeHtml = (teks) => String(teks).replace(/[&<>"']/g, karakter => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' }[karakter]));

async function muatPengguna() {
  const hasil = await window.electronAPI.bacaPengguna();
  if (!hasil.success) throw new Error(hasil.message);
  daftarPengguna = hasil.data;
  tampilkanPengguna();
}

function tampilkanPengguna() {
  const tbody = document.getElementById('employeeTableBody');
  const pencarian = (document.getElementById('searchInput').value || '').toLowerCase();
  const penggunaTampil = daftarPengguna.filter(p => `${p.username} ${p.role}`.toLowerCase().includes(pencarian));
  tbody.innerHTML = penggunaTampil.map((p) => {
    const role = String(p.role || '').toLowerCase();
    const terakhirLogin = role === 'kasir' && p.terakhir_login ? escapeHtml(p.terakhir_login) : '-';
    const indeksAsli = daftarPengguna.indexOf(p);
    return `<tr><td class="number-cell">${penggunaTampil.indexOf(p) + 1}</td><td>${escapeHtml(p.username)}</td><td><span class="role-badge">${labelPeran[role] || escapeHtml(p.role || '-')}</span></td><td class="last-login-cell">${terakhirLogin}</td><td><div class="status-container"><span class="status-dot"></span><span>Aktif</span></div></td><td><div class="action-group"><button class="btn-action-icon btn-edit" title="Edit" onclick="bukaEditPengguna(${indeksAsli})">✎</button></div></td></tr>`;
  }).join('');
}

function filterTable() { tampilkanPengguna(); }
function bukaTambahPengguna() { bukaModalPengguna(null); }
function bukaEditPengguna(indeks) { bukaModalPengguna(daftarPengguna[indeks]); }
function bukaModalPengguna(pengguna) {
  penggunaDiedit = pengguna;
  document.getElementById('userModalTitle').textContent = pengguna ? 'Edit Karyawan' : 'Tambah Karyawan';
  document.getElementById('userName').value = pengguna ? pengguna.username : '';
  document.getElementById('userRole').value = pengguna ? pengguna.role : 'kasir';
  document.getElementById('userPassword').value = '';
  document.getElementById('userMessage').textContent = '';
  perbaruiTampilanKataSandi();
  document.getElementById('editUserModal').classList.add('active');
}
function tutupModalPengguna() { document.getElementById('editUserModal').classList.remove('active'); penggunaDiedit = null; }
function perbaruiTampilanKataSandi() { document.getElementById('passwordGroup').style.display = document.getElementById('userRole').value === 'kasir' ? '' : 'none'; }

async function simpanPengguna(event) {
  event.preventDefault();
  const data = { username: document.getElementById('userName').value, role: document.getElementById('userRole').value, password: document.getElementById('userPassword').value };
  const hasil = penggunaDiedit ? await window.electronAPI.ubahPengguna({ ...data, lamaUsername: penggunaDiedit.username }) : await window.electronAPI.tambahPengguna(data);
  if (!hasil.success) { document.getElementById('userMessage').textContent = hasil.message; return; }
  tutupModalPengguna(); await muatPengguna();
}

document.addEventListener('DOMContentLoaded', async () => {
  document.getElementById('userForm').addEventListener('submit', simpanPengguna);
  document.getElementById('userRole').addEventListener('change', perbaruiTampilanKataSandi);
  document.getElementById('addUserButton').addEventListener('click', bukaTambahPengguna);
  document.getElementById('searchInput').addEventListener('input', filterTable);
  document.getElementById('editUserModal').addEventListener('click', e => { if (e.target.id === 'editUserModal') tutupModalPengguna(); });
  try { await muatPengguna();   } catch (error) { document.getElementById('employeeTableBody').innerHTML = `<tr><td colspan="6">${escapeHtml(error.message)}</td></tr>`; }
});
