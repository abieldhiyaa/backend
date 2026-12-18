# Backend PRD — Sistem Informasi PPDB SPS / PAUD Qurrota A'yun

**Versi:** 1.0  
**Status:** Source of Truth (Menunggu Persetujuan Phase 0)  
**Lembaga:** Yayasan Biru Madani — SPS Qurrota A'yun (NPSN: 69908898), Kota Bogor  
**Tech Stack:** Node.js, Express.js, MySQL 8+ (`mysql2/promise`, tanpa ORM)

---

## 1. Product Vision
Menyediakan layanan REST API yang aman, terstruktur, dan konsisten untuk mendukung seluruh alur Penerimaan Peserta Didik Baru (PPDB) SPS / PAUD Qurrota A'yun secara persisten pada basis data MySQL, menggantikan penyimpanan sementara berbasis memori (*in-memory dummy state*) pada prototipe front-end React + Vite.

---

## 2. Problem Statement
Pada versi prototipe front-end saat ini (`src/context/AppContext.jsx` dan `src/data/dummyData.js`):
1. Seluruh data akun pengguna, calon peserta didik, berkas persyaratan, serta pengaturan pengumuman hanya tersimpan di memori browser dan hilang saat halaman dimuat ulang (*hard refresh*).
2. Autentikasi dan reset kata sandi masih berupa pencocokan string *plain-text* di sisi klien tanpa hashing maupun token sesi.
3. Tidak tersedia pencatatan riwayat verifikasi berkas (*audit trail*) saat panitia memperbarui status pendaftar atau saat wali mengunggah dokumen perbaikan.
4. Pengelolaan kuota, publikasi pengumuman, dan pelaporan belum terpusat di sisi server.

---

## 3. Goals & Non-Goals

### Goals
- Menyediakan REST API `/api/v1/*` yang selaras 100% dengan struktur data dan alur antarmuka front-end React yang sudah ada.
- Memisahkan tanggung jawab kode secara bersih (*Routes → Controllers → Services → Repositories*) dengan kueri SQL murni menggunakan `mysql2/promise` dan *prepared statements*.
- Menjamin integritas data pendaftaran, data orang tua (ayah & ibu), dokumen, serta log verifikasi melalui transaksi SQL (`BEGIN` / `COMMIT` / `ROLLBACK`).
- Menerapkan autentikasi JWT Bearer dan otorisasi berbasis peran (`admin` dan `user`).

### Non-Goals
- Tidak menggunakan ORM (seperti Sequelize, Prisma, TypeORM, atau Knex).
- Tidak membangun layanan pengiriman email/WhatsApp pihak ketiga secara otomatis (tetap menggunakan kontak narahubung/WhatsApp sekolah).
- Tidak mencakup modul pembayaran SPP/uang pangkal, presensi harian, atau sistem akademik pasca-daftar ulang.
- Tidak membangun generator PDF *server-side* (cetak bukti pendaftaran, surat kelulusan, dan laporan tetap memanfaatkan tampilan cetak browser / ekspor CSV dari data API).

---

## 4. Target Consumer / Actor

| Aktor | Nilai `user_role` | Deskripsi & Hak Akses |
| :--- | :--- | :--- |
| **Pengunjung Publik** | *(tanpa token)* | Mengakses profil sekolah, informasi PPDB beranda, cek status pendaftaran berdasarkan nomor registrasi/nama, dan pengumuman hasil seleksi (jika `is_published = 1`). |
| **Orang Tua / Wali** | `user` | Registrasi akun, login, reset kata sandi, ubah profil wali, mendaftarkan satu atau lebih calon murid (mendukung anak kembar/kakak-beradik), memantau status di Dashboard Wali, melihat bukti pendaftaran, dan mengunggah ulang dokumen perbaikan. |
| **Admin / Panitia PPDB** | `admin` | Login portal admin, melihat ringkasan statistik & rasio kuota, mencari/memfilter/mengedit/menghapus data pendaftar, memverifikasi berkas & menetapkan status seleksi + catatan verifikator, mengelola konten informasi PPDB & pengaturan pengumuman, serta mengakses laporan & ekspor CSV. |

---

