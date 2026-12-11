// Komponen topbar global untuk menampilkan identitas akun yang sedang masuk.
class AppTopbar extends HTMLElement {
  connectedCallback() {
    this.innerHTML = `
      <header class="content-header">
        <div class="header-left">
          <span class="sub-brand">Es Pisang Ijo Oma</span>
        </div>
        <div class="header-right">
          <div class="user-profile">
            <div class="user-info">
              <span class="user-name" id="topbar-nama" data-topbar-name>Memuat...</span>
                            <span class="user-role" id="topbar-peran" data-topbar-role>---</span>
                            <span id="liveDate" class="header-date" aria-hidden="true"></span>
            </div>
            <div class="user-avatar" id="topbar-avatar"></div>
          </div>
        </div>
      </header>`;
    this.muatAkunAktif();
  }

  async muatAkunAktif() {
    try {
      const akun = await window.apiAuth?.ambilAkunAktif();
      const nama = akun?.username || 'Pengguna';
      const peran = akun?.role || 'pengguna';
      this.querySelector('#topbar-nama').textContent = nama;
            this.querySelector('#topbar-nama').id = 'headerUser';
      this.querySelector('#topbar-peran').textContent = peran;
      this.querySelector('#topbar-avatar').innerHTML = peran.toLowerCase() === 'owner'
        ? '<i class="fa-solid fa-user-tie" aria-hidden="true"></i>'
        : '<i class="fa-solid fa-user" aria-hidden="true"></i>';
    } catch (error) {
      console.error('Gagal memuat akun aktif:', error);
    }
  }
}

// Pendaftaran elemen dilakukan sekali sebelum HTML menggunakannya.
if (!customElements.get('app-topbar')) customElements.define('app-topbar', AppTopbar);
