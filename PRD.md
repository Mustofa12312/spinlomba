# PRODUCT REQUIREMENTS DOCUMENT (PRD)

## Panyeppen Spin --- Musabaqoh Qiroatul Kitab

### Dalam Rangka 2 Abad Panyeppen

  Informasi           Detail
  ------------------- ------------------------------------------------
  Nama produk         Panyeppen Spin
  Dokumen             Product Requirements Document
  Versi dokumen       1.0
  Status              Baseline spesifikasi implementasi
  Platform            Web application, berjalan lokal
  Pengguna utama      Admin/panitia lomba
  Bahasa antarmuka    Bahasa Indonesia
  Target penggunaan   Pengundian nomor urut Musabaqoh Qiroatul Kitab
  Backend             Tidak menggunakan backend/API
  Penyimpanan         IndexedDB melalui Dexie.js

------------------------------------------------------------------------

# 1. Ringkasan Produk

Panyeppen Spin adalah aplikasi web lokal untuk membantu panitia
menentukan nomor urut tampil peserta Musabaqoh Qiroatul Kitab dalam
rangka 2 Abad Panyeppen.

Aplikasi menyediakan pengelolaan kategori lomba dan peserta, pengundian
menggunakan roda Spinner, pencatatan hasil secara otomatis, impor dan
ekspor Excel, serta backup dan restore data.

Model pengundian yang digunakan adalah **spinner nama peserta**. Panitia
memilih kategori, lalu aplikasi menampilkan peserta dalam kategori
tersebut yang belum mendapatkan nomor urut. Setiap satu kali Spin akan
memilih satu peserta secara acak dan memberikan nomor urut berikutnya.
Peserta yang telah mendapatkan nomor tidak diikutsertakan kembali dalam
pengundian kategori yang sama.

Aplikasi berjalan tanpa backend dan tidak membutuhkan koneksi internet
setelah aplikasi dan dependensinya tersedia secara lokal. Data disimpan
di IndexedDB pada browser dan perangkat yang digunakan.

## 1.1 Tujuan Produk

1.  Menyediakan proses penentuan nomor urut peserta yang praktis dan
    mudah dipahami.
2.  Menampilkan proses pengundian secara visual dan menarik.
3.  Memastikan satu peserta hanya memperoleh satu nomor urut dalam satu
    kategori.
4.  Memisahkan proses pengundian antar-kategori.
5.  Menyimpan hasil pengundian agar tetap tersedia setelah halaman
    dimuat ulang.
6.  Menyediakan file Excel sebagai dokumen hasil pengundian.
7.  Menyediakan backup dan restore untuk mengurangi risiko kehilangan
    data.

## 1.2 Pernyataan Produk

"Panyeppen Spin membantu panitia Musabaqoh Qiroatul Kitab menentukan
nomor urut peserta per kategori melalui pengundian visual yang tercatat,
konsisten, dan dapat diekspor."

------------------------------------------------------------------------

# 2. Latar Belakang dan Permasalahan

Penentuan nomor urut peserta secara manual berpotensi menimbulkan
beberapa kendala:

-   Proses pengundian memerlukan pencatatan manual.
-   Panitia dapat keliru memberikan nomor yang sama.
-   Peserta yang sudah diundi berisiko terpilih kembali.
-   Hasil dari beberapa kategori dapat tercampur.
-   Rekapitulasi hasil membutuhkan waktu.
-   Dokumen hasil perlu disusun kembali ke Excel.
-   Perubahan hasil sulit ditelusuri jika tidak memiliki riwayat.

Panyeppen Spin dirancang untuk mengurangi kendala tersebut dengan alur
pengundian yang terstruktur dan penyimpanan lokal.

# 3. Ruang Lingkup Produk

## 3.1 Termasuk dalam MVP

-   Dashboard admin.
-   Pengelolaan kategori lomba.
-   Pengelolaan data peserta.
-   Impor peserta dari Excel.
-   Validasi dan preview data impor.
-   Pemilihan kategori aktif.
-   Spinner nama peserta.
-   Pengacakan satu peserta per Spin.
-   Pemberian nomor urut otomatis per kategori.
-   Penyimpanan hasil pengundian ke IndexedDB.
-   Daftar dan detail hasil pengundian.
-   Koreksi hasil dengan alasan dan audit log.
-   Ekspor hasil ke Excel.
-   Backup dan restore database lokal.
-   Pengaturan dasar aplikasi.
-   Penanganan kondisi kosong, gagal, dan selesai.

## 3.2 Tidak Termasuk dalam MVP

-   Backend dan REST API.
-   Sinkronisasi antar-komputer.
-   Penggunaan banyak operator secara bersamaan.
-   Login berbasis server dan manajemen akun online.
-   Tampilan layar publik terpisah.
-   Live streaming atau integrasi proyektor khusus.
-   Notifikasi WhatsApp, email, atau SMS.
-   Penilaian lomba dan penentuan pemenang lomba.
-   Integrasi sistem pendaftaran eksternal.
-   Pengundian melalui perangkat mobile yang tersinkronisasi.

Fitur di luar MVP dapat dipertimbangkan untuk versi berikutnya.

