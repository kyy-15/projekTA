document.addEventListener('DOMContentLoaded', loadSidebar);

let notificationBadgeRefreshInProgress = false;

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
        await updateNotificationBadge();
        startNotificationBadgeSync();
    } catch (error) {
        console.error(`Gagal memuat ${sidebarFile}:`, error);
        container.innerHTML = '<p class="sidebar-error">Sidebar gagal dimuat.</p>';
    }
}

async function updateNotificationBadge() {
    const badge = document.querySelector('#sidebar-container .notification-badge');
    if (!badge || notificationBadgeRefreshInProgress) return;

    notificationBadgeRefreshInProgress = true;
    try {
        let items;
        if (window.electronAPI?.getBarang) {
            items = await window.electronAPI.getBarang();
        } else {
            const response = await fetch('../data/barang.json');
            if (!response.ok) throw new Error(`HTTP ${response.status}`);
            items = await response.json();
        }
        if (!Array.isArray(items)) throw new Error('Format data barang tidak valid.');

        const criticalStockCount = items.filter(item => {
            const stock = Number(item.stok ?? item.stok_fisik ?? item.stok_sistem ?? 0);
            const minimumStock = Number(item.minimal_stok ?? 0);
            return Number.isFinite(stock) && Number.isFinite(minimumStock) &&
                (stock === 0 || (stock > 0 && stock <= minimumStock));
        }).length;
        badge.textContent = String(criticalStockCount);
    } catch (error) {
        console.error('Gagal memperbarui badge notifikasi stok:', error);
    } finally {
        notificationBadgeRefreshInProgress = false;
    }
}

function startNotificationBadgeSync() {
    if (window.notificationBadgeSyncStarted) return;
    window.notificationBadgeSyncStarted = true;
    window.setInterval(updateNotificationBadge, 15000);
    window.addEventListener('focus', updateNotificationBadge);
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