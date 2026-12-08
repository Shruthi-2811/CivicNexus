import express from 'express';
import { verifyToken } from '../middleware/authMiddleware.js';
import { listNotifications, markNotificationsRead } from '../controllers/notificationController.js';
const router = express.Router();
router.use(verifyToken);
router.get('/', listNotifications);
router.patch('/read', markNotificationsRead);
export default router;
