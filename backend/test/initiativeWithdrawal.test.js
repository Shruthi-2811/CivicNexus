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
  const directory = await mkdtemp(path.join(os.tmpdir(), 'civicnexus-initiative-withdrawal-'));
  const fileName = path.join(directory, 'store.json');
  const db = await connectToLocalDB(fileName);
  try {
    await run(db, fileName);
  } finally {
    await db.close();
    await rm(directory, { recursive: true, force: true });
  }
}

test('citizens can view and withdraw only their pending proposals; withdrawn proposals remain historical and immutable', async () => {
  const previousSecret = process.env.JWT_SECRET;
  process.env.JWT_SECRET = 'initiative-withdrawal-test-secret';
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

      const createdAt = '2026-01-02T03:04:05.000Z';
      const pendingProposal = {
        id: 'proposal-pending',
        initiative_id: 'INI-proposal-pending',
        proposed_by: accounts.citizen.id,
        title: 'Community Water Project',
        description: 'A complete proposal description for the village water project.',
        problem_statement: 'Homes have limited access to clean water in summer.',
        proposed_solution: 'Install a shared water collection and filtration system.',
        expected_benefits: 'Reliable clean water for residents throughout summer.',
        category: 'Water Conservation',
        village: 'Test Village',
        ward: 'Ward 2',
        beneficiaries: 'About 200 residents',
        resource_requirements: 'Tanks, filters, pipes and installation support',
        expected_timeline: '3 months',
        status: 'Pending Approval',
        approval_history: [{ status: 'Pending Approval', at: createdAt, by: 'citizen' }],
        created_at: createdAt,
        updated_at: createdAt,
      };
      await db.collection('initiatives').insertOne(pendingProposal);
      await db.collection('initiatives').insertOne({
        ...pendingProposal,
        id: 'proposal-other',
        initiative_id: 'INI-proposal-other',
        proposed_by: accounts.other_citizen.id,
      });
      await db.collection('initiatives').insertOne({
        ...pendingProposal,
        id: 'proposal-approved',
        initiative_id: 'INI-proposal-approved',
        status: 'Seeking Community Participation',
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

      let withdrawnAt;
      try {
        const ownDetails = await request('citizen', '/api/initiatives/proposal-pending');
        assert.equal(ownDetails.status, 200);
        assert.equal(ownDetails.body.initiative.proposed_by, accounts.citizen.id);

        const otherPrivateDetails = await request('citizen', '/api/initiatives/proposal-other');
        assert.equal(otherPrivateDetails.status, 404);

        const unauthenticated = await request(null, '/api/initiatives/proposal-pending/withdraw', 'POST');
        assert.equal(unauthenticated.status, 401);
        const wrongRole = await request('ngo', '/api/initiatives/proposal-pending/withdraw', 'POST');
        assert.equal(wrongRole.status, 403);
        const otherCitizenWithdrawal = await request('other_citizen', '/api/initiatives/proposal-pending/withdraw', 'POST');
        assert.equal(otherCitizenWithdrawal.status, 404);

        const withdrawn = await request('citizen', '/api/initiatives/proposal-pending/withdraw', 'POST');
        assert.equal(withdrawn.status, 200);
        assert.equal(withdrawn.body.initiative.status, 'Withdrawn');
        assert.ok(withdrawn.body.initiative.withdrawn_at);
        assert.equal(withdrawn.body.initiative.updated_at, withdrawn.body.initiative.withdrawn_at);
        const lastHistoryEvent = withdrawn.body.initiative.approval_history.at(-1);
        assert.equal(lastHistoryEvent.status, 'Withdrawn');
        assert.equal(lastHistoryEvent.by, 'citizen');
        withdrawnAt = withdrawn.body.initiative.withdrawn_at;

        const stored = await db.collection('initiatives').findOne({ id: 'proposal-pending' });
        assert.equal(stored.status, 'Withdrawn');
        assert.equal((await db.collection('initiatives').find({ id: 'proposal-pending' }).toArray()).length, 1);
        const withdrawnDetails = await request('citizen', '/api/initiatives/proposal-pending');
        assert.equal(withdrawnDetails.body.initiative.status, 'Withdrawn');
        const citizenHistory = await request('citizen', '/api/data/initiatives?mine=true');
        assert.equal(citizenHistory.body.data.find((initiative) => initiative.id === 'proposal-pending').status, 'Withdrawn');
        assert.equal((await request('citizen', '/api/initiatives/proposal-pending/withdraw', 'POST')).status, 409);
        assert.equal((await request('citizen', '/api/initiatives/proposal-approved/withdraw', 'POST')).status, 409);

        const approvalAttempt = await request('panchayat_official', '/api/initiatives/proposal-pending/status', 'PATCH', {
          status: 'Seeking Community Participation',
          comments: 'Approve this proposal.',
        });
        assert.equal(approvalAttempt.status, 409);

        const officialRecords = await request('panchayat_official', '/api/initiatives');
        const historicalProposal = officialRecords.body.initiatives.find((initiative) => initiative.id === 'proposal-pending');
        assert.equal(historicalProposal.status, 'Withdrawn');
        assert.equal(['Pending Approval', 'Submitted', 'Under Panchayat Review'].includes(historicalProposal.status), false);
      } finally {
        await new Promise((resolve, reject) => {
          server.close((error) => error ? reject(error) : resolve());
        });
      }

      await db.close();
      const restartedDatabase = await connectToLocalDB(fileName);
      try {
        const persisted = await restartedDatabase.collection('initiatives').findOne({ id: 'proposal-pending' });
        assert.equal(persisted.status, 'Withdrawn');
        assert.equal(persisted.withdrawn_at, withdrawnAt);
        assert.equal(persisted.approval_history.at(-1).status, 'Withdrawn');
      } finally {
        await restartedDatabase.close();
      }
    });
  } finally {
    if (previousSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = previousSecret;
  }
});
