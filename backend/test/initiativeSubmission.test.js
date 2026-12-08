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

const proposal = {
  title: 'Community Rainwater Project',
  problem_statement: 'The school and nearby homes experience water shortages each summer.',
  proposed_solution: 'Install rainwater collection and storage systems at the school.',
  description: 'This project will capture roof runoff and store it for dry-season community use.',
  expected_benefits: 'Reliable water for students and nearby households throughout summer.',
  category: 'Water Conservation',
  village: 'Test Village',
  ward: 'Ward 2',
  beneficiaries: 'About 200 village residents',
  resource_requirements: 'Tanks, filters, pipes and trained installation support',
  estimated_budget: '₹40,000',
  required_skills: 'Plumbing and masonry',
  expected_timeline: '3 months',
  image_url: 'data:image/png;base64,aGVsbG8=',
};

async function withEnvironment(values, run) {
  const previous = Object.fromEntries(Object.keys(values).map((key) => [key, process.env[key]]));
  for (const [key, value] of Object.entries(values)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
  try {
    await run();
  } finally {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
}

async function withDatabase(run) {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'civicnexus-initiatives-'));
  const fileName = path.join(directory, 'store.json');
  const db = await connectToLocalDB(fileName);
  try {
    await run(db, fileName);
  } finally {
    await db.close();
    await rm(directory, { recursive: true, force: true });
  }
}

test('citizen proposal persists, appears in My Initiatives and Panchayat review, and can be approved or rejected', async () => {
  await withDatabase(async (db, fileName) => {
    await withEnvironment({ JWT_SECRET: 'test-only-secret', NODE_ENV: 'test' }, async () => {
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
          headers: { authorization: `Bearer ${jwt.sign({ userId: id }, 'test-only-secret')}` },
        };
      }

      const app = express();
      app.use(express.json({ limit: '4mb' }));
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
        const responseBody = await response.json();
        return { status: response.status, body: responseBody };
      }

      let proposalId;
      let rejectedProposalId;
      try {
        const unauthenticated = await request(null, '/api/initiatives', 'POST', proposal);
        assert.equal(unauthenticated.status, 401);

        const unauthorizedRole = await request('ngo', '/api/initiatives', 'POST', proposal);
        assert.equal(unauthorizedRole.status, 403);

        const missingField = await request('citizen', '/api/initiatives', 'POST', {
          ...proposal,
          expected_benefits: '',
        });
        assert.equal(missingField.status, 400);

        const invalidCategory = await request('citizen', '/api/initiatives', 'POST', {
          ...proposal,
          category: 'Unknown Category',
        });
        assert.equal(invalidCategory.status, 400);

        const invalidImage = await request('citizen', '/api/initiatives', 'POST', {
          ...proposal,
          image_url: 'data:image/gif;base64,aGVsbG8=',
        });
        assert.equal(invalidImage.status, 400);
        assert.equal((await db.collection('initiatives').find({}).toArray()).length, 0);

        const genericCreate = await request('citizen', '/api/data/initiatives', 'POST', proposal);
        assert.equal(genericCreate.status, 403);

        const created = await request('citizen', '/api/initiatives', 'POST', {
          ...proposal,
          proposed_by: accounts.other_citizen.id,
          status: 'Approved',
          initiative_id: 'forged-id',
        });
        assert.equal(created.status, 201);
        assert.ok(created.body.initiative.id);
        assert.match(created.body.initiative.initiative_id, /^INI-/);
        assert.equal(created.body.initiative.proposed_by, accounts.citizen.id);
        assert.equal(created.body.initiative.status, 'Pending Approval');
        assert.equal(created.body.initiative.image_url, proposal.image_url);
        assert.ok(created.body.initiative.created_at);
        assert.deepEqual(created.body.initiative.approval_history[0].status, 'Pending Approval');
        proposalId = created.body.initiative.id;

        const stored = await db.collection('initiatives').findOne({ id: proposalId });
        assert.equal(stored.initiative_id, created.body.initiative.initiative_id);
        assert.equal(stored.proposed_by, accounts.citizen.id);

        const myList = await request('citizen', '/api/data/initiatives?mine=true');
        assert.ok(myList.body.data.some((initiative) => initiative.id === proposalId));
        const otherCitizenList = await request('other_citizen', '/api/data/initiatives?mine=true');
        assert.equal(otherCitizenList.body.data.some((initiative) => initiative.id === proposalId), false);

        const reviewQueue = await request('panchayat_official', '/api/initiatives');
        assert.ok(reviewQueue.body.initiatives.some((initiative) => initiative.id === proposalId));

        const approved = await request('panchayat_official', `/api/initiatives/${proposalId}/status`, 'PATCH', {
          status: 'Seeking Community Participation',
          comments: 'Approved for village participation.',
        });
        assert.equal(approved.status, 200);
        assert.equal(approved.body.initiative.status, 'Seeking Community Participation');
        const publicQuery = new URLSearchParams({ status: 'Approved,Seeking Community Participation' });
        const publicList = await request('citizen', `/api/data/initiatives?${publicQuery}`);
        assert.ok(publicList.body.data.some((initiative) => initiative.id === proposalId));

        const rejected = await request('citizen', '/api/initiatives', 'POST', proposal);
        assert.equal(rejected.status, 201);
        rejectedProposalId = rejected.body.initiative.id;
        const rejectedUpdate = await request('panchayat_official', `/api/initiatives/${rejectedProposalId}/status`, 'PATCH', {
          status: 'Rejected',
          rejectionReason: 'The proposal needs a clearer maintenance plan.',
        });
        assert.equal(rejectedUpdate.status, 200);
        assert.equal(rejectedUpdate.body.initiative.rejection_reason, 'The proposal needs a clearer maintenance plan.');

        const myListAfterReview = await request('citizen', '/api/data/initiatives?mine=true');
        assert.equal(myListAfterReview.body.data.find((initiative) => initiative.id === rejectedProposalId).rejection_reason, 'The proposal needs a clearer maintenance plan.');

        const originalInsert = db.collection('initiatives').insertOne;
        const originalConsoleError = console.error;
        db.collection('initiatives').insertOne = async () => { throw new Error('test database failure'); };
        console.error = () => {};
        try {
          const databaseFailure = await request('citizen', '/api/initiatives', 'POST', proposal);
          assert.equal(databaseFailure.status, 500);
          assert.match(databaseFailure.body.message, /Unable to save/);
        } finally {
          db.collection('initiatives').insertOne = originalInsert;
          console.error = originalConsoleError;
        }

        const unauthorizedReview = await request('ngo', `/api/initiatives/${proposalId}/status`, 'PATCH', {
          status: 'Rejected',
          rejectionReason: 'Not authorized.',
        });
        assert.equal(unauthorizedReview.status, 403);
      } finally {
        await new Promise((resolve, reject) => {
          server.close((error) => error ? reject(error) : resolve());
        });
      }

      await db.close();
      const restartedDatabase = await connectToLocalDB(fileName);
      try {
        assert.ok(await restartedDatabase.collection('initiatives').findOne({ id: proposalId }));
        assert.equal((await restartedDatabase.collection('initiatives').findOne({ id: proposalId })).status, 'Seeking Community Participation');
        assert.equal((await restartedDatabase.collection('initiatives').findOne({ id: rejectedProposalId })).status, 'Rejected');
      } finally {
        await restartedDatabase.close();
      }
    });
  });
});
