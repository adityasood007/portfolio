import fs from 'node:fs';
import express, { Router } from 'express';
import bcrypt from 'bcryptjs';
import { getDBStatus, isDBConnected } from '../config/db.js';
import { seedPortfolioIfEmpty } from '../data/portfolioRepository.js';
import { User } from '../models/User.js';
import { Message } from '../models/Message.js';
import { SiteState } from '../models/SiteState.js';
import { PortfolioProfile } from '../models/PortfolioProfile.js';
import { Project } from '../models/Project.js';
import { Skill } from '../models/Skill.js';
import { Experience } from '../models/Experience.js';
import { Education } from '../models/Education.js';
import { CvDocument } from '../models/CvDocument.js';
import { MediaAsset } from '../models/MediaAsset.js';
import { resolveBundledCvPath } from './cv.js';
import {
  isUsingDefaultJwtSecret,
  requireAdmin,
  requireAuth,
  setAuthCookie,
  signToken,
} from '../middleware/auth.js';
import {
  EMAIL_REGEX,
  cleanString,
  isValidObjectId,
  sanitizeFilename,
  validateCvUpload,
  validateEducationInput,
  validateExperienceInput,
  validateMediaUpload,
  validateMessageUpdate,
  validatePasswordChange,
  validateProfileInput,
  validateProjectInput,
  validateSkillInput,
} from '../utils/validators.js';

const router = Router();
const uploadJsonParser = express.json({ limit: '6mb' });

// Every admin route requires a verified session AND role === 'admin'.
router.use(requireAuth, requireAdmin);

router.use(async (_req, res, next) => {
  if (!isDBConnected()) {
    return res.status(503).json({
      error: 'Database is unavailable. Please ensure MongoDB Atlas is connected.',
    });
  }
  await seedPortfolioIfEmpty();
  return next();
});

function checkId(req, res) {
  const { id } = req.params;
  if (!isValidObjectId(id)) {
    res.status(400).json({ error: 'Invalid resource ID.' });
    return null;
  }
  return id;
}

// ---------------------------------------------------------------------------
// 1. Overview & Statistics
// ---------------------------------------------------------------------------
router.get('/overview', async (_req, res, next) => {
  try {
    const [
      projectCount,
      publishedProjects,
      featuredProjects,
      skillDomains,
      experienceCount,
      educationCount,
      messageCount,
      unreadMessages,
      recruiterCount,
      mediaCount,
      activeCv,
      siteState,
      recentMessages,
      recentProjects,
    ] = await Promise.all([
      Project.countDocuments(),
      Project.countDocuments({ published: true }),
      Project.countDocuments({ featured: true }),
      Skill.countDocuments(),
      Experience.countDocuments(),
      Education.countDocuments(),
      Message.countDocuments(),
      Message.countDocuments({ status: 'unread' }),
      User.countDocuments({ role: { $ne: 'admin' } }),
      MediaAsset.countDocuments(),
      CvDocument.findOne({ isActive: true }).sort({ updatedAt: -1 }),
      SiteState.findOne({ key: 'global' }),
      Message.find().sort({ createdAt: -1 }).limit(5),
      Project.find().sort({ updatedAt: -1 }).limit(5),
    ]);

    const likesAgg = await Project.aggregate([
      { $group: { _id: null, total: { $sum: '$likes' } } },
    ]);
    const totalLikes = likesAgg[0]?.total ?? 0;

    res.json({
      stats: {
        visits: siteState?.visits ?? 128,
        totalLikes,
        projectCount,
        publishedProjects,
        draftProjects: Math.max(0, projectCount - publishedProjects),
        featuredProjects,
        skillDomains,
        experienceCount,
        educationCount,
        messageCount,
        unreadMessages,
        recruiterCount,
        mediaCount,
      },
      cv: activeCv
        ? activeCv.toMetaJSON()
        : {
          filename: 'Aditya_Sood_CV.pdf',
          source: 'bundled',
          exists: Boolean(resolveBundledCvPath()),
        },
      database: getDBStatus(),
      security: {
        usingDefaultJwtSecret: isUsingDefaultJwtSecret(),
        adminEmailConfigured: Boolean((process.env.ADMIN_EMAIL || '').trim()),
        nodeEnv: process.env.NODE_ENV || 'development',
      },
      recentMessages: recentMessages.map((m) => m.toSafeJSON()),
      recentProjects: recentProjects.map((p) => p.toSafeJSON()),
    });
  } catch (err) {
    next(err);
  }
});

