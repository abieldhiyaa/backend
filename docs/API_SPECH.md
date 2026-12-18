# REST API Specification — PPDB SPS / PAUD Qurrota A'yun

**Base URL:** `http://localhost:5000/api/v1`  
**Format Payload:** `application/json` (kecuali endpoint upload dokumen `multipart/form-data` dan ekspor CSV `text/csv`)  
**Skema Autentikasi:** `Authorization: Bearer <jwt_token>`

---

## 1. Standard Response Envelope

Setiap respons JSON dari seluruh endpoint wajib menggunakan struktur amplop seragam berikut:

### Respons Sukses
```json
{
  "success": true,
  "message": "Data berhasil diambil.",
  "data": {},
  "meta": null
}
```
*(Jika endpoint memiliki paginasi, `meta` berisi `{ "page": 1, "limit": 10, "total": 25, "totalPages": 3 }`; jika tidak, `meta: null`.)*

### Respons Error
```json
{
  "success": false,
  "message": "Email atau kata sandi tidak sesuai.",
  "data": null,
  "meta": {
    "code": "INVALID_CREDENTIALS",
    "details": []
  }
}
```

---

## 2. HTTP Status Codes

| Kode | Arti | Penggunaan |
| :--- | :--- | :--- |
| `200` | OK | Permintaan GET, PUT, PATCH, DELETE berhasil. |
| `201` | Created | Pembuatan akun atau pendaftaran calon murid baru berhasil. |
| `400` | Bad Request | Validasi input gagal (field wajib kosong, NIK bukan 16 digit, usia di luar 2–6 tahun, tipe file tidak valid). |
| `401` | Unauthorized | Token JWT tidak ada, kedaluwarsa, tidak valid, atau kredensial login salah. |
| `403` | Forbidden | Peran (`user_role`) tidak memiliki hak akses atau mencoba mengakses data pendaftar milik akun lain. |
| `404` | Not Found | Endpoint atau ID resource (`QA-2027-XXX`, email, user) tidak ditemukan. |
| `409` | Conflict | Email sudah terdaftar saat registrasi. |
| `500` | Internal Server Error | Kegagalan tak terduga pada server atau koneksi database. |

---

## 3. Health Check

### `GET /api/v1/health`
Memeriksa kesehatan server Express dan konektivitas pool MySQL. *(Publik)*

**Response `200 OK`:**
```json
{
  "success": true,
  "message": "Server backend PPDB SPS Qurrota A'yun berjalan normal.",
  "data": {
    "status": "ok",
    "service": "ppdb-qurrota-ayun-api",
    "database": "connected",
    "timestamp": "2027-01-10T08:30:00.000Z"
  },
  "meta": null
}
```

---

## 4. Authentication & Profile (`/api/v1/auth`)

### `POST /api/v1/auth/register`
Mendaftarkan akun Orang Tua / Wali baru (`user_role = 'user'`). *(Publik)*

**Request Body:**
```json
{
  "name": "Bapak Rahmat Hidayat",
  "phone": "081234567890",
  "email": "rahmat@email.com",
  "password": "user123",
  "confirmPassword": "user123"
}
```

**Response `201 Created`:**
```json
{
  "success": true,
  "message": "Akun berhasil dibuat! Selamat datang di dashboard orang tua/wali.",
  "data": {
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "user": {
      "id": "u-1736497800000",
      "name": "Bapak Rahmat Hidayat",
      "email": "rahmat@email.com",
      "role": "user",
      "phone": "081234567890",
      "applicantIds": []
    }
  },
  "meta": null
}
```

---

### `POST /api/v1/auth/login`
Autentikasi Admin Sekolah atau Orang Tua / Wali. *(Publik)*

**Request Body:**
```json
{
  "email": "admin@qurrotayun.sch.id",
  "password": "demo123"
}
```

**Response `200 OK`:**
```json
{
  "success": true,
  "message": "Selamat datang di Portal Admin PPDB SPS Qurrota A'yun.",
  "data": {
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "user": {
      "id": "u-admin",
      "name": "Administrator PPDB",
      "email": "admin@qurrotayun.sch.id",
      "role": "admin",
      "phone": "0812-9988-7766",
      "applicantIds": []
    }
  },
  "meta": null
}
```

---

### `POST /api/v1/auth/forgot-password`
Mengatur ulang kata sandi akun berdasarkan email terdaftar. *(Publik)*

**Request Body:**
```json
{
  "email": "dewi.lestari@email.com",
  "newPassword": "user1234",
  "confirmPassword": "user1234"
}
```

