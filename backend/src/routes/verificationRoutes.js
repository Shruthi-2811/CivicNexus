import express from 'express';
import { allowRoles, requireVerifiedAccount, verifyToken } from '../middleware/authMiddleware.js';
import { reviewVerification } from '../controllers/verificationController.js';

const router = express.Router();
router.use(verifyToken, requireVerifiedAccount, allowRoles('panchayat_official'));
router.patch('/:id/decision', reviewVerification);

export default router;
