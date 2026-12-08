import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import bcrypt from 'bcrypt';
import express from 'express';
import test from 'node:test';
import { connectToLocalDB } from '../src/config/localDb.js';
import { loginUser, registerUser } from '../src/controllers/authController.js';
import adminRoutes from '../src/routes/adminRoutes.js';
import authRoutes from '../src/routes/authRoutes.js';
import dashboardRoutes from '../src/routes/dashboardRoutes.js';
import {
  getEffectiveVerificationStatus,
  isRoleVerificationRequired,
  requireVerifiedAccount,
  verifyToken,
} from '../src/middleware/authMiddleware.js';

function response() {
  return {
    statusCode: 200,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
  };
}

async function withEnvironment(values, run) {
  const previous = Object.fromEntries(
    Object.keys(values).map((key) => [key, process.env[key]]),
  );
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
  const directory = await mkdtemp(path.join(os.tmpdir(), 'civicnexus-auth-'));
  const db = await connectToLocalDB(path.join(directory, 'store.json'));
  try {
    await run(db);
  } finally {
    await db.close();
    await rm(directory, { recursive: true, force: true });
  }
}

test('role verification is enabled by default and development bypass is limited to pending NGO and official accounts', async () => {
  await withEnvironment({ REQUIRE_ROLE_VERIFICATION: undefined, NODE_ENV: 'test' }, async () => {
    assert.equal(isRoleVerificationRequired(), true);
    assert.equal(getEffectiveVerificationStatus({ role: 'panchayat_official', verification_status: 'pending' }), 'pending');
  });

  await withEnvironment({ REQUIRE_ROLE_VERIFICATION: 'false', NODE_ENV: 'test' }, async () => {
    assert.equal(isRoleVerificationRequired(), false);
    assert.equal(getEffectiveVerificationStatus({ role: 'panchayat_official', verification_status: 'pending' }), 'verified');
    assert.equal(getEffectiveVerificationStatus({ role: 'ngo', verification_status: 'pending' }), 'verified');
    assert.equal(getEffectiveVerificationStatus({ role: 'ngo', verification_status: 'rejected' }), 'verified');
    assert.equal(getEffectiveVerificationStatus({ role: 'admin', verification_status: 'pending' }), 'pending');

    const pendingNgoResponse = response();
    let pendingNgoPassed = false;
    requireVerifiedAccount(
      { user: { role: 'ngo', verification_status: 'pending' } },
      pendingNgoResponse,
      () => { pendingNgoPassed = true; },
    );
    assert.equal(pendingNgoPassed, true);

    const pendingAdminResponse = response();
    let pendingAdminPassed = false;
    requireVerifiedAccount(
      { user: { role: 'admin', verification_status: 'pending' } },
      pendingAdminResponse,
      () => { pendingAdminPassed = true; },
    );
    assert.equal(pendingAdminPassed, false);
    assert.equal(pendingAdminResponse.statusCode, 403);

    const citizenResponse = response();
    let citizenPassed = false;
    requireVerifiedAccount(
      { user: { role: 'citizen', verification_status: 'verified' } },
      citizenResponse,
      () => { citizenPassed = true; },
    );
    assert.equal(citizenPassed, true);
  });

  await withEnvironment({
    REQUIRE_ROLE_VERIFICATION: 'false',
    NODE_ENV: 'production',
  }, async () => {
    assert.equal(isRoleVerificationRequired(), true);
  });
});

