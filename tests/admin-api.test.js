import test from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { createApp } from '../server/app.js';
import { AUTH_COOKIE_NAME, signToken } from '../server/middleware/auth.js';
import { User } from '../server/models/User.js';
import { PortfolioProfile } from '../server/models/PortfolioProfile.js';
import { Project } from '../server/models/Project.js';
import { Skill } from '../server/models/Skill.js';
import { Experience } from '../server/models/Experience.js';
import { Education } from '../server/models/Education.js';
import { CvDocument } from '../server/models/CvDocument.js';
import { MediaAsset } from '../server/models/MediaAsset.js';
import { Message } from '../server/models/Message.js';
import { SiteState } from '../server/models/SiteState.js';

const TINY_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64'
);
const TINY_PDF = Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n', 'ascii');

function makeQuery(result) {
  const q = {
    sort() { return q; },
    limit() { return q; },
    select() { return q; },
    then(resolve, reject) { return Promise.resolve(result).then(resolve, reject); },
    catch(reject) { return Promise.resolve(result).catch(reject); },
  };
  return q;
}

function makeCollection(schemaFn) {
  const items = [];
  const wrap = (doc) => schemaFn(doc, items);
  return {
    items,
    find(filter = {}) {
      const matched = items.filter((d) => matches(d, filter));
      return makeQuery(matched.map(wrap));
    },
    findOne(filter = {}) {
      const found = items.find((d) => matches(d, filter)) || null;
      return makeQuery(found ? wrap(found) : null);
    },
    findById(id) {
      const found = items.find((d) => d._id.toString() === String(id)) || null;
      return makeQuery(found ? wrap(found) : null);
    },
    async exists(filter = {}) {
      const found = items.find((d) => matches(d, filter));
      return found ? { _id: found._id } : null;
    },
    async countDocuments(filter = {}) {
      return items.filter((d) => matches(d, filter)).length;
    },
    async create(data) {
      const doc = { _id: new mongoose.Types.ObjectId(), createdAt: new Date(), updatedAt: new Date(), ...data };
      items.push(doc);
      return wrap(doc);
    },
    async insertMany(arr) {
      const created = [];
      for (const d of arr) {
        const doc = { _id: new mongoose.Types.ObjectId(), createdAt: new Date(), updatedAt: new Date(), ...d };
        items.push(doc);
        created.push(wrap(doc));
      }
      return created;
    },
    async findOneAndUpdate(filter, update, opts = {}) {
      let found = items.find((d) => matches(d, filter));
      if (!found && opts.upsert) {
        found = { _id: new mongoose.Types.ObjectId(), ...filter, createdAt: new Date(), updatedAt: new Date() };
        items.push(found);
      }
      if (!found) return null;
      if (update.$set) Object.assign(found, update.$set);
      if (update.$inc) {
        for (const [k, v] of Object.entries(update.$inc)) found[k] = (found[k] || 0) + v;
      }
      found.updatedAt = new Date();
      return wrap(found);
    },
    async findByIdAndUpdate(id, update) {
      const found = items.find((d) => d._id.toString() === String(id));
      if (!found) return null;
      if (update.$set) Object.assign(found, update.$set);
      found.updatedAt = new Date();
      return wrap(found);
    },
    async findByIdAndDelete(id) {
      const idx = items.findIndex((d) => d._id.toString() === String(id));
      if (idx < 0) return null;
      const [removed] = items.splice(idx, 1);
      return wrap(removed);
    },
    async updateOne(filter, update) {
      const found = items.find((d) => matches(d, filter));
      if (found && update.$set) Object.assign(found, update.$set);
      return { modifiedCount: found ? 1 : 0 };
    },
    async updateMany(filter, update) {
      let count = 0;
      for (const d of items) {
        if (matches(d, filter) && update.$set) {
          Object.assign(d, update.$set);
          count += 1;
        }
      }
      return { modifiedCount: count };
    },
    async deleteMany(filter = {}) {
      const keep = items.filter((d) => !matches(d, filter));
      const deletedCount = items.length - keep.length;
      items.length = 0;
      items.push(...keep);
      return { deletedCount };
    },
  };
}

function matches(doc, filter) {
  for (const [key, val] of Object.entries(filter || {})) {
    if (val && typeof val === 'object' && !Array.isArray(val) && !(val instanceof mongoose.Types.ObjectId)) {
      if ('$ne' in val) {
        if (String(doc[key]) === String(val.$ne)) return false;
      }
      continue;
    }
    if (key === '_id') {
      if (doc._id.toString() !== String(val)) return false;
    } else if (doc[key] !== val) {
      return false;
    }
  }
  return true;
}

