import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import express from 'express';
import jwt from 'jsonwebtoken';
import test from 'node:test';
import { connectToLocalDB } from '../src/config/localDb.js';
import dataRoutes from '../src/routes/dataRoutes.js';
import initiativeRoutes from '../src/routes/initiativeRoutes.js';

async function withDatabase(run) {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'civicnexus-initiative-deletion-'));
  const fileName = path.join(directory, 'store.json');
  const db = await connectToLocalDB(fileName);
  try {
    await run(db, fileName);
  } finally {
    await db.close();
    await rm(directory, { recursive: true, force: true });
  }
}

test('citizen proposal deletion soft-deletes submitted, pending, and withdrawn proposals with owner checks and audit history', async () => {
  const previousSecret = process.env.JWT_SECRET;
  process.env.JWT_SECRET = 'initiative-deletion-test-secret';
  try {
    await withDatabase(async (db, fileName) => {
      const accounts = {};
      for (const role of ['citizen', 'other_citizen', 'panchayat_official', 'ngo']) {
        const accountRole = role === 'other_citizen' ? 'citizen' : role;
        const { insertedId } = await db.collection('users').insertOne({
          name: role,
          email: `${role}@example.test`,
          role: accountRole,
          verification_status: 'verified',
        });
        const id = String(insertedId);
        accounts[role] = {
          id,
          headers: { authorization: `Bearer ${jwt.sign({ userId: id }, process.env.JWT_SECRET)}` },
        };
      }

      const proposal = {
        initiative_id: 'INI-delete-test',
        proposed_by: accounts.citizen.id,
        title: 'Community Water Project',
        description: 'A complete proposal description for the village water project.',
        problem_statement: 'Homes have limited access to clean water in summer.',
        proposed_solution: 'Install a shared water collection and filtration system.',
        expected_benefits: 'Reliable clean water for residents throughout summer.',
        category: 'Water Conservation',
        village: 'Test Village',
        status: 'Pending Approval',
        approval_history: [{ status: 'Pending Approval', at: '2026-01-02T03:04:05.000Z', by: 'citizen' }],
        created_at: '2026-01-02T03:04:05.000Z',
        updated_at: '2026-01-02T03:04:05.000Z',
      };
      await db.collection('initiatives').insertOne({ ...proposal, id: 'proposal-pending' });
      await db.collection('initiatives').insertOne({
        ...proposal,
        id: 'proposal-other',
        initiative_id: 'INI-proposal-other',
        proposed_by: accounts.other_citizen.id,
      });
      await db.collection('initiatives').insertOne({
        ...proposal,
        id: 'proposal-approved',
        initiative_id: 'INI-proposal-approved',
        status: 'Approved',
      });
      await db.collection('initiatives').insertOne({
        ...proposal,
        id: 'proposal-submitted',
        initiative_id: 'INI-proposal-submitted',
        status: 'Submitted',
      });
      await db.collection('initiatives').insertOne({
        ...proposal,
        id: 'proposal-implementation',
        initiative_id: 'INI-proposal-implementation',
        status: 'In Progress',
      });
      await db.collection('initiatives').insertOne({
        ...proposal,
        id: 'proposal-completed',
        initiative_id: 'INI-proposal-completed',
        status: 'Completed',
      });
      await db.collection('initiatives').insertOne({
        ...proposal,
        id: 'proposal-withdrawn',
        initiative_id: 'INI-proposal-withdrawn',
        status: 'Withdrawn',
      });

      const app = express();
      app.use(express.json());
      app.use('/api/initiatives', initiativeRoutes);
      app.use('/api/data', dataRoutes);
      app.locals.db = db;
      const server = await new Promise((resolve) => {
        const listeningServer = app.listen(0, '127.0.0.1', () => resolve(listeningServer));
      });
      const baseUrl = `http://127.0.0.1:${server.address().port}`;

      async function request(role, route, method = 'GET', body) {
        const response = await fetch(`${baseUrl}${route}`, {
          method,
          headers: {
            ...(role ? accounts[role].headers : {}),
            ...(body ? { 'content-type': 'application/json' } : {}),
          },
          ...(body ? { body: JSON.stringify(body) } : {}),
        });
        return { status: response.status, body: await response.json() };
      }

      const deletedAtById = {};
      try {
        assert.equal((await request(null, '/api/initiatives/proposal-pending', 'DELETE')).status, 401);
        assert.equal((await request('ngo', '/api/initiatives/proposal-pending', 'DELETE')).status, 403);
        assert.equal((await request('other_citizen', '/api/initiatives/proposal-pending', 'DELETE')).status, 404);
        assert.equal((await request('citizen', '/api/initiatives/proposal-other', 'DELETE')).status, 404);
        assert.equal((await request('citizen', '/api/initiatives/proposal-approved', 'DELETE')).status, 409);
        assert.equal((await request('citizen', '/api/initiatives/proposal-implementation', 'DELETE')).status, 409);
        assert.equal((await request('citizen', '/api/initiatives/proposal-completed', 'DELETE')).status, 409);

        const deleted = await request('citizen', '/api/initiatives/proposal-pending', 'DELETE');
        assert.equal(deleted.status, 200);
        assert.equal(deleted.body.initiative.deleted, true);
        assert.equal(deleted.body.initiative.deleted_by, accounts.citizen.id);
        assert.equal(deleted.body.initiative.deletedBy, accounts.citizen.id);
        assert.ok(deleted.body.initiative.deleted_at);
        assert.ok(deleted.body.initiative.deletedAt);
        assert.equal(deleted.body.initiative.updated_at, deleted.body.initiative.deleted_at);
        assert.equal(deleted.body.initiative.deletion_history.at(-1).status, 'Deleted');
        deletedAtById['proposal-pending'] = deleted.body.initiative.deleted_at;
        assert.equal((await request('citizen', '/api/initiatives/proposal-pending', 'DELETE')).status, 409);

        for (const id of ['proposal-submitted', 'proposal-withdrawn']) {
          const result = await request('citizen', `/api/initiatives/${id}`, 'DELETE');
          assert.equal(result.status, 200);
          assert.equal(result.body.initiative.deleted, true);
          assert.equal(result.body.initiative.status, id === 'proposal-withdrawn' ? 'Withdrawn' : 'Submitted');
          deletedAtById[id] = result.body.initiative.deleted_at;
        }

        const stored = await db.collection('initiatives').findOne({ id: 'proposal-pending' });
        assert.equal(stored.deleted, true);
        assert.equal((await db.collection('initiatives').find({ id: 'proposal-pending' }).toArray()).length, 1);
        const auditLog = await db.collection('audit_logs').findOne({
          entityId: 'proposal-pending',
          action: 'INITIATIVE_DELETED',
        });
        assert.equal(auditLog.actorId, accounts.citizen.id);

        const citizenList = await request('citizen', '/api/data/initiatives?mine=true');
        for (const id of Object.keys(deletedAtById)) {
          assert.equal(citizenList.body.data.some((initiative) => initiative.id === id), false);
        }
        const officialList = await request('panchayat_official', '/api/initiatives');
        for (const id of Object.keys(deletedAtById)) {
          assert.equal(officialList.body.initiatives.some((initiative) => initiative.id === id), false);
        }
        const officialHistory = await request('panchayat_official', '/api/data/initiatives?includeDeleted=true');
        for (const id of Object.keys(deletedAtById)) {
          assert.equal(officialHistory.body.data.find((initiative) => initiative.id === id).deleted, true);
        }
        const officialUpdate = await request('panchayat_official', '/api/initiatives/proposal-pending/status', 'PATCH', {
          status: 'Seeking Community Participation',
          comments: 'Approve this proposal.',
        });
        assert.equal(officialUpdate.status, 409);
      } finally {
        await new Promise((resolve, reject) => {
          server.close((error) => error ? reject(error) : resolve());
        });
      }

      await db.close();
      const restartedDatabase = await connectToLocalDB(fileName);
      try {
        const persisted = await restartedDatabase.collection('initiatives').findOne({ id: 'proposal-pending' });
        assert.equal(persisted.deleted, true);
        assert.equal(persisted.deleted_at, deletedAtById['proposal-pending']);
        assert.equal(persisted.deletion_history.at(-1).by, 'citizen');
        assert.ok(await restartedDatabase.collection('audit_logs').findOne({
          entityId: 'proposal-pending',
          action: 'INITIATIVE_DELETED',
        }));
        for (const id of ['proposal-submitted', 'proposal-withdrawn']) {
          const record = await restartedDatabase.collection('initiatives').findOne({ id });
          assert.equal(record.deleted_at, deletedAtById[id]);
        }
      } finally {
        await restartedDatabase.close();
      }
    });
  } finally {
    if (previousSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = previousSecret;
  }
});
