import * as applicantService from '../services/applicantService.js';
import { sendSuccess } from '../utils/response.js';

/**
 * Lists all child registrations owned by the authenticated guardian account.
 */
export async function getMine(req, res, next) {
  try {
    const data = await applicantService.getMyApplicants(req.user.id);
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Daftar pendaftaran akun Anda berhasil diambil.',
      data,
      meta: null,
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * Submits a new child registration with parent details and requirement documents.
 */
export async function create(req, res, next) {
  try {
    const data = await applicantService.registerApplicant(
      req.user.id,
      req.body || {},
      req.files || {},
    );
    return sendSuccess(res, {
      statusCode: 201,
      message: "Formulir pendaftaran murid baru SPS Qurrota A'yun berhasil dikirim.",
      data,
      meta: null,
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * Retrieves detailed applicant data (registration receipt) with ownership check.
 */
export async function getDetail(req, res, next) {
  try {
    const data = await applicantService.getApplicantDetailForUser(req.params.id, req.user);
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Detail data pendaftar berhasil diambil.',
      data,
      meta: null,
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * Submits document revisions for an applicant whose status is 'Perlu perbaikan'.
 */
export async function revise(req, res, next) {
  try {
    const data = await applicantService.reviseApplicantDocuments(
      req.user.id,
      req.params.id,
      req.body || {},
      req.files || {},
    );
    return sendSuccess(res, {
      statusCode: 200,
      message: `Berkas perbaikan untuk ${data.id} berhasil dikirim! Status kembali Menunggu verifikasi.`,
      data,
      meta: null,
    });
  } catch (error) {
    return next(error);
  }
}
