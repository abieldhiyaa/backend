import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { withTransaction } from '../config/db.js';
import * as applicantRepository from '../repositories/applicantRepository.js';
import * as verificationRepository from '../repositories/verificationRepository.js';
import { AppError } from '../utils/appError.js';
import {
  evaluatePaudAge,
  isNonEmptyString,
  isValidEmail,
  isValidIndonesianPhone,
  isValidNik,
} from '../utils/validators.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const BACKEND_ROOT = path.resolve(__dirname, '../..');
const UPLOADS_ROOT = path.resolve(BACKEND_ROOT, 'uploads');

const VALID_STATUSES = new Set([
  'Menunggu verifikasi',
  'Perlu perbaikan',
  'Diterima',
  'Ditolak',
]);
const VALID_GENDERS = new Set(['Perempuan', 'Laki-laki']);

function parsePositiveIntQuery(value, defaultValue, maxValue, fieldName) {
  if (value === undefined || value === null || value === '') {
    return defaultValue;
  }
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < 1 || (maxValue && parsed > maxValue)) {
    throw new AppError(
      `Parameter ${fieldName} tidak valid.`,
      400,
      'VALIDATION_ERROR',
      [{ field: fieldName }],
    );
  }
  return parsed;
}

function mergeParentData(existingParent, incomingParent, fallbackAddress) {
  if (incomingParent !== undefined && (typeof incomingParent !== 'object' || Array.isArray(incomingParent) || incomingParent === null)) {
    throw new AppError('Data orang tua harus berupa objek.', 400, 'VALIDATION_ERROR');
  }
  const src = incomingParent || {};
  return {
    name: src.name !== undefined ? (isNonEmptyString(src.name) ? src.name.trim() : '—') : existingParent.name,
    birthPlace: src.birthPlace !== undefined ? (isNonEmptyString(src.birthPlace) ? src.birthPlace.trim() : '—') : existingParent.birthPlace,
    job: src.job !== undefined ? (isNonEmptyString(src.job) ? src.job.trim() : '—') : existingParent.job,
    education: src.education !== undefined ? (isNonEmptyString(src.education) ? src.education.trim() : 'SMA/SMK') : existingParent.education,
    phone: src.phone !== undefined ? (isNonEmptyString(src.phone) ? src.phone.trim() : '—') : existingParent.phone,
    address:
      src.address !== undefined
        ? isNonEmptyString(src.address)
          ? src.address.trim()
          : fallbackAddress
        : existingParent.address,
  };
}

/**
 * Lists applicants for admin management with search, status, gender filters and pagination.
 */
export async function listApplicants({
  search = '',
  status = '',
  gender = '',
  page = 1,
  limit = 20,
}) {
  const parsedPage = parsePositiveIntQuery(page, 1, null, 'page');
  const parsedLimit = parsePositiveIntQuery(limit, 20, 100, 'limit');

  const trimmedStatus = typeof status === 'string' ? status.trim() : '';
  const normalizedStatus =
    !trimmedStatus || trimmedStatus === 'Semua' || trimmedStatus === 'Semua status'
      ? ''
      : trimmedStatus;

  if (normalizedStatus && !VALID_STATUSES.has(normalizedStatus)) {
    throw new AppError(
      'Filter status tidak valid.',
      400,
      'VALIDATION_ERROR',
      [{ field: 'status' }],
    );
  }

  const trimmedGender = typeof gender === 'string' ? gender.trim() : '';
  const normalizedGender = !trimmedGender || trimmedGender === 'Semua' ? '' : trimmedGender;

  if (normalizedGender && !VALID_GENDERS.has(normalizedGender)) {
    throw new AppError(
      'Filter jenis kelamin tidak valid.',
      400,
      'VALIDATION_ERROR',
      [{ field: 'gender' }],
    );
  }

  const { items, total } = await applicantRepository.findAdminApplicants({
    search,
    status: normalizedStatus,
    gender: normalizedGender,
    page: parsedPage,
    limit: parsedLimit,
  });

  const totalPages = total === 0 ? 0 : Math.ceil(total / parsedLimit);

  return {
    items,
    meta: {
      page: parsedPage,
      limit: parsedLimit,
      total,
      totalPages,
    },
  };
}

/**
 * Retrieves full applicant details, document verification flags, and audit trail logs for admin.
 */
