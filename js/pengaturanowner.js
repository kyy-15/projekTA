const STORAGE_KEY = "pengaturanOutlet";
const LOGO_KEY = "logoOutlet";

// Ambil elemen dengan aman (tidak error kalau id tidak ada)
const $ = id => document.getElementById(id);


// ============================
// PINDAH TAB
// ============================
function showTab(id, button) {

    document.querySelectorAll(".tab").forEach(tab => {
        tab.classList.remove("active");
    });

    button.classList.add("active");

    const profile = $("profilOutlet");
    const tax = $("biayaPajak");
    const backup = $("backupData");
    const rightContent = document.querySelector(".right-content");

    profile.classList.add("hidden");
    tax.classList.add("hidden");
    backup.classList.add("hidden");

    if (id === "profilOutlet") {
        profile.classList.remove("hidden");
        rightContent.classList.add("hidden");
    }

    else if (id === "biayaPajak") {
        tax.classList.remove("hidden");
        rightContent.classList.remove("hidden");
    }

    else if (id === "backupData") {
        backup.classList.remove("hidden");
        rightContent.classList.remove("hidden");
    }
}


// ============================
// AMBIL DATA FORM
// ============================
function getOutletData() {

    return {
        namaOutlet: $("namaOutlet").value,
        alamat: $("alamatOutlet").value,
        nomor: $("nomorOutlet").value,
        pajak: $("pajak").value,
        biayaTambahan: $("biayaTambahan").value,
        logo: localStorage.getItem(LOGO_KEY) || ""
    };
}


// ============================
// SIMPAN PENGATURAN
// ============================
function saveSettings() {

    const data = getOutletData();

    const pajak = Number(data.pajak);
    const biaya = Number(data.biayaTambahan);

    if (!data.namaOutlet.trim() ||
        !data.alamat.trim() ||
        !data.nomor.trim()) {

        alert("Mohon lengkapi data outlet!");
        return;
    }

    if (
        data.pajak === "" ||
        data.biayaTambahan === "" ||
        !Number.isFinite(pajak) ||
        !Number.isFinite(biaya) ||
        pajak < 0 || pajak > 100 ||
        biaya < 0 || biaya > 100
    ) {
        alert("Pajak dan biaya harus diisi antara 0 sampai 100!");
        return;
    }

    try {
        localStorage.setItem(
            STORAGE_KEY,
            JSON.stringify(data)
        );
    } catch (error) {
        console.error("Gagal menyimpan:", error);
        alert("Gagal menyimpan pengaturan!");
        return;
    }

    alert("Pengaturan berhasil disimpan!");
}


// ============================
// UPLOAD LOGO
// ============================
function aktifkanUploadLogo() {

    const input = $("logoInput");

    if (!input) return;

    input.addEventListener("change", function() {

        const file = this.files[0];

        if (!file) return;

        if (!file.type.startsWith("image/")) {
            alert("Pilih file gambar!");
            this.value = "";
            return;
        }

        if (file.size > 2 * 1024 * 1024) {
            alert("Ukuran logo maksimal 2 MB!");
            this.value = "";
            return;
        }

        const reader = new FileReader();

        reader.onload = function(e) {

            const imageData = e.target.result;

            $("previewImage").src = imageData;
            $("previewImage").style.display = "block";

            localStorage.setItem(LOGO_KEY, imageData);

            alert("Logo berhasil diperbarui!");
        };

        reader.readAsDataURL(file);
    });
}


// ============================
// BACKUP DATA (unduh file .json)
// Isi backup:
//  - pengaturan outlet (nama, alamat, nomor, pajak, biaya, logo)
//  - semuaData: seluruh data lain di aplikasi (transaksi, menu, dll)
// Nama fungsi diganti dari backupData() karena sama dengan
// id section "backupData" di HTML, yang bisa saling bentrok.
// ============================
function stempelWaktu() {

    const d = new Date();
    const p = n => String(n).padStart(2, "0");

    return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate()) +
           "_" + p(d.getHours()) + "-" + p(d.getMinutes());
}

// Semua data tersimpan di aplikasi, kecuali pengaturan outlet & logo
// (dua itu sudah ada di bagian utama file backup)
function ambilSemuaDataLokal() {

    const hasil = {};

    for (let i = 0; i < localStorage.length; i++) {

        const kunci = localStorage.key(i);

        if (kunci === STORAGE_KEY || kunci === LOGO_KEY) continue;

        hasil[kunci] = localStorage.getItem(kunci);
    }

    return hasil;
}

// Isi backup diubah jadi teks acak (Base64) supaya tidak terlihat seperti kode
function kodekanBackup(obj) {

    const bytes = new TextEncoder().encode(JSON.stringify(obj));
    let biner = "";
    const ukuran = 0x8000;

    for (let i = 0; i < bytes.length; i += ukuran) {
        biner += String.fromCharCode.apply(null, bytes.subarray(i, i + ukuran));
    }

    return btoa(biner).match(/.{1,76}/g).join("\n");
}

