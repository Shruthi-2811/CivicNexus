import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { connectToDatabase, disconnectFromMongoDB } from '../src/config/db.js';
import { isRoleVerificationRequired } from '../src/middleware/authMiddleware.js';

const backendDirectory = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const environment = dotenv.config({ path: path.join(backendDirectory, '.env') });
if (environment.error && environment.error.code !== 'ENOENT') {
  throw environment.error;
}

async function approvePendingDevelopmentRoles() {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('This development-only update cannot run when NODE_ENV=production.');
  }
  if (isRoleVerificationRequired()) {
    throw new Error('Set REQUIRE_ROLE_VERIFICATION=false in backend/.env before running this development-only update.');
  }

  const unexpectedArguments = process.argv.slice(2).filter((argument) => argument !== '--apply');
  if (unexpectedArguments.length) {
    throw new Error(`Unsupported argument: ${unexpectedArguments[0]}`);
  }

  const filter = {
    role: { $in: ['panchayat_official', 'ngo'] },
    verification_status: 'pending',
  };
  const db = await connectToDatabase();

  try {
    const pendingUsers = await db.collection('users').find(filter).toArray();
    console.log(`Found ${pendingUsers.length} pending NGO/Panchayat Official account(s).`);

    if (!process.argv.includes('--apply')) {
      console.log('Dry run only. Re-run with --apply to mark these development accounts verified.');
      return;
    }

    const result = await db.collection('users').updateMany(filter, {
      $set: {
        verification_status: 'verified',
        updatedAt: new Date(),
      },
    });
    console.log(`Updated ${result.modifiedCount} development account(s).`);
  } finally {
    if (typeof db.close === 'function') await db.close();
    await disconnectFromMongoDB();
  }
}

approvePendingDevelopmentRoles().catch((error) => {
  console.error('Development account update failed:', error);
  process.exitCode = 1;
});
