import multer from 'multer';
import env from '../config/env.js';
import { AppError } from '../utils/appError.js';
import { sendError } from '../utils/response.js';

function mapMulterError(err) {
  if (err.code === 'LIMIT_FILE_SIZE') {
    return {
      statusCode: 400,
      code: 'FILE_TOO_LARGE',
      message: 'Ukuran berkas melebihi batas maksimal 2 MB.',
    };
  }
  if (err.code === 'LIMIT_UNEXPECTED_FILE') {
    return {
      statusCode: 400,
      code: 'UNEXPECTED_FILE_FIELD',
      message: 'Field unggahan berkas tidak dikenali.',
    };
  }
  return {
    statusCode: 400,
    code: 'UPLOAD_ERROR',
    message: 'Gagal memproses berkas yang diunggah.',
  };
}

/**
 * Global Express error handling middleware.
 */
export function errorMiddleware(err, _req, res, _next) {
  if (err instanceof AppError) {
    return sendError(res, {
      statusCode: err.statusCode,
      message: err.message,
      code: err.code,
      details: err.details,
    });
  }

  if (err instanceof multer.MulterError) {
    const mapped = mapMulterError(err);
    return sendError(res, {
      statusCode: mapped.statusCode,
      message: mapped.message,
      code: mapped.code,
      details: err.field ? [{ field: err.field }] : [],
    });
  }

  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return sendError(res, {
      statusCode: 400,
      message: 'Format JSON pada request body tidak valid.',
      code: 'INVALID_JSON',
      details: [],
    });
  }

  if (err?.name === 'TokenExpiredError') {
    return sendError(res, {
      statusCode: 401,
      message: 'Sesi Anda telah kedaluwarsa. Silakan masuk kembali.',
      code: 'TOKEN_EXPIRED',
      details: [],
    });
  }

  if (err?.name === 'JsonWebTokenError') {
    return sendError(res, {
      statusCode: 401,
      message: 'Token autentikasi tidak valid.',
      code: 'INVALID_TOKEN',
      details: [],
    });
  }

  console.error('[Unhandled Error]', err);

  return sendError(res, {
    statusCode: 500,
    message: env.isProduction
      ? 'Terjadi kesalahan internal pada server.'
      : err?.message || 'Terjadi kesalahan internal pada server.',
    code: 'INTERNAL_ERROR',
    details: [],
  });
}

export default errorMiddleware;
