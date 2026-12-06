document.addEventListener('DOMContentLoaded', loadSidebar);

async function loadSidebar() {
    const container = document.getElementById('sidebar-container');
    if (!container) return;

    const currentFile = window.location.pathname.split(/[\\/]/).pop().toLowerCase();
    let session = {};
    try {
        session = JSON.parse(sessionStorage.getItem('currentUser') || '{}');
    } catch {
        session = {};
    }

    // Satu halaman dapat dipakai oleh owner maupun kasir.
    // Role login menjadi sumber utama, sedangkan data-role/nama file hanya fallback.
    const role = session.role || document.body.dataset.role;
    const isKasir = role === 'kasir' || (!role && currentFile.includes('kasir'));
    const sidebarFile = isKasir ? 'sidebar-kasir.html' : 'sidebar.html';

    try {
        const response = await fetch(sidebarFile);
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        container.innerHTML = await response.text();
        tandaiMenuAktif();
        pasangHandlerLogout();
    } catch (error) {
        console.error(`Gagal memuat ${sidebarFile}:`, error);
        container.innerHTML = '<p class="sidebar-error">Sidebar gagal dimuat.</p>';
    }
}

function tandaiMenuAktif() {
    const currentFile = window.location.pathname.split(/[\\/]/).pop().toLowerCase();
    document.querySelectorAll('#sidebar-container a.menu-item').forEach(link => {
        link.classList.remove('active');
        const linkFile = (link.getAttribute('href') || '').split(/[\\/]/).pop().toLowerCase();
        if (linkFile && linkFile === currentFile) link.classList.add('active');
    });
}

function pasangHandlerLogout() {
    const logout = document.querySelector('#sidebar-container #btnLogout');
    const modal = document.querySelector('#sidebar-container #logoutConfirmModal');
    const cancelButton = document.querySelector('#sidebar-container #cancelLogout');
    const confirmButton = document.querySelector('#sidebar-container #confirmLogout');
    if (!logout || !modal || !cancelButton || !confirmButton) return;

    const tutupModal = () => {
        modal.hidden = true;
        document.body.style.overflow = '';
    };

    logout.addEventListener('click', event => {
        event.preventDefault();
        modal.hidden = false;
        document.body.style.overflow = 'hidden';
        cancelButton.focus();
    });

    cancelButton.addEventListener('click', tutupModal);
    modal.addEventListener('click', event => {
        if (event.target === modal) tutupModal();
    });

    confirmButton.addEventListener('click', async () => {
        confirmButton.disabled = true;
        let session = {};
        try {
            session = JSON.parse(sessionStorage.getItem('currentUser') || '{}');
        } catch {
            session = {};
        }

        const nama = session.user || session.username || sessionStorage.getItem('namaUser') || 'Pengguna';
        const peran = session.role || sessionStorage.getItem('roleUser') || 'sistem';
        const aktivitas = `Logout: ${nama} (${peran}) telah keluar dari sistem.`;

        try {
            if (window.electronAPI?.logActivity) {
                await window.electronAPI.logActivity(nama, peran, aktivitas);
            }
        } catch (error) {
            console.error('Gagal mencatat aktivitas logout:', error);
        } finally {
            sessionStorage.removeItem('currentUser');
            sessionStorage.removeItem('namaUser');
            sessionStorage.removeItem('roleUser');
            localStorage.removeItem('currentUser');
            window.location.href = '../index.html';
        }
    });
}

window.pasangHandlerLogout = pasangHandlerLogout;

window.loadSidebar = loadSidebar;