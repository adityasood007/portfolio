import { Router } from 'express';
import { getDBStatus, isDBConnected } from '../config/db.js';
import { Message } from '../models/Message.js';
import { MediaAsset } from '../models/MediaAsset.js';
import {
  getLivePortfolioSnapshot,
  getLiveStats,
  recordLiveVisit,
  toggleLiveProjectLike,
} from '../data/portfolioRepository.js';
import { getMessages, saveMessage } from '../data/store.js';
import { optionalAuth, requireAdmin, requireAuth } from '../middleware/auth.js';
import { EMAIL_REGEX, cleanString, isValidObjectId } from '../utils/validators.js';

const router = Router();
const STARTED_AT = Date.now();

function getSessionId(req) {
  const header = req.get('x-session-id');
  if (header && /^[a-zA-Z0-9_-]{6,64}$/.test(header)) {
    return header;
  }
  return 'default-browser';
}

router.get('/health', async (_req, res, next) => {
  try {
    const stats = await getLiveStats();
    const db = getDBStatus();
    res.json({
      status: 'ok',
      service: 'portfolio-monolith',
      architecture: 'Vite Frontend + Express REST API + MongoDB',
      nodeVersion: process.version,
      environment: process.env.NODE_ENV || 'development',
      uptimeSeconds: Math.floor((Date.now() - STARTED_AT) / 1000),
      timestamp: new Date().toISOString(),
      database: db,
      stats,
    });
  } catch (err) {
    next(err);
  }
});

router.get('/portfolio', async (req, res, next) => {
  try {
    const snapshot = await getLivePortfolioSnapshot(getSessionId(req));
    res.json(snapshot);
  } catch (err) {
    next(err);
  }
});

router.get('/profile', async (req, res, next) => {
  try {
    const snapshot = await getLivePortfolioSnapshot(getSessionId(req));
    res.json(snapshot.profile);
  } catch (err) {
    next(err);
  }
});

router.get('/projects', async (req, res, next) => {
  try {
    const snapshot = await getLivePortfolioSnapshot(getSessionId(req));
    const category = cleanString(req.query.category, 40);
    const search = cleanString(req.query.q, 80).toLowerCase();

    let items = snapshot.projects;
    if (category && category !== 'All') {
      items = items.filter((p) => p.category.toLowerCase() === category.toLowerCase());
    }
    if (search) {
      items = items.filter(
        (p) =>
          p.title.toLowerCase().includes(search) ||
          p.subtitle.toLowerCase().includes(search) ||
          p.stack.some((s) => s.toLowerCase().includes(search))
      );
    }

    res.json({ count: items.length, projects: items });
  } catch (err) {
    next(err);
  }
});

router.get('/skills', async (req, res, next) => {
  try {
    const snapshot = await getLivePortfolioSnapshot(getSessionId(req));
    res.json({ count: snapshot.skills.length, skills: snapshot.skills });
  } catch (err) {
    next(err);
  }
});

router.get('/experience', async (req, res, next) => {
  try {
    const snapshot = await getLivePortfolioSnapshot(getSessionId(req));
    res.json({ count: snapshot.experience.length, experience: snapshot.experience });
  } catch (err) {
    next(err);
  }
});

router.get('/education', async (req, res, next) => {
  try {
    const snapshot = await getLivePortfolioSnapshot(getSessionId(req));
    res.json({ count: snapshot.education.length, education: snapshot.education });
  } catch (err) {
    next(err);
  }
});

router.get('/media/:id/file', async (req, res, next) => {
  try {
    if (!isDBConnected()) {
      return res.status(503).json({ error: 'Media storage is temporarily unavailable.' });
    }
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(400).json({ error: 'Invalid media ID.' });
    }
    const asset = await MediaAsset.findById(id).select('+data');
    if (!asset?.data?.length) {
      return res.status(404).json({ error: 'Media asset not found.' });
    }
    res.setHeader('Content-Type', asset.mimeType);
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.send(asset.data);
  } catch (err) {
    next(err);
  }
});

router.post('/projects/:id/like', async (req, res, next) => {
  try {
    const projectId = cleanString(req.params.id, 64);
    const result = await toggleLiveProjectLike(projectId, getSessionId(req));
    if (!result) {
      return res.status(404).json({ error: 'Project not found.' });
    }
    res.json(result);
  } catch (err) {
    next(err);
  }
});

router.get('/stats', async (_req, res, next) => {
  try {
    const stats = await getLiveStats();
    res.json(stats);
  } catch (err) {
    next(err);
  }
});

router.post('/visit', async (_req, res, next) => {
  try {
    const result = await recordLiveVisit();
    res.json(result);
  } catch (err) {
    next(err);
  }
});

router.get('/messages', requireAuth, requireAdmin, async (_req, res, next) => {
  try {
    if (isDBConnected()) {
      const docs = await Message.find().sort({ createdAt: -1 }).limit(100);
      return res.json({
        count: docs.length,
        source: 'mongodb',
        messages: docs.map((d) => d.toSafeJSON()),
      });
    }
    const messages = await getMessages();
    res.json({ count: messages.length, source: 'file', messages });
  } catch (err) {
    next(err);
  }
});

router.post('/contact', optionalAuth, async (req, res, next) => {
  try {
    const name = cleanString(req.body?.name, 80);
    const email = cleanString(req.body?.email, 120);
    const subject = cleanString(req.body?.subject, 120) || 'Portfolio Inquiry';
    const message = cleanString(req.body?.message, 1500);

    const errors = {};
    if (name.length < 2) errors.name = 'Please enter at least 2 characters.';
    if (!EMAIL_REGEX.test(email)) errors.email = 'Please provide a valid email address.';
    if (message.length < 10) errors.message = 'Message must be at least 10 characters long.';

    if (Object.keys(errors).length > 0) {
      return res.status(400).json({ error: 'Validation failed.', errors });
    }

    if (isDBConnected()) {
      const doc = await Message.create({
        name,
        email,
        subject,
        message,
        status: 'unread',
        userId: req.user?._id || null,
      });
      const messageCount = await Message.countDocuments();
      return res.status(201).json({
        success: true,
        message: 'Message saved in MongoDB.',
        entry: doc.toSafeJSON(),
        messageCount,
      });
    }

    const saved = await saveMessage({ name, email, subject, message });
    res.status(201).json({
      success: true,
      message: 'Message saved locally.',
      entry: saved.entry,
      messageCount: saved.messageCount,
    });
  } catch (err) {
    next(err);
  }
});

export default router;