export async function getApplicantDetail(applicantId) {
  const applicant = await applicantRepository.findApplicantById(applicantId);
  if (!applicant) {
    throw new AppError(
      `Data pendaftar dengan ID ${applicantId} tidak ditemukan.`,
      404,
      'APPLICANT_NOT_FOUND',
    );
  }

  const [docRows, logs] = await Promise.all([
    applicantRepository.findApplicantDocumentChecklist(applicantId),
    verificationRepository.findLogsByApplicantId(applicantId),
  ]);

  const docChecks = { akta: false, kk: false, foto: false };
  for (const row of docRows) {
    if (row.doc_key in docChecks) {
      docChecks[row.doc_key] = Boolean(row.is_valid_checked);
    }
  }

  return {
    ...applicant,
    docChecks,
    logs,
  };
}

/**
 * Updates applicant biodata and parent records atomically inside a transaction.
 */
export async function updateApplicant(applicantId, body) {
  const existing = await applicantRepository.findApplicantById(applicantId);
  if (!existing) {
    throw new AppError(
      `Data pendaftar dengan ID ${applicantId} tidak ditemukan.`,
      404,
      'APPLICANT_NOT_FOUND',
    );
  }

  const details = [];

  const fullName = body.name !== undefined ? (isNonEmptyString(body.name, 2) ? body.name.trim() : null) : existing.name;
  if (!fullName) {
    details.push({ field: 'name', message: 'Nama lengkap anak minimal 2 karakter.' });
  }

  const nickname =
    body.nickname !== undefined
      ? isNonEmptyString(body.nickname, 1)
        ? body.nickname.trim()
        : null
      : existing.nickname;
  if (!nickname) {
    details.push({ field: 'nickname', message: 'Nama panggilan anak wajib diisi.' });
  }

  let nik = existing.nik;
  if (body.nik !== undefined) {
    if (body.nik === null || String(body.nik).trim() === '') {
      nik = null;
    } else if (!isValidNik(String(body.nik))) {
      details.push({ field: 'nik', message: 'NIK harus terdiri dari tepat 16 digit angka.' });
    } else {
      nik = String(body.nik).trim();
    }
  }

  const birthPlace =
    body.birthPlace !== undefined
      ? isNonEmptyString(body.birthPlace)
        ? body.birthPlace.trim()
        : null
      : existing.birthPlace;
  if (!birthPlace) {
    details.push({ field: 'birthPlace', message: 'Tempat lahir wajib diisi.' });
  }

  const birthDate = body.birthDate !== undefined ? String(body.birthDate || '').trim() : existing.birthDate;
  const schoolYear = body.schoolYear !== undefined ? String(body.schoolYear || '').trim() : existing.schoolYear;
  const ageCheck = evaluatePaudAge(birthDate, schoolYear);
  if (!ageCheck.valid) {
    details.push({ field: 'birthDate', message: ageCheck.reason });
  }

  const gender = body.gender !== undefined ? body.gender : existing.gender;
  if (!VALID_GENDERS.has(gender)) {
    details.push({
      field: 'gender',
      message: "Jenis kelamin harus 'Perempuan' atau 'Laki-laki'.",
    });
  }

  const childOrder =
    body.childOrder !== undefined ? Number(body.childOrder) : existing.childOrder;
  const totalSiblings =
    body.totalSiblings !== undefined ? Number(body.totalSiblings) : existing.totalSiblings;
  if (!Number.isInteger(childOrder) || childOrder < 1) {
    details.push({ field: 'childOrder', message: 'Urutan anak harus bilangan bulat positif.' });
  }
  if (!Number.isInteger(totalSiblings) || totalSiblings < 1) {
    details.push({
      field: 'totalSiblings',
      message: 'Jumlah saudara harus bilangan bulat positif.',
    });
  }
  if (Number.isInteger(childOrder) && Number.isInteger(totalSiblings) && childOrder > totalSiblings) {
    details.push({
      field: 'childOrder',
      message: 'Urutan anak tidak boleh melebihi jumlah saudara.',
    });
  }

  let heightCm = existing.height;
  if (body.height !== undefined) {
    if (body.height === null || body.height === '') {
      heightCm = null;
    } else {
      const h = Number(body.height);
      if (!Number.isFinite(h) || h <= 0) {
        details.push({ field: 'height', message: 'Tinggi badan harus berupa angka positif.' });
      } else {
        heightCm = Math.round(h);
      }
    }
  }

  let weightKg = existing.weight;
  if (body.weight !== undefined) {
    if (body.weight === null || body.weight === '') {
      weightKg = null;
    } else {
      const w = Number(body.weight);
      if (!Number.isFinite(w) || w <= 0) {
        details.push({ field: 'weight', message: 'Berat badan harus berupa angka positif.' });
      } else {
        weightKg = w;
      }
    }
  }

  const primaryAddress =
    body.address !== undefined
      ? isNonEmptyString(body.address)
        ? body.address.trim()
        : null
      : existing.address;
  if (!primaryAddress) {
    details.push({ field: 'address', message: 'Alamat tempat tinggal wajib diisi.' });
  }

  const father = mergeParentData(existing.father, body.father, primaryAddress || existing.address);
  const mother = mergeParentData(existing.mother, body.mother, primaryAddress || existing.address);

  if (father.phone !== '—' && !isValidIndonesianPhone(father.phone)) {
    details.push({
      field: 'father.phone',
      message: 'Nomor telepon ayah harus berformat Indonesia (awalan 08 atau 62).',
    });
  }
  if (mother.phone !== '—' && !isValidIndonesianPhone(mother.phone)) {
    details.push({
      field: 'mother.phone',
      message: 'Nomor telepon ibu harus berformat Indonesia (awalan 08 atau 62).',
    });
  }

  const mainParentName =
    body.parent !== undefined && isNonEmptyString(body.parent)
      ? body.parent.trim()
      : mother.name !== '—'
        ? mother.name
        : father.name !== '—'
          ? father.name
          : existing.parent;

  const contactPhone =
    body.phone !== undefined
      ? String(body.phone || '').trim()
      : body.mother?.phone !== undefined && mother.phone !== '—'
        ? mother.phone
        : body.father?.phone !== undefined && father.phone !== '—'
          ? father.phone
          : existing.phone;

  if (!isValidIndonesianPhone(contactPhone)) {
    details.push({
      field: 'phone',
      message: 'Nomor telepon kontak wali harus berformat Indonesia (awalan 08 atau 62).',
    });
  }

  let contactEmail = existing.email;
  if (body.email !== undefined) {
    if (body.email === null || String(body.email).trim() === '') {
      contactEmail = null;
    } else if (!isValidEmail(String(body.email))) {
      details.push({ field: 'email', message: 'Format email kontak tidak valid.' });
    } else {
      contactEmail = String(body.email).trim().toLowerCase();
    }
  }

  if (details.length > 0) {
    throw new AppError('Data pembaruan pendaftar tidak valid.', 400, 'VALIDATION_ERROR', details);
  }

  const hobby =
    body.hobby !== undefined
      ? isNonEmptyString(body.hobby)
        ? body.hobby.trim()
        : '—'
      : existing.hobby;
  const medicalHistory =
    body.medicalHistory !== undefined
      ? isNonEmptyString(body.medicalHistory)
        ? body.medicalHistory.trim()
        : 'Tidak ada'
      : existing.medicalHistory;

  await withTransaction(async (connection) => {
    await applicantRepository.updateApplicantById(
      applicantId,
      {
        fullName,
        nik,
        nickname,
        birthPlace,
        birthDate,
        gender,
        childOrder,
        totalSiblings,
        heightCm,
        weightKg,
        hobby,
        medicalHistory,
        schoolYear,
        mainParentName,
        contactPhone,
        contactEmail,
        primaryAddress,
        ageLabel: ageCheck.ageLabel,
      },
      connection,
    );

    await applicantRepository.upsertApplicantParent(applicantId, 'father', father, connection);
    await applicantRepository.upsertApplicantParent(applicantId, 'mother', mother, connection);
  });

  return { id: applicantId };
}

/**
 * Deletes an applicant record (cascading child tables) and cleans up stored files.
 */
export async function deleteApplicant(applicantId) {
  const existing = await applicantRepository.findApplicantById(applicantId);
  if (!existing) {
    throw new AppError(
      `Data pendaftar dengan ID ${applicantId} tidak ditemukan.`,
      404,
      'APPLICANT_NOT_FOUND',
    );
  }

  const storagePaths = await applicantRepository.findApplicantStoragePaths(applicantId);
  await applicantRepository.deleteApplicantById(applicantId);

  for (const relPath of storagePaths) {
    const resolved = path.resolve(BACKEND_ROOT, relPath);
    if (resolved.startsWith(UPLOADS_ROOT + path.sep)) {
      await fs.unlink(resolved).catch(() => {});
    }
  }
}
