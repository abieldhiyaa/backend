import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { withTransaction } from '../config/db.js';
import * as applicantRepository from '../repositories/applicantRepository.js';
import * as authRepository from '../repositories/authRepository.js';
import * as portalRepository from '../repositories/portalRepository.js';
import * as verificationRepository from '../repositories/verificationRepository.js';
import { AppError } from '../utils/appError.js';
import { generateApplicantId } from '../utils/idGenerator.js';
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

const REQUIRED_DOC_KEYS = ['akta', 'kk', 'foto'];
const VALID_GENDERS = new Set(['Perempuan', 'Laki-laki']);

function todayInJakartaIso() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(new Date());
}

async function cleanupUploadedFiles(filesMap) {
  if (!filesMap || typeof filesMap !== 'object') {
    return;
  }
  const deletions = [];
  for (const list of Object.values(filesMap)) {
    if (!Array.isArray(list)) {
      continue;
    }
    for (const file of list) {
      if (file?.path) {
        deletions.push(fs.unlink(file.path).catch(() => {}));
      }
    }
  }
  await Promise.all(deletions);
}

function parseJsonObjectField(rawValue, fieldName) {
  if (rawValue === undefined || rawValue === null || rawValue === '') {
    return {};
  }
  if (typeof rawValue === 'object' && !Array.isArray(rawValue)) {
    return rawValue;
  }
  if (typeof rawValue === 'string') {
    try {
      const parsed = JSON.parse(rawValue);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return parsed;
      }
    } catch {
      throw new AppError(
        `Format JSON untuk field ${fieldName} tidak valid.`,
        400,
        'VALIDATION_ERROR',
        [{ field: fieldName }],
      );
    }
  }
  throw new AppError(
    `Format data ${fieldName} harus berupa objek.`,
    400,
    'VALIDATION_ERROR',
    [{ field: fieldName }],
  );
}

function parseParentInput(body, prefix, fallbackAddress) {
  const nested = parseJsonObjectField(body[prefix], prefix);
  const nameRaw = body[`${prefix}Name`] ?? nested.name;
  const birthPlaceRaw = body[`${prefix}BirthPlace`] ?? nested.birthPlace;
  const jobRaw = body[`${prefix}Job`] ?? nested.job;
  const educationRaw = body[`${prefix}Education`] ?? nested.education;
  const phoneRaw = body[`${prefix}Phone`] ?? nested.phone;
  const addressRaw = body[`${prefix}Address`] ?? nested.address;

  return {
    name: isNonEmptyString(nameRaw) ? nameRaw.trim() : '—',
    birthPlace: isNonEmptyString(birthPlaceRaw) ? birthPlaceRaw.trim() : '—',
    job: isNonEmptyString(jobRaw) ? jobRaw.trim() : '—',
    education: isNonEmptyString(educationRaw) ? educationRaw.trim() : 'SMA/SMK',
    phone: isNonEmptyString(phoneRaw) ? phoneRaw.trim() : '—',
    address: isNonEmptyString(addressRaw)
      ? addressRaw.trim()
      : isNonEmptyString(fallbackAddress)
        ? fallbackAddress.trim()
        : '—',
  };
}

function collectDocuments(filesMap, bodyFilesRaw, revisionNote = null) {
  const bodyFiles = parseJsonObjectField(bodyFilesRaw, 'files');
  const docs = [];

  for (const docKey of REQUIRED_DOC_KEYS) {
    const uploaded = filesMap?.[docKey]?.[0];
    if (uploaded) {
      docs.push({
        docKey,
        fileName: uploaded.originalname,
        storagePath: `uploads/${uploaded.filename}`,
        mimeType: uploaded.mimetype,
        fileSizeBytes: uploaded.size,
        revisionNote,
      });
    } else if (isNonEmptyString(bodyFiles[docKey])) {
      docs.push({
        docKey,
        fileName: bodyFiles[docKey].trim(),
        storagePath: null,
        mimeType: null,
        fileSizeBytes: null,
        revisionNote,
      });
    }
  }

  return docs;
}