// ---------------------------------------------------------------------------
// 2. Profile Management
// ---------------------------------------------------------------------------
router.get('/profile', async (_req, res, next) => {
  try {
    const profile = await PortfolioProfile.findOne({ key: 'primary' });
    if (!profile) return res.status(404).json({ error: 'Profile not found.' });
    res.json({ profile: profile.toSafeJSON() });
  } catch (err) {
    next(err);
  }
});

router.put('/profile', async (req, res, next) => {
  try {
    const parsed = validateProfileInput(req.body);
    if (!parsed.valid) {
      return res.status(400).json({ error: 'Please fix the highlighted profile fields.', errors: parsed.errors });
    }
    const profile = await PortfolioProfile.findOneAndUpdate(
      { key: 'primary' },
      { $set: parsed.data },
      { new: true, upsert: true, runValidators: true }
    );
    res.json({ message: 'Profile updated.', profile: profile.toSafeJSON() });
  } catch (err) {
    next(err);
  }
});

// ---------------------------------------------------------------------------
// 3. Project Management (Complete CRUD + Reorder)
// ---------------------------------------------------------------------------
router.get('/projects', async (req, res, next) => {
  try {
    const filter = {};
    const status = cleanString(req.query.status, 20);
    if (status === 'published') filter.published = true;
    if (status === 'draft') filter.published = false;
    const category = cleanString(req.query.category, 50);
    if (category && category !== 'All') filter.category = category;

    let items = await Project.find(filter).sort({ order: 1, createdAt: 1 });
    const q = cleanString(req.query.q, 80).toLowerCase();
    if (q) {
      items = items.filter(
        (p) =>
          p.title.toLowerCase().includes(q) ||
          p.slug.toLowerCase().includes(q) ||
          (p.category || '').toLowerCase().includes(q) ||
          (p.stack || []).some((s) => s.toLowerCase().includes(q))
      );
    }

    res.json({ count: items.length, projects: items.map((p) => p.toSafeJSON()) });
  } catch (err) {
    next(err);
  }
});

router.patch('/projects/reorder', async (req, res, next) => {
  try {
    const ids = Array.isArray(req.body?.ids) ? req.body.ids : null;
    if (!ids || ids.length === 0 || !ids.every(isValidObjectId)) {
      return res.status(400).json({ error: 'Provide an ordered array of valid project IDs.' });
    }
    await Promise.all(
      ids.map((id, index) => Project.updateOne({ _id: id }, { $set: { order: index } }))
    );
    const items = await Project.find().sort({ order: 1, createdAt: 1 });
    res.json({ message: 'Projects reordered.', projects: items.map((p) => p.toSafeJSON()) });
  } catch (err) {
    next(err);
  }
});

router.get('/projects/:id', async (req, res, next) => {
  try {
    const id = checkId(req, res);
    if (!id) return;
    const doc = await Project.findById(id);
    if (!doc) return res.status(404).json({ error: 'Project not found.' });
    res.json({ project: doc.toSafeJSON() });
  } catch (err) {
    next(err);
  }
});

router.post('/projects', async (req, res, next) => {
  try {
    const parsed = validateProjectInput(req.body, { partial: false });
    if (!parsed.valid) {
      return res.status(400).json({ error: 'Validation failed.', errors: parsed.errors });
    }
    const existing = await Project.exists({ slug: parsed.data.slug });
    if (existing) {
      return res.status(409).json({
        error: 'A project with this slug already exists.',
        errors: { slug: 'Slug is already in use.' },
      });
    }
    if (parsed.data.order === undefined) {
      parsed.data.order = await Project.countDocuments();
    }
    parsed.data.likes = parsed.data.initialLikes ?? 0;
    const created = await Project.create(parsed.data);
    res.status(201).json({ message: 'Project created.', project: created.toSafeJSON() });
  } catch (err) {
    if (err?.code === 11000) {
      return res.status(409).json({ error: 'A project with this slug already exists.' });
    }
    next(err);
  }
});

