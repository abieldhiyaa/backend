import jwt from 'jsonwebtoken';
import env from '../config/env.js';
import { AppError } from '../utils/appError.js';

/**
 * Verifies the Bearer JWT token and attaches the decoded user identity to req.user.
 */
export function authenticate(req, _res, next) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new AppError(
        'Autentikasi diperlukan. Silakan masuk terlebih dahulu.',
        401,
        'UNAUTHORIZED',
      );
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      throw new AppError(
        'Token autentikasi tidak ditemukan.',
        401,
        'UNAUTHORIZED',
      );
    }

    const decoded = jwt.verify(token, env.jwt.secret);
    req.user = {
      id: decoded.sub || decoded.id,
      email: decoded.email,
      role: decoded.role,
      name: decoded.name,
    };

    return next();
  } catch (error) {
    return next(error);
  }
}

export default authenticate;
