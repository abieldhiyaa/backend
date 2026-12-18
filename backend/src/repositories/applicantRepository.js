import pool from '../config/db.js';
import { escapeLikePattern } from '../utils/validators.js';

const EMPTY_PARENT = {
  name: '—',
  birthPlace: '—',
  job: '—',
  education: 'SMA/SMK',
  phone: '—',
  address: '—',
};

function mapParentRow(row) {
  if (!row) {
    return { ...EMPTY_PARENT };
  }
  return {
    name: row.full_name,
    birthPlace: row.birth_info,
    job: row.occupation,
    education: row.education_level,
    phone: row.phone,
    address: row.address,
  };
}

/**
 * Hydrates raw applicant rows with their parent records and document metadata in batched queries.
 */
async function hydrateApplicants(applicantRows, executor = pool) {
  if (!applicantRows.length) {
    return [];
  }

  const ids = applicantRows.map((row) => row.id);
  const placeholders = ids.map(() => '?').join(', ');

  const [parentRows] = await executor.execute(
    `SELECT
       applicant_id,
       parent_type,
       full_name,
       birth_info,
       occupation,
       education_level,
       phone,
       address
     FROM applicant_parents
     WHERE applicant_id IN (${placeholders})`,
    ids,
  );

  const [docRows] = await executor.execute(
    `SELECT
       applicant_id,
       doc_key,
       file_name
     FROM applicant_documents
     WHERE applicant_id IN (${placeholders})`,
    ids,
  );

  const parentsByApplicant = new Map();
  for (const row of parentRows) {
    if (!parentsByApplicant.has(row.applicant_id)) {
      parentsByApplicant.set(row.applicant_id, {});
    }
    parentsByApplicant.get(row.applicant_id)[row.parent_type] = mapParentRow(row);
  }

  const filesByApplicant = new Map();
  for (const row of docRows) {
    if (!filesByApplicant.has(row.applicant_id)) {
      filesByApplicant.set(row.applicant_id, { akta: null, kk: null, foto: null });
    }
    filesByApplicant.get(row.applicant_id)[row.doc_key] = row.file_name;
  }

  return applicantRows.map((row) => {
    const parents = parentsByApplicant.get(row.id) || {};
    const files = filesByApplicant.get(row.id) || { akta: null, kk: null, foto: null };
    return {
      id: row.id,
      userId: row.user_id,
      name: row.full_name,
      nik: row.nik ?? null,
      nickname: row.nickname,
      birthPlace: row.birth_place,
      birthDate: row.birth_date,
      birth: `${row.birth_place}, ${row.birth_date}`,
      gender: row.gender,
      childOrder: Number(row.child_order),
      totalSiblings: Number(row.total_siblings),
      height: row.height_cm !== null ? Number(row.height_cm) : null,
      weight: row.weight_kg !== null ? Number(row.weight_kg) : null,
      hobby: row.hobby,
      medicalHistory: row.medical_history,
      schoolYear: row.school_year,
      father: parents.father ? parents.father : { ...EMPTY_PARENT },
      mother: parents.mother ? parents.mother : { ...EMPTY_PARENT },
      parent: row.main_parent_name,
      phone: row.contact_phone,
      email: row.contact_email ?? null,
      address: row.primary_address,
      date: row.registration_date,
      status: row.application_status,
      docs: row.docs_status,
      age: row.age_label ?? null,
      verificationNote: row.verification_note ?? null,
      files,
    };
  });
}

/**
 * Queries aggregate applicant counts by application_status and gender.
 */
export async function getDashboardStats(executor = pool) {
  const [rows] = await executor.execute(
    `SELECT
       COUNT(*) AS total,
       COALESCE(SUM(CASE WHEN application_status = 'Menunggu verifikasi' THEN 1 ELSE 0 END), 0) AS menunggu,
       COALESCE(SUM(CASE WHEN application_status = 'Diterima' THEN 1 ELSE 0 END), 0) AS diterima,
       COALESCE(SUM(CASE WHEN application_status = 'Perlu perbaikan' THEN 1 ELSE 0 END), 0) AS perbaikan,
       COALESCE(SUM(CASE WHEN application_status = 'Ditolak' THEN 1 ELSE 0 END), 0) AS ditolak,
       COALESCE(SUM(CASE WHEN gender = 'Laki-laki' THEN 1 ELSE 0 END), 0) AS laki_laki,
       COALESCE(SUM(CASE WHEN gender = 'Perempuan' THEN 1 ELSE 0 END), 0) AS perempuan
     FROM applicants`,
  );

  const row = rows[0] || {};
  return {
    total: Number(row.total || 0),
    menunggu: Number(row.menunggu || 0),
    diterima: Number(row.diterima || 0),
    perbaikan: Number(row.perbaikan || 0),
    ditolak: Number(row.ditolak || 0),
    lakiLaki: Number(row.laki_laki || 0),
    perempuan: Number(row.perempuan || 0),
  };
}

