# Implementation Plan — Backend PPDB SPS / PAUD Qurrota A'yun

**Tech Stack:** Node.js (20+), Express.js, MySQL 8+ (`mysql2/promise` tanpa ORM), `bcryptjs`, `jsonwebtoken`, `multer`, `cors`, `dotenv`  
**Prinsip Kerja:** *Phase-gated delivery* — setiap phase harus diverifikasi sebelum lanjut ke phase berikutnya.

---

## 1. Struktur Arsitektur Folder Modular

Direkomendasikan menempatkan backend pada folder terpisah (misal `backend/` di root proyek atau direktori khusus sesuai persetujuan Phase 1):

```text
backend/
├── .env.example
├── .gitignore
├── package.json
├── src/
│   ├── app.js                         # Konfigurasi Express, CORS, JSON parser, routes, error handler
│   ├── server.js                      # Entry point HTTP server & graceful shutdown
│   ├── config/
│   │   ├── env.js                     # Validasi & export environment variables
│   │   └── db.js                      # Pool koneksi mysql2/promise & helper transaksi
│   ├── middleware/
│   │   ├── authMiddleware.js          # Verifikasi Bearer JWT & attach req.user
│   │   ├── roleMiddleware.js          # Guard hak akses berbasis user_role ('admin' | 'user')
│   │   ├── uploadMiddleware.js        # Konfigurasi Multer (PDF/JPG/PNG, maks 2 MB)
│   │   ├── notFoundMiddleware.js      # Handler route 404
│   │   └── errorMiddleware.js         # Global error handler & mapping AppError
│   ├── repositories/
│   │   ├── authRepository.js          # Query tabel users
│   │   ├── portalRepository.js        # Query school_profiles, ppdb_announcements, announcement_settings
│   │   ├── applicantRepository.js     # Query applicants, applicant_parents, applicant_documents
│   │   └── verificationRepository.js  # Query verification_logs & transaksi verifikasi
│   ├── services/
│   │   ├── authService.js             # Logika login, register, reset password, update profile
│   │   ├── portalService.js           # Logika konten portal publik, cek status, pengumuman
│   │   ├── applicantService.js        # Logika pendaftaran bertahap, validasi usia/NIK/HP, revisi berkas
│   │   ├── adminApplicantService.js   # Logika manajemen data, edit, hapus, detail admin
│   │   ├── verificationService.js     # Logika verifikasi dokumen, ubah status, audit log
│   │   └── reportService.js           # Logika dashboard summary, rekap laporan, dan generator CSV
│   ├── controllers/
│   │   ├── healthController.js        # GET /api/v1/health
│   │   ├── authController.js          # Endpoint /api/v1/auth/*
│   │   ├── portalController.js        # Endpoint /api/v1/public/*
│   │   ├── applicantController.js     # Endpoint /api/v1/applicants/*
│   │   └── adminController.js         # Endpoint /api/v1/admin/*
│   ├── routes/
│   │   ├── index.js                   # Aggregator /api/v1/*
│   │   ├── healthRoutes.js
│   │   ├── authRoutes.js
│   │   ├── publicRoutes.js
│   │   ├── applicantRoutes.js
│   │   └── adminRoutes.js
│   └── utils/
│       ├── response.js                # Helper sendSuccess() & sendError() amplop standar
│       ├── appError.js                # Custom AppError class dengan statusCode & code
│       ├── idGenerator.js             # Generator nomor registrasi QA-YYYY-NNN aman transaksi
│       ├── validators.js              # Helper validasi NIK 16 digit, nomor HP ID, usia PAUD, email
│       └── csvExporter.js             # Formatter ekspor CSV untuk laporan admin
└── uploads/                           # Penyimpanan lokal file unggahan (di-ignore git)
```

---

## 2. Rencana Implementasi Bertahap (Phase-Gated)