**Response `200 OK`:**
```json
{
  "success": true,
  "message": "Kata sandi berhasil diperbarui! Silakan masuk dengan kata sandi baru.",
  "data": null,
  "meta": null
}
```

---

### `GET /api/v1/auth/me`
Mengambil profil pengguna yang sedang login beserta daftar `applicantIds` miliknya. *(Auth: `admin` | `user`)*

**Response `200 OK`:**
```json
{
  "success": true,
  "message": "Profil pengguna berhasil diambil.",
  "data": {
    "id": "u-dewi",
    "name": "Dewi Lestari",
    "email": "dewi.lestari@email.com",
    "role": "user",
    "phone": "0812-3456-7890",
    "applicantIds": ["QA-2027-001"]
  },
  "meta": null
}
```

---

### `PUT /api/v1/auth/profile`
Memperbarui nama, nomor telepon, dan email akun wali serta menyinkronkan kontak pada data pendaftar terkait milik akun tersebut. *(Auth: `admin` | `user`)*

**Request Body:**
```json
{
  "name": "Ibu Dewi Lestari",
  "phone": "081234567899",
  "email": "dewi.lestari@email.com"
}
```

**Response `200 OK`:**
```json
{
  "success": true,
  "message": "Profil berhasil diperbarui!",
  "data": {
    "id": "u-dewi",
    "name": "Ibu Dewi Lestari",
    "email": "dewi.lestari@email.com",
    "role": "user",
    "phone": "081234567899"
  },
  "meta": null
}
```

---

## 5. Public Portal & Status Check (`/api/v1/public`)

### `GET /api/v1/public/portal`
Mengambil data profil lembaga, konten informasi beranda PPDB, pengaturan publikasi ringkas, dan daftar dokumen persyaratan wajib. *(Publik)*

**Response `200 OK`:**
```json
{
  "success": true,
  "message": "Data portal publik PPDB berhasil diambil.",
  "data": {
    "schoolProfile": {
      "foundation": "YAYASAN BIRU MADANI",
      "name": "SPS QURROTA A'YUN",
      "level": "Satuan PAUD Sejenis (SPS)",
      "address": "Jl. K.H. Sholeh Iskandar, Perum Griya Cimanggu Indah C-14, RT.004/003, Kelurahan Kedung Badak, Kecamatan Tanah Sareal, Kota Bogor",
      "skYayasan": "AHU-5234.AH.01.04.Tahun 2012",
      "operationalLicense": "425.74-BPPTPM-X/2012",
      "npsn": "69908898",
      "email": "spsqurrotaayun6@gmail.com",
      "phone": "0812-3456-7890",
      "city": "Kota Bogor"
    },
    "announcement": {
      "title": "Penerimaan Murid Baru SPS Qurrota A'yun 2027/2028",
      "period": "1 Oktober 2026 – 31 Januari 2027",
      "quota": "60 peserta didik",
      "quotaLimit": 60,
      "description": "Mari tumbuh, belajar, dan bermain bersama SPS Qurrota A'yun dalam lingkungan yang ceria, islami, aman, dan menyenangkan."
    },
    "requiredDocs": [
      { "key": "akta", "label": "Akta kelahiran anak", "isRequired": true },
      { "key": "kk", "label": "Kartu Keluarga (KK)", "isRequired": true },
      { "key": "foto", "label": "Pas foto anak (3x4)", "isRequired": true }
    ]
  },
  "meta": null
}
```

---

### `GET /api/v1/public/status?q=QA-2027-001`
Mencari status pendaftaran calon murid berdasarkan nomor registrasi (`id`) atau potongan nama siswa (`full_name`). *(Publik)*

**Response `200 OK`:**
```json
{
  "success": true,
  "message": "Status pendaftaran ditemukan.",
  "data": {
    "id": "QA-2027-001",
    "name": "Aisyah Putri Ramadhani",
    "nickname": "Aisyah",
    "parent": "Dewi Lestari",
    "schoolYear": "2027/2028",
    "date": "2027-01-10",
    "status": "Menunggu verifikasi",
    "docs": "Lengkap",
    "verificationNote": "Formulir pendaftaran murid baru telah diterima dan masuk ke antrean verifikasi berkas."
  },
  "meta": null
}
```

---

### `GET /api/v1/public/announcements?q=`
Mengambil pengaturan pengumuman seleksi, daftar siswa berstatus `Diterima` (bila `isPublished = true`), dan hasil pencarian opsional `q`. *(Publik)*

