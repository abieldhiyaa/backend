import * as portalService from '../services/portalService.js';
import { sendSuccess } from '../utils/response.js';

/**
 * Returns public school profile, PPDB announcement info, and required document list.
 */
export async function getPortal(_req, res, next) {
  try {
    const data = await portalService.getPublicPortalData();
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Data portal publik PPDB berhasil diambil.',
      data,
      meta: null,
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * Searches public registration status by registration ID or child's name.
 */
export async function checkStatus(req, res, next) {
  try {
    const data = await portalService.checkPublicRegistrationStatus(req.query.q);
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Status pendaftaran ditemukan.',
      data,
      meta: null,
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * Returns selection announcement settings, accepted applicants list, and optional search result.
 */
export async function getAnnouncements(req, res, next) {
  try {
    const data = await portalService.getPublicAnnouncements(req.query.q);
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Data pengumuman seleksi berhasil diambil.',
      data,
      meta: null,
    });
  } catch (error) {
    return next(error);
  }
}