### Phase 0 — Source of Truth (SOT) Approval *(Saat Ini)*
- **Output:**
  - `sot_backend/database/demoData.sql`
  - `sot_backend/docs/prd.md`
  - `sot_backend/docs/implementation_plan.md`
  - `sot_backend/docs/API_SPECH.md`
  - `sot_backend/agent.md`
  - `EXECUTION_PROMPT_BACKEND_PHASE_1.md`
- **Gate:** Seluruh skema tabel, tipe kolom, nama endpoint, dan aturan bisnis disetujui oleh user sebelum penulisan kode backend dimulai.

---

### Phase 1 — Project Foundation & Database Pool
- **Ruang Lingkup:**
  - Inisialisasi `package.json` backend dengan dependensi inti (`express`, `mysql2`, `dotenv`, `cors`, `bcryptjs`, `jsonwebtoken`, `multer`).
  - Setup `src/config/env.js` dan `src/config/db.js` (`mysql2/promise` connection pool + helper `withTransaction`).
  - Setup `src/utils/response.js`, `src/utils/appError.js`, `src/middleware/notFoundMiddleware.js`, dan `src/middleware/errorMiddleware.js`.
  - Setup `src/app.js`, `src/server.js`, dan endpoint `GET /api/v1/health` (verifikasi `SELECT 1` ke MySQL).
  - Menyiapkan `.env.example` dan memastikan `demoData.sql` siap diimpor ke MySQL 8+.
- **Kriteria Lulus (Gate 1):**
  - Server berjalan tanpa error (`npm run dev` / `node src/server.js`).
  - `GET /api/v1/health` mengembalikan HTTP `200` dengan `{ success: true, data: { status: "ok", database: "connected" } }`.
  - **STOP** dan minta persetujuan user sebelum Phase 2.

---

### Phase 2 — Authentication, User Profile & Admin Dashboard Summary
- **Ruang Lingkup:**
  - Implementasi `authRepository`, `authService`, `authController`, `authRoutes`.
  - Endpoint:
    - `POST /api/v1/auth/register`
    - `POST /api/v1/auth/login`
    - `POST /api/v1/auth/forgot-password`
    - `GET /api/v1/auth/me`
    - `PUT /api/v1/auth/profile` (termasuk sinkronisasi kontak pada data pendaftar terkait milik user)
  - Middleware `authMiddleware.js` (verifikasi JWT) dan `roleMiddleware.js` (`admin` / `user`).
  - Endpoint `GET /api/v1/admin/dashboard` (ringkasan statistik pendaftar, rasio gender, keterisian kuota `60`, dan pendaftar terbaru).
  - Sinkronisasi seed password hash demo (`admin@qurrotayun.sch.id` / `demo123` dan `dewi.lestari@email.com` / `user123`).
- **Kriteria Lulus (Gate 2):**
  - Login admin dan user mengembalikan JWT valid.
  - Akses endpoint admin menggunakan token `user` ditolak dengan HTTP `403`.
  - Register, forgot password, update profile, dan dashboard summary teruji dan berjalan mulus.
  - **STOP** dan minta persetujuan user sebelum Phase 3.

---

### Phase 3 — Public Portal, Registration Flow & Document Upload/Revision
- **Ruang Lingkup:**
  - Implementasi `portalRepository`, `portalService`, `portalController`, `publicRoutes`.
  - Endpoint publik:
    - `GET /api/v1/public/portal` (profil sekolah, info beranda PPDB, dokumen wajib)
    - `GET /api/v1/public/status?q=...` (cek status pendaftaran berdasarkan ID registrasi atau nama)
    - `GET /api/v1/public/announcements?q=...` (cek status publikasi, daftar siswa diterima, & jadwal daftar ulang)
  - Implementasi `applicantRepository`, `applicantService`, `applicantController`, `applicantRoutes`, dan `uploadMiddleware.js`.
  - Endpoint wali terautentikasi:
    - `GET /api/v1/applicants/mine` (mendukung lebih dari 1 anak per akun)
    - `POST /api/v1/applicants` (transaksi SQL: generate `QA-2027-NNN`, insert `applicants`, insert `applicant_parents` father & mother, insert metadata `applicant_documents`, insert log awal ke `verification_logs`)
    - `GET /api/v1/applicants/:id` (detail / bukti pendaftaran dengan pengecekan kepemilikan)
    - `PUT /api/v1/applicants/:id/revision` (unggah ulang berkas perbaikan + reset status ke `Menunggu verifikasi` + catat log)