# 4. Keputusan Produk yang Telah Ditetapkan

  Aspek                     Keputusan
  ------------------------- -----------------------------------------
  Model Spinner             Nama peserta
  Pemisahan pengundian      Per kategori
  Hasil setiap Spin         Satu peserta
  Penomoran                 Nomor berikutnya secara berurutan
  Awal nomor per kategori   1
  Peserta setelah diundi    Dikeluarkan dari kandidat Spin
  Tampilan                  Di dalam dashboard admin
  Backend                   Tidak ada
  Database                  IndexedDB
  Excel                     Import dan export `.xlsx`
  Operasional               Satu perangkat/browser utama
  Internet                  Tidak diperlukan saat operasional lokal

**Ketentuan penting:** Nomor urut adalah urutan hasil pengundian, bukan
nomor registrasi peserta.

# 5. Target Pengguna dan Hak Akses

## 5.1 Pengguna Utama

**Admin/Panitia**

Admin merupakan pengguna yang mengoperasikan aplikasi pada komputer
panitia.

Aktivitas utama: - Membuat kategori. - Memasukkan dan mengimpor
peserta. - Memilih kategori pengundian. - Menjalankan Spin. - Memeriksa
hasil. - Melakukan koreksi jika diperlukan. - Mengunduh hasil Excel. -
Membuat dan memulihkan backup.

## 5.2 Model Hak Akses

MVP menggunakan satu lingkungan admin lokal. Tidak ada autentikasi
server.

Jika diperlukan pengamanan sederhana, aplikasi dapat menyediakan PIN
lokal sebagai penghalang akses antarmuka. PIN lokal bukan pengganti
keamanan server dan tidak boleh diklaim sebagai perlindungan data yang
kuat.

Akses langsung ke komputer atau profil browser tetap dapat memberikan
akses ke data aplikasi.

# 6. Alur Pengguna Utama

## 6.1 Alur Persiapan

1.  Admin membuka aplikasi.
2.  Admin memeriksa dashboard.
3.  Admin membuat kategori lomba.
4.  Admin menambahkan peserta secara manual atau mengimpor file Excel.
5.  Admin memeriksa data dan memastikan kategori peserta benar.
6.  Admin membuat backup awal.
7.  Admin membuka halaman Spinner.

## 6.2 Alur Pengundian

1.  Admin memilih kategori.
2.  Sistem mengambil peserta berstatus `PENDING` dalam kategori
    tersebut.
3.  Sistem menampilkan nama-nama peserta yang belum diundi.
4.  Admin menekan tombol **MULAI SPIN**.
5.  Sistem mengunci kontrol agar tidak terjadi Spin ganda.
6.  Spin Engine memilih satu peserta menggunakan Web Crypto API.
7.  Roda berputar dan berhenti pada peserta terpilih.
8.  Sistem menyimpan hasil secara transaksional ke IndexedDB.
9.  Setelah penyimpanan berhasil, sistem menampilkan nama peserta dan
    nomor urut.
10. Status peserta berubah menjadi `DRAWN`.
11. Peserta tersebut tidak lagi menjadi kandidat Spin.
12. Admin dapat melanjutkan Spin berikutnya.

## 6.3 Alur Penyelesaian

1.  Sistem mendeteksi tidak ada peserta `PENDING` pada kategori aktif.
2.  Sistem menampilkan status pengundian selesai.
3.  Admin membuka halaman hasil.
4.  Admin memeriksa urutan dan kelengkapan data.
5.  Admin mengekspor hasil ke Excel.
6.  Admin membuat backup akhir.

# 7. Kebutuhan Fungsional

Prioritas: - **P0:** Wajib tersedia pada MVP. - **P1:** Penting, tetapi
dapat dikerjakan setelah fungsi inti. - **P2:** Pengembangan lanjutan.

## FR-01 --- Dashboard

Prioritas: P0

Sistem harus: - Menampilkan jumlah seluruh peserta. - Menampilkan jumlah
kategori. - Menampilkan jumlah peserta yang sudah diundi. - Menampilkan
jumlah peserta yang belum diundi. - Menampilkan progres pengundian. -
Menampilkan aktivitas pengundian terbaru. - Memperbarui statistik
setelah data berubah.

Kriteria penerimaan: - Angka dashboard sesuai dengan data IndexedDB. -
Filter atau statistik kategori tidak mencampur hasil antar-kategori. -
Kondisi database kosong ditampilkan dengan informasi yang jelas.

## FR-02 --- Manajemen Kategori

Prioritas: P0

Sistem harus menyediakan: - Tambah kategori. - Lihat daftar kategori. -
Edit kode, nama, dan deskripsi kategori. - Hapus kategori dengan
validasi relasi. - Melihat jumlah peserta per kategori. - Melihat
progres pengundian per kategori.

Aturan: - Kode kategori wajib unik. - Nama kategori wajib diisi. -
Kategori yang memiliki peserta atau hasil pengundian tidak boleh dihapus
langsung. - Penghapusan kategori yang telah digunakan harus melalui
prosedur penghapusan data yang jelas dan konfirmasi eksplisit.

Kriteria penerimaan: - Kategori baru langsung tersedia pada formulir
peserta dan halaman Spinner. - Kategori yang sedang digunakan tidak
dapat dihapus tanpa penanganan data terkait.

## FR-03 --- Manajemen Peserta

Prioritas: P0