router.put('/projects/:id', async (req, res, next) => {
  try {
    const id = checkId(req, res);
    if (!id) return;
    const parsed = validateProjectInput(req.body, { partial: true });
    if (!parsed.valid) {
      return res.status(400).json({ error: 'Validation failed.', errors: parsed.errors });
    }
    if (parsed.data.slug) {
      const clash = await Project.exists({ slug: parsed.data.slug, _id: { $ne: id } });
      if (clash) {
        return res.status(409).json({
          error: 'Another project already uses this slug.',
          errors: { slug: 'Slug is already in use.' },
        });
      }
    }
    const updated = await Project.findByIdAndUpdate(
      id,
      { $set: parsed.data },
      { new: true, runValidators: true }
    );
    if (!updated) return res.status(404).json({ error: 'Project not found.' });
    res.json({ message: 'Project updated.', project: updated.toSafeJSON() });
  } catch (err) {
    if (err?.code === 11000) {
      return res.status(409).json({ error: 'Another project already uses this slug.' });
    }
    next(err);
  }
});

router.delete('/projects/:id', async (req, res, next) => {
  try {
    const id = checkId(req, res);
    if (!id) return;
    const deleted = await Project.findByIdAndDelete(id);
    if (!deleted) return res.status(404).json({ error: 'Project not found.' });
    res.json({ message: 'Project deleted.', id });
  } catch (err) {
    next(err);
  }
});

// ---------------------------------------------------------------------------
// 4. Skills Management
// ---------------------------------------------------------------------------
router.get('/skills', async (_req, res, next) => {
  try {
    const docs = await Skill.find().sort({ order: 1, createdAt: 1 });
    res.json({ count: docs.length, skills: docs.map((s) => s.toSafeJSON()) });
  } catch (err) {
    next(err);
  }
});

router.post('/skills', async (req, res, next) => {
  try {
    const parsed = validateSkillInput(req.body);
    if (!parsed.valid) {
      return res.status(400).json({ error: 'Validation failed.', errors: parsed.errors });
    }
    if (parsed.data.order === undefined) {
      parsed.data.order = await Skill.countDocuments();
    }
    const created = await Skill.create(parsed.data);
    res.status(201).json({ message: 'Skill domain created.', skill: created.toSafeJSON() });
  } catch (err) {
    next(err);
  }
});

router.put('/skills/:id', async (req, res, next) => {
  try {
    const id = checkId(req, res);
    if (!id) return;
    const parsed = validateSkillInput(req.body);
    if (!parsed.valid) {
      return res.status(400).json({ error: 'Validation failed.', errors: parsed.errors });
    }
    const updated = await Skill.findByIdAndUpdate(
      id,
      { $set: parsed.data },
      { new: true, runValidators: true }
    );
    if (!updated) return res.status(404).json({ error: 'Skill domain not found.' });
    res.json({ message: 'Skill domain updated.', skill: updated.toSafeJSON() });
  } catch (err) {
    next(err);
  }
});

router.delete('/skills/:id', async (req, res, next) => {
  try {
    const id = checkId(req, res);
    if (!id) return;
    const deleted = await Skill.findByIdAndDelete(id);
    if (!deleted) return res.status(404).json({ error: 'Skill domain not found.' });
    res.json({ message: 'Skill domain deleted.', id });
  } catch (err) {
    next(err);
  }
});

// ---------------------------------------------------------------------------
// 5. Experience Management
// ---------------------------------------------------------------------------
router.get('/experience', async (_req, res, next) => {
  try {
    const docs = await Experience.find().sort({ order: 1, createdAt: -1 });
    res.json({ count: docs.length, experience: docs.map((e) => e.toSafeJSON()) });
  } catch (err) {
    next(err);
  }
});

router.post('/experience', async (req, res, next) => {
  try {
    const parsed = validateExperienceInput(req.body);
    if (!parsed.valid) {
      return res.status(400).json({ error: 'Validation failed.', errors: parsed.errors });
    }
    if (parsed.data.order === undefined) {
      parsed.data.order = await Experience.countDocuments();
    }
    const created = await Experience.create(parsed.data);
    res.status(201).json({ message: 'Experience entry created.', entry: created.toSafeJSON() });
  } catch (err) {
    next(err);
  }
});

