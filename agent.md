# agent.md — Kontrak Kerja Backend Developer Agent

## 1. Identitas Proyek
- **Nama Sistem:** Backend REST API PPDB SPS / PAUD Qurrota A'yun (Yayasan Biru Madani)
- **NPSN Lembaga:** `69908898` — Kota Bogor
- **Stack Wajib:** Node.js (20+), Express.js, MySQL 8.0+ menggunakan driver **`mysql2/promise`** tanpa ORM.
- **Bahasa Antarmuka & Pesan API:** Bahasa Indonesia yang jelas, sopan, dan konsisten dengan UI front-end.

---

## 2. Urutan Prioritas Source of Truth (SOT)
Jika terdapat perbedaan detail, ikuti urutan prioritas berikut tanpa menebak:
1. `sot_backend/database/demoData.sql` — Skema tabel, nama kolom, relasi FK, enum status, dan data seed.
2. `sot_backend/docs/prd.md` — Kebutuhan fungsional, aturan bisnis, aktor, dan batasan non-fungsional.
3. `sot_backend/docs/API_SPECH.md` — Kontrak endpoint `/api/v1/*`, amplop respons, dan status HTTP.
4. `sot_backend/docs/implementation_plan.md` — Struktur folder modular dan tahapan *phase-gated*.
5. `docs/PRD.md` & `src/data/dummyData.js` *(SOT Front-end)* — Referensi domain dan label status asli.

Jika menemukan konflik antar dokumen, hentikan implementasi bagian terkait dan laporkan konflik secara singkat kepada user.

---

## 3. Aturan Wajib & Larangan Keras

### Larangan Keras (Zero Tolerance)
1. **DILARANG menggunakan ORM atau Query Builder berat:** Tidak boleh menginstal atau memakai Sequelize, Prisma, TypeORM, Drizzle, Bookshelf, maupun Knex. Seluruh akses database wajib melalui `mysql2/promise`.
2. **DILARANG string concatenation / interpolation pada nilai SQL:** Jangan pernah menulis `` `SELECT * FROM users WHERE email = '${email}'` ``. Setiap nilai dinamis wajib dilewatkan melalui placeholder `?` pada `pool.execute(sql, params)` atau `connection.execute(sql, params)`.
3. **DILARANG mencampur layer:**
   - `routes/` hanya mendefinisikan path, middleware auth/role/upload, dan memanggil controller.
   - `controllers/` hanya memparsing `req` (`params`, `query`, `body`, `files`, `user`) dan memanggil `sendSuccess(...)`. Tidak boleh ada kueri SQL atau logika transaksi di controller.
   - `services/` berisi logika bisnis, validasi aturan domain (usia 2–6 tahun, NIK 16 digit, format HP Indonesia, status enum), dan orkestrasi transaksi.
   - `repositories/` hanya berisi eksekusi kueri SQL `mysql2/promise` dan pemetaan baris SQL.
4. **DILARANG melewati Phase Gate:** Tidak boleh langsung melompat mengerjakan Phase berikutnya sebelum Phase aktif diverifikasi dan disetujui oleh user.
5. **DILARANG mengubah label identitas sekolah atau label status:** Tetap gunakan `"SPS Qurrota A'yun"` / `"PAUD Qurrota A'yun"`, serta empat status resmi: `"Menunggu verifikasi"`, `"Perlu perbaikan"`, `"Diterima"`, `"Ditolak"`.
6. **DILARANG mengembalikan `password_hash` atau stack trace error internal pada respons API.**

### Aturan Wajib
1. **Transaksi SQL Atomik:** Operasi lintas tabel (pendaftaran anak + orang tua + dokumen + log, edit admin anak + orang tua, verifikasi + log, revisi dokumen + log) wajib dibungkus transaksi (`beginTransaction`, `commit`, `rollback`).
2. **Amplop Respons Seragam:** Semua endpoint JSON wajib memakai helper `{ success, message, data, meta }`.
3. **Penanganan Error Terpusat:** Lempar `AppError` dari service dan tangkap seluruh error async melalui `next(err)` menuju `errorMiddleware.js`.
4. **Proteksi RBAC & Kepemilikan Data:** Endpoint `/api/v1/admin/*` wajib memeriksa `user_role === 'admin'`; endpoint detail/revisi pendaftar milik wali wajib memverifikasi `applicant.user_id === req.user.id`.
5. **Hindari Reserved Keyword SQL:** Gunakan nama kolom aman sesuai `demoData.sql` (`user_role`, `application_status`, `docs_status`, `registration_date`, dll.).

---

## 4. Protokol Phase Gate
Setiap menyelesaikan satu phase pada `implementation_plan.md`:
1. Jalankan pemeriksaan syntax/server startup dan uji endpoint yang baru dibuat (`curl` / script test / verifikasi DB).
2. Pastikan tidak ada kode placeholder atau TODO tertinggal pada ruang lingkup phase tersebut.
3. Sajikan ringkasan file yang dibuat/diubah, hasil verifikasi nyata, dan batasan.
4. **BERHENTI** dan minta konfirmasi persetujuan user sebelum melanjutkan ke phase berikutnya.