**Response `200 OK`:**
```json
{
  "success": true,
  "message": "Data pengumuman seleksi berhasil diambil.",
  "data": {
    "announcementSettings": {
      "isPublished": true,
      "title": "Pengumuman Hasil Seleksi Murid Baru TA 2027/2028",
      "announcementDate": "15 Januari 2027",
      "reRegistrationPeriod": "1 - 10 Februari 2027",
      "reRegistrationPlace": "Sekretariat SPS Qurrota A'yun, Perum Griya Cimanggu Indah C-14, RT.004/003, Kedung Badak, Tanah Sareal, Kota Bogor (Pukul 08.00 - 12.00 WIB)",
      "contactPerson": "Ustadzah / Panitia PPDB (0812-3456-7890)"
    },
    "acceptedApplicants": [
      {
        "id": "QA-2027-001",
        "name": "Aisyah Putri Ramadhani",
        "gender": "Perempuan",
        "parent": "Dewi Lestari",
        "schoolYear": "2027/2028",
        "status": "Diterima"
      }
    ],
    "searchResult": null
  },
  "meta": null
}
```

---

## 6. User / Wali Murid Applicants (`/api/v1/applicants`)

### `GET /api/v1/applicants/mine`
Mengambil seluruh data pendaftaran anak yang dimiliki oleh akun wali yang sedang login. *(Auth: `user`)*

**Response `200 OK`:**
```json
{
  "success": true,
  "message": "Daftar pendaftaran akun Anda berhasil diambil.",
  "data": [
    {
      "id": "QA-2027-001",
      "userId": "u-dewi",
      "name": "Aisyah Putri Ramadhani",
      "nik": "3271041205220001",
      "nickname": "Aisyah",
      "birthPlace": "Bogor",
      "birthDate": "2022-05-12",
      "birth": "Bogor, 2022-05-12",
      "gender": "Perempuan",
      "childOrder": 1,
      "totalSiblings": 2,
      "height": 102,
      "weight": 15.5,
      "hobby": "Menggambar",
      "medicalHistory": "Tidak ada",
      "schoolYear": "2027/2028",
      "father": {
        "name": "Budi Santoso",
        "birthPlace": "Bogor, 12 Juni 1986",
        "job": "Karyawan Swasta",
        "education": "S1",
        "phone": "081234567891",
        "address": "Perum Griya Cimanggu Indah Blok B-2, Bogor"
      },
      "mother": {
        "name": "Dewi Lestari",
        "birthPlace": "Bogor, 20 September 1989",
        "job": "Ibu Rumah Tangga",
        "education": "S1",
        "phone": "081234567890",
        "address": "Perum Griya Cimanggu Indah Blok B-2, Bogor"
      },
      "parent": "Dewi Lestari",
      "phone": "081234567890",
      "email": "dewi.lestari@email.com",
      "address": "Perum Griya Cimanggu Indah Blok B-2, Bogor",
      "date": "2027-01-10",
      "status": "Menunggu verifikasi",
      "docs": "Lengkap",
      "age": "5 tahun 1 bulan",
      "verificationNote": "Formulir pendaftaran murid baru telah diterima dan masuk ke antrean verifikasi berkas.",
      "files": {
        "akta": "akta_aisyah.pdf",
        "kk": "kk_keluarga.pdf",
        "foto": "foto_aisyah.jpg"
      }
    }
  ],
  "meta": null
}
```

---

### `POST /api/v1/applicants`
Mengirim formulir pendaftaran murid baru (mendukung `multipart/form-data` untuk unggah `akta`, `kk`, `foto` atau `application/json` metadata). *(Auth: `user`)*

**Request (`multipart/form-data` atau JSON field):**
- Data Anak: `name`, `nik` (opsional, 16 digit jika diisi), `nickname`, `birthPlace`, `birthDate` (`YYYY-MM-DD`, usia 2–6 tahun per 1 Juli 2027), `gender` (`Perempuan` | `Laki-laki`), `childOrder`, `totalSiblings`, `height`, `weight`, `hobby`, `medicalHistory`, `schoolYear`.
- Data Orang Tua (`father` & `mother` JSON string/object): `fatherName`, `fatherBirthPlace`, `fatherJob`, `fatherEducation`, `fatherPhone`, `fatherAddress`, `motherName`, `motherBirthPlace`, `motherJob`, `motherEducation`, `motherPhone`, `motherAddress`.
- File opsional/syarat: `akta`, `kk`, `foto` (maks 2 MB per file; `.pdf`, `.jpg`, `.jpeg`, `.png`).

