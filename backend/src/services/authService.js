import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { withTransaction } from '../config/db.js';
import env from '../config/env.js';
import * as authRepository from '../repositories/authRepository.js';
import { AppError } from '../utils/appError.js';
import {
  isNonEmptyString,
  isValidEmail,
  isValidIndonesianPhone,
} from '../utils/validators.js';

const BCRYPT_SALT_ROUNDS = 10;

function signAuthToken(user) {
  return jwt.sign(
    {
      sub: user.id,
      id: user.id,
      email: user.email,
      role: user.user_role || user.role,
      name: user.full_name || user.name,
    },
    env.jwt.secret,
    { expiresIn: env.jwt.expiresIn },
  );
}

function generateUserId() {
  const randomSuffix = Math.floor(100 + Math.random() * 900);
  return `u-${Date.now()}${randomSuffix}`;
}

function validateProfileFields({ name, phone, email }) {
  const details = [];
  if (!isNonEmptyString(name, 2)) {
    details.push({ field: 'name', message: 'Nama lengkap minimal 2 karakter.' });
  }
  if (!isValidIndonesianPhone(phone)) {
    details.push({
      field: 'phone',
      message: 'Nomor telepon/WhatsApp harus berformat Indonesia (awalan 08 atau 62).',
    });
  }
  if (!isValidEmail(email)) {
    details.push({ field: 'email', message: 'Format alamat email tidak valid.' });
  }
  return details;
}

/**
 * Registers a new parent/guardian account with role 'user'.
 */
export async function register({ name, phone, email, password, confirmPassword }) {
  const details = validateProfileFields({ name, phone, email });

  if (!isNonEmptyString(password, 6)) {
    details.push({ field: 'password', message: 'Kata sandi minimal 6 karakter.' });
  }
  if (!isNonEmptyString(confirmPassword, 1)) {
    details.push({
      field: 'confirmPassword',
      message: 'Konfirmasi kata sandi wajib diisi.',
    });
  } else if (password !== confirmPassword) {
    details.push({
      field: 'confirmPassword',
      message: 'Konfirmasi kata sandi tidak cocok.',
    });
  }

  if (details.length > 0) {
    throw new AppError('Data registrasi tidak valid.', 400, 'VALIDATION_ERROR', details);
  }

  const normalizedEmail = email.trim().toLowerCase();
  const existing = await authRepository.findByEmail(normalizedEmail);
  if (existing) {
    throw new AppError(
      'Email sudah terdaftar. Silakan masuk atau gunakan email lain.',
      409,
      'EMAIL_ALREADY_EXISTS',
    );
  }

  const passwordHash = await bcrypt.hash(password, BCRYPT_SALT_ROUNDS);
  const createdUser = await authRepository.createUser({
    id: generateUserId(),
    fullName: name.trim(),
    email: normalizedEmail,
    passwordHash,
    role: 'user',
    phone: phone.trim(),
  });

  const token = signAuthToken(createdUser);
  const user = authRepository.mapUserRow(createdUser, []);

  return { token, user };
}

/**
 * Authenticates an admin or guardian user and returns a signed JWT token.
 */
export async function login({ email, password }) {
  const details = [];
  if (!isValidEmail(email)) {
    details.push({ field: 'email', message: 'Format alamat email tidak valid.' });
  }
  if (!isNonEmptyString(password, 1)) {
    details.push({ field: 'password', message: 'Kata sandi wajib diisi.' });
  }
  if (details.length > 0) {
    throw new AppError('Data login tidak valid.', 400, 'VALIDATION_ERROR', details);
  }

  const normalizedEmail = email.trim().toLowerCase();
  const userRow = await authRepository.findByEmail(normalizedEmail);
  if (!userRow) {
    throw new AppError(
      'Email atau kata sandi tidak sesuai.',
      401,
      'INVALID_CREDENTIALS',
    );
  }

  const isPasswordValid = await bcrypt.compare(password, userRow.password_hash);
  if (!isPasswordValid) {
    throw new AppError(
      'Email atau kata sandi tidak sesuai.',
      401,
      'INVALID_CREDENTIALS',
    );
  }

  const applicantIds = await authRepository.findApplicantIdsByUserId(userRow.id);
  const token = signAuthToken(userRow);
  const user = authRepository.mapUserRow(userRow, applicantIds);

  const welcomeMessage =
    user.role === 'admin'
      ? "Selamat datang di Portal Admin PPDB SPS Qurrota A'yun."
      : 'Login berhasil! Selamat datang di dashboard orang tua/wali.';

  return { token, user, welcomeMessage };
}

