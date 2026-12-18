/**
 * Sends a standardized JSON success response envelope.
 */
export function sendSuccess(
  res,
  { statusCode = 200, message = 'Permintaan berhasil.', data = null, meta = null } = {},
) {
  return res.status(statusCode).json({
    success: true,
    message,
    data,
    meta,
  });
}

/**
 * Sends a standardized JSON error response envelope.
 */
export function sendError(
  res,
  {
    statusCode = 500,
    message = 'Terjadi kesalahan pada server.',
    code = 'INTERNAL_ERROR',
    details = [],
  } = {},
) {
  return res.status(statusCode).json({
    success: false,
    message,
    data: null,
    meta: {
      code,
      details: Array.isArray(details) ? details : [details],
    },
  });
}