router.put('/experience/:id', async (req, res, next) => {
  try {
    const id = checkId(req, res);
    if (!id) return;
    const parsed = validateExperienceInput(req.body);
    if (!parsed.valid) {
      return res.status(400).json({ error: 'Validation failed.', errors: parsed.errors });
    }
    const updated = await Experience.findByIdAndUpdate(
      id,
      { $set: parsed.data },
      { new: true, runValidators: true }
    );
    if (!updated) return res.status(404).json({ error: 'Experience entry not found.' });
    res.json({ message: 'Experience entry updated.', entry: updated.toSafeJSON() });
  } catch (err) {
    next(err);
  }
});

router.delete('/experience/:id', async (req, res, next) => {
  try {
    const id = checkId(req, res);
    if (!id) return;
    const deleted = await Experience.findByIdAndDelete(id);
    if (!deleted) return res.status(404).json({ error: 'Experience entry not found.' });
    res.json({ message: 'Experience entry deleted.', id });
  } catch (err) {
    next(err);
  }
});

// ---------------------------------------------------------------------------
// 6. Education Management
// ---------------------------------------------------------------------------
router.get('/education', async (_req, res, next) => {
  try {
    const docs = await Education.find().sort({ order: 1, createdAt: -1 });
    res.json({ count: docs.length, education: docs.map((e) => e.toSafeJSON()) });
  } catch (err) {
    next(err);
  }
});

router.post('/education', async (req, res, next) => {
  try {
    const parsed = validateEducationInput(req.body);
    if (!parsed.valid) {
      return res.status(400).json({ error: 'Validation failed.', errors: parsed.errors });
    }
    if (parsed.data.order === undefined) {
      parsed.data.order = await Education.countDocuments();
    }
    const created = await Education.create(parsed.data);
    res.status(201).json({ message: 'Education entry created.', entry: created.toSafeJSON() });
  } catch (err) {
    next(err);
  }
});

router.put('/education/:id', async (req, res, next) => {
  try {
    const id = checkId(req, res);
    if (!id) return;
    const parsed = validateEducationInput(req.body);
    if (!parsed.valid) {
      return res.status(400).json({ error: 'Validation failed.', errors: parsed.errors });
    }
    const updated = await Education.findByIdAndUpdate(
      id,
      { $set: parsed.data },
      { new: true, runValidators: true }
    );
    if (!updated) return res.status(404).json({ error: 'Education entry not found.' });
    res.json({ message: 'Education entry updated.', entry: updated.toSafeJSON() });
  } catch (err) {
    next(err);
  }
});

router.delete('/education/:id', async (req, res, next) => {
  try {
    const id = checkId(req, res);
    if (!id) return;
    const deleted = await Education.findByIdAndDelete(id);
    if (!deleted) return res.status(404).json({ error: 'Education entry not found.' });
    res.json({ message: 'Education entry deleted.', id });
  } catch (err) {
    next(err);
  }
});