**Response `201 Created`:**
```json
{
  "success": true,
  "message": "Formulir pendaftaran murid baru SPS Qurrota A'yun berhasil dikirim.",
  "data": {
    "id": "QA-2027-001",
    "status": "Menunggu verifikasi",
    "docs": "Lengkap",
    "registrationDate": "2027-01-10",
    "applicant": {
      "id": "QA-2027-001",
      "name": "Aisyah Putri Ramadhani"
    }
  },
  "meta": null
}
```

---

### `GET /api/v1/applicants/:id`
Mengambil detail lengkap pendaftar (untuk Bukti Pendaftaran & tampilan detail wali). Hanya boleh diakses pemilik `user_id` atau `admin`. *(Auth: `user` | `admin`)*

**Response `200 OK`:** Struktur objek `applicant` lengkap beserta `father`, `mother`, `files`, dan `schoolProfile`.

---

### `PUT /api/v1/applicants/:id/revision`
Mengunggah ulang/memperbarui berkas perbaikan oleh wali ketika status pendaftar `Perlu perbaikan`. Mengubah status kembali ke `Menunggu verifikasi` dan menambah entri di `verification_logs`. *(Auth: `user`)*

**Request (`multipart/form-data` atau JSON):**
- File: `akta`, `kk`, `foto` (salah satu atau semua yang diperbarui)
- `revisionNote`: `"Sudah mengunggah ulang scan KK yang lebih jelas."`

**Response `200 OK`:**
```json
{
  "success": true,
  "message": "Berkas perbaikan untuk QA-2027-001 berhasil dikirim! Status kembali Menunggu verifikasi.",
  "data": {
    "id": "QA-2027-001",
    "status": "Menunggu verifikasi",
    "docs": "Lengkap",
    "verificationNote": "Sudah mengunggah ulang scan KK yang lebih jelas."
  },
  "meta": null
}
```

---

## 7. Admin Portal (`/api/v1/admin`)
Seluruh endpoint di bawah prefix `/api/v1/admin` wajib menggunakan token JWT dengan `user_role = 'admin'`.

### `GET /api/v1/admin/dashboard`
Mengambil statistik agregasi dashboard admin, keterisian kuota, dan 5 pendaftar terbaru.

**Response `200 OK`:**
```json
{
  "success": true,
  "message": "Ringkasan dashboard admin berhasil diambil.",
  "data": {
    "stats": {
      "total": 12,
      "menunggu": 4,
      "diterima": 5,
      "perbaikan": 2,
      "ditolak": 1,
      "lakiLaki": 6,
      "perempuan": 6
    },
    "quota": {
      "limit": 60,
      "accepted": 5,
      "remaining": 55
    },
    "announcementSettings": {
      "isPublished": true
    },
    "recentApplicants": []
  },
  "meta": null
}
```

---

### `GET /api/v1/admin/applicants?search=&status=Semua%20status&gender=Semua&page=1&limit=20`
Mengambil daftar seluruh pendaftar dengan filter pencarian (`name`, `id`, `parent`, `father`, `mother`), filter status, filter jenis kelamin, dan paginasi.

**Response `200 OK`:**
```json
{
  "success": true,
  "message": "Daftar pendaftar berhasil diambil.",
  "data": [],
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 0,
    "totalPages": 0
  }
}
```

---

### `GET /api/v1/admin/applicants/:id`
Mengambil detail lengkap satu pendaftar beserta data orang tua, dokumen, dan riwayat log verifikasi.

---

### `PUT /api/v1/admin/applicants/:id`
Memperbarui biodata anak dan data ayah/ibu oleh admin dalam transaksi SQL.

**Request Body:**
```json
{
  "name": "Aisyah Putri Ramadhani",
  "nik": "3271041205220001",
  "nickname": "Aisyah",
  "birthPlace": "Bogor",
  "birthDate": "2022-05-12",
  "gender": "Perempuan",
  "address": "Perum Griya Cimanggu Indah Blok B-2, Bogor",
  "father": {
    "name": "Budi Santoso",
    "phone": "081234567891"
  },
  "mother": {
    "name": "Dewi Lestari",
    "phone": "081234567890"
  }
}
```

**Response `200 OK`:**
```json
{
  "success": true,
  "message": "Data pendaftar QA-2027-001 berhasil diperbarui.",
  "data": { "id": "QA-2027-001" },
  "meta": null
}
```

---