## 5. Database Schema Overview
Skema lengkap didefinisikan pada `sot_backend/database/demoData.sql` untuk MySQL 8.0+ (InnoDB, `utf8mb4_unicode_ci`):

1. **`school_profiles`** — Menyimpan profil resmi lembaga (`foundation_name`, `school_name`, `school_level`, `full_address`, `sk_yayasan`, `operational_license`, `npsn`, `email`, `phone`, `city`).
2. **`users`** — Menyimpan akun pengguna (`id`, `full_name`, `email`, `password_hash`, `user_role` `'admin'|'user'`, `phone`).
3. **`ppdb_announcements`** — Menyimpan konten informasi beranda PPDB (`title`, `period_text`, `quota_text`, `quota_limit`, `description_text`).
4. **`announcement_settings`** — Menyimpan status publikasi dan jadwal daftar ulang (`is_published`, `title`, `announcement_date`, `re_registration_period`, `re_registration_place`, `contact_person`).
5. **`required_document_types`** — Master dokumen wajib (`akta`, `kk`, `foto`).
6. **`applicants`** — Data utama calon peserta didik dengan primary key berformat `QA-YYYY-NNN`, relasi ke `users`, biodata anak (`nik`, `nickname`, `birth_place`, `birth_date`, `gender`, `child_order`, `total_siblings`, `height_cm`, `weight_kg`, `hobby`, `medical_history`, `school_year`), ringkasan kontak wali, serta `application_status` (`Menunggu verifikasi`, `Perlu perbaikan`, `Diterima`, `Ditolak`), `docs_status` (`Lengkap`, `Belum lengkap`), dan `verification_note`.
7. **`applicant_parents`** — Data detail Ayah (`father`) dan Ibu (`mother`) untuk setiap pendaftar (`full_name`, `birth_info`, `occupation`, `education_level`, `phone`, `address`).
8. **`applicant_documents`** — Metadata dokumen terunggah (`doc_key`, `file_name`, `storage_path`, `mime_type`, `file_size_bytes`, `is_valid_checked`, `revision_note`).
9. **`verification_logs`** — Audit trail setiap perubahan status seleksi atau unggah ulang berkas perbaikan oleh wali murid.

---

## 6. Functional Requirements

| Kode | Modul | Kebutuhan Fungsional |
| :--- | :--- | :--- |
| **FR-01** | **Health & System** | Menyediakan endpoint `GET /api/v1/health` untuk memeriksa status server API dan koneksi pool MySQL. |
| **FR-02** | **Autentikasi** | Pengguna dapat login menggunakan `email` + `password` dan memperoleh token JWT beserta profil akun (`admin` atau `user`). |
| **FR-03** | **Registrasi Wali** | Calon orang tua/wali dapat mendaftar akun baru (`full_name`, `phone`, `email`, `password`, `confirmPassword`) dengan validasi email unik dan minimal 6 karakter sandi. |
| **FR-04** | **Reset Kata Sandi** | Mendukung pemulihan kata sandi akun terdaftar (validasi email terdaftar, sandi baru minimal 6 karakter, dan kecocokan konfirmasi). |
| **FR-05** | **Profil & Multi-Anak** | Akun wali yang login dapat mengambil profil diri (`GET /auth/me`), memperbarui profil (`PUT /auth/profile`), serta melihat seluruh calon murid yang terkait dengan `user_id` miliknya. |
| **FR-06** | **Portal Publik & Cek Status** | Pengunjung dapat mengambil profil sekolah, informasi PPDB, status publikasi pengumuman, daftar siswa diterima (saat dipublikasikan), dan mencari status pendaftaran berdasarkan nomor registrasi atau nama siswa. |
| **FR-07** | **Pendaftaran Calon Murid** | Wali yang terautentikasi dapat mengirim formulir pendaftaran 3 tahap (Data Anak, Data Ayah & Ibu, Dokumen Persyaratan). Backend memvalidasi usia anak PAUD (2–6 tahun per acuan 1 Juli tahun ajaran), NIK 16 digit (jika diisi), format nomor WhatsApp Indonesia (`08`/`62`), dan men-generate nomor registrasi urut `QA-2027-NNN` dalam transaksi SQL. |
| **FR-08** | **Bukti Pendaftaran** | Pemilik akun (atau admin) dapat mengambil detail lengkap calon murid beserta data orang tua & metadata berkas untuk dicetak sebagai Bukti Pendaftaran resmi. |
| **FR-09** | **Revisi Berkas oleh Wali** | Jika status pendaftar `Perlu perbaikan`, wali pemilik pendaftaran dapat mengunggah ulang/memperbarui dokumen dan catatan perbaikan; status otomatis kembali ke `Menunggu verifikasi` dan tercatat di `verification_logs`. |
| **FR-10** | **Dashboard Admin** | Admin memperoleh agregasi statistik: `total`, `menunggu`, `diterima`, `perbaikan`, `ditolak`, rasio `lakiLaki` vs `perempuan`, keterisian kuota (`quota_limit`), dan daftar pendaftar terbaru. |
| **FR-11** | **Pengelolaan Data Admin** | Admin dapat melihat daftar pendaftar dengan pencarian (`search`), filter `status`, filter `gender`, dan paginasi, serta melihat detail, mengedit data anak/orang tua, dan menghapus data pendaftar. |
| **FR-12** | **Verifikasi & Audit Trail** | Admin dapat memverifikasi dokumen (`akta`, `kk`, `foto`), memperbarui `application_status`, `docs_status`, dan `verification_note` dalam transaksi atomik yang sekaligus menulis entri ke `verification_logs`. |
| **FR-13** | **Pengaturan Informasi & Pengumuman** | Admin dapat mengubah konten informasi beranda PPDB (`ppdb_announcements`), mengubah jadwal/lokasi/narahubung daftar ulang (`announcement_settings`), dan men-toggle status publikasi (`Terpublikasi` / `Draft`). |
| **FR-14** | **Laporan & Ekspor CSV** | Admin dapat mengambil data rekapitulasi terfilter berdasarkan status (`Semua`, `Diterima`, `Menunggu`, `Perlu Perbaikan`, `Ditolak`) dalam format JSON maupun unduhan CSV siap buka di Excel. |

