import express from 'express';
import { verifyToken } from '../middleware/authMiddleware.js';
import { dashboard } from '../controllers/dashboardController.js';
const router = express.Router();
router.get('/', verifyToken, (req, res, next) => {
  if (['panchayat_official', 'ngo'].includes(req.user.role) && req.user.verification_status !== 'verified') {
    return res.status(403).json({ message: 'Your account must be verified before accessing dashboard records.' });
  }
  next();
}, dashboard);
export default router;
