import mysql from 'mysql2/promise';
import env from './env.js';

export const pool = mysql.createPool({
  host: env.db.host,
  port: env.db.port,
  user: env.db.user,
  password: env.db.password,
  database: env.db.database,
  waitForConnections: true,
  connectionLimit: 10,
  namedPlaceholders: false,
  charset: 'utf8mb4',
});

/**
 * Verifies database connectivity using a lightweight parameterized-safe query.
 */
export async function testConnection() {
  const [rows] = await pool.execute('SELECT 1 AS ok');
  return rows[0]?.ok === 1;
}

/**
 * Executes an operation inside an atomic MySQL transaction.
 */
export async function withTransaction(callback) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const result = await callback(connection);
    await connection.commit();
    return result;
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

/**
 * Closes all connections in the MySQL pool during graceful shutdown.
 */
export async function closePool() {
  await pool.end();
}

export default pool;
