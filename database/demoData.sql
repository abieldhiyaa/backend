-- ============================================================================
-- Database Schema & Demo Seed Data
-- Sistem Informasi PPDB SPS / PAUD Qurrota A'yun (Yayasan Biru Madani)
-- Target Engine : MySQL 8.0+ (InnoDB, utf8mb4_unicode_ci)
-- Sumber Data   : src/data/dummyData.js & src/context/AppContext.jsx
-- ============================================================================

CREATE DATABASE IF NOT EXISTS `ppdb_qurrota_ayun`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE `ppdb_qurrota_ayun`;

-- ----------------------------------------------------------------------------
-- 1. Tabel Profil Lembaga (school_profiles)
--    Sumber: schoolProfile di src/data/dummyData.js
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `school_profiles` (
  `id` TINYINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `foundation_name` VARCHAR(150) NOT NULL,
  `school_name` VARCHAR(150) NOT NULL,
  `school_level` VARCHAR(100) NOT NULL,
  `full_address` TEXT NOT NULL,
  `sk_yayasan` VARCHAR(100) NOT NULL,
  `operational_license` VARCHAR(100) NOT NULL,
  `npsn` VARCHAR(30) NOT NULL,
  `email` VARCHAR(150) NOT NULL,
  `phone` VARCHAR(30) NOT NULL,
  `city` VARCHAR(100) NOT NULL,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 2. Tabel Pengguna (users)
--    Sumber: initialUsers di src/data/dummyData.js
--    Catatan password demo seed (bcrypt cost 10):
--      - admin@qurrotayun.sch.id : demo123
--      - dewi.lestari@email.com  : user123
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `users` (
  `id` VARCHAR(50) NOT NULL,
  `full_name` VARCHAR(150) NOT NULL,
  `email` VARCHAR(150) NOT NULL,
  `password_hash` VARCHAR(255) NOT NULL,
  `user_role` ENUM('admin', 'user') NOT NULL DEFAULT 'user',
  `phone` VARCHAR(30) NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_users_email` (`email`),
  KEY `idx_users_role` (`user_role`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 3. Tabel Informasi Beranda PPDB (ppdb_announcements)
--    Sumber: defaultAnnouncement di src/data/dummyData.js
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `ppdb_announcements` (
  `id` TINYINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `title` VARCHAR(200) NOT NULL,
  `period_text` VARCHAR(120) NOT NULL,
  `quota_text` VARCHAR(80) NOT NULL,
  `quota_limit` INT UNSIGNED NOT NULL DEFAULT 60,
  `description_text` TEXT NOT NULL,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 4. Tabel Pengaturan Pengumuman Seleksi & Daftar Ulang (announcement_settings)
--    Sumber: defaultAnnouncementSettings di src/data/dummyData.js
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `announcement_settings` (
  `id` TINYINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `is_published` TINYINT(1) NOT NULL DEFAULT 1,
  `title` VARCHAR(200) NOT NULL,
  `announcement_date` VARCHAR(80) NOT NULL,
  `re_registration_period` VARCHAR(120) NOT NULL,
  `re_registration_place` TEXT NOT NULL,
  `contact_person` VARCHAR(150) NOT NULL,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 5. Tabel Master Jenis Dokumen Persyaratan (required_document_types)
--    Sumber: requiredDocs di src/data/dummyData.js
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `required_document_types` (
  `doc_key` VARCHAR(30) NOT NULL,
  `doc_label` VARCHAR(150) NOT NULL,
  `is_required` TINYINT(1) NOT NULL DEFAULT 1,
  `sort_order` TINYINT UNSIGNED NOT NULL DEFAULT 1,
  PRIMARY KEY (`doc_key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 6. Tabel Calon Peserta Didik / Pendaftar (applicants)
--    Sumber: submitRegistration() & initialApplicants di AppContext.jsx / dummyData.js
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `applicants` (
  `id` VARCHAR(30) NOT NULL COMMENT 'Format nomor registrasi: QA-YYYY-NNN',
  `user_id` VARCHAR(50) NULL COMMENT 'Relasi ke akun orang tua/wali pembuat pendaftaran',
  `full_name` VARCHAR(150) NOT NULL,
  `nik` CHAR(16) NULL,
  `nickname` VARCHAR(80) NOT NULL,
  `birth_place` VARCHAR(100) NOT NULL DEFAULT 'Bogor',
  `birth_date` DATE NOT NULL,
  `gender` ENUM('Perempuan', 'Laki-laki') NOT NULL DEFAULT 'Perempuan',
  `child_order` SMALLINT UNSIGNED NOT NULL DEFAULT 1,
  `total_siblings` SMALLINT UNSIGNED NOT NULL DEFAULT 1,
  `height_cm` SMALLINT UNSIGNED NULL,
  `weight_kg` DECIMAL(5,2) NULL,
  `hobby` VARCHAR(200) NOT NULL DEFAULT '—',
  `medical_history` VARCHAR(255) NOT NULL DEFAULT 'Tidak ada',
  `school_year` VARCHAR(20) NOT NULL DEFAULT '2027/2028',
  `main_parent_name` VARCHAR(150) NOT NULL,
  `contact_phone` VARCHAR(30) NOT NULL,
  `contact_email` VARCHAR(150) NULL,
  `primary_address` TEXT NOT NULL,
  `registration_date` DATE NOT NULL,
  `application_status` ENUM('Menunggu verifikasi', 'Perlu perbaikan', 'Diterima', 'Ditolak') NOT NULL DEFAULT 'Menunggu verifikasi',
  `docs_status` ENUM('Lengkap', 'Belum lengkap') NOT NULL DEFAULT 'Belum lengkap',
  `age_label` VARCHAR(40) NULL,
  `verification_note` TEXT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_applicants_user_id` (`user_id`),
  KEY `idx_applicants_status` (`application_status`),
  KEY `idx_applicants_gender` (`gender`),
  KEY `idx_applicants_school_year` (`school_year`),
  KEY `idx_applicants_name` (`full_name`),
  CONSTRAINT `fk_applicants_user`
    FOREIGN KEY (`user_id`) REFERENCES `users` (`id`)
    ON DELETE SET NULL
    ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 7. Tabel Data Orang Tua / Wali Pendaftar (applicant_parents)
--    Sumber: objek father & mother pada applicant di AppContext.jsx & RegistrationForm.jsx
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `applicant_parents` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `applicant_id` VARCHAR(30) NOT NULL,
  `parent_type` ENUM('father', 'mother') NOT NULL,
  `full_name` VARCHAR(150) NOT NULL DEFAULT '—',
  `birth_info` VARCHAR(150) NOT NULL DEFAULT '—',
  `occupation` VARCHAR(120) NOT NULL DEFAULT '—',
  `education_level` VARCHAR(50) NOT NULL DEFAULT 'SMA/SMK',
  `phone` VARCHAR(30) NOT NULL DEFAULT '—',
  `address` TEXT NOT NULL,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_applicant_parent_type` (`applicant_id`, `parent_type`),
  CONSTRAINT `fk_applicant_parents_applicant`
    FOREIGN KEY (`applicant_id`) REFERENCES `applicants` (`id`)
    ON DELETE CASCADE
    ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 8. Tabel Dokumen Pendaftar (applicant_documents)
--    Sumber: files { akta, kk, foto } & status checklist verifikasi
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `applicant_documents` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `applicant_id` VARCHAR(30) NOT NULL,
  `doc_key` VARCHAR(30) NOT NULL,
  `file_name` VARCHAR(255) NOT NULL,
  `storage_path` VARCHAR(500) NULL,
  `mime_type` VARCHAR(100) NULL,
  `file_size_bytes` INT UNSIGNED NULL,
  `is_valid_checked` TINYINT(1) NOT NULL DEFAULT 0,
  `revision_note` VARCHAR(255) NULL,
  `uploaded_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_applicant_doc` (`applicant_id`, `doc_key`),
  KEY `idx_applicant_docs_key` (`doc_key`),
  CONSTRAINT `fk_applicant_docs_applicant`
    FOREIGN KEY (`applicant_id`) REFERENCES `applicants` (`id`)
    ON DELETE CASCADE
    ON UPDATE CASCADE,
  CONSTRAINT `fk_applicant_docs_type`
    FOREIGN KEY (`doc_key`) REFERENCES `required_document_types` (`doc_key`)
    ON DELETE RESTRICT
    ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 9. Tabel Riwayat Verifikasi & Perubahan Status (verification_logs)
--    Mencatat setiap aksi verifikasi admin maupun unggah ulang perbaikan oleh wali
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `verification_logs` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `applicant_id` VARCHAR(30) NOT NULL,
  `actor_user_id` VARCHAR(50) NULL,
  `actor_role` ENUM('admin', 'user', 'system') NOT NULL DEFAULT 'admin',
  `previous_status` ENUM('Menunggu verifikasi', 'Perlu perbaikan', 'Diterima', 'Ditolak') NULL,
  `new_status` ENUM('Menunggu verifikasi', 'Perlu perbaikan', 'Diterima', 'Ditolak') NOT NULL,
  `docs_status` ENUM('Lengkap', 'Belum lengkap') NOT NULL DEFAULT 'Belum lengkap',
  `action_note` TEXT NULL,
  `logged_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_verif_logs_applicant` (`applicant_id`),
  KEY `idx_verif_logs_actor` (`actor_user_id`),
  CONSTRAINT `fk_verif_logs_applicant`
    FOREIGN KEY (`applicant_id`) REFERENCES `applicants` (`id`)
    ON DELETE CASCADE
    ON UPDATE CASCADE,
  CONSTRAINT `fk_verif_logs_actor`
    FOREIGN KEY (`actor_user_id`) REFERENCES `users` (`id`)
    ON DELETE SET NULL
    ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- SEED DATA DUMMY (Sesuai src/data/dummyData.js)
-- ============================================================================

INSERT INTO `school_profiles` (
  `id`, `foundation_name`, `school_name`, `school_level`, `full_address`,
  `sk_yayasan`, `operational_license`, `npsn`, `email`, `phone`, `city`
) VALUES (
  1,
  'YAYASAN BIRU MADANI',
  'SPS QURROTA A''YUN',
  'Satuan PAUD Sejenis (SPS)',
  'Jl. K.H. Sholeh Iskandar, Perum Griya Cimanggu Indah C-14, RT.004/003, Kelurahan Kedung Badak, Kecamatan Tanah Sareal, Kota Bogor',
  'AHU-5234.AH.01.04.Tahun 2012',
  '425.74-BPPTPM-X/2012',
  '69908898',
  'spsqurrotaayun6@gmail.com',
  '0812-3456-7890',
  'Kota Bogor'
)
ON DUPLICATE KEY UPDATE
  `foundation_name` = VALUES(`foundation_name`),
  `school_name` = VALUES(`school_name`),
  `school_level` = VALUES(`school_level`),
  `full_address` = VALUES(`full_address`),
  `sk_yayasan` = VALUES(`sk_yayasan`),
  `operational_license` = VALUES(`operational_license`),
  `npsn` = VALUES(`npsn`),
  `email` = VALUES(`email`),
  `phone` = VALUES(`phone`),
  `city` = VALUES(`city`);

INSERT INTO `users` (`id`, `full_name`, `email`, `password_hash`, `user_role`, `phone`) VALUES
  (
    'u-admin',
    'Administrator PPDB',
    'admin@qurrotayun.sch.id',
    '$2a$10$YvmLO74cHfA4gQkaUtnW3uJsewU7cGCEAy2a1UqIiB2A5wlu2SmiG',
    'admin',
    '0812-9988-7766'
  ),
  (
    'u-dewi',
    'Dewi Lestari',
    'dewi.lestari@email.com',
    '$2a$10$V8dYaH6iw.0el3kuVctwA.9Ox6KtEphajs0zE6O861RdnQEEa0F6W',
    'user',
    '0812-3456-7890'
  )
ON DUPLICATE KEY UPDATE
  `full_name` = VALUES(`full_name`),
  `user_role` = VALUES(`user_role`),
  `phone` = VALUES(`phone`);

INSERT INTO `ppdb_announcements` (
  `id`, `title`, `period_text`, `quota_text`, `quota_limit`, `description_text`
) VALUES (
  1,
  'Penerimaan Murid Baru SPS Qurrota A''yun 2027/2028',
  '1 Oktober 2026 – 31 Januari 2027',
  '60 peserta didik',
  60,
  'Mari tumbuh, belajar, dan bermain bersama SPS Qurrota A''yun dalam lingkungan yang ceria, islami, aman, dan menyenangkan.'
)
ON DUPLICATE KEY UPDATE
  `title` = VALUES(`title`),
  `period_text` = VALUES(`period_text`),
  `quota_text` = VALUES(`quota_text`),
  `quota_limit` = VALUES(`quota_limit`),
  `description_text` = VALUES(`description_text`);

INSERT INTO `announcement_settings` (
  `id`, `is_published`, `title`, `announcement_date`, `re_registration_period`,
  `re_registration_place`, `contact_person`
) VALUES (
  1,
  1,
  'Pengumuman Hasil Seleksi Murid Baru TA 2027/2028',
  '15 Januari 2027',
  '1 - 10 Februari 2027',
  'Sekretariat SPS Qurrota A''yun, Perum Griya Cimanggu Indah C-14, RT.004/003, Kedung Badak, Tanah Sareal, Kota Bogor (Pukul 08.00 - 12.00 WIB)',
  'Ustadzah / Panitia PPDB (0812-3456-7890)'
)
ON DUPLICATE KEY UPDATE
  `is_published` = VALUES(`is_published`),
  `title` = VALUES(`title`),
  `announcement_date` = VALUES(`announcement_date`),
  `re_registration_period` = VALUES(`re_registration_period`),
  `re_registration_place` = VALUES(`re_registration_place`),
  `contact_person` = VALUES(`contact_person`);

INSERT INTO `required_document_types` (`doc_key`, `doc_label`, `is_required`, `sort_order`) VALUES
  ('akta', 'Akta kelahiran anak', 1, 1),
  ('kk', 'Kartu Keluarga (KK)', 1, 2),
  ('foto', 'Pas foto anak (3x4)', 1, 3)
ON DUPLICATE KEY UPDATE
  `doc_label` = VALUES(`doc_label`),
  `is_required` = VALUES(`is_required`),
  `sort_order` = VALUES(`sort_order`);

-- Catatan:
-- Pada src/data/dummyData.js, `initialApplicants` bernilai array kosong (`[]`)
-- sehingga tabel `applicants`, `applicant_parents`, `applicant_documents`, dan
-- `verification_logs` dibiarkan kosong secara default agar sesuai dengan kondisi
-- demo bersih pada frontend. Data pendaftar dibuat dinamis dengan prefix `QA-2027-NNN`.