Sistem harus menyediakan: - Tambah peserta. - Lihat daftar peserta. -
Edit data peserta. - Hapus peserta. - Cari berdasarkan nama atau nomor
registrasi. - Filter berdasarkan kategori. - Filter berdasarkan
status. - Melihat detail peserta.

Data minimum: - Nama peserta. - Asal lembaga. - Kategori.

Data opsional: - Nomor registrasi. - Catatan.

Aturan: - Nama peserta wajib diisi. - Kategori wajib dipilih. - Asal
lembaga dapat diwajibkan oleh konfigurasi panitia; rekomendasi default
adalah wajib. - Peserta yang telah diundi tidak boleh dihapus langsung
tanpa proses koreksi/pembatalan hasil. - Perubahan kategori peserta yang
sudah diundi harus ditolak kecuali melalui proses koreksi yang tercatat.

Kriteria penerimaan: - Data peserta tersimpan di IndexedDB. - Peserta
tampil pada kategori yang benar. - Peserta tidak muncul sebagai kandidat
jika statusnya `DRAWN`.

## FR-04 --- Import Excel

Prioritas: P0

Sistem harus menerima file `.xlsx` dan menyediakan: - Pemilihan file. -
Pembacaan worksheet. - Pemetaan kolom. - Preview data. - Validasi
baris. - Ringkasan data valid dan tidak valid. - Konfirmasi sebelum
penyimpanan. - Hasil impor yang menjelaskan jumlah berhasil dan gagal.

Kolom template: - `Nama Peserta` - `Asal Lembaga` - `Kategori` -
`Nomor Registrasi` (opsional)

Aturan: - Baris kosong dilewati atau dilaporkan. - Nama kosong
ditolak. - Kategori yang tidak ditemukan ditandai sebagai kesalahan. -
Duplikasi dalam file harus dideteksi. - Duplikasi dengan data yang sudah
tersimpan harus diperiksa. - Import tidak boleh menimpa hasil pengundian
yang sudah ada. - Admin harus dapat membatalkan proses sebelum
konfirmasi final.

Kriteria penerimaan: - File dengan format benar dapat dipreview. -
Kesalahan per baris dapat diketahui sebelum data disimpan. - Data hanya
disimpan setelah admin mengonfirmasi.

## FR-05 --- Spinner dan Pengundian

Prioritas: P0

Sistem harus: - Memungkinkan admin memilih kategori. - Menampilkan
peserta yang belum diundi pada kategori aktif. - Menampilkan roda
Spinner berisi nama kandidat. - Menyediakan tombol Spin. - Memilih tepat
satu peserta per Spin. - Menentukan nomor urut berikutnya secara
otomatis. - Menampilkan hasil setelah animasi. - Mengeluarkan peserta
terpilih dari kandidat berikutnya. - Menampilkan status selesai jika
semua peserta telah diundi.

Aturan: - Kandidat hanya berasal dari kategori aktif. - Kandidat hanya
berstatus `PENDING`. - Nomor urut dimulai dari 1 pada setiap kategori. -
Nomor berikutnya dihitung dari hasil aktif tertinggi ditambah satu,
dengan prosedur koreksi yang mempertahankan konsistensi. - Sistem tidak
boleh mengumumkan hasil berhasil sebelum transaksi database selesai. -
Tombol Spin dinonaktifkan selama proses pengundian dan penyimpanan. -
Jika transaksi gagal, hasil tidak boleh dianggap sah.

Kriteria penerimaan: - Satu klik Spin menghasilkan maksimal satu
hasil. - Peserta yang terpilih tidak muncul lagi pada kandidat kategori
yang sama. - Kategori lain memiliki urutan sendiri. - Refresh halaman
tidak menghilangkan hasil yang sudah tersimpan.

## FR-06 --- Hasil Pengundian

Prioritas: P0

Sistem harus menampilkan: - Nomor urut. - Nama peserta. - Asal
lembaga. - Kategori. - Waktu pengundian. - Status hasil.

Fitur: - Pencarian. - Filter kategori. - Pengurutan nomor. - Detail
hasil. - Cetak hasil. - Ekspor Excel.

Kriteria penerimaan: - Hasil ditampilkan sesuai urutan nomor. - Filter
kategori hanya menampilkan hasil kategori terpilih. - Data hasil berasal
dari IndexedDB.

## FR-07 --- Koreksi Hasil

Prioritas: P1

Sistem harus menyediakan mekanisme koreksi terkontrol.

Contoh alasan: - Salah memasukkan peserta. - Data peserta tidak
sesuai. - Kesalahan administrasi yang disetujui panitia.

Ketentuan: - Koreksi harus meminta alasan. - Sistem menyimpan data
sebelum dan sesudah koreksi. - Sistem mencatat waktu koreksi. - Sistem
mencatat identitas operator lokal jika tersedia. - Sistem mencatat hasil
yang dibatalkan. - Nomor urut aktif harus tetap unik dan konsisten. -
Sistem tidak menghapus jejak koreksi dari audit log.

Rekomendasi prosedur: 1. Admin membuka hasil yang bermasalah. 2. Admin
memilih koreksi/pembatalan. 3. Admin mengisi alasan. 4. Sistem
menampilkan dampak terhadap urutan nomor. 5. Admin mengonfirmasi. 6.
Sistem melakukan perubahan dalam transaksi. 7. Sistem mencatat audit
log. 8. Admin memeriksa ulang hasil.

