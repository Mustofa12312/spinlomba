# Panyeppen Spin — Musabaqoh Qiroatul Kitab (2 Abad Panyeppen)

Aplikasi web lokal (offline-ready) untuk membantu panitia menentukan nomor urut tampil peserta **Musabaqoh Qiroatul Kitab** dalam rangka **2 Abad Panyeppen** secara visual, transaksional, dan konsisten per kategori.

## Fitur Utama

- **Dashboard Admin (`/`)**: Ringkasan jumlah kategori, peserta, progres pengundian per kategori, hasil terbaru, dan aktivitas sistem.
- **Manajemen Kategori (`/categories`)**: CRUD kategori lomba dengan validasi kode unik dan perlindungan relasi saat penghapusan.
- **Manajemen Peserta (`/participants`)**: CRUD peserta, pencarian, filter kategori & status (`PENDING`/`DRAWN`), detail peserta, dan perlindungan perubahan/penghapusan peserta yang sudah diundi.
- **Import Excel (`.xlsx`)**: Pembacaan worksheet, pemetaan kolom otomatis/manual, validasi baris lengkap (kosong, kategori tidak ditemukan, duplikat dalam file maupun database), preview sebelum konfirmasi, dan unduh template Excel.
- **Spinner & Pengundian (`/spinner`)**:
  - Spin Engine terpisah dari komponen visual.
  - Pemilihan acak aman berbasis Web Crypto API (`crypto.getRandomValues` + rejection sampling).
  - Penguncian klik ganda & lintas tab (Web Locks API + lock lokal + transaksi IndexedDB + unique index).
  - Nomor urut otomatis dimulai dari `#1` per kategori.
- **Hasil Pengundian & Koreksi Terkontrol (`/results`)**: Daftar hasil terurut per kategori, detail hasil, cetak resmi, serta prosedur koreksi terkontrol dengan pratinjau dampak urutan nomor dan audit log.
- **Laporan & Audit Log (`/reports`)**: Export workbook Excel (`Hasil_Spin_2_Abad_Panyeppen.xlsx`) berisi sheet `Semua Peserta`, `Hasil Pengundian`, dan `Rekap Kategori`, cetak laporan, serta log audit aktivitas lengkap.
- **Backup & Restore (`/backup`)**: Export seluruh data ke file JSON dan restore transaksional dengan validasi struktur, versi skema, integritas relasi, serta penawaran backup otomatis sebelum restore.
- **Pengaturan (`/settings`)**: Konfigurasi nama/logo acara, operator lokal, durasi animasi Spinner, efek suara offline (Web Audio API), format tanggal, preferensi tema, dan PIN pengunci antarmuka lokal opsional.

## Menjalankan Secara Lokal

```bash
# Instal dependensi
npm install

# Jalankan server pengembangan
npm run dev

# Jalankan seluruh pengujian otomatis
npm test

# Build produksi (aset 100% lokal / offline)
npm run build

# Pratinjau build produksi secara lokal
npm run preview
```

## Ketentuan Operasional Penting

1. Aplikasi menggunakan **IndexedDB** (`PanyeppenSpinDB`) via Dexie.js dan tidak memerlukan backend atau koneksi internet saat operasional lokal.
2. Gunakan satu komputer dan satu profil browser utama selama acara berlangsung.
3. Lakukan backup JSON berkala (setelah input peserta, sebelum spin dimulai, setelah tiap kategori selesai, dan di akhir acara) serta simpan salinannya di media terpisah.
