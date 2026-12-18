import { Router } from 'express';
import * as applicantController from '../controllers/applicantController.js';
import { authenticate } from '../middleware/authMiddleware.js';
import { authorizeRoles } from '../middleware/roleMiddleware.js';
import { uploadApplicantDocuments } from '../middleware/uploadMiddleware.js';

const router = Router();

router.use(authenticate);

router.get('/mine', authorizeRoles('user'), applicantController.getMine);
router.post('/', authorizeRoles('user'), uploadApplicantDocuments, applicantController.create);
router.get('/:id', authorizeRoles('user', 'admin'), applicantController.getDetail);
router.put(
  '/:id/revision',
  authorizeRoles('user'),
  uploadApplicantDocuments,
  applicantController.revise,
);

export default router;