Perubahan nomor peserta lain tidak boleh dilakukan diam-diam.

## FR-08 --- Export Excel

Prioritas: P0

Sistem harus menyediakan: - Export semua peserta. - Export peserta per
kategori. - Export hasil pengundian per kategori. - Export hasil seluruh
kategori. - Export rekapitulasi kategori.

Nama file default: `Hasil_Spin_2_Abad_Panyeppen.xlsx`

Struktur workbook: - Sheet `Semua Peserta`. - Sheet
`Hasil Pengundian`. - Sheet `Rekap Kategori`.

Kolom hasil: - No. - Nomor Urut. - Nama Peserta. - Asal Lembaga. -
Kategori. - Waktu Pengundian.

Aturan: - Hasil diurutkan berdasarkan kategori dan nomor urut. - Peserta
yang belum diundi dapat ditampilkan pada sheet peserta dengan status
`PENDING`. - Waktu menggunakan format tanggal dan waktu yang mudah
dibaca. - Export tidak mengubah data sumber.

## FR-09 --- Backup dan Restore

Prioritas: P0

Sistem harus menyediakan: - Export seluruh data ke file JSON. - Import
file backup JSON. - Validasi struktur backup. - Validasi versi format. -
Preview ringkasan sebelum restore. - Konfirmasi restore. - Penanganan
backup yang tidak valid.

Data yang dicadangkan: - Kategori. - Peserta. - Hasil pengundian
aktif. - Riwayat/audit log. - Metadata aplikasi dan versi skema.

Aturan: - Backup harus memuat versi skema. - Restore tidak boleh
dilakukan diam-diam. - Sistem harus menawarkan backup kondisi saat ini
sebelum restore. - Restore harus menggunakan transaksi atau strategi
penggantian data yang aman. - Jika restore gagal, data sebelumnya harus
tetap utuh. - Backup tidak boleh hanya menyimpan data yang sedang tampil
di halaman.

## FR-10 --- Pengaturan

Prioritas: P1

Pengaturan yang dapat disediakan: - Nama acara. - Nama penyelenggara. -
Logo acara. - Durasi animasi Spinner. - Efek suara aktif/nonaktif. -
Preferensi tampilan. - Pengaturan format tanggal. - PIN lokal opsional.

Pengaturan disimpan secara lokal.

## FR-11 --- Audit Log

Prioritas: P1

Sistem mencatat aktivitas penting: - Kategori dibuat, diubah, atau
dihapus. - Peserta dibuat, diubah, atau dihapus. - Import peserta. -
Pengundian berhasil. - Koreksi hasil. - Backup. - Restore.

Audit log minimal menyimpan: - ID aktivitas. - Jenis tindakan. - Jenis
entitas. - ID entitas. - Deskripsi. - Waktu aktivitas. - Metadata
perubahan jika tersedia.

Audit log lokal membantu penelusuran operasional, tetapi bukan bukti
yang tidak dapat dimanipulasi karena data berada di perangkat pengguna.

# 8. Aturan Bisnis

  -----------------------------------------------------------------------
  ID                                  Aturan
  ----------------------------------- -----------------------------------
  BR-01                               Pengundian dilakukan secara
                                      terpisah per kategori.

  BR-02                               Satu kali Spin hanya memilih satu
                                      peserta.

  BR-03                               Nomor urut dimulai dari 1 untuk
                                      setiap kategori.

  BR-04                               Nomor berikutnya bertambah satu.

  BR-05                               Peserta hanya boleh memiliki satu
                                      hasil aktif dalam satu kategori.

  BR-06                               Nomor urut aktif tidak boleh ganda
                                      dalam kategori yang sama.

  BR-07                               Peserta `DRAWN` tidak boleh menjadi
                                      kandidat Spin lagi.

  BR-08                               Peserta `PENDING` dapat menjadi
                                      kandidat Spin.

  BR-09                               Kategori kosong tidak dapat diundi.

  BR-10                               Pengundian selesai jika tidak ada
                                      peserta `PENDING` pada kategori
                                      tersebut.

  BR-11                               Hasil baru sah setelah berhasil
                                      disimpan.

  BR-12                               Koreksi wajib memiliki alasan dan
                                      audit log.

  BR-13                               Data dari kategori berbeda tidak
                                      boleh tercampur.

  BR-14                               Import tidak boleh mengubah hasil
                                      undian yang sudah ada.

  BR-15                               Restore harus melalui validasi dan
                                      konfirmasi.
  -----------------------------------------------------------------------

# 9. Spesifikasi Spin Engine

## 9.1 Pemisahan Logika

Spin Engine harus terpisah dari komponen visual Spinner.

Tanggung jawab Spin Engine: 1. Mengambil kandidat yang valid. 2. Memilih
peserta secara acak. 3. Menentukan nomor urut berikutnya. 4. Menyimpan
hasil. 5. Memperbarui status peserta. 6. Menulis audit log. 7.
Mengembalikan hasil transaksi kepada UI.

Komponen visual hanya menampilkan animasi berdasarkan hasil yang telah
ditentukan.

## 9.2 Sumber Random

Gunakan `crypto.getRandomValues()` melalui Web Crypto API.

Hindari `Math.random()` sebagai sumber utama pemilihan peserta.

Gunakan rejection sampling untuk menghindari bias modulo saat mengubah
angka acak menjadi indeks kandidat.

