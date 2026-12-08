import express from 'express';
import { verifyToken, allowRoles } from '../middleware/authMiddleware.js';
import { myRewards, awardReward } from '../controllers/rewardController.js';
const router = express.Router();
router.use(verifyToken);
router.get('/my', allowRoles('citizen'), myRewards);
router.post('/', allowRoles('panchayat_official'), awardReward);
export default router;