### `DELETE /api/v1/admin/applicants/:id`
Menghapus data pendaftar beserta relasi orang tua, dokumen, dan log verifikasi (`ON DELETE CASCADE`).

**Response `200 OK`:**
```json
{
  "success": true,
  "message": "Data pendaftar QA-2027-001 telah dihapus.",
  "data": null,
  "meta": null
}
```

---

### `PATCH /api/v1/admin/applicants/:id/verify`
Memverifikasi checklist dokumen (`akta`, `kk`, `foto`), mengubah status seleksi, dan menyimpan catatan verifikator secara atomik ke `applicants`, `applicant_documents`, dan `verification_logs`.

**Request Body:**
```json
{
  "status": "Diterima",
  "verificationNote": "Seluruh dokumen lengkap dan valid.",
  "docChecks": {
    "akta": true,
    "kk": true,
    "foto": true
  }
}
```

**Response `200 OK`:**
```json
{
  "success": true,
  "message": "Verifikasi QA-2027-001 berhasil disimpan (Diterima).",
  "data": {
    "id": "QA-2027-001",
    "status": "Diterima",
    "docs": "Lengkap",
    "verificationNote": "Seluruh dokumen lengkap dan valid."
  },
  "meta": null
}
```

---

### `GET /api/v1/admin/applicants/:id/logs`
Mengambil histori perubahan status dan catatan verifikasi dari tabel `verification_logs`.

**Response `200 OK`:**
```json
{
  "success": true,
  "message": "Riwayat verifikasi berhasil diambil.",
  "data": [
    {
      "id": 2,
      "applicantId": "QA-2027-001",
      "actorUserId": "u-admin",
      "actorName": "Administrator PPDB",
      "actorRole": "admin",
      "previousStatus": "Menunggu verifikasi",
      "newStatus": "Diterima",
      "docsStatus": "Lengkap",
      "actionNote": "Seluruh dokumen lengkap dan valid.",
      "loggedAt": "2027-01-11T09:15:00.000Z"
    }
  ],
  "meta": null
}
```

---

### `PUT /api/v1/admin/ppdb-info`
Memperbarui konten informasi beranda PPDB (`ppdb_announcements`).

**Request Body:**
```json
{
  "title": "Penerimaan Murid Baru SPS Qurrota A'yun 2027/2028",
  "period": "1 Oktober 2026 – 31 Januari 2027",
  "quota": "60 peserta didik",
  "quotaLimit": 60,
  "description": "Mari tumbuh, belajar, dan bermain bersama SPS Qurrota A'yun..."
}
```

**Response `200 OK`:**
```json
{
  "success": true,
  "message": "Informasi PPDB berhasil diperbarui.",
  "data": {},
  "meta": null
}
```

---

### `PATCH /api/v1/admin/announcement-settings`
Memperbarui jadwal daftar ulang, lokasi, dan narahubung pada pengaturan pengumuman seleksi.

**Request Body:**
```json
{
  "title": "Pengumuman Hasil Seleksi Murid Baru TA 2027/2028",
  "announcementDate": "15 Januari 2027",
  "reRegistrationPeriod": "1 - 10 Februari 2027",
  "reRegistrationPlace": "Sekretariat SPS Qurrota A'yun...",
  "contactPerson": "Ustadzah / Panitia PPDB (0812-3456-7890)"
}
```

---

### `PATCH /api/v1/admin/announcement-settings/publish`
Men-toggle status publikasi pengumuman seleksi (`isPublished`: `true` / `false`).

**Request Body (opsional):**
```json
{
  "isPublished": true
}
```

**Response `200 OK`:**
```json
{
  "success": true,
  "message": "Pengumuman seleksi telah dipublikasikan ke publik.",
  "data": {
    "isPublished": true
  },
  "meta": null
}
```

---

### `GET /api/v1/admin/reports?status=Semua`
Mengambil ringkasan statistik dan daftar pendaftar untuk modul Laporan PPDB. Nilai filter `status`: `Semua` | `Diterima` | `Menunggu` | `Perlu Perbaikan` | `Ditolak`.

---

### `GET /api/v1/admin/reports/export-csv?status=Semua`
Mengunduh data laporan pendaftar dalam format CSV (UTF-8 BOM `\uFEFF`) dengan 22 kolom sesuai `src/utils/exportCsv.js`.

**Response Headers:**
- `Content-Type: text/csv; charset=utf-8`
- `Content-Disposition: attachment; filename="Laporan_PPDB_Qurrota_Ayun_Semua_2027-01-15.csv"`
