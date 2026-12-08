import express from 'express';
import { overview } from '../controllers/publicController.js';

const router = express.Router();

router.get('/overview', overview);

export default router;
