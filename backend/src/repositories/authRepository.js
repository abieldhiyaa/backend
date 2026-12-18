import pool from '../config/db.js';

/**
 * Maps a raw users table row to a safe public/API user object (excluding password_hash).
 */
export function mapUserRow(row, applicantIds = []) {
  if (!row) {
    return null;
  }
  return {
    id: row.id,
    name: row.full_name,
    email: row.email,
    role: row.user_role,
    phone: row.phone ?? null,
    applicantIds,
  };
}

/**
 * Finds a user record by email (including password_hash for authentication checks).
 */
export async function findByEmail(email, executor = pool) {
  const [rows] = await executor.execute(
    `SELECT id, full_name, email, password_hash, user_role, phone
     FROM users
     WHERE email = ?
     LIMIT 1`,
    [email],
  );
  return rows[0] || null;
}

/**
 * Finds a user record by ID (excluding password_hash).
 */
export async function findById(id, executor = pool) {
  const [rows] = await executor.execute(
    `SELECT id, full_name, email, user_role, phone
     FROM users
     WHERE id = ?
     LIMIT 1`,
    [id],
  );
  return rows[0] || null;
}

/**
 * Checks if an email is already used by another user account.
 */
export async function findByEmailExcludingId(email, excludeUserId, executor = pool) {
  const [rows] = await executor.execute(
    `SELECT id
     FROM users
     WHERE email = ? AND id <> ?
     LIMIT 1`,
    [email, excludeUserId],
  );
  return rows[0] || null;
}

/**
 * Inserts a new user account into the users table.
 */
export async function createUser({ id, fullName, email, passwordHash, role = 'user', phone }, executor = pool) {
  await executor.execute(
    `INSERT INTO users (id, full_name, email, password_hash, user_role, phone)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [id, fullName, email, passwordHash, role, phone ?? null],
  );
  return findById(id, executor);
}

/**
 * Updates a user's password hash by user ID.
 */
export async function updatePasswordById(userId, passwordHash, executor = pool) {
  const [result] = await executor.execute(
    `UPDATE users
     SET password_hash = ?
     WHERE id = ?`,
    [passwordHash, userId],
  );
  return result.affectedRows > 0;
}

/**
 * Updates a user's profile fields (name, email, phone) inside a query executor.
 */
export async function updateProfileById(userId, { fullName, email, phone }, executor = pool) {
  await executor.execute(
    `UPDATE users
     SET full_name = ?, email = ?, phone = ?
     WHERE id = ?`,
    [fullName, email, phone ?? null, userId],
  );
  return findById(userId, executor);
}

/**
 * Retrieves all applicant registration IDs associated with a guardian user account.
 */
export async function findApplicantIdsByUserId(userId, executor = pool) {
  const [rows] = await executor.execute(
    `SELECT id
     FROM applicants
     WHERE user_id = ?
     ORDER BY created_at ASC, id ASC`,
    [userId],
  );
  return rows.map((row) => row.id);
}

/**
 * Synchronizes guardian contact information onto all related applicants owned by the user.
 */
export async function syncApplicantContactsByUserId(userId, { fullName, phone, email }, executor = pool) {
  const [result] = await executor.execute(
    `UPDATE applicants
     SET main_parent_name = ?, contact_phone = ?, contact_email = ?
     WHERE user_id = ?`,
    [fullName, phone, email, userId],
  );
  return result.affectedRows;
}
