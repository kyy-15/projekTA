const stockNotificationTimestamps = new Map();
let activeNotificationFilter = 'semua';
let activeNotifications = [];

async function loadStockData() {
  if (window.electronAPI?.getBarang) {
    const items = await window.electronAPI.getBarang();
    if (!Array.isArray(items)) throw new Error('Format data barang tidak valid.');
    return items;
  }

  const response = await fetch('../data/barang.json');
  if (!response.ok) throw new Error(`Data stok gagal dimuat (HTTP ${response.status}).`);
  const items = await response.json();
  if (!Array.isArray(items)) throw new Error('Format data barang tidak valid.');
  return items;
}

async function checkStockStatus() {
  const items = await loadStockData();
  const checkedAt = new Date();

  return items.reduce((notifications, item) => {
    const stock = Number(item.stok ?? item.stok_fisik ?? item.stok_sistem ?? 0);
    const minimumStock = Number(item.minimal_stok ?? 0);
    if (!Number.isFinite(stock) || !Number.isFinite(minimumStock)) return notifications;

    let type;
    let message;
    if (stock === 0) {
      type = 'Stok Habis';
      message = `Stok ${item.nama} habis`;
    } else if (stock > 0 && stock <= minimumStock) {
      const initialStock = Number(item.stok_sistem ?? item.stok_fisik ?? item.stok ?? stock);
      type = 'Stok Menipis';
      message = `Stok ${item.nama}: ${stock} / ${initialStock} (tersisa). Segera lakukan pembelian untuk menghindari kehabisan stok.`;
    } else {
      return notifications;
    }

    const key = `${item.id}:${type}`;
    const date = stockNotificationTimestamps.get(key) || checkedAt;
    stockNotificationTimestamps.set(key, date);
    notifications.push({
      id: item.id,
      category: 'Stok',
      type,
      message,
      date
    });
    return notifications;
  }, []);
}

function renderNotifications(notifications, typeFilter = activeNotificationFilter) {
  const list = document.getElementById('notificationsList');
  const emptyState = document.getElementById('noNotifications');
  if (!list || !emptyState) return;

  const visibleNotifications = notifications.filter(notification =>
    typeFilter === 'semua' || notification.type === typeFilter
  );
  list.replaceChildren();

  visibleNotifications.forEach(notification => {
    const card = document.createElement('article');
    card.className = 'notification-card';
    card.dataset.category = notification.category.toLowerCase();
    card.dataset.type = notification.type;

    const head = document.createElement('div');
    head.className = 'notification-head';
    const title = document.createElement('h2');
    title.className = 'notification-title';
    title.textContent = notification.type;
    const date = document.createElement('time');
    date.className = 'notification-date';
    date.dateTime = notification.date.toISOString();
    date.textContent = new Intl.DateTimeFormat('id-ID', {
      dateStyle: 'medium',
      timeStyle: 'short'
    }).format(notification.date);
    head.append(title, date);

    const body = document.createElement('p');
    body.className = 'notification-body';
    body.textContent = notification.message;
    card.append(head, body);
    list.append(card);
  });

  emptyState.style.display = visibleNotifications.length ? 'none' : 'block';
  emptyState.textContent = 'Tidak ada notifikasi dalam kategori ini.';
}

async function refreshStockNotifications() {
  try {
    const notifications = await checkStockStatus();
    activeNotifications = notifications;
    const currentKeys = new Set(notifications.map(notification => `${notification.id}:${notification.type}`));
    for (const key of stockNotificationTimestamps.keys()) {
      if (!currentKeys.has(key)) stockNotificationTimestamps.delete(key);
    }
    renderNotifications(notifications);
  } catch (error) {
    console.error('Gagal memeriksa notifikasi stok:', error);
    const emptyState = document.getElementById('noNotifications');
    if (emptyState) {
      emptyState.textContent = 'Data stok gagal dimuat. Silakan coba lagi.';
      emptyState.style.display = 'block';
    }
  }
}

function filterCategory(type, element) {
  activeNotificationFilter = type;
  document.querySelectorAll('.filter-tab').forEach(tab => tab.classList.remove('active'));
  if (element) element.classList.add('active');
  renderNotifications(activeNotifications);
}

function toggleSidebar() {
  const sidebar = document.getElementById('sidebar');
  const backdrop = document.getElementById('sidebar-backdrop');
  if (sidebar && backdrop) {
    sidebar.classList.toggle('-translate-x-full');
    backdrop.classList.toggle('hidden');
  }
}

function handleLogout() {
  alert('Anda telah keluar dari sistem.');
}

document.addEventListener('DOMContentLoaded', () => {
  document.querySelectorAll('.filter-tab').forEach(button => {
    button.addEventListener('click', () => filterCategory(button.dataset.filter, button));
  });
  refreshStockNotifications();
  window.setInterval(refreshStockNotifications, 15000);
  window.addEventListener('focus', refreshStockNotifications);
});