---

## 7. Non-Functional Requirements

1. **Keamanan Kueri Basis Data (SQL Injection Prevention):** Seluruh interaksi database wajib memakai *parameterized queries* (`pool.execute(sql, params)`) melalui `mysql2/promise`. Penggabungan string (*string concatenation / template interpolation*) untuk nilai input dilarang keras.
2. **Integritas Transaksi:** Operasi penulisan lintas tabel (registrasi calon murid baru, verifikasi status + log, revisi dokumen + log, pembaruan data anak + orang tua) wajib memakai `connection.beginTransaction()`, `commit()`, dan `rollback()`.
3. **Autentikasi & Otorisasi:**
   - Kata sandi di-hash menggunakan `bcryptjs` (salt round minimal 10).
   - Token akses menggunakan JWT (`jsonwebtoken`) pada header `Authorization: Bearer <token>`.
   - Endpoint `/api/v1/admin/*` wajib melewati middleware `authenticate` dan `authorizeRoles('admin')`.
   - Endpoint milik wali wajib memverifikasi kepemilikan data (`applicant.user_id === req.user.id` atau `req.user.role === 'admin'`).
4. **Format Respons Seragam:** Seluruh endpoint wajib mengembalikan struktur JSON amplop standar:
   ```json
   {
     "success": true,
     "message": "Pesan deskriptif berbahasa Indonesia",
     "data": {},
     "meta": null
   }
   ```
5. **Penanganan Error Terpusat:** Kesalahan validasi (`400`), autentikasi (`401`), otorisasi (`403`), data tidak ditemukan (`404`), konflik duplikasi (`409`), dan galat server (`500`) diproses melalui *global error handler middleware* tanpa membocorkan *stack trace* pada mode produksi.
6. **Validasi Input & Upload Berkas:** Batas ukuran unggahan file maksimal 2 MB dengan tipe MIME yang diizinkan (`application/pdf`, `image/jpeg`, `image/png`) sesuai antarmuka front-end (`RegistrationForm.jsx`).
7. **Konsistensi Bahasa & Label:** Seluruh pesan API dan label status (`Menunggu verifikasi`, `Perlu perbaikan`, `Diterima`, `Ditolak`, `Lengkap`, `Belum lengkap`) konsisten menggunakan Bahasa Indonesia sesuai SOT front-end.
