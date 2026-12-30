import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { User } from '../models/User.js';
import { isDBConnected } from '../config/db.js';
import {
  clearAuthCookie,
  requireAdmin,
  requireAuth,
  setAuthCookie,
  signToken,
} from '../middleware/auth.js';

const router = Router();
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function sanitize(value, max = 120) {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

function ensureDB(_req, res, next) {
  if (!isDBConnected()) {
    return res.status(503).json({
      error: 'Authentication is temporarily unavailable. Please try again later.',
    });
  }
  next();
}

router.post('/register', ensureDB, async (req, res, next) => {
  try {
    const name = sanitize(req.body?.name, 80);
    const email = sanitize(req.body?.email, 120).toLowerCase();
    const company = sanitize(req.body?.company, 100);
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    const errors = {};
    if (name.length < 2) errors.name = 'Please enter your name (at least 2 characters).';
    if (!EMAIL_REGEX.test(email)) errors.email = 'Please enter a valid work or personal email.';
    if (password.length < 6) errors.password = 'Password must be at least 6 characters.';

    if (Object.keys(errors).length > 0) {
      return res.status(400).json({ error: 'Please fix the highlighted fields.', errors });
    }

    const existing = await User.findOne({ email });
    if (existing) {
      return res.status(409).json({
        error: 'This email is already registered. Please switch to Log In.',
        errors: { email: 'Email already registered.' },
      });
    }

    const adminEmail = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
    const adminExists = adminEmail && email === adminEmail ? await User.exists({ role: 'admin' }) : false;
    const role = adminEmail && email === adminEmail && !adminExists ? 'admin' : 'recruiter';
    const passwordHash = await bcrypt.hash(password, 10);

    const user = await User.create({
      name,
      email,
      company,
      role,
      passwordHash,
      loginCount: 1,
      lastLoginAt: new Date(),
    });

    const token = signToken(user);
    setAuthCookie(res, token);

    res.status(201).json({
      message: 'Registered successfully! Unlocking CV...',
      user: user.toSafeJSON(),
    });
  } catch (err) {
    if (err?.code === 11000) {
      return res.status(409).json({
        error: 'This email is already registered. Please switch to Log In.',
      });
    }
    next(err);
  }
});

router.post('/login', ensureDB, async (req, res, next) => {
  try {
    const email = sanitize(req.body?.email, 120).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!EMAIL_REGEX.test(email) || !password) {
      return res.status(400).json({ error: 'Please enter a valid email and password.' });
    }

    const user = await User.findOne({ email }).select('+passwordHash');
    if (!user) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const ok = await bcrypt.compare(password, user.passwordHash);
    if (!ok) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    user.loginCount += 1;
    user.lastLoginAt = new Date();
    await user.save();

    const token = signToken(user);
    setAuthCookie(res, token);

    res.json({
      message: 'Welcome back! Unlocking CV...',
      user: user.toSafeJSON(),
    });
  } catch (err) {
    next(err);
  }
});

router.post('/logout', (_req, res) => {
  clearAuthCookie(res);
  res.json({ message: 'Signed out.' });
});

router.get('/me', requireAuth, (req, res) => {
  res.json({ user: req.user.toSafeJSON() });
});

// Admin-only endpoint to inspect captured recruiter emails
router.get('/recruiters', requireAuth, requireAdmin, async (_req, res, next) => {
  try {
    const users = await User.find().sort({ createdAt: -1 }).limit(200);
    res.json({
      count: users.length,
      recruiters: users.map((u) => u.toSafeJSON()),
    });
  } catch (err) {
    next(err);
  }
});

export default router;