function stubModel(Model, store) {
  const originals = {};
  for (const method of Object.keys(store)) {
    if (method === 'items') continue;
    originals[method] = Model[method];
    Model[method] = store[method].bind(store);
  }
  return () => {
    for (const [method, orig] of Object.entries(originals)) {
      Model[method] = orig;
    }
  };
}

test('Admin API full CRUD across all 10 modules + public hydration endpoints', async () => {
  const origReadyState = Object.getOwnPropertyDescriptor(mongoose.connection, 'readyState');
  Object.defineProperty(mongoose.connection, 'readyState', { value: 1, configurable: true });

  const adminHash = await bcrypt.hash('OldPassword123!', 4);
  const userStore = makeCollection((d, items) => ({
    ...d,
    async save() {
      const idx = items.findIndex((x) => x._id.toString() === this._id.toString());
      if (idx >= 0) Object.assign(items[idx], this);
      return this;
    },
    async deleteOne() {
      const idx = items.findIndex((x) => x._id.toString() === this._id.toString());
      if (idx >= 0) items.splice(idx, 1);
    },
    toSafeJSON() {
      return {
        id: this._id.toString(),
        name: this.name,
        email: this.email,
        company: this.company || '',
        role: this.role,
        loginCount: this.loginCount || 1,
        lastLoginAt: this.lastLoginAt,
      };
    },
  }));
  const adminDoc = await userStore.create({
    name: 'Aditya Sood',
    email: 'admin@adityasood.in',
    role: 'admin',
    passwordHash: adminHash,
    tokenVersion: 0,
    loginCount: 1,
  });
  const recruiterDoc = await userStore.create({
    name: 'Jane Recruiter',
    email: 'jane@corp.com',
    company: 'Corp',
    role: 'recruiter',
    passwordHash: adminHash,
    tokenVersion: 0,
    loginCount: 2,
  });

  const profileStore = makeCollection((d) => ({
    ...d,
    toSafeJSON: () => ({ id: d._id.toString(), ...d }),
  }));
  const projectStore = makeCollection((d) => ({
    ...d,
    toSafeJSON: () => ({
      _id: d._id.toString(),
      id: d.slug,
      slug: d.slug,
      title: d.title,
      subtitle: d.subtitle || '',
      category: d.category || 'Full-Stack',
      year: d.year || '2026',
      featured: Boolean(d.featured),
      published: d.published !== false,
      order: d.order ?? 0,
      likes: d.likes ?? 0,
      summary: d.summary,
      stack: d.stack || [],
      metrics: d.metrics || [],
      architecture: d.architecture || [],
      image: d.image || null,
      repoUrl: d.repoUrl || '',
      liveUrl: d.liveUrl || '',
    }),
  }));
  const skillStore = makeCollection((d) => ({
    ...d,
    toSafeJSON: () => ({ id: d._id.toString(), ...d }),
  }));
  const expStore = makeCollection((d) => ({
    ...d,
    toSafeJSON: () => ({ id: d._id.toString(), type: 'Experience', title: d.role, organization: d.company, ...d }),
  }));
  const eduStore = makeCollection((d) => ({
    ...d,
    toSafeJSON: () => ({ id: d._id.toString(), type: 'Education', ...d }),
  }));
  const cvStore = makeCollection((d) => ({
    ...d,
    toMetaJSON: () => ({ id: d._id.toString(), filename: d.filename, mimeType: d.mimeType, sizeBytes: d.sizeBytes, source: 'mongodb' }),
  }));
  const mediaStore = makeCollection((d) => ({
    ...d,
    toMetaJSON: () => ({
      id: d._id.toString(),
      filename: d.filename,
      label: d.label || d.filename,
      alt: d.alt || '',
      mimeType: d.mimeType,
      sizeBytes: d.sizeBytes,
      url: `/api/media/${d._id.toString()}/file`,
    }),
  }));
  const msgStore = makeCollection((d) => ({
    ...d,
    toSafeJSON: () => ({
      id: d._id.toString(),
      name: d.name,
      email: d.email,
      subject: d.subject || 'Portfolio Inquiry',
      message: d.message,
      status: d.status || 'unread',
      notes: d.notes || '',
      createdAt: d.createdAt,
    }),
  }));
  const siteStore = makeCollection((d) => ({
    ...d,
    likedBySession: new Map(),
  }));

  const origAgg = Project.aggregate;
  Project.aggregate = async () => [
    { _id: null, total: projectStore.items.reduce((s, p) => s + (p.likes || 0), 0) },
  ];

  const restores = [
    stubModel(User, userStore),
    stubModel(PortfolioProfile, profileStore),
    stubModel(Project, projectStore),
    stubModel(Skill, skillStore),
    stubModel(Experience, expStore),
    stubModel(Education, eduStore),
    stubModel(CvDocument, cvStore),
    stubModel(MediaAsset, mediaStore),
    stubModel(Message, msgStore),
    stubModel(SiteState, siteStore),
  ];

  const app = createApp({ serveStatic: false });
  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;
  let cookie = `${AUTH_COOKIE_NAME}=${signToken(adminDoc)}`;

  async function req(method, path, body) {
    const res = await fetch(`${baseUrl}${path}`, {
      method,
      headers: {
        Cookie: cookie,
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const setCookie = res.headers.get('set-cookie');
    if (setCookie) {
      const m = setCookie.match(/as_auth_token=([^;]+)/);
      if (m) cookie = `${AUTH_COOKIE_NAME}=${m[1]}`;
    }
    return res;
  }

  try {
    // 1. Overview (triggers idempotent seeding)
    const ov = await (await req('GET', '/api/admin/overview')).json();
    assert.equal(ov.stats.projectCount, 6);
    assert.equal(ov.stats.educationCount, 5);
    assert.equal(ov.stats.recruiterCount, 1);

    // 2. Profile update & public reflection
    const pfPut = await req('PUT', '/api/admin/profile', {
      name: 'Aditya Sood',
      email: 'hello@adityasood.in',
      heroBio: 'Updated live hero bio from DevFolio Admin.',
    });
    assert.equal(pfPut.status, 200);
    const pubProfile = await (await fetch(`${baseUrl}/api/profile`)).json();
    assert.equal(pubProfile.email, 'hello@adityasood.in');

    // 3. Projects CRUD + duplicate slug + reorder + draft hidden from public
    const pCreate = await req('POST', '/api/admin/projects', {
      title: 'Admin Console',
      summary: 'A secure CMS built specifically for my portfolio.',
      stack: 'Node.js, MongoDB',
      published: false,
    });
    assert.equal(pCreate.status, 201);
    const createdProj = (await pCreate.json()).project;
    assert.equal(createdProj.slug, 'admin-console');

    const dup = await req('POST', '/api/admin/projects', {
      title: 'Admin Console',
      summary: 'Duplicate slug should be rejected properly.',
    });
    assert.equal(dup.status, 409);

    const pubProjectsBefore = await (await fetch(`${baseUrl}/api/projects`)).json();
    assert.equal(pubProjectsBefore.projects.some((p) => p.slug === 'admin-console'), false);

    const pUpdate = await req('PUT', `/api/admin/projects/${createdProj._id}`, { published: true, featured: true });
    assert.equal(pUpdate.status, 200);
    const pubProjectsAfter = await (await fetch(`${baseUrl}/api/projects`)).json();
    assert.equal(pubProjectsAfter.projects.some((p) => p.slug === 'admin-console'), true);

    const orderedIds = [createdProj._id, ...projectStore.items.filter((p) => p._id.toString() !== createdProj._id).map((p) => p._id.toString())];
    assert.equal((await req('PATCH', '/api/admin/projects/reorder', { ids: orderedIds })).status, 200);
    assert.equal((await req('DELETE', `/api/admin/projects/${createdProj._id}`)).status, 200);

    // 4. Skills CRUD
    const skC = await req('POST', '/api/admin/skills', { domain: 'Cloud', items: [{ name: 'Netlify', level: 90 }] });
    assert.equal(skC.status, 201);
    const skillId = (await skC.json()).skill.id;
    assert.equal((await req('PUT', `/api/admin/skills/${skillId}`, { domain: 'Cloud & Infra', items: [{ name: 'Netlify', level: 95 }] })).status, 200);
    assert.equal((await req('DELETE', `/api/admin/skills/${skillId}`)).status, 200);

    // 5. Experience CRUD
    const exC = await req('POST', '/api/admin/experience', { role: 'Software Engineer', company: 'Tech Corp', period: '2025 – PRESENT' });
    assert.equal(exC.status, 201);
    const expId = (await exC.json()).entry.id;
    assert.equal((await req('PUT', `/api/admin/experience/${expId}`, { role: 'Senior Engineer', company: 'Tech Corp', period: '2025 – PRESENT' })).status, 200);
    const pubExp = await (await fetch(`${baseUrl}/api/experience`)).json();
    assert.equal(pubExp.count, 1);
    assert.equal((await req('DELETE', `/api/admin/experience/${expId}`)).status, 200);

    // 6. Education CRUD
    const edC = await req('POST', '/api/admin/education', { period: '2026', title: 'Certification', organization: 'Cloud Inst.' });
    assert.equal(edC.status, 201);
    const eduId = (await edC.json()).entry.id;
    assert.equal((await req('PUT', `/api/admin/education/${eduId}`, { period: '2026', title: 'Cloud Cert', organization: 'Cloud Inst.' })).status, 200);
    assert.equal((await req('DELETE', `/api/admin/education/${eduId}`)).status, 200);

    // 7. CV upload / download / revert
    assert.equal((await req('POST', '/api/admin/cv', { filename: 'bad.pdf', data: TINY_PNG.toString('base64') })).status, 400);
    const cvUp = await req('POST', '/api/admin/cv', { filename: 'Aditya_2027.pdf', data: TINY_PDF.toString('base64') });
    assert.equal(cvUp.status, 201);
    const dlRes = await req('GET', '/api/cv/download');
    assert.equal(dlRes.status, 200);
    assert.equal(dlRes.headers.get('content-type'), 'application/pdf');
    assert.deepEqual(Buffer.from(await dlRes.arrayBuffer()), TINY_PDF);
    assert.equal((await req('DELETE', '/api/admin/cv')).status, 200);

    // 8. Contact messages lifecycle
    const contactRes = await fetch(`${baseUrl}/api/contact`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Alice', email: 'alice@example.com', subject: 'Hello', message: 'Interested in collaborating with you!' }),
    });
    assert.equal(contactRes.status, 201);
    const msgId = (await contactRes.json()).entry.id;
    assert.equal((await (await req('GET', '/api/admin/messages?status=unread')).json()).count, 1);
    assert.equal((await req('PATCH', `/api/admin/messages/${msgId}`, { status: 'read', notes: 'Follow up Monday' })).status, 200);
    assert.equal((await req('DELETE', `/api/admin/messages/${msgId}`)).status, 200);

    // 9. Media upload / public file serve / patch / delete
    assert.equal((await req('POST', '/api/admin/media', { filename: 'bad.svg', data: Buffer.from('<svg/>').toString('base64') })).status, 400);
    const mediaUp = await req('POST', '/api/admin/media', { filename: 'hero.png', label: 'Hero', data: TINY_PNG.toString('base64') });
    assert.equal(mediaUp.status, 201);
    const asset = (await mediaUp.json()).asset;
    const imgServe = await fetch(`${baseUrl}${asset.url}`);
    assert.equal(imgServe.status, 200);
    assert.equal(imgServe.headers.get('content-type'), 'image/png');
    assert.deepEqual(Buffer.from(await imgServe.arrayBuffer()), TINY_PNG);
    assert.equal((await req('PATCH', `/api/admin/media/${asset.id}`, { alt: 'Preview' })).status, 200);
    assert.equal((await req('DELETE', `/api/admin/media/${asset.id}`)).status, 200);

    // 10. Account update, password rotation (invalidates old token!), recruiter directory
    assert.equal((await req('PUT', '/api/admin/account', { name: 'Aditya Admin', email: 'admin@adityasood.in' })).status, 200);
    assert.equal((await req('POST', '/api/admin/account/password', { currentPassword: 'wrong', newPassword: 'NewStrongPassword1!' })).status, 401);
    const oldCookie = cookie;
    assert.equal((await req('POST', '/api/admin/account/password', { currentPassword: 'OldPassword123!', newPassword: 'NewStrongPassword1!' })).status, 200);
    // Old token must now be rejected with 401!
    const oldCheck = await fetch(`${baseUrl}/api/admin/account`, { headers: { Cookie: oldCookie } });
    assert.equal(oldCheck.status, 401);
    // Fresh cookie rotated by server must succeed!
    assert.equal((await req('GET', '/api/admin/account')).status, 200);

    // Cannot delete admin from recruiter endpoint; can delete recruiter.
    assert.equal((await req('DELETE', `/api/admin/recruiters/${adminDoc._id}`)).status, 400);
    assert.equal((await req('DELETE', `/api/admin/recruiters/${recruiterDoc._id}`)).status, 200);
  } finally {
    if (origReadyState) Object.defineProperty(mongoose.connection, 'readyState', origReadyState);
    Project.aggregate = origAgg;
    restores.forEach((fn) => fn());
    server.close();
  }
});
