import { testConnection } from '../config/db.js';
import { AppError } from '../utils/appError.js';
import { sendSuccess } from '../utils/response.js';

/**
 * Checks API server status and MySQL pool connectivity.
 */
export async function checkHealth(_req, res, next) {
  try {
    const isConnected = await testConnection();
    if (!isConnected) {
      throw new AppError('Koneksi ke basis data MySQL gagal.', 500, 'DB_CONNECTION_FAILED');
    }

    return sendSuccess(res, {
      statusCode: 200,
      message: "Server backend PPDB SPS Qurrota A'yun berjalan normal.",
      data: {
        status: 'ok',
        service: 'ppdb-qurrota-ayun-api',
        database: 'connected',
        timestamp: new Date().toISOString(),
      },
      meta: null,
    });
  } catch (error) {
    return next(error);
  }
}

export default {
  checkHealth,
};