function parseOptionalPositiveInt(value, defaultValue, fieldName, details) {
  if (value === undefined || value === null || value === '') {
    return defaultValue;
  }
  const num = Number(value);
  if (!Number.isInteger(num) || num < 1) {
    details.push({ field: fieldName, message: `${fieldName} harus berupa bilangan bulat positif.` });
    return defaultValue;
  }
  return num;
}

function parseOptionalPositiveNumber(value, fieldName, details) {
  if (value === undefined || value === null || value === '') {
    return null;
  }
  const num = Number(value);
  if (!Number.isFinite(num) || num <= 0) {
    details.push({ field: fieldName, message: `${fieldName} harus berupa angka positif.` });
    return null;
  }
  return num;
}

/**
 * Lists all applicants registered by the authenticated guardian account.
 */
export async function getMyApplicants(userId) {
  return applicantRepository.findApplicantsByUserId(userId);
}

/**
 * Creates a new child registration together with parent records, documents, and initial audit log atomically.
 */
export async function registerApplicant(userId, body, filesMap) {
  try {
    const details = [];

    const name = isNonEmptyString(body.name, 2) ? body.name.trim() : null;
    if (!name) {
      details.push({ field: 'name', message: 'Nama lengkap anak minimal 2 karakter.' });
    }

    const nickname = isNonEmptyString(body.nickname, 1) ? body.nickname.trim() : null;
    if (!nickname) {
      details.push({ field: 'nickname', message: 'Nama panggilan anak wajib diisi.' });
    }

    const nik = isNonEmptyString(body.nik) ? body.nik.trim() : null;
    if (nik !== null && !isValidNik(nik)) {
      details.push({ field: 'nik', message: 'NIK harus terdiri dari tepat 16 digit angka.' });
    }

    const schoolYear = isNonEmptyString(body.schoolYear) ? body.schoolYear.trim() : '2027/2028';
    const ageCheck = evaluatePaudAge(body.birthDate, schoolYear);
    if (!ageCheck.valid) {
      details.push({ field: 'birthDate', message: ageCheck.reason });
    }

    const gender = body.gender;
    if (!VALID_GENDERS.has(gender)) {
      details.push({
        field: 'gender',
        message: "Jenis kelamin harus 'Perempuan' atau 'Laki-laki'.",
      });
    }

    const birthPlace = isNonEmptyString(body.birthPlace) ? body.birthPlace.trim() : 'Bogor';
    const childOrder = parseOptionalPositiveInt(body.childOrder, 1, 'childOrder', details);
    const totalSiblings = parseOptionalPositiveInt(body.totalSiblings, 1, 'totalSiblings', details);
    if (childOrder > totalSiblings) {
      details.push({
        field: 'childOrder',
        message: 'Urutan anak tidak boleh melebihi jumlah saudara.',
      });
    }

    const heightCm = parseOptionalPositiveNumber(body.height, 'height', details);
    const weightKg = parseOptionalPositiveNumber(body.weight, 'weight', details);

    const father = parseParentInput(body, 'father', body.address);
    const mother = parseParentInput(body, 'mother', body.address);

    if (father.phone !== '—' && !isValidIndonesianPhone(father.phone)) {
      details.push({
        field: 'fatherPhone',
        message: 'Nomor telepon ayah harus berformat Indonesia (awalan 08 atau 62).',
      });
    }
    if (mother.phone !== '—' && !isValidIndonesianPhone(mother.phone)) {
      details.push({
        field: 'motherPhone',
        message: 'Nomor telepon ibu harus berformat Indonesia (awalan 08 atau 62).',
      });
    }

    const userRow = await authRepository.findById(userId);
    if (!userRow) {
      throw new AppError('Akun pengguna tidak ditemukan.', 404, 'USER_NOT_FOUND');
    }

    const mainParentName = isNonEmptyString(body.parent)
      ? body.parent.trim()
      : mother.name !== '—'
        ? mother.name
        : father.name !== '—'
          ? father.name
          : userRow.full_name;

    const contactPhone = isNonEmptyString(body.phone)
      ? body.phone.trim()
      : mother.phone !== '—'
        ? mother.phone
        : father.phone !== '—'
          ? father.phone
          : userRow.phone || '';

    if (!isValidIndonesianPhone(contactPhone)) {
      details.push({
        field: 'phone',
        message: 'Nomor WhatsApp/telepon wali wajib berformat Indonesia (awalan 08 atau 62).',
      });
    }

    const contactEmail = isNonEmptyString(body.email) ? body.email.trim().toLowerCase() : userRow.email;
    if (contactEmail && !isValidEmail(contactEmail)) {
      details.push({ field: 'email', message: 'Format email kontak tidak valid.' });
    }

    const primaryAddress = isNonEmptyString(body.address)
      ? body.address.trim()
      : mother.address !== '—'
        ? mother.address
        : father.address !== '—'
          ? father.address
          : null;
    if (!primaryAddress) {
      details.push({ field: 'address', message: 'Alamat tempat tinggal wajib diisi.' });
    }

    const documents = collectDocuments(filesMap, body.files);

    if (details.length > 0) {
      throw new AppError('Data pendaftaran tidak valid.', 400, 'VALIDATION_ERROR', details);
    }

    const docsStatus =
      REQUIRED_DOC_KEYS.every((key) => documents.some((doc) => doc.docKey === key))
        ? 'Lengkap'
        : 'Belum lengkap';
    const registrationDate = todayInJakartaIso();
    const initialNote =
      'Formulir pendaftaran murid baru telah diterima dan masuk ke antrean verifikasi berkas.';

    const createdId = await withTransaction(async (connection) => {
      const applicantId = await generateApplicantId(connection, schoolYear);

      await applicantRepository.insertApplicant(
        {
          id: applicantId,
          userId,
          fullName: name,
          nik,
          nickname,
          birthPlace,
          birthDate: body.birthDate.trim(),
          gender,
          childOrder,
          totalSiblings,
          heightCm: heightCm !== null ? Math.round(heightCm) : null,
          weightKg,
          hobby: isNonEmptyString(body.hobby) ? body.hobby.trim() : '—',
          medicalHistory: isNonEmptyString(body.medicalHistory)
            ? body.medicalHistory.trim()
            : 'Tidak ada',
          schoolYear,
          mainParentName,
          contactPhone,
          contactEmail,
          primaryAddress,
          registrationDate,
          applicationStatus: 'Menunggu verifikasi',
          docsStatus,
          ageLabel: ageCheck.ageLabel,
          verificationNote: initialNote,
        },
        connection,
      );

      await applicantRepository.upsertApplicantParent(applicantId, 'father', father, connection);
      await applicantRepository.upsertApplicantParent(applicantId, 'mother', mother, connection);

      for (const doc of documents) {
        await applicantRepository.upsertApplicantDocument(applicantId, doc, connection);
      }

      await verificationRepository.insertVerificationLog(
        {
          applicantId,
          actorUserId: userId,
          actorRole: 'user',
          previousStatus: null,
          newStatus: 'Menunggu verifikasi',
          docsStatus,
          actionNote: 'Pendaftaran calon peserta didik baru dikirim oleh orang tua/wali.',
        },
        connection,
      );

      return applicantId;
    });

    return {
      id: createdId,
      status: 'Menunggu verifikasi',
      docs: docsStatus,
      registrationDate,
      applicant: {
        id: createdId,
        name,
      },
    };
  } catch (error) {
    await cleanupUploadedFiles(filesMap);
    throw error;
  }
}