/**
 * Resets a registered account password after validating confirmation match.
 */
export async function forgotPassword({ email, newPassword, confirmPassword }) {
  const details = [];
  if (!isValidEmail(email)) {
    details.push({ field: 'email', message: 'Format alamat email tidak valid.' });
  }
  if (!isNonEmptyString(newPassword, 6)) {
    details.push({
      field: 'newPassword',
      message: 'Kata sandi baru minimal 6 karakter.',
    });
  }
  if (!isNonEmptyString(confirmPassword, 1)) {
    details.push({
      field: 'confirmPassword',
      message: 'Konfirmasi kata sandi wajib diisi.',
    });
  } else if (newPassword !== confirmPassword) {
    details.push({
      field: 'confirmPassword',
      message: 'Konfirmasi kata sandi tidak cocok.',
    });
  }

  if (details.length > 0) {
    throw new AppError(
      'Data pengaturan ulang kata sandi tidak valid.',
      400,
      'VALIDATION_ERROR',
      details,
    );
  }

  const normalizedEmail = email.trim().toLowerCase();
  const userRow = await authRepository.findByEmail(normalizedEmail);
  if (!userRow) {
    throw new AppError(
      'Email tidak terdaftar dalam sistem.',
      404,
      'USER_NOT_FOUND',
    );
  }

  const passwordHash = await bcrypt.hash(newPassword, BCRYPT_SALT_ROUNDS);
  await authRepository.updatePasswordById(userRow.id, passwordHash);
}

/**
 * Retrieves the currently authenticated user's profile and linked applicant IDs.
 */
export async function getMe(userId) {
  const userRow = await authRepository.findById(userId);
  if (!userRow) {
    throw new AppError('Akun pengguna tidak ditemukan.', 404, 'USER_NOT_FOUND');
  }

  const applicantIds = await authRepository.findApplicantIdsByUserId(userId);
  return authRepository.mapUserRow(userRow, applicantIds);
}

/**
 * Updates the user's profile and atomically synchronizes guardian contacts on related applicants.
 */
export async function updateProfile(userId, { name, phone, email }) {
  const details = validateProfileFields({ name, phone, email });
  if (details.length > 0) {
    throw new AppError('Data profil tidak valid.', 400, 'VALIDATION_ERROR', details);
  }

  const existingUser = await authRepository.findById(userId);
  if (!existingUser) {
    throw new AppError('Akun pengguna tidak ditemukan.', 404, 'USER_NOT_FOUND');
  }

  const normalizedEmail = email.trim().toLowerCase();
  const duplicateEmail = await authRepository.findByEmailExcludingId(normalizedEmail, userId);
  if (duplicateEmail) {
    throw new AppError(
      'Email sudah digunakan oleh akun lain.',
      409,
      'EMAIL_ALREADY_EXISTS',
    );
  }

  const trimmedName = name.trim();
  const trimmedPhone = phone.trim();

  const updatedRow = await withTransaction(async (connection) => {
    const updatedUser = await authRepository.updateProfileById(
      userId,
      {
        fullName: trimmedName,
        email: normalizedEmail,
        phone: trimmedPhone,
      },
      connection,
    );

    await authRepository.syncApplicantContactsByUserId(
      userId,
      {
        fullName: trimmedName,
        phone: trimmedPhone,
        email: normalizedEmail,
      },
      connection,
    );

    return updatedUser;
  });

  return {
    id: updatedRow.id,
    name: updatedRow.full_name,
    email: updatedRow.email,
    role: updatedRow.user_role,
    phone: updatedRow.phone ?? null,
  };
}