## 9.3 Pseudocode

``` text
function drawParticipant(categoryId):
    acquire local draw lock

    begin IndexedDB transaction:
        candidates = participants
            where categoryId matches
            and status == PENDING

        if candidates is empty:
            return NO_CANDIDATES

        selected = secureRandomChoice(candidates)

        nextNumber = highestActiveSequence(categoryId) + 1

        create draw result:
            participantId = selected.id
            categoryId = categoryId
            sequenceNumber = nextNumber
            drawnAt = current timestamp

        update selected participant:
            status = DRAWN

        create audit log

    commit transaction

    release local draw lock

    return selected participant and sequence number
```

Implementasi harus memastikan semua operasi penyimpanan yang saling
terkait berada dalam satu transaksi Dexie.

## 9.4 Penguncian

-   Gunakan state UI untuk mencegah klik berulang.
-   Gunakan mekanisme lock lintas-tab seperti Web Locks API jika
    tersedia.
-   Tetap gunakan transaksi dan unique index sebagai pengaman utama.
-   Jika lock tidak tersedia, transaksi dan constraint database harus
    tetap mencegah hasil ganda.
-   Jangan mengandalkan React state sebagai satu-satunya pengunci.

## 9.5 Pemulihan Kegagalan

Jika animasi gagal tetapi transaksi sudah berhasil: - Hasil tetap
dianggap tersimpan. - UI harus memuat ulang hasil dari database. -
Jangan mengulang Spin otomatis.

Jika transaksi gagal: - Jangan tampilkan hasil sebagai pengundian
berhasil. - Lepaskan lock. - Tampilkan pesan kesalahan. - Kandidat harus
tetap tersedia jika status belum berubah.

# 10. Desain dan Pengalaman Pengguna

## 10.1 Arah Visual

Gaya desain: - Minimalis. - Elegan. - Modern. - Profesional. - Sesuai
identitas acara 2 Abad Panyeppen.

Rekomendasi warna: - Hijau sebagai warna utama. - Putih sebagai latar
dashboard. - Emas sebagai aksen acara. - Abu-abu untuk teks sekunder. -
Merah untuk tindakan berbahaya atau peringatan.

## 10.2 Layout Dashboard

Sidebar: - Dashboard. - Kategori. - Peserta. - Spinner. - Hasil
Pengundian. - Laporan. - Backup & Restore. - Pengaturan.

Header: - Nama aplikasi. - Kategori aktif jika relevan. - Status
penyimpanan lokal.

Konten: - Statistik. - Tabel. - Formulir. - Panel aktivitas.

## 10.3 Halaman Spinner

Komponen: - Judul acara. - Pemilih kategori. - Jumlah peserta tersisa. -
Roda Spinner. - Pointer. - Tombol Mulai Spin. - Hasil terakhir. - Status
pengundian.

Perilaku: - Tombol Spin aktif hanya jika kategori valid dan memiliki
kandidat. - Saat berputar, tombol dan pemilih kategori dikunci. -
Setelah hasil tersimpan, tampilkan nomor dan nama peserta. - Sediakan
tombol lanjut Spin. - Jika selesai, tampilkan status pengundian selesai.

Aplikasi MVP menggunakan halaman Spinner di dashboard admin, bukan layar
publik terpisah.

# 11. Struktur Navigasi dan Routing

  Route             Halaman            Fungsi
  ----------------- ------------------ -------------------------
  `/`               Dashboard          Ringkasan sistem
  `/categories`     Kategori           CRUD kategori
  `/participants`   Peserta            CRUD dan import peserta
  `/spinner`        Spinner            Pengundian
  `/results`        Hasil              Daftar hasil
  `/reports`        Laporan            Export dan cetak
  `/backup`         Backup & Restore   Cadangan data
  `/settings`       Pengaturan         Konfigurasi aplikasi

# 12. Model Data

Database: `PanyeppenSpinDB`

Teknologi: IndexedDB dengan Dexie.js.

## 12.1 Tabel categories

  Field         Tipe          Keterangan
  ------------- ------------- --------------------
  id            UUID/string   Primary key
  code          string        Kode kategori unik
  name          string        Nama kategori
  description   string        Deskripsi opsional
  createdAt     ISO date      Waktu dibuat
  updatedAt     ISO date      Waktu diperbarui

## 12.2 Tabel participants

  Field                Tipe          Keterangan
  -------------------- ------------- ------------------------
  id                   UUID/string   Primary key
  registrationNumber   string/null   Nomor registrasi
  name                 string        Nama peserta
  institution          string        Asal lembaga
  categoryId           UUID/string   Relasi kategori
  status               enum          `PENDING` atau `DRAWN`
  notes                string/null   Catatan
  createdAt            ISO date      Waktu dibuat
  updatedAt            ISO date      Waktu diperbarui

## 12.3 Tabel drawResults

  Field            Tipe          Keterangan
  ---------------- ------------- ------------------
  id               UUID/string   Primary key
  participantId    UUID/string   Peserta
  categoryId       UUID/string   Kategori
  sequenceNumber   integer       Nomor urut
  drawnAt          ISO date      Waktu pengundian
  drawnBy          string        Operator lokal

Untuk koreksi, hasil yang dibatalkan sebaiknya tetap disimpan sebagai
rekaman historis atau event koreksi. Jangan menghilangkan jejak hasil
sebelumnya.

