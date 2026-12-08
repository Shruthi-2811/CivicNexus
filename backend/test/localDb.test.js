import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { ObjectId } from 'mongodb';
import { connectToLocalDB } from '../src/config/localDb.js';

test('local database persists documents and supports filters, sorting, and projections', async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'civicnexus-db-'));
  const filename = path.join(directory, 'store.json');
  try {
    let db = await connectToLocalDB(filename);
    await db.collection('users').createIndexes([
      { key: { email: 1 }, unique: true, name: 'email_unique' },
    ]);
    const user = await db.collection('users').insertOne({
      email: 'person@example.test',
      password: 'hash',
      role: 'citizen',
    });
    await db.collection('grievances').insertMany([
      { id: 'low', priorityScore: 15, category: 'Roads' },
      { id: 'high', priorityScore: 90, category: 'Drinking Water' },
    ]);

    const foundUser = await db.collection('users').findOne(
      { _id: new ObjectId(user.insertedId) },
      { projection: { password: 0 } },
    );
    assert.equal(foundUser.email, 'person@example.test');
    assert.equal(foundUser.password, undefined);
    const ranked = await db.collection('grievances')
      .find({ priorityScore: { $gte: 35 } })
      .sort({ priorityScore: -1 })
      .toArray();
    assert.equal(ranked[0].id, 'high');

    await db.close();
    db = await connectToLocalDB(filename);
    assert.equal(await db.collection('users').findOne({ email: 'person@example.test' }).then(Boolean), true);
    await db.close();
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test('local database enforces unique indexes', async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'civicnexus-db-'));
  try {
    const db = await connectToLocalDB(path.join(directory, 'store.json'));
    const users = db.collection('users');
    await users.createIndexes([{ key: { email: 1 }, unique: true, name: 'email_unique' }]);
    await users.insertOne({ email: 'same@example.test' });
    await assert.rejects(users.insertOne({ email: 'same@example.test' }), { code: 11000 });
    await db.close();
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
