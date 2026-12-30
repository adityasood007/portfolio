import test from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { createApp } from '../server/app.js';
import { AUTH_COOKIE_NAME, signToken } from '../server/middleware/auth.js';
import { User } from '../server/models/User.js';

async function startTestServer() {
  const app = createApp({ serveStatic: false });
  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const { port } = server.address();
  return { baseUrl: `http://127.0.0.1:${port}`, server };
}

const ADMIN_ENDPOINTS = [
  ['GET', '/api/admin/overview'],
  ['GET', '/api/admin/profile'],
  ['PUT', '/api/admin/profile'],
  ['GET', '/api/admin/projects'],
  ['POST', '/api/admin/projects'],
  ['GET', '/api/admin/skills'],
  ['GET', '/api/admin/experience'],
  ['GET', '/api/admin/education'],
  ['GET', '/api/admin/cv'],
  ['POST', '/api/admin/cv'],
  ['GET', '/api/admin/messages'],
  ['GET', '/api/admin/media'],
  ['POST', '/api/admin/media'],
  ['GET', '/api/admin/account'],
  ['GET', '/api/admin/recruiters'],
];

test('RBAC: unauthenticated and recruiter accounts are strictly blocked from /api/admin/*', async () => {
  const { baseUrl, server } = await startTestServer();
  const origReadyState = Object.getOwnPropertyDescriptor(mongoose.connection, 'readyState');
  const origFindById = User.findById;
  const origFindOne = User.findOne;
  const origExists = User.exists;
  const origCreate = User.create;

  const recruiterId = new mongoose.Types.ObjectId();
  const adminId = new mongoose.Types.ObjectId();

  const users = new Map([
    [
      recruiterId.toString(),
      {
        _id: recruiterId,
        name: 'Recruiter One',
        email: 'recruiter@company.com',
        company: 'Acme',
        role: 'recruiter',
        tokenVersion: 0,
        loginCount: 1,
        toSafeJSON() {
          return { id: this._id.toString(), name: this.name, email: this.email, role: this.role };
        },
      },
    ],
    [
      adminId.toString(),
      {
        _id: adminId,
        name: 'Aditya Admin',
        email: 'admin@adityasood.in',
        company: '',
        role: 'admin',
        tokenVersion: 2,
        loginCount: 3,
        toSafeJSON() {
          return { id: this._id.toString(), name: this.name, email: this.email, role: this.role };
        },
      },
    ],
  ]);

  Object.defineProperty(mongoose.connection, 'readyState', { value: 1, configurable: true });
  User.findById = async (id) => users.get(String(id)) || null;
  User.findOne = async () => null;
  User.exists = async (filter) => (filter?.role === 'admin' ? { _id: adminId } : null);
  let createdRole = null;
  User.create = async (doc) => {
    createdRole = doc.role;
    const _id = new mongoose.Types.ObjectId();
    return {
      _id,
      ...doc,
      toSafeJSON: () => ({ id: _id.toString(), name: doc.name, email: doc.email, role: doc.role }),
    };
  };

  try {
    // 1. Unauthenticated caller must get 401 on every admin endpoint (including uploads).
    for (const [method, path] of ADMIN_ENDPOINTS) {
      const res = await fetch(`${baseUrl}${path}`, {
        method,
        headers: method === 'POST' || method === 'PUT' ? { 'Content-Type': 'application/json' } : {},
        body: method === 'POST' || method === 'PUT' ? '{}' : undefined,
      });
      assert.equal(res.status, 401, `Expected 401 for unauthenticated ${method} ${path}, got ${res.status}`);
    }

    // 2. Recruiter token must get 403 on every admin endpoint.
    const recruiterToken = signToken(users.get(recruiterId.toString()));
    for (const [method, path] of ADMIN_ENDPOINTS) {
      const res = await fetch(`${baseUrl}${path}`, {
        method,
        headers: {
          Cookie: `${AUTH_COOKIE_NAME}=${recruiterToken}`,
          ...(method === 'POST' || method === 'PUT' ? { 'Content-Type': 'application/json' } : {}),
        },
        body: method === 'POST' || method === 'PUT' ? '{}' : undefined,
      });
      assert.equal(res.status, 403, `Expected 403 for recruiter ${method} ${path}, got ${res.status}`);
    }

    // 3. Stale tokenVersion on admin JWT must get 401.
    const staleAdminToken = signToken({
      _id: adminId,
      email: 'admin@adityasood.in',
      role: 'admin',
      tokenVersion: 1, // current is 2
    });
    const staleRes = await fetch(`${baseUrl}/api/admin/account`, {
      headers: { Cookie: `${AUTH_COOKIE_NAME}=${staleAdminToken}` },
    });
    assert.equal(staleRes.status, 401);

    // 4. Valid admin token passes RBAC on /api/admin/account.
    const validAdminToken = signToken(users.get(adminId.toString()));
    const okRes = await fetch(`${baseUrl}/api/admin/account`, {
      headers: { Cookie: `${AUTH_COOKIE_NAME}=${validAdminToken}` },
    });
    assert.equal(okRes.status, 200);
    const okJson = await okRes.json();
    assert.equal(okJson.user.role, 'admin');

    // 5. Public registration ignores client-supplied role='admin' AND blocks second admin even if email === ADMIN_EMAIL.
    const prevAdminEmail = process.env.ADMIN_EMAIL;
    process.env.ADMIN_EMAIL = 'admin@adityasood.in';
    const regRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Sneaky User',
        email: 'admin@adityasood.in',
        password: 'password123',
        role: 'admin',
      }),
    });
    process.env.ADMIN_EMAIL = prevAdminEmail;
    assert.equal(regRes.status, 201);
    assert.equal(createdRole, 'recruiter');

    // Verify bcrypt still validates hashes normally in this runtime.
    const hash = await bcrypt.hash('secret1234', 4);
    assert.equal(await bcrypt.compare('secret1234', hash), true);
  } finally {
    if (origReadyState) Object.defineProperty(mongoose.connection, 'readyState', origReadyState);
    User.findById = origFindById;
    User.findOne = origFindOne;
    User.exists = origExists;
    User.create = origCreate;
    server.close();
  }
});