## 12.4 Tabel auditLogs

  Field         Tipe          Keterangan
  ------------- ------------- ------------------
  id            UUID/string   Primary key
  action        string        Jenis tindakan
  entityType    string        Jenis data
  entityId      string        ID data
  description   string        Penjelasan
  metadata      JSON          Detail perubahan
  createdAt     ISO date      Waktu aktivitas

## 12.5 Constraint Database

Indeks yang direkomendasikan: - `categories`: primary key `id`, unique
`code`. - `participants`: primary key `id`, indeks `categoryId`,
`status`, `name`. - `drawResults`: primary key `id`, unique
`participantId` untuk hasil aktif, unique compound
`[categoryId+sequenceNumber]` untuk nomor aktif. - `auditLogs`: primary
key `id`, indeks `action`, `entityId`, `createdAt`.

Jika riwayat hasil yang dibatalkan disimpan dalam tabel yang sama,
desain indeks unik harus memperhitungkan status aktif. IndexedDB tidak
menyediakan partial unique index seperti SQL. Pilihan implementasi yang
disarankan adalah memisahkan hasil aktif dan riwayat/event koreksi, atau
menggunakan tabel hasil aktif khusus dengan constraint unik dan tabel
histori terpisah.

## 12.6 Relasi

-   Satu kategori memiliki banyak peserta.
-   Satu kategori memiliki banyak hasil pengundian.
-   Satu peserta memiliki maksimal satu hasil pengundian aktif.
-   Satu peserta dapat memiliki banyak catatan audit sepanjang siklus
    datanya.

# 13. Struktur Folder Project

``` text
panyeppen-spin/
├── public/
│   ├── favicon.svg
│   └── assets/
├── src/
│   ├── assets/
│   ├── components/
│   │   ├── ui/
│   │   ├── layout/
│   │   ├── dashboard/
│   │   ├── participants/
│   │   ├── categories/
│   │   ├── spinner/
│   │   └── results/
│   ├── pages/
│   │   ├── Dashboard.jsx
│   │   ├── Categories.jsx
│   │   ├── Participants.jsx
│   │   ├── Spinner.jsx
│   │   ├── DrawResults.jsx
│   │   ├── Reports.jsx
│   │   ├── Backup.jsx
│   │   └── Settings.jsx
│   ├── services/
│   │   ├── categoryService.js
│   │   ├── participantService.js
│   │   ├── drawService.js
│   │   ├── excelService.js
│   │   ├── backupService.js
│   │   └── auditService.js
│   ├── database/
│   │   ├── db.js
│   │   └── migrations.js
│   ├── hooks/
│   │   ├── useCategories.js
│   │   ├── useParticipants.js
│   │   └── useSpinner.js
│   ├── utils/
│   │   ├── random.js
│   │   ├── validation.js
│   │   ├── date.js
│   │   └── constants.js
│   ├── routes/
│   │   └── AppRoutes.jsx
│   ├── App.jsx
│   ├── main.jsx
│   └── index.css
├── package.json
├── vite.config.js
└── README.md
```

# 14. Teknologi dan Dependensi

  Teknologi          Fungsi
  ------------------ ------------------------------
  React              Antarmuka
  Vite               Development server dan build
  Tailwind CSS       Styling
  React Router DOM   Routing
  Dexie.js           Abstraksi IndexedDB
  Framer Motion      Animasi Spinner
  SheetJS (`xlsx`)   Import/export Excel
  Lucide React       Ikon
  React Hot Toast    Notifikasi
  Web Crypto API     Random yang aman

Axios tidak diperlukan pada MVP karena tidak ada komunikasi HTTP dengan
backend. Axios dapat ditambahkan jika arsitektur berubah menjadi
berbasis API.

# 15. Persyaratan Nonfungsional

## NFR-01 --- Kinerja

-   Dashboard harus dapat dibuka dengan responsif pada komputer panitia.
-   Tabel harus mendukung jumlah peserta sesuai skala acara.
-   Animasi Spinner tidak boleh menghambat penyimpanan.
-   Import dan export harus menampilkan status proses untuk file besar.
-   Operasi database harus menggunakan transaksi untuk perubahan
    terkait.

## NFR-02 --- Keandalan

-   Data harus tetap tersedia setelah refresh.
-   Hasil Spin hanya dianggap sah setelah transaksi berhasil.
-   Sistem harus mencegah nomor aktif ganda.
-   Backup dan restore harus diuji sebelum acara.
-   Kegagalan animasi tidak boleh mengubah hasil yang sudah tersimpan.

## NFR-03 --- Kompatibilitas

Target: - Google Chrome versi stabil. - Chromium versi stabil. - Browser
desktop modern yang mendukung IndexedDB dan Web Crypto API.

Rekomendasi operasional: gunakan satu browser dan satu profil pengguna
pada komputer utama.

## NFR-04 --- Kemudahan Penggunaan

-   Bahasa antarmuka menggunakan Bahasa Indonesia.
-   Tombol utama mudah dikenali.
-   Status peserta jelas.
-   Kesalahan formulir menjelaskan cara memperbaikinya.
-   Konfirmasi digunakan untuk tindakan yang berisiko.
-   Halaman Spinner mudah dioperasikan saat acara.

## NFR-05 --- Offline

