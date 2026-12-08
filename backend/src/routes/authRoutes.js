
import express from 'express';

import {
  registerUser,
  loginUser
} from '../controllers/authController.js';

import {
  verifyToken
} from '../middleware/authMiddleware.js';

const router = express.Router();

// Registration
router.post('/register', registerUser);

// Login
router.post('/login', loginUser);

// Get the latest authenticated user profile from MongoDB
router.get('/me', verifyToken, (req, res) => {
  res.status(200).json({
    message: 'User authenticated successfully',
    user: req.user
  });
});

export default router;
