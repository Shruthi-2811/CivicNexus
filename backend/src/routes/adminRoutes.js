import express from 'express';
import { allowRoles, verifyToken } from '../middleware/authMiddleware.js';
import { listUsers, reviewUser } from '../controllers/adminController.js';

const router = express.Router();
router.use(verifyToken, allowRoles('admin'));
router.get('/users', listUsers);
router.patch('/users/:id', reviewUser);
export default router;
