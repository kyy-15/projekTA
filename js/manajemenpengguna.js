// Filter Pencarian Tabel Live
    function filterTable() {
      const input = document.getElementById("searchInput");
      const filter = input.value.toLowerCase();
      const tbody = document.querySelector("#employeeTable tbody");
      const rows = tbody.getElementsByTagName("tr");

      for (let i = 0; i < rows.length; i++) {
        const nameCell = rows[i].getElementsByTagName("td")[0];
        const roleCell = rows[i].getElementsByTagName("td")[1];
        if (nameCell || roleCell) {
          const nameText = nameCell.textContent || nameCell.innerText;
          const roleText = roleCell.textContent || roleCell.innerText;
          if (nameText.toLowerCase().indexOf(filter) > -1 || roleText.toLowerCase().indexOf(filter) > -1) {
            rows[i].style.display = "";
          } else {
            rows[i].style.display = "none";
          }
        }
      }
    }

    // Modal Permission
    function openPermissionModal() {
      document.getElementById("permissionModal").classList.add("active");
    }

    function closePermissionModal() {
      document.getElementById("permissionModal").classList.remove("active");
    }

    function savePermission() {
      alert("Permission berhasil diperbarui!");
      closePermissionModal();
    }

    // Action Row Functions
    let currentRow = null;

function editRow(btn) {
  currentRow = btn.closest("tr");
  const name = currentRow.cells[0].innerText.trim();
  const status = currentRow.querySelector(".status-container span:last-child").innerText.trim();

  document.getElementById("statusEmployeeName").value = name;
  document.getElementById("statusSelect").value = status;
  document.getElementById("statusModal").classList.add("active");
}

function closeStatusModal() {
  document.getElementById("statusModal").classList.remove("active");
  currentRow = null;
}

function saveStatus() {
  if (!currentRow) return;
  const newStatus = document.getElementById("statusSelect").value;

  currentRow.querySelector(".status-container span:last-child").innerText = newStatus;
  currentRow.querySelector(".status-dot")
    .classList.toggle("inactive", newStatus === "Tidak Aktif");

  closeStatusModal();
}

// Tutup popup saat klik area gelap di luar kartu
document.getElementById("statusModal").addEventListener("click", function (e) {
  if (e.target === this) closeStatusModal();
});