// ---------------------------------------------------------------------------
// 7. CV Upload & Replacement (MongoDB-backed for serverless persistence)
// ---------------------------------------------------------------------------
router.get('/cv', async (_req, res, next) => {
  try {
    const active = await CvDocument.findOne({ isActive: true }).sort({ updatedAt: -1 });
    if (active) {
      return res.json({ cv: active.toMetaJSON() });
    }
    const bundledPath = resolveBundledCvPath();
    const stat = bundledPath ? fs.statSync(bundledPath) : null;
    res.json({
      cv: {
        filename: 'Aditya_Sood_CV.pdf',
        mimeType: 'application/pdf',
        sizeBytes: stat?.size || 0,
        source: 'bundled',
        exists: Boolean(stat),
        updatedAt: stat?.mtime?.toISOString() || null,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.post('/cv', uploadJsonParser, async (req, res, next) => {
  try {
    const parsed = validateCvUpload(req.body);
    if (!parsed.valid) {
      return res.status(400).json({ error: parsed.error });
    }
    await CvDocument.updateMany({ isActive: true }, { $set: { isActive: false } });
    const created = await CvDocument.create({
      ...parsed.data,
      isActive: true,
      uploadedBy: req.user._id,
    });
    res.status(201).json({
      message: 'CV uploaded and activated.',
      cv: created.toMetaJSON(),
    });
  } catch (err) {
    next(err);
  }
});

router.delete('/cv', async (_req, res, next) => {
  try {
    await CvDocument.deleteMany({});
    res.json({ message: 'Custom CV removed. Reverted to bundled default PDF.' });
  } catch (err) {
    next(err);
  }
});

// ---------------------------------------------------------------------------
// 8. Contact-Message Management
// ---------------------------------------------------------------------------
router.get('/messages', async (req, res, next) => {
  try {
    const filter = {};
    const status = cleanString(req.query.status, 20);
    if (['unread', 'read', 'archived'].includes(status)) filter.status = status;

    let docs = await Message.find(filter).sort({ createdAt: -1 }).limit(200);
    const q = cleanString(req.query.q, 80).toLowerCase();
    if (q) {
      docs = docs.filter(
        (m) =>
          m.name.toLowerCase().includes(q) ||
          m.email.toLowerCase().includes(q) ||
          (m.subject || '').toLowerCase().includes(q) ||
          m.message.toLowerCase().includes(q)
      );
    }

    const unreadCount = await Message.countDocuments({ status: 'unread' });
    res.json({
      count: docs.length,
      unreadCount,
      messages: docs.map((d) => d.toSafeJSON()),
    });
  } catch (err) {
    next(err);
  }
});

router.patch('/messages/:id', async (req, res, next) => {
  try {
    const id = checkId(req, res);
    if (!id) return;
    const parsed = validateMessageUpdate(req.body);
    if (!parsed.valid) {
      return res.status(400).json({ error: 'Validation failed.', errors: parsed.errors });
    }
    const updated = await Message.findByIdAndUpdate(
      id,
      { $set: parsed.data },
      { new: true, runValidators: true }
    );
    if (!updated) return res.status(404).json({ error: 'Message not found.' });
    res.json({ message: 'Message updated.', entry: updated.toSafeJSON() });
  } catch (err) {
    next(err);
  }
});

router.delete('/messages/:id', async (req, res, next) => {
  try {
    const id = checkId(req, res);
    if (!id) return;
    const deleted = await Message.findByIdAndDelete(id);
    if (!deleted) return res.status(404).json({ error: 'Message not found.' });
    res.json({ message: 'Message deleted.', id });
  } catch (err) {
    next(err);
  }
});

// ---------------------------------------------------------------------------
// 9. Media & Asset Management (MongoDB-backed images)
// ---------------------------------------------------------------------------
router.get('/media', async (_req, res, next) => {
  try {
    const docs = await MediaAsset.find().sort({ createdAt: -1 }).limit(120);
    res.json({ count: docs.length, assets: docs.map((a) => a.toMetaJSON()) });
  } catch (err) {
    next(err);
  }
});

router.post('/media', uploadJsonParser, async (req, res, next) => {
  try {
    const parsed = validateMediaUpload(req.body);
    if (!parsed.valid) {
      return res.status(400).json({ error: parsed.error });
    }
    const created = await MediaAsset.create({
      ...parsed.data,
      uploadedBy: req.user._id,
    });
    res.status(201).json({ message: 'Image uploaded.', asset: created.toMetaJSON() });
  } catch (err) {
    next(err);
  }
});

router.patch('/media/:id', async (req, res, next) => {
  try {
    const id = checkId(req, res);
    if (!id) return;
    const update = {};
    if (req.body?.label !== undefined) update.label = cleanString(req.body.label, 120);
    if (req.body?.alt !== undefined) update.alt = cleanString(req.body.alt, 200);
    if (req.body?.filename !== undefined) {
      update.filename = sanitizeFilename(req.body.filename, 'asset');
    }
    const updated = await MediaAsset.findByIdAndUpdate(
      id,
      { $set: update },
      { new: true, runValidators: true }
    );
    if (!updated) return res.status(404).json({ error: 'Media asset not found.' });
    res.json({ message: 'Media metadata updated.', asset: updated.toMetaJSON() });
  } catch (err) {
    next(err);
  }
});

router.delete('/media/:id', async (req, res, next) => {
  try {
    const id = checkId(req, res);
    if (!id) return;
    const deleted = await MediaAsset.findByIdAndDelete(id);
    if (!deleted) return res.status(404).json({ error: 'Media asset not found.' });
    res.json({ message: 'Media asset deleted.', id });
  } catch (err) {
    next(err);
  }
});

// ---------------------------------------------------------------------------
// 10. Admin Account Settings & Recruiter Directory
// ---------------------------------------------------------------------------
router.get('/account', (req, res) => {
  res.json({
    user: req.user.toSafeJSON(),
    security: {
      usingDefaultJwtSecret: isUsingDefaultJwtSecret(),
      adminEmailConfigured: Boolean((process.env.ADMIN_EMAIL || '').trim()),
      nodeEnv: process.env.NODE_ENV || 'development',
    },
  });
});

router.put('/account', async (req, res, next) => {
  try {
    const name = cleanString(req.body?.name, 80);
    const email = cleanString(req.body?.email, 120).toLowerCase();
    const company = cleanString(req.body?.company, 100);
    const errors = {};
    if (name.length < 2) errors.name = 'Name must be at least 2 characters.';
    if (!EMAIL_REGEX.test(email)) errors.email = 'Please enter a valid email address.';
    if (Object.keys(errors).length > 0) {
      return res.status(400).json({ error: 'Validation failed.', errors });
    }
    if (email !== req.user.email) {
      const clash = await User.exists({ email, _id: { $ne: req.user._id } });
      if (clash) {
        return res.status(409).json({
          error: 'This email address is already in use.',
          errors: { email: 'Email already taken.' },
        });
      }
    }
    req.user.name = name;
    req.user.email = email;
    req.user.company = company;
    await req.user.save();
    const token = signToken(req.user);
    setAuthCookie(res, token);
    res.json({ message: 'Account updated.', user: req.user.toSafeJSON() });
  } catch (err) {
    next(err);
  }
});

router.post('/account/password', async (req, res, next) => {
  try {
    const parsed = validatePasswordChange(req.body);
    if (!parsed.valid) {
      return res.status(400).json({ error: 'Validation failed.', errors: parsed.errors });
    }
    const adminDoc = await User.findById(req.user._id).select('+passwordHash');
    if (!adminDoc) return res.status(404).json({ error: 'Account not found.' });

    const matches = await bcrypt.compare(parsed.data.currentPassword, adminDoc.passwordHash);
    if (!matches) {
      return res.status(401).json({
        error: 'Current password is incorrect.',
        errors: { currentPassword: 'Incorrect password.' },
      });
    }

    adminDoc.passwordHash = await bcrypt.hash(parsed.data.newPassword, 10);
    adminDoc.tokenVersion = (adminDoc.tokenVersion ?? 0) + 1;
    await adminDoc.save();

    // Rotate current admin session cookie so old tokens immediately stop working.
    const freshToken = signToken(adminDoc);
    setAuthCookie(res, freshToken);
    res.json({ message: 'Password updated. All previous sessions have been signed out.' });
  } catch (err) {
    next(err);
  }
});

router.get('/recruiters', async (_req, res, next) => {
  try {
    const users = await User.find({ role: { $ne: 'admin' } }).sort({ createdAt: -1 }).limit(200);
    res.json({
      count: users.length,
      recruiters: users.map((u) => u.toSafeJSON()),
    });
  } catch (err) {
    next(err);
  }
});

router.delete('/recruiters/:id', async (req, res, next) => {
  try {
    const id = checkId(req, res);
    if (!id) return;
    if (id === req.user._id.toString()) {
      return res.status(400).json({ error: 'You cannot delete your own admin account.' });
    }
    const target = await User.findById(id);
    if (!target) return res.status(404).json({ error: 'Account not found.' });
    if (target.role === 'admin') {
      return res.status(403).json({ error: 'Admin accounts cannot be removed from the recruiter directory.' });
    }
    await target.deleteOne();
    res.json({ message: 'Recruiter account deleted.', id });
  } catch (err) {
    next(err);
  }
});

export default router;
