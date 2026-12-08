import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { connectToLocalDB } from '../src/config/localDb.js';
import { overview } from '../src/controllers/publicController.js';

function response() {
  return {
    statusCode: 200,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
  };
}

async function withDatabase(run) {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'civicnexus-public-'));
  const db = await connectToLocalDB(path.join(directory, 'store.json'));
  try {
    await run(db);
  } finally {
    await db.close();
    await rm(directory, { recursive: true, force: true });
  }
}

test('public overview uses real aggregate counts and only exposes published initiative fields', async () => {
  await withDatabase(async (db) => {
    await db.collection('grievances').insertMany([
      { id: 'submitted', status: 'Submitted', citizen_id: 'private-citizen' },
      { id: 'resolved', status: 'Resolved', citizen_id: 'private-citizen' },
      { id: 'withdrawn', status: 'Withdrawn', citizen_id: 'private-citizen' },
    ]);
    await db.collection('initiatives').insertMany([
      {
        id: 'published',
        initiative_id: 'INI-1',
        title: 'Village water conservation',
        category: 'Water Conservation',
        village: 'Example Village',
        status: 'Approved',
        created_at: '2026-01-03T00:00:00.000Z',
        proposed_by: 'private-citizen',
        contact_email: 'private@example.test',
      },
      {
        id: 'draft',
        title: 'Unreviewed proposal',
        status: 'Submitted',
        created_at: '2026-01-04T00:00:00.000Z',
        proposed_by: 'private-citizen',
      },
    ]);

    const res = response();
    await overview({ app: { locals: { db } } }, res);

    assert.equal(res.statusCode, 200);
    assert.deepEqual(res.body.statistics, {
      grievancesReported: 2,
      grievancesResolved: 1,
      publishedInitiatives: 1,
    });
    assert.equal(res.body.recentInitiatives.length, 1);
    assert.equal(res.body.recentInitiatives[0].id, 'published');
    assert.equal('proposed_by' in res.body.recentInitiatives[0], false);
    assert.equal('contact_email' in res.body.recentInitiatives[0], false);
  });
});

test('public overview reports database unavailability explicitly', async () => {
  const res = response();
  await overview({ app: { locals: {} } }, res);
  assert.equal(res.statusCode, 503);
  assert.ok(res.body.message);
});