test('registration status follows the role-verification setting without changing password hashing or roles', async () => {
  await withDatabase(async (db) => {
    await withEnvironment({ REQUIRE_ROLE_VERIFICATION: 'false', NODE_ENV: 'test' }, async () => {
      const users = [
        {
          role: 'panchayat_official',
          email: 'official@example.test',
          designation: 'Secretary',
        },
        {
          role: 'ngo',
          email: 'ngo@example.test',
          organisationName: 'Test NGO',
          organisationType: 'Nonprofit',
        },
      ];

      for (const [index, extra] of users.entries()) {
        const res = response();
        await registerUser({
          app: { locals: { db } },
          body: {
            name: `Test User ${index}`,
            password: 'a-private-password',
            village: 'Test Village',
            panchayat: 'Test Panchayat',
            district: 'Test District',
            state: 'Test State',
            ...extra,
          },
        }, res);

        assert.equal(res.statusCode, 201);
        assert.equal(res.body.verification_status, 'verified');
        const user = await db.collection('users').findOne({ email: extra.email });
        assert.equal(user.role, extra.role);
        assert.equal(user.verification_status, 'verified');
        assert.notEqual(user.password, 'a-private-password');
        assert.equal(await bcrypt.compare('a-private-password', user.password), true);
      }

      await withEnvironment({ REQUIRE_ROLE_VERIFICATION: 'true', NODE_ENV: 'test' }, async () => {
        const res = response();
        await registerUser({
          app: { locals: { db } },
          body: {
            name: 'Production-default NGO',
            email: 'pending@example.test',
            password: 'a-private-password',
            role: 'ngo',
            village: 'Test Village',
            panchayat: 'Test Panchayat',
            district: 'Test District',
            state: 'Test State',
            organisationName: 'Pending NGO',
            organisationType: 'Nonprofit',
          },
        }, res);
        assert.equal(res.statusCode, 201);
        assert.equal(res.body.verification_status, 'pending');
      });
    });
  });
});

