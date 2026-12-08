import { MongoClient } from 'mongodb';
import { connectToLocalDB } from './localDb.js';

let client;

export async function connectToDatabase() {
  if ((process.env.DB_DRIVER || 'local').toLowerCase() === 'local') {
    const db = await connectToLocalDB();
    await createIndexes(db);
    console.log('Persistent local JSON database connected.');
    return db;
  }

  const mongoUri = process.env.MONGODB_URI;
  if (!mongoUri) throw new Error('MONGODB_URI is required when DB_DRIVER=mongodb.');
  client = new MongoClient(mongoUri, { serverSelectionTimeoutMS: 15000 });
  try {
    await client.connect();
    const db = client.db(process.env.MONGODB_DB_NAME || 'civicnexus');
    await createIndexes(db);
    console.log('MongoDB Atlas connected successfully.');
    return db;
  } catch (error) {
    console.error('MongoDB connection failed:', error);
    throw error;
  }
}

async function createIndexes(db) {
  await Promise.all([
    db.collection('users').createIndexes([
      { key: { email: 1 }, unique: true, name: 'users_email_unique' },
      { key: { role: 1, verification_status: 1 }, name: 'users_role_verification' },
    ]),
    db.collection('grievances').createIndexes([
      { key: { complaint_id: 1 }, unique: true, name: 'grievances_complaint_unique' },
      { key: { citizen_id: 1, created_at: -1 }, name: 'grievances_reporter_created' },
      { key: { village: 1, ward: 1, category: 1, status: 1 }, name: 'grievances_location_category_status' },
      { key: { priorityScore: -1, created_at: -1 }, name: 'grievances_priority_created' },
    ]),
    db.collection('resolvers').createIndexes([
      { key: { active: 1, verified: 1 }, name: 'resolvers_active_verified' },
      { key: { supportedCategories: 1 }, name: 'resolvers_categories' },
    ]),
    db.collection('participations').createIndexes([
      { key: { citizen_id: 1, initiative_id: 1 }, unique: true, name: 'participations_citizen_initiative_unique' },
    ]),
    db.collection('rewards').createIndexes([
      { key: { userId: 1, reason: 1, referenceId: 1 }, unique: true, name: 'rewards_reference_unique', partialFilterExpression: { referenceId: { $type: 'string' } } },
    ]),
    db.collection('notifications').createIndexes([
      { key: { userId: 1, createdAt: -1 }, name: 'notifications_user_created' },
    ]),
  ]);
}

export async function disconnectFromMongoDB() {
  if (client) await client.close();
}