import { sendError } from '../utils/response.js';

/**
 * Handles requests to undefined routes with a standardized 404 envelope.
 */
export function notFoundMiddleware(req, res) {
  return sendError(res, {
    statusCode: 404,
    message: `Endpoint ${req.method} ${req.originalUrl} tidak ditemukan.`,
    code: 'ROUTE_NOT_FOUND',
    details: [],
  });
}

export default notFoundMiddleware;