test('existing pending NGO accounts receive effective access on login without changing their stored status', async () => {
  await withDatabase(async (db) => {
    const password = 'a-private-password';
    await db.collection('users').insertOne({
      name: 'Existing Test NGO',
      email: 'existing@example.test',
      password: await bcrypt.hash(password, 12),
      role: 'ngo',
      verification_status: 'pending',
    });

    await withEnvironment({
      REQUIRE_ROLE_VERIFICATION: 'false',
      NODE_ENV: 'test',
      JWT_SECRET: 'test-only-secret',
    }, async () => {
      const res = response();
      await loginUser({
        app: { locals: { db } },
        body: { email: 'existing@example.test', password },
      }, res);

      assert.equal(res.statusCode, 200);
      assert.equal(res.body.user.role, 'ngo');
      assert.equal(res.body.user.verification_status, 'verified');
      assert.ok(res.body.token);
      const request = {
        headers: { authorization: `Bearer ${res.body.token}` },
        app: { locals: { db } },
      };
      let authenticated = false;
      await verifyToken(request, response(), () => { authenticated = true; });
      assert.equal(authenticated, true);
      assert.equal(request.user.role, 'ngo');
      assert.equal(request.user.verification_status, 'verified');
      assert.equal(
        (await db.collection('users').findOne({ email: 'existing@example.test' })).verification_status,
        'pending',
      );
    });
  });

  test('existing pending and rejected NGO and Panchayat accounts login and restore verified sessions in development', async () => {
    await withDatabase(async (db) => {
      const accounts = [
        { role: 'ngo', verification_status: 'pending', email: 'pending-ngo@example.test' },
        { role: 'panchayat_official', verification_status: 'pending', email: 'pending-official@example.test' },
        { role: 'ngo', verification_status: 'rejected', email: 'rejected-ngo@example.test' },
        { role: 'panchayat_official', verification_status: 'rejected', email: 'rejected-official@example.test' },
      ];
      const password = 'a-private-password';
      for (const account of accounts) {
        await db.collection('users').insertOne({
          ...account,
          name: account.role,
          password: await bcrypt.hash(password, 12),
        });
      }

      await withEnvironment({
        REQUIRE_ROLE_VERIFICATION: 'false',
        NODE_ENV: 'test',
        JWT_SECRET: 'test-only-secret',
      }, async () => {
        const app = express();
        app.locals.db = db;
        app.use('/api/auth', authRoutes);
        app.use('/api/dashboard', dashboardRoutes);
        app.use('/api/admin', adminRoutes);
        const server = await new Promise((resolve) => {
          const listeningServer = app.listen(0, '127.0.0.1', () => resolve(listeningServer));
        });
        const address = server.address();

        try {
        for (const account of accounts) {
          const loginResponse = response();
          await loginUser({
            app: { locals: { db } },
            body: { email: account.email, password },
          }, loginResponse);
          assert.equal(loginResponse.statusCode, 200);
          assert.equal(loginResponse.body.user.role, account.role);
          assert.equal(loginResponse.body.user.verification_status, 'verified');

          const request = {
            headers: { authorization: `Bearer ${loginResponse.body.token}` },
            app: { locals: { db } },
          };
          let authenticatedUser;
          await verifyToken(request, response(), () => { authenticatedUser = request.user; });
          assert.equal(authenticatedUser.role, account.role);
          assert.equal(authenticatedUser.verification_status, 'verified');

          const meResponse = await fetch(`http://127.0.0.1:${address.port}/api/auth/me`, {
            headers: { authorization: `Bearer ${loginResponse.body.token}` },
          });
          const meBody = await meResponse.json();
          assert.equal(meResponse.status, 200);
          assert.equal(meBody.user.role, account.role);
          assert.equal(meBody.user.verification_status, loginResponse.body.user.verification_status);

          const dashboardResponse = await fetch(`http://127.0.0.1:${address.port}/api/dashboard`, {
            headers: { authorization: `Bearer ${loginResponse.body.token}` },
          });
          assert.equal(dashboardResponse.status, 200);

          let portalAllowed = false;
          const gateResponse = response();
          requireVerifiedAccount(request, gateResponse, () => { portalAllowed = true; });
          assert.equal(portalAllowed, true);

          const storedUser = await db.collection('users').findOne({ email: account.email });
          assert.equal(storedUser.verification_status, account.verification_status);
        }
        } finally {
          await new Promise((resolve, reject) => {
            server.close((error) => error ? reject(error) : resolve());
          });
        }
      });
    });
  });

  test('citizen and admin authentication remain intact and admin-only authorization is preserved', async () => {
    await withDatabase(async (db) => {
      const password = 'a-private-password';
      for (const user of [
        { role: 'citizen', verification_status: 'verified', email: 'citizen@example.test' },
        { role: 'admin', verification_status: 'verified', email: 'admin@example.test' },
      ]) {
        await db.collection('users').insertOne({
          ...user,
          name: user.role,
          password: await bcrypt.hash(password, 12),
        });
      }

      await withEnvironment({
        REQUIRE_ROLE_VERIFICATION: 'false',
        NODE_ENV: 'test',
        JWT_SECRET: 'test-only-secret',
      }, async () => {
        for (const user of [
          { role: 'citizen', email: 'citizen@example.test' },
          { role: 'admin', email: 'admin@example.test' },
        ]) {
          const loginResponse = response();
          await loginUser({
            app: { locals: { db } },
            body: { email: user.email, password },
          }, loginResponse);
          assert.equal(loginResponse.statusCode, 200);
          assert.equal(loginResponse.body.user.role, user.role);
          assert.equal(loginResponse.body.user.verification_status, 'verified');
        }

        const { allowRoles } = await import('../src/middleware/authMiddleware.js');
        const adminGate = allowRoles('admin');
        let adminAllowed = false;
        adminGate({ user: { role: 'admin' } }, response(), () => { adminAllowed = true; });
        assert.equal(adminAllowed, true);

        const ngoResponse = response();
        let ngoAllowed = false;
        adminGate({ user: { role: 'ngo' } }, ngoResponse, () => { ngoAllowed = true; });
        assert.equal(ngoAllowed, false);
        assert.equal(ngoResponse.statusCode, 403);
      });

      await withEnvironment({
        REQUIRE_ROLE_VERIFICATION: 'false',
        NODE_ENV: 'test',
        JWT_SECRET: 'test-only-secret',
      }, async () => {
        const app = express();
        app.locals.db = db;
        app.use('/api/auth', authRoutes);
        app.use('/api/admin', adminRoutes);
        const server = await new Promise((resolve) => {
          const listeningServer = app.listen(0, '127.0.0.1', () => resolve(listeningServer));
        });
        const address = server.address();
        try {
          for (const user of [
            { email: 'admin@example.test', expectedStatus: 200 },
            { email: 'citizen@example.test', expectedStatus: 403 },
          ]) {
            const loginResponse = response();
            await loginUser({
              app: { locals: { db } },
              body: { email: user.email, password },
            }, loginResponse);
            const adminResponse = await fetch(`http://127.0.0.1:${address.port}/api/admin/users`, {
              headers: { authorization: `Bearer ${loginResponse.body.token}` },
            });
            assert.equal(adminResponse.status, user.expectedStatus);
          }
        } finally {
          await new Promise((resolve, reject) => {
            server.close((error) => error ? reject(error) : resolve());
          });
        }
      });
    });
  });
});
