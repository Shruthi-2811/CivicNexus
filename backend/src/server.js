
import dotenv from 'dotenv';
import express from 'express';
import cors from 'cors';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { connectToDatabase } from './config/db.js';
import { isRoleVerificationRequired } from './middleware/authMiddleware.js';

import authRoutes from './routes/authRoutes.js';
import grievanceRoutes from './routes/grievanceRoutes.js';
import prioritizationRoutes from './routes/prioritizationRoutes.js';
import resolverRoutes from './routes/resolverRoutes.js';
import predictionRoutes from './routes/predictionRoutes.js';
import initiativeRoutes from './routes/initiativeRoutes.js';
import notificationRoutes from './routes/notificationRoutes.js';
import rewardRoutes from './routes/rewardRoutes.js';
import dashboardRoutes from './routes/dashboardRoutes.js';
import dataRoutes from './routes/dataRoutes.js';
import adminRoutes from './routes/adminRoutes.js';
import verificationRoutes from './routes/verificationRoutes.js';
import publicRoutes from './routes/publicRoutes.js';
import communityResourceRoutes from './routes/communityResourceRoutes.js';

const backendDirectory = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const environment = dotenv.config({ path: path.join(backendDirectory, '.env') });
if (environment.error && environment.error.code !== 'ENOENT') {
  throw environment.error;
}

const app = express();

// Middleware
app.use(cors());

app.use(express.json({
  limit: '4mb',
}));

// Test backend route
app.get('/', (req, res) => {
  res.status(200).send('CivicNexus Backend is running!');
});

app.get('/api/health', (req, res) => {
  res.status(app.locals.db ? 200 : 503).json({
    status: app.locals.db ? 'ready' : 'database_unavailable',
    database: Boolean(app.locals.db),
    roleVerificationRequired: isRoleVerificationRequired(),
  });
});

// API routes
app.use('/api/auth', authRoutes);
app.use('/api/grievances', grievanceRoutes);
app.use('/api/prioritization', prioritizationRoutes);
app.use('/api/resolvers', resolverRoutes);
app.use('/api/predictions', predictionRoutes);
app.use('/api/initiatives', initiativeRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/rewards', rewardRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/data', dataRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/verifications', verificationRoutes);
app.use('/api/public', publicRoutes);
app.use('/api/community-resources', communityResourceRoutes);

// Start server after connecting to MongoDB
async function startServer() {
  app.locals.db = null;

  let db = null;
  try {
    db = await connectToDatabase();
    app.locals.db = db;
  } catch (error) {
    console.error('Database unavailable:', error.message);
    process.exitCode = 1;
    return;
  }

  const PORT = process.env.PORT || 5000;
  const server = app.listen(PORT, '127.0.0.1', () => {
    if (db) {
      console.log('Database connected successfully.');
    } else {
      console.log('CivicNexus backend is running in database-unavailable mode.');
      console.log('Check MONGODB_URI, Atlas Network Access, and TLS/DNS configuration.');
    }
    console.log(`Address: http://127.0.0.1:${PORT}`);
    console.log(`Role verification: ${isRoleVerificationRequired() ? 'enabled' : 'disabled for local development'}.`);
  });

  server.on('error', (error) => {
    console.error('SERVER LISTEN ERROR:', error);
  });
}

startServer();
