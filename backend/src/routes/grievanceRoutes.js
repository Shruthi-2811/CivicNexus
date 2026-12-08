
import express from 'express';

import {
  createGrievance,
  findDuplicateGrievances,
  getMyGrievances,
  getGrievances,
  getGrievance,
  withdrawGrievance,
  updateGrievanceStatus,
  submitGrievanceFeedback,
  requestGrievanceReopen,
} from '../controllers/grievanceController.js';

import {
  verifyToken,
  allowRoles,
  requireVerifiedAccount,
} from '../middleware/authMiddleware.js';

const router = express.Router();

router.use(verifyToken, requireVerifiedAccount);

router.get('/duplicates', allowRoles('citizen', 'panchayat_official'), findDuplicateGrievances);
router.get('/my', allowRoles('citizen'), getMyGrievances);
router.get('/', allowRoles('citizen', 'panchayat_official'), getGrievances);
router.post('/:id/withdraw', allowRoles('citizen'), withdrawGrievance);
router.get('/:id', getGrievance);
router.post('/', allowRoles('citizen'), createGrievance);
router.patch('/:id/feedback', allowRoles('citizen'), submitGrievanceFeedback);
router.post('/:id/reopen', allowRoles('citizen'), requestGrievanceReopen);
router.patch('/:id/status', allowRoles('panchayat_official'), updateGrievanceStatus);

export default router;
