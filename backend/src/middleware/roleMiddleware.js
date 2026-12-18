import { AppError } from '../utils/appError.js';

/**
 * Restricts route access to users whose role is included in allowedRoles.
 */
export function authorizeRoles(...allowedRoles) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(
        new AppError(
          'Autentikasi diperlukan. Silakan masuk terlebih dahulu.',
          401,
          'UNAUTHORIZED',
        ),
      );
    }

    if (!allowedRoles.includes(req.user.role)) {
      return next(
        new AppError(
          'Anda tidak memiliki hak akses untuk melakukan aksi ini.',
          403,
          'FORBIDDEN',
        ),
      );
    }

    return next();
  };
}

export default authorizeRoles;
