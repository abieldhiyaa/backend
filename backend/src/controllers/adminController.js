import * as adminApplicantService from '../services/adminApplicantService.js';
import * as portalService from '../services/portalService.js';
import * as reportService from '../services/reportService.js';
import * as verificationService from '../services/verificationService.js';
import { sendSuccess } from '../utils/response.js';

/**
 * Returns aggregated applicant stats, quota progress, and recent applicants for the admin dashboard.
 */
export async function getDashboard(_req, res, next) {
  try {
    const summary = await reportService.getDashboardSummary();
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Ringkasan dashboard admin berhasil diambil.',
      data: summary,
      meta: null,
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * Lists paginated applicants with optional search, status, and gender filters.
 */
export async function listApplicants(req, res, next) {
  try {
    const { items, meta } = await adminApplicantService.listApplicants({
      search: req.query.search,
      status: req.query.status,
      gender: req.query.gender,
      page: req.query.page,
      limit: req.query.limit,
    });
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Daftar pendaftar berhasil diambil.',
      data: items,
      meta,
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * Retrieves full applicant detail including parents, documents, checklist flags, and logs.
 */
export async function getApplicantDetail(req, res, next) {
  try {
    const data = await adminApplicantService.getApplicantDetail(req.params.id);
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
 * Updates applicant biodata and parent records inside an atomic transaction.
 */
export async function updateApplicant(req, res, next) {
  try {
    const data = await adminApplicantService.updateApplicant(req.params.id, req.body || {});
    return sendSuccess(res, {
      statusCode: 200,
      message: `Data pendaftar ${data.id} berhasil diperbarui.`,
      data,
      meta: null,
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * Deletes an applicant record and cascades related rows.
 */
export async function deleteApplicant(req, res, next) {
  try {
    await adminApplicantService.deleteApplicant(req.params.id);
    return sendSuccess(res, {
      statusCode: 200,
      message: `Data pendaftar ${req.params.id} telah dihapus.`,
      data: null,
      meta: null,
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * Verifies applicant documents, updates selection status, and records an audit log entry.
 */
export async function verifyApplicant(req, res, next) {
  try {
    const data = await verificationService.verifyApplicant(
      req.params.id,
      req.user.id,
      req.body || {},
    );
    return sendSuccess(res, {
      statusCode: 200,
      message: `Verifikasi ${data.id} berhasil disimpan (${data.status}).`,
      data,
      meta: null,
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * Retrieves verification audit trail history for an applicant.
 */
export async function getApplicantLogs(req, res, next) {
  try {
    const data = await verificationService.getApplicantLogs(req.params.id);
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Riwayat verifikasi berhasil diambil.',
      data,
      meta: null,
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * Updates homepage PPDB announcement info.
 */
export async function updatePpdbInfo(req, res, next) {
  try {
    const data = await portalService.updatePpdbInfo(req.body || {});
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Informasi PPDB berhasil diperbarui.',
      data,
      meta: null,
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * Updates selection announcement & re-registration schedule settings.
 */
export async function updateAnnouncementSettings(req, res, next) {
  try {
    const data = await portalService.updateAnnouncementSettings(req.body || {});
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Pengaturan pengumuman seleksi berhasil diperbarui.',
      data,
      meta: null,
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * Sets or toggles public visibility of the selection announcement.
 */
export async function toggleAnnouncementPublish(req, res, next) {
  try {
    const data = await portalService.toggleAnnouncementPublish(req.body || {});
    const message = data.isPublished
      ? 'Pengumuman seleksi telah dipublikasikan ke publik.'
      : 'Pengumuman seleksi berhasil disembunyikan (mode Draft).';
    return sendSuccess(res, {
      statusCode: 200,
      message,
      data,
      meta: null,
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * Returns PPDB summary report data optionally filtered by status.
 */
export async function getReports(req, res, next) {
  try {
    const data = await reportService.getReports(req.query.status);
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Data laporan PPDB berhasil diambil.',
      data,
      meta: null,
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * Exports status-filtered PPDB applicant report as an Excel-ready UTF-8 BOM CSV file.
 */
export async function exportReportsCsv(req, res, next) {
  try {
    const { csvContent, filename } = await reportService.exportReportsCsv(req.query.status);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    return res.status(200).send(csvContent);
  } catch (error) {
    return next(error);
  }
}
