import * as authService from '../services/authService.js';
import { sendSuccess } from '../utils/response.js';

/**
 * Registers a new guardian user account.
 */
export async function register(req, res, next) {
  try {
    const result = await authService.register(req.body || {});
    return sendSuccess(res, {
      statusCode: 201,
      message: 'Akun berhasil dibuat! Selamat datang di dashboard orang tua/wali.',
      data: result,
      meta: null,
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * Authenticates a user (admin or guardian) and returns a JWT token.
 */
export async function login(req, res, next) {
  try {
    const { token, user, welcomeMessage } = await authService.login(req.body || {});
    return sendSuccess(res, {
      statusCode: 200,
      message: welcomeMessage,
      data: { token, user },
      meta: null,
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * Resets an account password by registered email.
 */
export async function forgotPassword(req, res, next) {
  try {
    await authService.forgotPassword(req.body || {});
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Kata sandi berhasil diperbarui! Silakan masuk dengan kata sandi baru.',
      data: null,
      meta: null,
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * Returns the authenticated user's profile and linked applicant IDs.
 */
export async function getMe(req, res, next) {
  try {
    const user = await authService.getMe(req.user.id);
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Profil pengguna berhasil diambil.',
      data: user,
      meta: null,
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * Updates the authenticated user's profile and syncs related applicant contacts.
 */
export async function updateProfile(req, res, next) {
  try {
    const updated = await authService.updateProfile(req.user.id, req.body || {});
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Profil berhasil diperbarui!',
      data: updated,
      meta: null,
    });
  } catch (error) {
    return next(error);
  }
}