// Membaca file backup baru (.backup) maupun file lama (.json)
function bacaIsiBackup(teks) {

    const tanda = "#DATA#";
    const posisi = teks.indexOf(tanda);

    // Format lama: JSON polos
    if (posisi === -1) return JSON.parse(teks);

    const base64 = teks.slice(posisi + tanda.length).replace(/\s+/g, "");
    const biner = atob(base64);
    const bytes = new Uint8Array(biner.length);

    for (let i = 0; i < biner.length; i++) bytes[i] = biner.charCodeAt(i);

    return JSON.parse(new TextDecoder().decode(bytes));
}

function lakukanBackup(prefix = "backup_es_pisang_ijo_oma", tampilPesan = true) {

    const data = getOutletData();

    data.app = "es-pisang-ijo-oma";
    data.versi = 2;
    data.tanggalBackup = new Date().toLocaleString("id-ID");
    data.semuaData = ambilSemuaDataLokal();

    const isiFile =
        "ES PISANG IJO OMA - FILE BACKUP DATA\n" +
        "Dibuat   : " + data.tanggalBackup + "\n" +
        "Outlet   : " + data.namaOutlet + "\n" +
        "JANGAN DIEDIT. Untuk memulihkan, buka Pengaturan lalu klik tombol Restore Data.\n" +
        "#DATA#\n" +
        kodekanBackup(data) + "\n";

    const blob = new Blob(
        [isiFile],
        { type: "application/octet-stream" }
    );

    const url = URL.createObjectURL(blob);

    const link = document.createElement("a");

    link.href = url;
    link.download = prefix + "_" + stempelWaktu() + ".backup";

    document.body.appendChild(link);
    link.click();
    link.remove();

    setTimeout(() => URL.revokeObjectURL(url), 1000);

    if (tampilPesan) alert("Backup data berhasil diunduh!");
}


// ============================
// RESTORE DATA (dari file backup .json)
// Bisa membaca backup versi lama (hanya pengaturan outlet)
// maupun versi baru (pengaturan + semua data).
// ============================
function pulihkanBackup(file) {

    const reader = new FileReader();

    reader.onerror = () => alert("Gagal membaca file backup!");

    reader.onload = function(e) {

        let data;

        try {
            data = bacaIsiBackup(e.target.result);
        } catch (error) {
            alert("File backup rusak atau bukan file backup yang benar!");
            return;
        }

        // Pastikan ini memang file backup dari aplikasi ini
        if (!data || typeof data !== "object" ||
            !("namaOutlet" in data) || !("alamat" in data) || !("nomor" in data)) {
            alert("Ini bukan file backup Es Pisang Ijo Oma!");
            return;
        }

        const pajak = Number(data.pajak);
        const biaya = Number(data.biayaTambahan);

        if (!Number.isFinite(pajak) || !Number.isFinite(biaya) ||
            pajak < 0 || pajak > 100 || biaya < 0 || biaya > 100) {
            alert("Isi file backup tidak valid (pajak/biaya di luar 0-100)!");
            return;
        }

        const dataLain = (data.semuaData && typeof data.semuaData === "object")
            ? data.semuaData : {};
        const jumlahLain = Object.keys(dataLain).length;

        const info = data.tanggalBackup ? "\nTanggal backup: " + data.tanggalBackup : "";
        const tambahan = jumlahLain ? "\nTermasuk " + jumlahLain + " data lain (transaksi, menu, dll)." : "";

        if (!confirm("Pulihkan data dari file backup ini?" + info + tambahan +
                     "\n\nData saat ini akan diganti. Sebelum diganti, backup data " +
                     "saat ini akan diunduh otomatis sebagai cadangan.")) {
            return;
        }

        // Pengaman: simpan kondisi sekarang dulu, kalau-kalau salah pilih file
        lakukanBackup("sebelum_restore", false);

        const logo = typeof data.logo === "string" && data.logo.startsWith("data:image/")
            ? data.logo : "";

        const pulih = {
            namaOutlet: String(data.namaOutlet),
            alamat: String(data.alamat),
            nomor: String(data.nomor),
            pajak: data.pajak,
            biayaTambahan: data.biayaTambahan,
            logo: logo
        };

        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(pulih));

            if (logo) localStorage.setItem(LOGO_KEY, logo);
            else localStorage.removeItem(LOGO_KEY);

            Object.keys(dataLain).forEach(kunci => {
                if (kunci === STORAGE_KEY || kunci === LOGO_KEY) return;
                const nilai = dataLain[kunci];
                localStorage.setItem(
                    kunci,
                    typeof nilai === "string" ? nilai : JSON.stringify(nilai)
                );
            });
        } catch (error) {
            console.error("Gagal memulihkan:", error);
            alert("Gagal memulihkan data (penyimpanan penuh?).");
            return;
        }

        loadSettings(); // isi ulang form + logo dari data yang baru dipulihkan
        alert("Data berhasil dipulihkan!");
    };

    reader.readAsText(file);
}

