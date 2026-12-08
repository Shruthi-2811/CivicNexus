import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import express from 'express';
import jwt from 'jsonwebtoken';
import test from 'node:test';
import { connectToLocalDB } from '../src/config/localDb.js';
import communityResourceRoutes from '../src/routes/communityResourceRoutes.js';

const scheme = {
  title: 'Rural Housing Assistance',
  department: 'Rural Development',
  village: 'Test Village',
  description: 'Financial support for eligible families to improve village housing.',
  eligibility: 'Residents meeting the published income criteria.',
  benefits: 'Housing improvement assistance.',
  application_process: 'Apply through the village office.',
  official_url: '',
  status: 'Active',
};

const meeting = {
  title: 'Quarterly Gram Sabha',
  meeting_date: '2027-06-18',
  meeting_time: '10:30',
  venue: 'Village community hall',
  agenda: 'Review village priorities and proposed development work.',
  minutes: '',
  status: 'Scheduled',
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
  const directory = await mkdtemp(path.join(os.tmpdir(), 'civicnexus-resources-'));
  const db = await connectToLocalDB(path.join(directory, 'store.json'));
  try {
    await run(db);
  } finally {
    await db.close();
    await rm(directory, { recursive: true, force: true });
  }
}

test('citizens and NGOs can read resources while only verified Panchayat officials can manage them', async () => {
  await withDatabase(async (db) => {
    await withEnvironment({
      REQUIRE_ROLE_VERIFICATION: 'false',
      NODE_ENV: 'test',
      JWT_SECRET: 'test-only-secret',
    }, async () => {
      const accounts = {};
      for (const role of ['citizen', 'ngo', 'panchayat_official']) {
        const { insertedId } = await db.collection('users').insertOne({
          name: role,
          email: `${role}@example.test`,
          role,
          verification_status: role === 'panchayat_official' ? 'pending' : 'verified',
        });
        const id = String(insertedId);
        accounts[role] = {
          id,
          headers: { authorization: `Bearer ${jwt.sign({ userId: id }, 'test-only-secret')}` },
        };
      }

      const app = express();
      app.use(express.json());
      app.use('/api/community-resources', communityResourceRoutes);
      app.locals.db = db;
      const server = await new Promise((resolve) => {
        const listeningServer = app.listen(0, '127.0.0.1', () => resolve(listeningServer));
      });
      const baseUrl = `http://127.0.0.1:${server.address().port}/api/community-resources`;

      async function request(role, resource, method = 'GET', body) {
        const response = await fetch(`${baseUrl}/${resource}`, {
          method,
          headers: { ...accounts[role].headers, ...(body ? { 'content-type': 'application/json' } : {}) },
          ...(body ? { body: JSON.stringify(body) } : {}),
        });
        return { status: response.status, body: await response.json() };
      }

      try {
        const unauthorizedCreate = await request('ngo', 'schemes', 'POST', scheme);
        assert.equal(unauthorizedCreate.status, 403);

        await withEnvironment({ REQUIRE_ROLE_VERIFICATION: 'true' }, async () => {
          const unverifiedOfficialCreate = await request('panchayat_official', 'schemes', 'POST', scheme);
          assert.equal(unverifiedOfficialCreate.status, 403);
        });

        const invalidOptionalField = await request('panchayat_official', 'schemes', 'POST', {
          ...scheme,
          benefits: 123,
        });
        assert.equal(invalidOptionalField.status, 400);

        const invalidDate = await request('panchayat_official', 'meetings', 'POST', {
          ...meeting,
          meeting_date: '2027-02-30',
        });
        assert.equal(invalidDate.status, 400);

        const createdScheme = await request('panchayat_official', 'schemes', 'POST', scheme);
        assert.equal(createdScheme.status, 201);
        assert.equal(createdScheme.body.data.created_by, accounts.panchayat_official.id);

        await request('panchayat_official', 'schemes', 'POST', { ...scheme, status: 'Inactive' });
        const createdMeeting = await request('panchayat_official', 'meetings', 'POST', meeting);
        assert.equal(createdMeeting.status, 201);

        for (const role of ['citizen', 'ngo']) {
          const schemes = await request(role, 'schemes');
          const meetings = await request(role, 'meetings');
          assert.equal(schemes.status, 200);
          assert.equal(schemes.body.data[0].title, scheme.title);
          assert.equal(schemes.body.data.length, 1);
          assert.equal('created_by' in schemes.body.data[0], false);
          assert.equal(meetings.status, 200);
          assert.equal(meetings.body.data[0].title, meeting.title);
        }
        assert.equal((await request('panchayat_official', 'schemes')).body.data.length, 2);

        const update = await request('panchayat_official', `schemes/${createdScheme.body.data.id}`, 'PATCH', {
          ...scheme,
          status: 'Inactive',
        });
        assert.equal(update.status, 200);
        assert.equal(update.body.data.status, 'Inactive');
      } finally {
        await new Promise((resolve, reject) => {
          server.close((error) => error ? reject(error) : resolve());
        });
      }
    });
  });
});
