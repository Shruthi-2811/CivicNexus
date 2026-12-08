import express from 'express';
import { verifyToken, allowRoles, requireVerifiedAccount } from '../middleware/authMiddleware.js';
import {
  createMeeting,
  createScheme,
  listMeetings,
  listSchemes,
  updateMeeting,
  updateScheme,
} from '../controllers/communityResourceController.js';

const router = express.Router();
const readers = ['citizen', 'ngo', 'panchayat_official', 'admin'];

router.use(verifyToken);
router.get('/schemes', allowRoles(...readers), listSchemes);
router.post('/schemes', allowRoles('panchayat_official'), requireVerifiedAccount, createScheme);
router.patch('/schemes/:id', allowRoles('panchayat_official'), requireVerifiedAccount, updateScheme);
router.get('/meetings', allowRoles(...readers), listMeetings);
router.post('/meetings', allowRoles('panchayat_official'), requireVerifiedAccount, createMeeting);
router.patch('/meetings/:id', allowRoles('panchayat_official'), requireVerifiedAccount, updateMeeting);

export default router;
