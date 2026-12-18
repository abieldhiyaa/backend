import * as applicantRepository from '../repositories/applicantRepository.js';
import * as portalRepository from '../repositories/portalRepository.js';
import { AppError } from '../utils/appError.js';
import { buildApplicantsCsv } from '../utils/csvExporter.js';

const REPORT_STATUS_MAP = new Map([
  ['', { dbStatus: '', label: 'Semua', slug: 'Semua' }],
  ['semua', { dbStatus: '', label: 'Semua', slug: 'Semua' }],
  ['semua status', { dbStatus: '', label: 'Semua', slug: 'Semua' }],
  ['diterima', { dbStatus: 'Diterima', label: 'Diterima', slug: 'Diterima' }],
  ['menunggu', { dbStatus: 'Menunggu verifikasi', label: 'Menunggu', slug: 'Menunggu' }],
  [
    'menunggu verifikasi',
    { dbStatus: 'Menunggu verifikasi', label: 'Menunggu', slug: 'Menunggu' },
  ],
  [
    'perlu perbaikan',
    { dbStatus: 'Perlu perbaikan', label: 'Perlu Perbaikan', slug: 'Perlu_Perbaikan' },
  ],
  ['ditolak', { dbStatus: 'Ditolak', label: 'Ditolak', slug: 'Ditolak' }],
]);

function resolveReportStatusFilter(rawStatus = 'Semua') {
  const normalized = typeof rawStatus === 'string' ? rawStatus.trim().toLowerCase() : '';
  const mapped = REPORT_STATUS_MAP.get(normalized);
  if (!mapped) {
    throw new AppError(
      'Filter status laporan tidak valid. Gunakan: Semua, Diterima, Menunggu, Perlu Perbaikan, atau Ditolak.',
      400,
      'VALIDATION_ERROR',
      [{ field: 'status' }],
    );
  }
  return mapped;
}

/**
 * Builds the aggregated statistics, quota progress, publish status, and recent applicants for the admin dashboard.
 */
export async function getDashboardSummary() {
  const [stats, quotaLimit, announcementSettings, recentApplicants] = await Promise.all([
    applicantRepository.getDashboardStats(),
    portalRepository.getQuotaLimit(),
    portalRepository.getAnnouncementPublishState(),
    applicantRepository.getRecentApplicants(5),
  ]);

  return {
    stats,
    quota: {
      limit: quotaLimit,
      accepted: stats.diterima,
      remaining: Math.max(0, quotaLimit - stats.diterima),
    },
    announcementSettings,
    recentApplicants,
  };
}

/**
 * Retrieves summary statistics and status-filtered applicant rows for the PPDB report view.
 */
export async function getReports(rawStatus = 'Semua') {
  const filter = resolveReportStatusFilter(rawStatus);
  const [stats, quotaLimit, applicants] = await Promise.all([
    applicantRepository.getDashboardStats(),
    portalRepository.getQuotaLimit(),
    applicantRepository.findApplicantsForReport(filter.dbStatus),
  ]);

  return {
    stats,
    quota: {
      limit: quotaLimit,
      accepted: stats.diterima,
      remaining: Math.max(0, quotaLimit - stats.diterima),
    },
    filterStatus: filter.label,
    applicants,
  };
}

/**
 * Generates an Excel-ready UTF-8 BOM CSV export for the requested status filter.
 */
export async function exportReportsCsv(rawStatus = 'Semua') {
  const filter = resolveReportStatusFilter(rawStatus);
  const applicants = await applicantRepository.findApplicantsForReport(filter.dbStatus);
  const csvContent = buildApplicantsCsv(applicants);
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(
    new Date(),
  );

  return {
    csvContent,
    filename: `Laporan_PPDB_Qurrota_Ayun_${filter.slug}_${today}.csv`,
  };
}
