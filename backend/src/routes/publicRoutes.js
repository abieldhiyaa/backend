import { Router } from 'express';
import * as portalController from '../controllers/portalController.js';

const router = Router();

router.get('/portal', portalController.getPortal);
router.get('/status', portalController.checkStatus);
router.get('/announcements', portalController.getAnnouncements);

export default router;