-   Build produksi dapat dijalankan secara lokal.
-   Seluruh aset dan dependensi frontend harus tersedia secara lokal.
-   Tidak ada permintaan API eksternal yang dibutuhkan untuk fungsi
    inti.
-   Penggunaan localhost disarankan agar perilaku browser konsisten.

## NFR-06 --- Backup

-   Backup dapat dibuat kapan saja.
-   Backup dapat dipindahkan ke media eksternal.
-   Restore memvalidasi struktur dan versi.
-   Panitia harus menguji pemulihan sebelum hari acara.

# 16. Keamanan dan Batasan Arsitektur Lokal

Karena aplikasi tidak memiliki backend: - Tidak ada autentikasi
server. - Tidak ada otorisasi terpusat. - Data terikat pada browser dan
perangkat. - Pengguna dengan akses ke profil browser dapat berpotensi
membaca atau mengubah data. - Audit log lokal dapat diubah oleh pihak
yang memiliki akses teknis. - Tidak ada sinkronisasi otomatis
antar-komputer.

Mitigasi: - Gunakan komputer khusus panitia. - Gunakan satu browser dan
profil khusus. - Batasi akses fisik ke komputer. - Buat backup sebelum
dan sesudah sesi pengundian. - Simpan salinan backup pada media lain. -
Jangan membersihkan data browser selama kegiatan. - Jangan
mengoperasikan pengundian dari beberapa perangkat secara bersamaan.

# 17. Strategi Backup dan Pemulihan

## 17.1 Format Backup

File JSON berisi: - `appName` - `backupVersion` - `schemaVersion` -
`exportedAt` - `categories` - `participants` - `drawResults` -
`drawHistory` - `auditLogs` - `settings`

## 17.2 Jadwal Backup Operasional

Rekomendasi: 1. Backup setelah seluruh peserta dimasukkan. 2. Backup
sebelum pengundian dimulai. 3. Backup setelah satu kategori selesai. 4.
Backup setelah seluruh kategori selesai. 5. Simpan minimal dua salinan
pada lokasi berbeda.

## 17.3 Restore

1.  Pilih file backup.
2.  Validasi format.
3.  Tampilkan ringkasan data.
4.  Buat backup data saat ini.
5.  Minta konfirmasi.
6.  Jalankan restore secara aman.
7.  Verifikasi jumlah data dan konsistensi relasi.
8.  Tampilkan hasil restore.

# 18. Skenario Pengujian dan Acceptance Criteria

  -----------------------------------------------------------------------
  ID                      Skenario                Hasil yang diharapkan
  ----------------------- ----------------------- -----------------------
  TC-01                   Membuat kategori        Kategori tersimpan

  TC-02                   Membuat kategori dengan Ditolak
                          kode sama               

  TC-03                   Menambahkan peserta     Peserta tersimpan

  TC-04                   Peserta tanpa nama      Ditolak

  TC-05                   Import file valid       Preview dan import
                                                  berhasil

  TC-06                   Import kategori tidak   Baris ditandai gagal
                          dikenal                 

  TC-07                   Spin kategori berisi    Satu peserta terpilih
                          peserta                 

  TC-08                   Spin satu peserta       Peserta mendapat nomor
                                                  1

  TC-09                   Spin berulang           Tidak ada peserta
                                                  terpilih dua kali

  TC-10                   Spin kategori lain      Nomor dimulai kembali
                                                  dari 1

  TC-11                   Kategori tanpa peserta  Spin dinonaktifkan

  TC-12                   Semua peserta selesai   Status selesai
                                                  ditampilkan

  TC-13                   Refresh setelah Spin    Hasil tetap tersedia

  TC-14                   Klik Spin berulang      Tidak terjadi hasil
                                                  ganda

  TC-15                   Export Excel            Workbook dapat dibuka

  TC-16                   Backup JSON             Seluruh data tercakup

  TC-17                   Restore backup valid    Data pulih sesuai
                                                  backup

  TC-18                   Restore file rusak      Ditolak tanpa merusak
                                                  data

  TC-19                   Koreksi hasil           Alasan dan riwayat
                                                  tersimpan

  TC-20                   Browser ditutup setelah Hasil tetap tersedia
                          transaksi               saat dibuka kembali
  -----------------------------------------------------------------------

## 18.1 Pengujian Simulasi Acara

Sebelum hari pelaksanaan: - Masukkan data simulasi dengan jumlah peserta
mendekati jumlah sebenarnya. - Lakukan pengundian seluruh peserta. -
Pastikan tidak ada nomor ganda. - Pastikan setiap kategori dimulai dari
nomor 1. - Tutup dan buka kembali browser. - Lakukan export Excel. -
Lakukan backup dan restore. - Simulasikan kegagalan transaksi. -
Pastikan operator memahami prosedur koreksi.

# 19. Kriteria Keberhasilan Produk

MVP dinyatakan siap apabila:

1.  Admin dapat mengelola kategori.
2.  Admin dapat mengelola peserta.
3.  Admin dapat mengimpor peserta melalui Excel.
4.  Spinner dapat mengundi satu peserta setiap kali dijalankan.
5.  Pengundian berjalan terpisah per kategori.
6.  Nomor urut tidak ganda.
7.  Peserta tidak dapat terpilih dua kali dalam kategori yang sama.
8.  Hasil tersimpan secara lokal.
9.  Hasil dapat diekspor ke Excel.
10. Backup dan restore berhasil diuji.
11. Aplikasi dapat beroperasi tanpa koneksi internet.
12. Seluruh skenario pengujian kritis lulus.

