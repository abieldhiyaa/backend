import pool from '../config/db.js';
import { escapeLikePattern } from '../utils/validators.js';

/**
 * Retrieves the active PPDB quota limit from ppdb_announcements.
 */
export async function getQuotaLimit(executor = pool) {
  const [rows] = await executor.execute(
    `SELECT quota_limit
     FROM ppdb_announcements
     WHERE id = 1
     LIMIT 1`,
  );
  return rows[0] ? Number(rows[0].quota_limit) : 60;
}

/**
 * Retrieves the publication status from announcement_settings.
 */
export async function getAnnouncementPublishState(executor = pool) {
  const [rows] = await executor.execute(
    `SELECT is_published
     FROM announcement_settings
     WHERE id = 1
     LIMIT 1`,
  );
  return {
    isPublished: rows[0] ? Boolean(rows[0].is_published) : false,
  };
}

/**
 * Retrieves the official school profile for the public portal and registration receipt.
 */
export async function getSchoolProfile(executor = pool) {
  const [rows] = await executor.execute(
    `SELECT
       foundation_name,
       school_name,
       school_level,
       full_address,
       sk_yayasan,
       operational_license,
       npsn,
       email,
       phone,
       city
     FROM school_profiles
     WHERE id = 1
     LIMIT 1`,
  );
  const row = rows[0];
  if (!row) {
    return null;
  }
  return {
    foundation: row.foundation_name,
    name: row.school_name,
    level: row.school_level,
    address: row.full_address,
    skYayasan: row.sk_yayasan,
    operationalLicense: row.operational_license,
    npsn: row.npsn,
    email: row.email,
    phone: row.phone,
    city: row.city,
  };
}

/**
 * Retrieves the public PPDB homepage announcement details.
 */
export async function getPpdbAnnouncement(executor = pool) {
  const [rows] = await executor.execute(
    `SELECT title, period_text, quota_text, quota_limit, description_text
     FROM ppdb_announcements
     WHERE id = 1
     LIMIT 1`,
  );
  const row = rows[0];
  if (!row) {
    return null;
  }
  return {
    title: row.title,
    period: row.period_text,
    quota: row.quota_text,
    quotaLimit: Number(row.quota_limit),
    description: row.description_text,
  };
}

/**
 * Retrieves the master list of required registration documents.
 */
export async function getRequiredDocumentTypes(executor = pool) {
  const [rows] = await executor.execute(
    `SELECT doc_key, doc_label, is_required
     FROM required_document_types
     ORDER BY sort_order ASC, doc_key ASC`,
  );
  return rows.map((row) => ({
    key: row.doc_key,
    label: row.doc_label,
    isRequired: Boolean(row.is_required),
  }));
}

/**
 * Retrieves the selection announcement & re-registration schedule settings.
 */
export async function getAnnouncementSettings(executor = pool) {
  const [rows] = await executor.execute(
    `SELECT
       is_published,
       title,
       announcement_date,
       re_registration_period,
       re_registration_place,
       contact_person
     FROM announcement_settings
     WHERE id = 1
     LIMIT 1`,
  );
  const row = rows[0];
  if (!row) {
    return null;
  }
  return {
    isPublished: Boolean(row.is_published),
    title: row.title,
    announcementDate: row.announcement_date,
    reRegistrationPeriod: row.re_registration_period,
    reRegistrationPlace: row.re_registration_place,
    contactPerson: row.contact_person,
  };
}

/**
 * Searches a public applicant status summary by registration ID or child's name.
 */