/**
 * Retrieves the most recent applicants for the admin dashboard summary.
 */
export async function getRecentApplicants(limit = 5, executor = pool) {
  const safeLimit = Number.isInteger(limit) && limit > 0 ? limit : 5;
  const [rows] = await executor.execute(
    `SELECT
       id,
       full_name,
       nickname,
       gender,
       main_parent_name,
       contact_phone,
       school_year,
       DATE_FORMAT(registration_date, '%Y-%m-%d') AS registration_date,
       application_status,
       docs_status
     FROM applicants
     ORDER BY created_at DESC, id DESC
     LIMIT ?`,
    [String(safeLimit)],
  );

  return rows.map((row) => ({
    id: row.id,
    name: row.full_name,
    nickname: row.nickname,
    gender: row.gender,
    parent: row.main_parent_name,
    phone: row.contact_phone,
    schoolYear: row.school_year,
    date: row.registration_date,
    status: row.application_status,
    docs: row.docs_status,
  }));
}

const APPLICANT_SELECT_COLUMNS = `
  id,
  user_id,
  full_name,
  nik,
  nickname,
  birth_place,
  DATE_FORMAT(birth_date, '%Y-%m-%d') AS birth_date,
  gender,
  child_order,
  total_siblings,
  height_cm,
  weight_kg,
  hobby,
  medical_history,
  school_year,
  main_parent_name,
  contact_phone,
  contact_email,
  primary_address,
  DATE_FORMAT(registration_date, '%Y-%m-%d') AS registration_date,
  application_status,
  docs_status,
  age_label,
  verification_note
`;

/**
 * Retrieves all hydrated applicants owned by a specific guardian account.
 */
export async function findApplicantsByUserId(userId, executor = pool) {
  const [rows] = await executor.execute(
    `SELECT ${APPLICANT_SELECT_COLUMNS}
     FROM applicants
     WHERE user_id = ?
     ORDER BY created_at DESC, id DESC`,
    [userId],
  );
  return hydrateApplicants(rows, executor);
}

/**
 * Retrieves a single hydrated applicant by registration ID.
 */
export async function findApplicantById(applicantId, executor = pool) {
  const [rows] = await executor.execute(
    `SELECT ${APPLICANT_SELECT_COLUMNS}
     FROM applicants
     WHERE id = ?
     LIMIT 1`,
    [applicantId],
  );
  const hydrated = await hydrateApplicants(rows, executor);
  return hydrated[0] || null;
}

/**
 * Inserts a new applicant record inside a transaction.
 */
