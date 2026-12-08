import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { connectToLocalDB } from '../src/config/localDb.js';
import {
  getGrievances,
  getMyGrievances,
  requestGrievanceReopen,
  submitGrievanceFeedback,
  updateGrievanceStatus,
  withdrawGrievance,
} from '../src/controllers/grievanceController.js';
import { dashboard } from '../src/controllers/dashboardController.js';
import { updateInitiativeStatus } from '../src/controllers/initiativeController.js';
import { reviewVerification } from '../src/controllers/verificationController.js';

function response() {
  return {
    statusCode: 200,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
  };
}

function withdrawalRequest(db, id, user = { id: 'citizen-1', name: 'Citizen', role: 'citizen' }) {
  return {
    app: { locals: { db } },
    params: { id },
    user,
  };
}

async function withDatabase(run) {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'civicnexus-workflow-'));
  const db = await connectToLocalDB(path.join(directory, 'store.json'));
  try {
    await run(db);
  } finally {
    await db.close();
    await rm(directory, { recursive: true, force: true });
  }
}

test('citizen withdrawal preserves the grievance and appends status and audit history', async () => {
  await withDatabase(async (db) => {
    await db.collection('grievances').insertOne({
      id: 'grievance-withdraw',
      citizen_id: 'citizen-1',
      complaint_id: 'CN-W-1',
      status: 'Submitted',
      assigned_to: null,
      department: null,
      status_history: [{ status: 'Submitted', at: '2026-01-01T00:00:00.000Z', by: 'Citizen' }],
    });
    await db.collection('grievances').insertOne({
      id: 'grievance-pending',
      citizen_id: 'citizen-1',
      status: 'Pending',
      assigned_to: null,
      department: null,
    });

    const res = response();
    await withdrawGrievance(withdrawalRequest(db, 'grievance-withdraw'), res);
    const pendingResponse = response();
    await withdrawGrievance(withdrawalRequest(db, 'grievance-pending'), pendingResponse);

    assert.equal(res.statusCode, 200);
    assert.equal(pendingResponse.statusCode, 200);
    const grievance = await db.collection('grievances').findOne({ id: 'grievance-withdraw' });
    assert.equal(grievance.status, 'Withdrawn');
    assert.ok(grievance.withdrawn_at);
    assert.equal(grievance.status_history.at(-1).status, 'Withdrawn');
    assert.equal((await db.collection('grievances').find({ id: 'grievance-withdraw' }).toArray()).length, 1);
    assert.equal((await db.collection('grievances').findOne({ id: 'grievance-pending' })).status, 'Withdrawn');
    assert.equal((await db.collection('status_history').find({ grievanceId: 'grievance-withdraw', newStatus: 'Withdrawn' }).toArray()).length, 1);
    assert.equal((await db.collection('audit_logs').find({ entityId: 'grievance-withdraw', action: 'GRIEVANCE_WITHDRAWN' }).toArray()).length, 1);

    const mineResponse = response();
    await getMyGrievances(withdrawalRequest(db, 'unused'), mineResponse);
    assert.deepEqual(mineResponse.body.grievances, []);
    const listResponse = response();
    await getGrievances({ ...withdrawalRequest(db, 'unused'), query: {} }, listResponse);
    assert.deepEqual(listResponse.body.grievances, []);
    const dashboardResponse = response();
    await dashboard(withdrawalRequest(db, 'unused'), dashboardResponse);
    assert.deepEqual(dashboardResponse.body.grievances, []);
  });
});

test('withdrawal rejects another citizen, assigned or ineligible grievances and non-citizens', async () => {
  await withDatabase(async (db) => {
    await db.collection('grievances').insertMany([
      { id: 'other-owner', citizen_id: 'citizen-2', status: 'Submitted' },
      { id: 'assigned', citizen_id: 'citizen-1', status: 'Submitted', assignedResolverId: 'resolver-1' },
      { id: 'under-review', citizen_id: 'citizen-1', status: 'Under Review' },
      { id: 'resolved', citizen_id: 'citizen-1', status: 'Resolved' },
    ]);

    const cases = [
      ['other-owner', { id: 'citizen-1', role: 'citizen' }, 403],
      ['assigned', { id: 'citizen-1', role: 'citizen' }, 409],
      ['under-review', { id: 'citizen-1', role: 'citizen' }, 409],
      ['resolved', { id: 'citizen-1', role: 'citizen' }, 409],
      ['under-review', { id: 'citizen-1', role: 'panchayat_official' }, 403],
    ];

    for (const [id, user, expectedStatus] of cases) {
      const res = response();
      await withdrawGrievance(withdrawalRequest(db, id, user), res);
      assert.equal(res.statusCode, expectedStatus);
    }

    assert.equal((await db.collection('grievances').findOne({ id: 'other-owner' })).status, 'Submitted');
    assert.equal((await db.collection('grievances').findOne({ id: 'assigned' })).status, 'Submitted');
    assert.equal((await db.collection('grievances').findOne({ id: 'under-review' })).status, 'Under Review');
    assert.equal((await db.collection('grievances').findOne({ id: 'resolved' })).status, 'Resolved');
  });
});