export async function findPublicStatusByQuery(searchQuery, executor = pool) {
  const trimmed = searchQuery.trim();
  const likePattern = `%${escapeLikePattern(trimmed)}%`;

  const [rows] = await executor.execute(
    `SELECT
       id,
       full_name,
       nickname,
       main_parent_name,
       school_year,
       DATE_FORMAT(registration_date, '%Y-%m-%d') AS registration_date,
       application_status,
       docs_status,
       verification_note
     FROM applicants
     WHERE UPPER(id) = UPPER(?)
        OR LOWER(full_name) LIKE LOWER(?) ESCAPE '\\\\'
     ORDER BY (UPPER(id) = UPPER(?)) DESC, created_at DESC, id DESC
     LIMIT 1`,
    [trimmed, likePattern, trimmed],
  );

  const row = rows[0];
  if (!row) {
    return null;
  }
  return {
    id: row.id,
    name: row.full_name,
    nickname: row.nickname,
    parent: row.main_parent_name,
    schoolYear: row.school_year,
    date: row.registration_date,
    status: row.application_status,
    docs: row.docs_status,
    verificationNote: row.verification_note ?? null,
  };
}

/**
 * Lists all accepted applicants for the published selection announcement page.
 */
export async function findAcceptedApplicants(executor = pool) {
  const [rows] = await executor.execute(
    `SELECT
       id,
       full_name,
       gender,
       main_parent_name,
       school_year,
       application_status
     FROM applicants
     WHERE application_status = 'Diterima'
     ORDER BY id ASC`,
  );
  return rows.map((row) => ({
    id: row.id,
    name: row.full_name,
    gender: row.gender,
    parent: row.main_parent_name,
    schoolYear: row.school_year,
    status: row.application_status,
  }));
}

/**
 * Searches a single applicant's selection result when announcements are published.
 */
export async function findAnnouncementSearchByQuery(searchQuery, executor = pool) {
  const trimmed = searchQuery.trim();
  const likePattern = `%${escapeLikePattern(trimmed)}%`;

  const [rows] = await executor.execute(
    `SELECT
       id,
       full_name,
       nickname,
       gender,
       main_parent_name,
       school_year,
       application_status,
       verification_note
     FROM applicants
     WHERE UPPER(id) = UPPER(?)
        OR LOWER(full_name) LIKE LOWER(?) ESCAPE '\\\\'
     ORDER BY (UPPER(id) = UPPER(?)) DESC, created_at DESC, id DESC
     LIMIT 1`,
    [trimmed, likePattern, trimmed],
  );

  const row = rows[0];
  if (!row) {
    return null;
  }
  return {
    id: row.id,
    name: row.full_name,
    nickname: row.nickname,
    gender: row.gender,
    parent: row.main_parent_name,
    schoolYear: row.school_year,
    status: row.application_status,
    verificationNote: row.verification_note ?? null,
  };
}

/**
 * Updates the homepage PPDB announcement configuration (ppdb_announcements id = 1).
 */
export async function updatePpdbAnnouncement(
  { title, period, quota, quotaLimit, description },
  executor = pool,
) {
  await executor.execute(
    `UPDATE ppdb_announcements
     SET title = ?,
         period_text = ?,
         quota_text = ?,
         quota_limit = ?,
         description_text = ?
     WHERE id = 1`,
    [title, period, quota, quotaLimit, description],
  );
  return getPpdbAnnouncement(executor);
}

/**
 * Updates selection announcement & re-registration schedule settings (announcement_settings id = 1).
 */
export async function updateAnnouncementSettings(
  {
    title,
    announcementDate,
    reRegistrationPeriod,
    reRegistrationPlace,
    contactPerson,
  },
  executor = pool,
) {
  await executor.execute(
    `UPDATE announcement_settings
     SET title = ?,
         announcement_date = ?,
         re_registration_period = ?,
         re_registration_place = ?,
         contact_person = ?
     WHERE id = 1`,
    [
      title,
      announcementDate,
      reRegistrationPeriod,
      reRegistrationPlace,
      contactPerson,
    ],
  );
  return getAnnouncementSettings(executor);
}

/**
 * Updates the publication visibility flag on announcement_settings (id = 1).
 */
export async function updateAnnouncementPublishState(isPublished, executor = pool) {
  await executor.execute(
    `UPDATE announcement_settings
     SET is_published = ?
     WHERE id = 1`,
    [isPublished ? 1 : 0],
  );
  return { isPublished: Boolean(isPublished) };
}