- **Kriteria Lulus (Gate 3):**
  - Validasi usia anak (2–6 tahun), NIK 16 digit, nomor WhatsApp (`08`/`62`), serta MIME/ukuran file berjalan akurat.
  - Nomor pendaftaran urut `QA-2027-001`, `QA-2027-002`, dst. tidak bertabrakan pada transaksi bersamaan.
  - Alur revisi dokumen oleh wali memperbarui status dan tercatat di `verification_logs`.
  - **STOP** dan minta persetujuan user sebelum Phase 4.

---

### Phase 4 — Admin Applicant Management, Verification & Audit Trail
- **Ruang Lingkup:**
  - Implementasi `adminApplicantService`, `verificationRepository`, `verificationService`, `adminController`, `adminRoutes`.
  - Endpoint admin pendaftar:
    - `GET /api/v1/admin/applicants` (query `search`, `status`, `gender`, `page`, `limit`)
    - `GET /api/v1/admin/applicants/:id` (detail lengkap anak, ayah, ibu, dokumen, dan riwayat log)
    - `PUT /api/v1/admin/applicants/:id` (edit data anak & orang tua oleh admin dalam transaksi SQL)
    - `DELETE /api/v1/admin/applicants/:id` (hapus data pendaftar beserta cascade parents/documents/logs)
    - `PATCH /api/v1/admin/applicants/:id/verify` (checklist dokumen `akta`, `kk`, `foto`, ubah `status`, isi `verificationNote`, sinkronkan `docs_status`, dan simpan ke `verification_logs`)
    - `GET /api/v1/admin/applicants/:id/logs` (riwayat verifikasi pendaftar)
- **Kriteria Lulus (Gate 4):**
  - Pencarian, filter status/gender, edit, hapus, dan verifikasi berjalan dengan validasi status enum yang ketat.
  - Setiap perubahan status verifikasi selalu menciptakan baris audit log di `verification_logs`.
  - **STOP** dan minta persetujuan user sebelum Phase 5.

---

### Phase 5 — PPDB Info Settings, Announcement Publication, Reports & CSV Export
- **Ruang Lingkup:**
  - Implementasi `reportService` dan endpoint admin lanjutan:
    - `PUT /api/v1/admin/ppdb-info` (ubah judul, periode, kuota, deskripsi beranda PPDB)
    - `PATCH /api/v1/admin/announcement-settings` (ubah konten surat kelulusan, tanggal surat, jadwal & lokasi daftar ulang, narahubung)
    - `PATCH /api/v1/admin/announcement-settings/publish` (toggle `is_published`)
    - `GET /api/v1/admin/reports` (rekap statistik + tabel terfilter status)
    - `GET /api/v1/admin/reports/export-csv` (unduh file CSV UTF-8 BOM berformat Excel)
- **Kriteria Lulus (Gate 5):**
  - Perubahan konten langsung tercermin pada endpoint `/api/v1/public/portal` dan `/api/v1/public/announcements`.
  - File CSV dapat diunduh dengan header `Content-Type: text/csv; charset=utf-8` dan berisi kolom lengkap sesuai `src/utils/exportCsv.js`.
  - **STOP** dan minta persetujuan user sebelum Phase 6.

---

### Phase 6 — Final Verification & Handover
- **Ruang Lingkup:**
  - Pengujian menyeluruh seluruh endpoint `/api/v1/*` (happy path, validation error, auth/role error, 404, transaksi rollback).
  - Audit keamanan kode: pastikan 0 penggunaan ORM dan 0 *string concatenation* pada kueri SQL.
  - Penyusunan ringkasan integrasi dengan front-end React (`AppContext.jsx`).
- **Kriteria Lulus (Gate 6):**
  - Seluruh checklist verifikasi lulus tanpa error.