# 20. Rencana Pengembangan

## Tahap 1 --- Project Setup

-   Inisialisasi React + Vite.
-   Konfigurasi Tailwind.
-   Instal dependensi.
-   Setup routing.
-   Setup database Dexie.
-   Setup layout dashboard.

## Tahap 2 --- Master Data

-   CRUD kategori.
-   CRUD peserta.
-   Pencarian dan filter.
-   Import Excel.
-   Validasi data.

## Tahap 3 --- Spin Engine

-   Implementasi random engine.
-   Implementasi transaksi pengundian.
-   Implementasi nomor urut.
-   Implementasi Spinner UI.
-   Implementasi animasi dan hasil.

## Tahap 4 --- Hasil dan Laporan

-   Tabel hasil.
-   Filter kategori.
-   Export Excel.
-   Cetak hasil.

## Tahap 5 --- Backup dan Audit

-   Backup JSON.
-   Restore JSON.
-   Audit log.
-   Koreksi hasil.
-   Validasi konsistensi data.

## Tahap 6 --- QA dan Rilis

-   Pengujian fungsional.
-   Pengujian offline.
-   Simulasi acara.
-   Build produksi.
-   Uji instalasi dan operasional pada komputer panitia.

# 21. Risiko dan Mitigasi

  -----------------------------------------------------------------------
  Risiko                  Dampak                  Mitigasi
  ----------------------- ----------------------- -----------------------
  Data browser terhapus   Data hilang             Backup berkala

  Komputer rusak          Operasional terganggu   Salinan backup di media
                                                  lain

  Salah kategori peserta  Hasil tidak sesuai      Preview dan validasi
                                                  sebelum Spin

  Klik ganda              Potensi pengundian      UI lock, transaksi,
                          ganda                   unique index

  Browser crash           Tampilan terputus       Muat ulang hasil dari
                                                  database

  Salah koreksi           Nomor urut berubah      Konfirmasi dampak dan
                                                  audit log

  File Excel tidak sesuai Import gagal            Template dan preview

  Dua tab aktif           Konflik pengundian      Lock dan constraint
                                                  database

  Animasi gagal           Hasil tidak terlihat    Ambil hasil tersimpan
                                                  dari database
  -----------------------------------------------------------------------

# 22. Batasan dan Keputusan Teknis Penting

1.  IndexedDB adalah penyimpanan lokal, bukan database server.
2.  Data tidak otomatis tersedia di perangkat lain.
3.  Axios tidak digunakan pada MVP karena tidak ada API.
4.  Spinner hanya berjalan di dashboard admin.
5.  Pengundian per kategori memiliki urutan nomor masing-masing.
6.  Animasi tidak menentukan hasil; Spin Engine yang menentukan hasil.
7.  Hasil tidak boleh dinyatakan berhasil sebelum transaksi database
    selesai.
8.  Backup eksternal merupakan bagian dari prosedur operasional.
9.  Penggunaan satu komputer utama direkomendasikan untuk menghindari
    konflik.
10. Jika ke depan dibutuhkan beberapa operator atau perangkat, aplikasi
    harus dikembangkan dengan backend dan database terpusat.

# 23. Definisi Selesai (Definition of Done)

Sebuah fitur dianggap selesai apabila: - Implementasi sesuai kebutuhan
fungsional. - Validasi input tersedia. - Penanganan error tersedia. -
Data tersimpan sesuai aturan database. - Tampilan responsif. - Tidak ada
error kritis di browser console. - Skenario pengujian terkait lulus. -
Dokumentasi penggunaan atau teknis diperbarui jika diperlukan.

# 24. Glosarium

  Istilah      Definisi
  ------------ -------------------------------------------
  Spin         Proses pengundian satu peserta
  Spinner      Roda visual yang menampilkan kandidat
  Kandidat     Peserta yang belum mendapatkan nomor
  Nomor urut   Nomor berdasarkan urutan hasil pengundian
  Kategori     Kelompok perlombaan
  Pending      Peserta belum diundi
  Drawn        Peserta sudah mendapatkan nomor
  IndexedDB    Database lokal di browser
  Backup       Salinan data untuk pemulihan
  Restore      Pemulihan data dari backup
  Audit log    Catatan aktivitas sistem

------------------------------------------------------------------------

# 25. Penutup

Panyeppen Spin dirancang sebagai aplikasi lokal yang sederhana dalam
pengoperasian, tetapi tetap memperhatikan konsistensi data dan
keterlacakan hasil.

Prioritas utama pengembangan adalah memastikan proses pengundian per
kategori berjalan benar, setiap peserta hanya memperoleh satu nomor urut
aktif, hasil tersimpan secara konsisten, dan data dapat dipulihkan serta
diekspor.

Dokumen ini menjadi acuan utama pengembangan Panyeppen Spin MVP versi
1.0 untuk kegiatan Musabaqoh Qiroatul Kitab dalam rangka 2 Abad
Panyeppen.

**Nama proyek:** Panyeppen Spin\
**Versi:** 1.0.0\
**Dokumen:** PRD.md\
**Status:** Baseline untuk implementasi