test('citizen feedback and reopening go through ownership and status checks', async () => {
  await withDatabase(async (db) => {
    await db.collection('grievances').insertOne({
      id: 'grievance-1',
      citizen_id: 'citizen-1',
      complaint_id: 'CN-1',
      status: 'Resolved',
      feedback_rating: null,
      assignedResolverId: 'resolver-1',
      status_history: [{ status: 'Resolved', at: '2026-01-01T00:00:00.000Z', by: 'Official' }],
    });
    await db.collection('resolvers').insertOne({ id: 'resolver-1', currentWorkload: 0 });
    const req = {
      app: { locals: { db } },
      params: { id: 'grievance-1' },
      user: { id: 'citizen-1', name: 'Citizen' },
      body: { rating: 'not_satisfied', comment: 'The issue is still present.' },
    };
    const feedbackResponse = response();
    await submitGrievanceFeedback(req, feedbackResponse);
    assert.equal(feedbackResponse.statusCode, 200);

    req.body = { reason: 'The repair did not address the reported problem.' };
    const reopenResponse = response();
    await requestGrievanceReopen(req, reopenResponse);
    assert.equal(reopenResponse.statusCode, 200);
    assert.equal((await db.collection('grievances').findOne({ id: 'grievance-1' })).status, 'Reopened');
    assert.equal((await db.collection('resolvers').findOne({ id: 'resolver-1' })).currentWorkload, 1);
  });
});

test('verification decisions resolve grievances and release resolver workload only when approved', async () => {
  await withDatabase(async (db) => {
    await db.collection('grievances').insertOne({
      id: 'grievance-2',
      citizen_id: 'citizen-2',
      status: 'Awaiting Verification',
      status_history: [],
      assignedResolverId: 'resolver-2',
    });
    await db.collection('resolvers').insertOne({ id: 'resolver-2', currentWorkload: 1, previousResolvedCount: 0 });
    await db.collection('verifications').insertOne({
      id: 'verification-1',
      item_id: 'grievance-2',
      item_type: 'grievance',
      submitted_by: 'official-1',
      decision: 'pending',
    });
    const req = {
      app: { locals: { db } },
      params: { id: 'verification-1' },
      user: { id: 'official-2', name: 'Reviewer' },
      body: { decision: 'verified', remarks: 'Evidence confirms completion.' },
    };
    const res = response();
    await reviewVerification(req, res);
    assert.equal(res.statusCode, 200);
    assert.equal((await db.collection('grievances').findOne({ id: 'grievance-2' })).status, 'Resolved');
    const resolver = await db.collection('resolvers').findOne({ id: 'resolver-2' });
    assert.equal(resolver.currentWorkload, 0);
    assert.equal(resolver.previousResolvedCount, 1);
    assert.equal((await db.collection('verifications').findOne({ id: 'verification-1' })).decision, 'verified');
  });
});

test('grievance completion requires evidence and is finalized through verification', async () => {
  await withDatabase(async (db) => {
    await db.collection('grievances').insertOne({
      id: 'grievance-3',
      citizen_id: 'citizen-3',
      complaint_id: 'CN-3',
      status: 'In Progress',
      status_history: [],
    });
    const req = {
      app: { locals: { db } },
      params: { id: 'grievance-3' },
      user: { id: 'official-3', name: 'Official' },
      body: { status: 'Awaiting Verification', resolutionDescription: 'Road repair work has been completed.' },
    };
    const submitResponse = response();
    await updateGrievanceStatus(req, submitResponse);
    assert.equal(submitResponse.statusCode, 200);
    const evidence = await db.collection('verifications').findOne({ item_id: 'grievance-3', decision: 'pending' });
    assert.ok(evidence);

    req.body = { status: 'Resolved' };
    const bypassResponse = response();
    await updateGrievanceStatus(req, bypassResponse);
    assert.equal(bypassResponse.statusCode, 409);

    const reviewResponse = response();
    await reviewVerification({
      app: { locals: { db } },
      params: { id: evidence.id },
      user: { id: 'official-4', name: 'Reviewer' },
      body: { decision: 'verified', remarks: 'Work inspected.' },
    }, reviewResponse);
    assert.equal(reviewResponse.statusCode, 200);
    assert.equal((await db.collection('grievances').findOne({ id: 'grievance-3' })).status, 'Resolved');
  });
});

test('initiative completion evidence must pass verification before completion', async () => {
  await withDatabase(async (db) => {
    await db.collection('initiatives').insertOne({
      id: 'initiative-1',
      proposed_by: 'citizen-4',
      title: 'Community well',
      status: 'In Progress',
      approval_history: [],
      implementation_updates: [],
    });
    const req = {
      app: { locals: { db } },
      params: { id: 'initiative-1' },
      user: { id: 'official-5', name: 'Official' },
      body: {
        status: 'Awaiting Verification',
        comments: 'Construction reported complete.',
        completionDescription: 'The community well is built and ready for inspection.',
        evidenceUrl: '',
      },
    };
    const submitResponse = response();
    await updateInitiativeStatus(req, submitResponse);
    assert.equal(submitResponse.statusCode, 200);
    const evidence = await db.collection('verifications').findOne({ item_id: 'initiative-1', decision: 'pending' });
    assert.ok(evidence);

    req.body = { status: 'Completed' };
    const bypassResponse = response();
    await updateInitiativeStatus(req, bypassResponse);
    assert.equal(bypassResponse.statusCode, 409);

    const reviewResponse = response();
    await reviewVerification({
      app: { locals: { db } },
      params: { id: evidence.id },
      user: { id: 'official-6', name: 'Reviewer' },
      body: { decision: 'verified', remarks: 'Site inspection passed.' },
    }, reviewResponse);
    assert.equal(reviewResponse.statusCode, 200);
    assert.equal((await db.collection('initiatives').findOne({ id: 'initiative-1' })).status, 'Completed');
  });
});
