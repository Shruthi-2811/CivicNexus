import 'dotenv/config';
import bcrypt from 'bcrypt';
import { connectToDatabase, disconnectFromMongoDB } from '../src/config/db.js';

const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
const password = process.env.ADMIN_PASSWORD;

if (!email || !password || password.length < 12) {
  console.error('Set ADMIN_EMAIL and an ADMIN_PASSWORD of at least 12 characters in the environment.');
  process.exit(1);
}

const db = await connectToDatabase();
try {
  const users = db.collection('users');
  if (await users.findOne({ email })) {
    throw new Error('An account with ADMIN_EMAIL already exists.');
  }
  const now = new Date();
  await users.insertOne({
    name: 'CivicNexus Administrator',
    email,
    password: await bcrypt.hash(password, 12),
    role: 'admin',
    verification_status: 'verified',
    accountStatus: 'active',
    createdAt: now,
    updatedAt: now,
  });
  console.log('Administrator account created. Sign in through the CivicNexus login page.');
} finally {
  await db.close?.();
  await disconnectFromMongoDB();
}