// Tombol "Restore Data" dibuat otomatis di bawah tombol Backup Data
function aktifkanRestore() {

    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".backup,.json";
    input.style.display = "none";

    input.addEventListener("change", function() {
        if (this.files[0]) pulihkanBackup(this.files[0]);
        this.value = "";
    });

    document.body.appendChild(input);

    let tombolBackup = document.querySelector("#btnBackupData, .backup-button, .btn-backup");

    if (!tombolBackup) {
        tombolBackup = [...document.querySelectorAll("button")]
            .find(b => b.textContent.trim() === "Backup Data");
    }

    if (!tombolBackup) {
        console.warn("Tombol Backup Data tidak ditemukan, Restore tidak dipasang.");
        return;
    }

    const tombol = tombolBackup.cloneNode(false);
    tombol.removeAttribute("id");
    tombol.removeAttribute("onclick");
    tombol.type = "button";
    tombol.textContent = "Restore Data";
    tombol.style.marginTop = "12px";
    tombol.style.background = "#fff";
    tombol.style.color = "#14532d";
    tombol.style.border = "2px solid #1f9d47";

    tombol.addEventListener("click", () => input.click());

    tombolBackup.after(tombol);
}


// ============================
// MUAT DATA TERSIMPAN
// ============================
function loadSettings() {

    // Logo disimpan terpisah, jadi dimuat walau pengaturan belum pernah disimpan
    const logo = localStorage.getItem(LOGO_KEY);

    if (logo && $("previewImage")) {
        $("previewImage").src = logo;
        $("previewImage").style.display = "block";
    }

    const saved = localStorage.getItem(STORAGE_KEY);

    if (!saved) return;

    try {
        const data = JSON.parse(saved);

        $("namaOutlet").value = data.namaOutlet || "";
        $("alamatOutlet").value = data.alamat || "";
        $("nomorOutlet").value = data.nomor || "";
        $("pajak").value = data.pajak ?? 11;
        $("biayaTambahan").value = data.biayaTambahan ?? 0;

    } catch (error) {
        console.error("Gagal memuat pengaturan:", error);
    }
}


// ============================
// LOGOUT
// ============================
function logout() {

    const yakin = confirm("Apakah kamu yakin ingin keluar?");

    if (yakin) {
        window.location.href = "/";
    }
}


// ============================
// HUBUNGKAN TOMBOL
// Tombol dicari lewat id / class. Kalau di HTML sudah ada
// onclick="..." pada tombolnya, tombol itu dilewati agar
// tidak terpanggil dua kali.
// ============================
function hubungkan(selector, aksi) {

    document.querySelectorAll(selector).forEach(el => {

        if (el.hasAttribute("onclick") || el.dataset.terhubung) return;

        el.dataset.terhubung = "1";

        el.addEventListener("click", function(e) {
            e.preventDefault();
            aksi();
        });
    });
}

function aktifkanPopupBackup() {

    const modal = $("modalBackup");

    function tutupPopup() {
        if (modal) modal.classList.remove("show");
    }

    function bukaPopup() {
        if (modal) {
            modal.classList.add("show");
        } else {
            // Tidak ada popup di HTML -> langsung backup
            lakukanBackup();
        }
    }

    // Tombol "Backup Data" di kartu
    hubungkan("#btnBackupData, .backup-button, .btn-backup", bukaPopup);

    // Tombol di dalam popup
    if ($("closeBackup")) $("closeBackup").addEventListener("click", tutupPopup);
    if ($("batalBackup")) $("batalBackup").addEventListener("click", tutupPopup);

    if ($("simpanBackup")) {
        $("simpanBackup").addEventListener("click", function() {
            lakukanBackup();
            tutupPopup();
        });
    }

    if (modal) {
        modal.addEventListener("click", function(e) {
            if (e.target === modal) tutupPopup();
        });
    }

    document.addEventListener("keydown", function(e) {
        if (e.key === "Escape") tutupPopup();
    });
}


// ============================
// JALANKAN SAAT HALAMAN DIBUKA
// ============================
document.addEventListener("DOMContentLoaded", function() {

    loadSettings();
    aktifkanUploadLogo();

    // Tombol Simpan
    hubungkan("#btnSimpan, .save-button", saveSettings);

    // Tombol Backup Data + popup
    aktifkanPopupBackup();

    // Tombol Restore Data
    aktifkanRestore();

    // Tombol Logout (jika belum punya onclick)
    hubungkan("#logoutBtn, .logout", logout);
});