/**
 * Retrieves complete applicant details (for registration receipt) after verifying ownership or admin role.
 */
export async function getApplicantDetailForUser(applicantId, requestUser) {
  const applicant = await applicantRepository.findApplicantById(applicantId);
  if (!applicant) {
    throw new AppError(
      `Data pendaftar dengan ID ${applicantId} tidak ditemukan.`,
      404,
      'APPLICANT_NOT_FOUND',
    );
  }

  if (requestUser.role !== 'admin' && applicant.userId !== requestUser.id) {
    throw new AppError(
      'Anda tidak memiliki hak akses untuk melihat data pendaftar ini.',
      403,
      'FORBIDDEN',
    );
  }

  const schoolProfile = await portalRepository.getSchoolProfile();
  return {
    ...applicant,
    schoolProfile,
  };
}

/**
 * Allows the owning guardian to re-upload/revise documents when status is 'Perlu perbaikan'.
 */
export async function reviseApplicantDocuments(userId, applicantId, body, filesMap) {
  try {
    const applicant = await applicantRepository.findApplicantById(applicantId);
    if (!applicant) {
      throw new AppError(
        `Data pendaftar dengan ID ${applicantId} tidak ditemukan.`,
        404,
        'APPLICANT_NOT_FOUND',
      );
    }

    if (applicant.userId !== userId) {
      throw new AppError(
        'Anda tidak memiliki hak akses untuk memperbarui berkas pendaftar ini.',
        403,
        'FORBIDDEN',
      );
    }

    if (applicant.status !== 'Perlu perbaikan') {
      throw new AppError(
        'Unggah ulang perbaikan hanya dapat dilakukan jika status pendaftaran adalah Perlu perbaikan.',
        400,
        'INVALID_REVISION_STATUS',
      );
    }

    const revisionNote = isNonEmptyString(body.revisionNote) ? body.revisionNote.trim() : null;
    const documents = collectDocuments(filesMap, body.files, revisionNote);

    if (documents.length === 0 && !revisionNote) {
      throw new AppError(
        'Unggah minimal satu berkas perbaikan atau sertakan catatan perbaikan.',
        400,
        'VALIDATION_ERROR',
        [{ field: 'files', message: 'Minimal satu berkas atau catatan perbaikan wajib diisi.' }],
      );
    }

    const finalNote =
      revisionNote || 'Berkas perbaikan telah diunggah ulang oleh orang tua/wali.';

    const supersededPaths = [];
    const result = await withTransaction(async (connection) => {
      const existingDocs = await applicantRepository.findApplicantDocumentStoragePathsByKeys(
        applicantId,
        documents.map((doc) => doc.docKey),
        connection,
      );
      const docNewPathMap = new Map(documents.map((doc) => [doc.docKey, doc.storagePath]));
      for (const row of existingDocs) {
        if (row.storage_path && row.storage_path !== docNewPathMap.get(row.doc_key)) {
          supersededPaths.push(row.storage_path);
        }
      }

      for (const doc of documents) {
        await applicantRepository.upsertApplicantDocument(applicantId, doc, connection);
      }

      const uploadedKeys = await applicantRepository.getApplicantDocumentKeys(
        applicantId,
        connection,
      );
      const docsStatus = REQUIRED_DOC_KEYS.every((key) => uploadedKeys.includes(key))
        ? 'Lengkap'
        : 'Belum lengkap';

      await applicantRepository.updateApplicantRevision(
        applicantId,
        {
          docsStatus,
          verificationNote: finalNote,
        },
        connection,
      );

      await verificationRepository.insertVerificationLog(
        {
          applicantId,
          actorUserId: userId,
          actorRole: 'user',
          previousStatus: 'Perlu perbaikan',
          newStatus: 'Menunggu verifikasi',
          docsStatus,
          actionNote: finalNote,
        },
        connection,
      );

      return {
        id: applicantId,
        status: 'Menunggu verifikasi',
        docs: docsStatus,
        verificationNote: finalNote,
      };
    });

    for (const relPath of supersededPaths) {
      const resolved = path.resolve(BACKEND_ROOT, relPath);
      if (resolved.startsWith(UPLOADS_ROOT + path.sep)) {
        await fs.unlink(resolved).catch(() => {});
      }
    }

    return result;
  } catch (error) {
    await cleanupUploadedFiles(filesMap);
    throw error;
  }
}