export async function insertApplicant(data, connection) {
  await connection.execute(
    `INSERT INTO applicants (
       id, user_id, full_name, nik, nickname, birth_place, birth_date, gender,
       child_order, total_siblings, height_cm, weight_kg, hobby, medical_history,
       school_year, main_parent_name, contact_phone, contact_email, primary_address,
       registration_date, application_status, docs_status, age_label, verification_note
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      data.id,
      data.userId,
      data.fullName,
      data.nik,
      data.nickname,
      data.birthPlace,
      data.birthDate,
      data.gender,
      data.childOrder,
      data.totalSiblings,
      data.heightCm,
      data.weightKg,
      data.hobby,
      data.medicalHistory,
      data.schoolYear,
      data.mainParentName,
      data.contactPhone,
      data.contactEmail,
      data.primaryAddress,
      data.registrationDate,
      data.applicationStatus,
      data.docsStatus,
      data.ageLabel,
      data.verificationNote,
    ],
  );
}

/**
 * Inserts or updates a parent record (father or mother) for an applicant.
 */
export async function upsertApplicantParent(applicantId, parentType, parent, connection) {
  await connection.execute(
    `INSERT INTO applicant_parents (
       applicant_id, parent_type, full_name, birth_info, occupation, education_level, phone, address
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       full_name = VALUES(full_name),
       birth_info = VALUES(birth_info),
       occupation = VALUES(occupation),
       education_level = VALUES(education_level),
       phone = VALUES(phone),
       address = VALUES(address)`,
    [
      applicantId,
      parentType,
      parent.name,
      parent.birthPlace,
      parent.job,
      parent.education,
      parent.phone,
      parent.address,
    ],
  );
}

/**
 * Inserts or updates a document metadata record for an applicant.
 */
export async function upsertApplicantDocument(applicantId, doc, connection) {
  await connection.execute(
    `INSERT INTO applicant_documents (
       applicant_id, doc_key, file_name, storage_path, mime_type, file_size_bytes, is_valid_checked, revision_note
     ) VALUES (?, ?, ?, ?, ?, ?, 0, ?)
     ON DUPLICATE KEY UPDATE
       file_name = VALUES(file_name),
       storage_path = VALUES(storage_path),
       mime_type = VALUES(mime_type),
       file_size_bytes = VALUES(file_size_bytes),
       is_valid_checked = 0,
       revision_note = VALUES(revision_note)`,
    [
      applicantId,
      doc.docKey,
      doc.fileName,
      doc.storagePath,
      doc.mimeType,
      doc.fileSizeBytes,
      doc.revisionNote ?? null,
    ],
  );
}

/**
 * Returns the list of uploaded doc_key values for an applicant.
 */
export async function getApplicantDocumentKeys(applicantId, executor = pool) {
  const [rows] = await executor.execute(
    `SELECT doc_key
     FROM applicant_documents
     WHERE applicant_id = ?`,
    [applicantId],
  );
  return rows.map((row) => row.doc_key);
}

/**
 * Resets applicant status to 'Menunggu verifikasi' after guardian document revision.
 */
export async function updateApplicantRevision(
  applicantId,
  { docsStatus, verificationNote },
  connection,
) {
  await connection.execute(
    `UPDATE applicants
     SET application_status = 'Menunggu verifikasi',
         docs_status = ?,
         verification_note = ?
     WHERE id = ?`,
    [docsStatus, verificationNote, applicantId],
  );
}

/**
 * Lists paginated applicants with optional search, status, and gender filters for admin portal.
 */
export async function findAdminApplicants(
  { search = '', status = '', gender = '', page = 1, limit = 20 },
  executor = pool,
) {
  const conditions = [];
  const params = [];

  const trimmedSearch = typeof search === 'string' ? search.trim() : '';
  if (trimmedSearch) {
    const likePattern = `%${escapeLikePattern(trimmedSearch)}%`;
    conditions.push(
      `(UPPER(a.id) LIKE UPPER(?) ESCAPE '\\\\'
        OR LOWER(a.full_name) LIKE LOWER(?) ESCAPE '\\\\'
        OR LOWER(a.main_parent_name) LIKE LOWER(?) ESCAPE '\\\\'
        OR EXISTS (
          SELECT 1
          FROM applicant_parents ap
          WHERE ap.applicant_id = a.id
            AND LOWER(ap.full_name) LIKE LOWER(?) ESCAPE '\\\\'
        ))`,
    );
    params.push(likePattern, likePattern, likePattern, likePattern);
  }

  if (status) {
    conditions.push('a.application_status = ?');
    params.push(status);
  }

  if (gender) {
    conditions.push('a.gender = ?');
    params.push(gender);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const offset = (page - 1) * limit;

  const [countRows] = await executor.execute(
    `SELECT COUNT(*) AS total
     FROM applicants a
     ${whereClause}`,
    params,
  );
  const total = Number(countRows[0]?.total || 0);

  const [rows] = await executor.execute(
    `SELECT
       a.id,
       a.user_id,
       a.full_name,
       a.nik,
       a.nickname,
       a.birth_place,
       DATE_FORMAT(a.birth_date, '%Y-%m-%d') AS birth_date,
       a.gender,
       a.child_order,
       a.total_siblings,
       a.height_cm,
       a.weight_kg,
       a.hobby,
       a.medical_history,
       a.school_year,
       a.main_parent_name,
       a.contact_phone,
       a.contact_email,
       a.primary_address,
       DATE_FORMAT(a.registration_date, '%Y-%m-%d') AS registration_date,
       a.application_status,
       a.docs_status,
       a.age_label,
       a.verification_note
     FROM applicants a
     ${whereClause}
     ORDER BY a.created_at DESC, a.id DESC
     LIMIT ? OFFSET ?`,
    [...params, String(limit), String(offset)],
  );

  const items = await hydrateApplicants(rows, executor);
  return { items, total };
}

/**
 * Updates applicant biodata fields inside an admin edit transaction.
 */
export async function updateApplicantById(applicantId, data, connection) {
  await connection.execute(
    `UPDATE applicants
     SET full_name = ?,
         nik = ?,
         nickname = ?,
         birth_place = ?,
         birth_date = ?,
         gender = ?,
         child_order = ?,
         total_siblings = ?,
         height_cm = ?,
         weight_kg = ?,
         hobby = ?,
         medical_history = ?,
         school_year = ?,
         main_parent_name = ?,
         contact_phone = ?,
         contact_email = ?,
         primary_address = ?,
         age_label = ?
     WHERE id = ?`,
    [
      data.fullName,
      data.nik,
      data.nickname,
      data.birthPlace,
      data.birthDate,
      data.gender,
      data.childOrder,
      data.totalSiblings,
      data.heightCm,
      data.weightKg,
      data.hobby,
      data.medicalHistory,
      data.schoolYear,
      data.mainParentName,
      data.contactPhone,
      data.contactEmail,
      data.primaryAddress,
      data.ageLabel,
      applicantId,
    ],
  );
}

/**
 * Retrieves stored file paths for an applicant before deletion so local files can be cleaned up.
 */
export async function findApplicantStoragePaths(applicantId, executor = pool) {
  const [rows] = await executor.execute(
    `SELECT storage_path
     FROM applicant_documents
     WHERE applicant_id = ? AND storage_path IS NOT NULL`,
    [applicantId],
  );
  return rows.map((row) => row.storage_path);
}

/**
 * Retrieves existing storage paths for specific document keys of an applicant.
 */
export async function findApplicantDocumentStoragePathsByKeys(
  applicantId,
  docKeys,
  executor = pool,
) {
  if (!docKeys.length) {
    return [];
  }
  const placeholders = docKeys.map(() => '?').join(', ');
  const [rows] = await executor.execute(
    `SELECT doc_key, storage_path
     FROM applicant_documents
     WHERE applicant_id = ? AND doc_key IN (${placeholders}) AND storage_path IS NOT NULL`,
    [applicantId, ...docKeys],
  );
  return rows;
}

/**
 * Deletes an applicant record (cascading to parents, documents, and verification logs).
 */
export async function deleteApplicantById(applicantId, executor = pool) {
  const [result] = await executor.execute(
    `DELETE FROM applicants
     WHERE id = ?`,
    [applicantId],
  );
  return result.affectedRows > 0;
}

/**
 * Locks and retrieves core verification state for an applicant inside a transaction.
 */
export async function findApplicantVerificationStateForUpdate(applicantId, connection) {
  const [rows] = await connection.execute(
    `SELECT id, application_status, docs_status, verification_note
     FROM applicants
     WHERE id = ?
     LIMIT 1
     FOR UPDATE`,
    [applicantId],
  );
  return rows[0] || null;
}

/**
 * Retrieves document checklist state for an applicant.
 */
export async function findApplicantDocumentChecklist(applicantId, executor = pool) {
  const [rows] = await executor.execute(
    `SELECT doc_key, file_name, is_valid_checked, revision_note
     FROM applicant_documents
     WHERE applicant_id = ?`,
    [applicantId],
  );
  return rows;
}

/**
 * Updates the is_valid_checked flag on an uploaded applicant document.
 */
export async function updateDocumentCheckedStatus(applicantId, docKey, isValidChecked, connection) {
  await connection.execute(
    `UPDATE applicant_documents
     SET is_valid_checked = ?
     WHERE applicant_id = ? AND doc_key = ?`,
    [isValidChecked ? 1 : 0, applicantId, docKey],
  );
}

/**
 * Updates applicant verification status, docs_status, and verification_note.
 */
export async function updateApplicantVerification(
  applicantId,
  { status, docsStatus, verificationNote },
  connection,
) {
  await connection.execute(
    `UPDATE applicants
     SET application_status = ?,
         docs_status = ?,
         verification_note = ?
     WHERE id = ?`,
    [status, docsStatus, verificationNote, applicantId],
  );
}

/**
 * Retrieves all hydrated applicants optionally filtered by exact application_status for reports/CSV.
 */
export async function findApplicantsForReport(statusFilter = '', executor = pool) {
  const params = [];
  let whereClause = '';
  if (statusFilter) {
    whereClause = 'WHERE application_status = ?';
    params.push(statusFilter);
  }

  const [rows] = await executor.execute(
    `SELECT ${APPLICANT_SELECT_COLUMNS}
     FROM applicants
     ${whereClause}
     ORDER BY id ASC`,
    params,
  );
  return hydrateApplicants(rows, executor);
}
