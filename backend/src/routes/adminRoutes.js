import { Router } from 'express';
import * as adminController from '../controllers/adminController.js';
import { authenticate } from '../middleware/authMiddleware.js';
import { authorizeRoles } from '../middleware/roleMiddleware.js';

const router = Router();

router.use(authenticate, authorizeRoles('admin'));

router.get('/dashboard', adminController.getDashboard);

router.get('/applicants', adminController.listApplicants);
router.get('/applicants/:id', adminController.getApplicantDetail);
router.put('/applicants/:id', adminController.updateApplicant);
router.delete('/applicants/:id', adminController.deleteApplicant);
router.patch('/applicants/:id/verify', adminController.verifyApplicant);
router.get('/applicants/:id/logs', adminController.getApplicantLogs);

router.put('/ppdb-info', adminController.updatePpdbInfo);
router.patch('/announcement-settings', adminController.updateAnnouncementSettings);
router.patch('/announcement-settings/publish', adminController.toggleAnnouncementPublish);
router.get('/reports', adminController.getReports);
router.get('/reports/export-csv', adminController.exportReportsCsv);

export default router;
