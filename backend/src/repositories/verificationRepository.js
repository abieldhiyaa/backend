import pool from '../config/db.js';

/**
 * Inserts an audit trail record into verification_logs.
 */
export async function insertVerificationLog(
  {
    applicantId,
    actorUserId = null,
    actorRole = 'admin',
    previousStatus = null,
    newStatus,
    docsStatus,
    actionNote = null,
  },
  executor = pool,
) {
  const [result] = await executor.execute(
    `INSERT INTO verification_logs (
       applicant_id,
       actor_user_id,
       actor_role,
       previous_status,
       new_status,
       docs_status,
       action_note
     ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      applicantId,
      actorUserId,
      actorRole,
      previousStatus,
      newStatus,
      docsStatus,
      actionNote,
    ],
  );
  return result.insertId;
}

/**
 * Retrieves verification audit logs for a given applicant, ordered newest first.
 */
export async function findLogsByApplicantId(applicantId, executor = pool) {
  const [rows] = await executor.execute(
    `SELECT
       vl.id,
       vl.applicant_id,
       vl.actor_user_id,
       u.full_name AS actor_name,
       vl.actor_role,
       vl.previous_status,
       vl.new_status,
       vl.docs_status,
       vl.action_note,
       vl.logged_at
     FROM verification_logs vl
     LEFT JOIN users u ON u.id = vl.actor_user_id
     WHERE vl.applicant_id = ?
     ORDER BY vl.logged_at DESC, vl.id DESC`,
    [applicantId],
  );

  return rows.map((row) => ({
    id: Number(row.id),
    applicantId: row.applicant_id,
    actorUserId: row.actor_user_id ?? null,
    actorName: row.actor_name ?? (row.actor_role === 'system' ? 'Sistem' : null),
    actorRole: row.actor_role,
    previousStatus: row.previous_status ?? null,
    newStatus: row.new_status,
    docsStatus: row.docs_status,
    actionNote: row.action_note ?? null,
    loggedAt: row.logged_at ? new Date(row.logged_at).toISOString() : null,
  }));
}
