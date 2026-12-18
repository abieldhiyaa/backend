import { extractSchoolYearStart } from './validators.js';

/**
 * Generates the next sequential registration ID (QA-YYYY-NNN) safely inside an active transaction.
 * Locks the single ppdb_announcements configuration row to serialize concurrent sequence reads.
 */
export async function generateApplicantId(connection, schoolYear = '2027/2028') {
  const year = extractSchoolYearStart(schoolYear);
  const prefix = `QA-${year}-`;

  // Serialize concurrent registrations even when the applicants table is empty.
  await connection.execute(
    `SELECT id
     FROM ppdb_announcements
     WHERE id = 1
     FOR UPDATE`,
  );

  const [rows] = await connection.execute(
    `SELECT id
     FROM applicants
     WHERE id LIKE CONCAT(?, '%')
     ORDER BY CAST(SUBSTRING_INDEX(id, '-', -1) AS UNSIGNED) DESC
     LIMIT 1
     FOR UPDATE`,
    [prefix],
  );

  let nextNumber = 1;
  if (rows[0]?.id) {
    const suffix = String(rows[0].id).split('-').pop();
    const parsed = Number.parseInt(suffix, 10);
    if (Number.isInteger(parsed) && parsed >= 1) {
      nextNumber = parsed + 1;
    }
  }

  return `${prefix}${String(nextNumber).padStart(3, '0')}`;
}
