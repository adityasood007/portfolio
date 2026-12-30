import jwt from 'jsonwebtoken';
import { User } from '../models/User.js';
import { isDBConnected } from '../config/db.js';

export const AUTH_COOKIE_NAME = 'as_auth_token';

export function isUsingDefaultJwtSecret() {
  return !process.env.JWT_SECRET;
}

export function getJwtSecret() {
  return process.env.JWT_SECRET || 'as_dev_jwt_secret_change_me_in_production';
}

export function signToken(user) {
  return jwt.sign(
    {
      sub: user._id.toString(),
      email: user.email,
      role: user.role,
      tv: user.tokenVersion ?? 0,
    },
    getJwtSecret(),
    { expiresIn: '7d' }
  );
}

function isSecureCookie() {
  return (
    process.env.NODE_ENV === 'production'
    || Boolean(process.env.NETLIFY)
    || Boolean(process.env.K_SERVICE)
    || Boolean(process.env.RENDER)
  );
}

export function setAuthCookie(res, token) {
  res.cookie(AUTH_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: isSecureCookie(),
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/',
  });
}

export function clearAuthCookie(res) {
  res.clearCookie(AUTH_COOKIE_NAME, {
    httpOnly: true,
    sameSite: 'lax',
    secure: isSecureCookie(),
    path: '/',
  });
}

function extractToken(req) {
  if (req.cookies?.[AUTH_COOKIE_NAME]) {
    return req.cookies[AUTH_COOKIE_NAME];
  }
  const authHeader = req.get('authorization');
  if (authHeader?.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  return null;
}

export async function optionalAuth(req, _res, next) {
  try {
    if (!isDBConnected()) return next();
    const token = extractToken(req);
    if (!token) return next();
    const payload = jwt.verify(token, getJwtSecret());
    const user = await User.findById(payload.sub);
    const currentVersion = user?.tokenVersion ?? 0;
    const tokenVersion = payload.tv ?? 0;
    if (user && tokenVersion === currentVersion) req.user = user;
  } catch {
    // Invalid or expired token -> treat as signed out
  }
  next();
}

export async function requireAuth(req, res, next) {
  if (!isDBConnected()) {
    return res.status(503).json({
      error: 'Authentication is temporarily unavailable. Please try again later.',
    });
  }

  const token = extractToken(req);
  if (!token) {
    return res.status(401).json({
      error: 'Please register or log in with your email to access this resource.',
    });
  }

  try {
    const payload = jwt.verify(token, getJwtSecret());
    const user = await User.findById(payload.sub);
    if (!user) {
      clearAuthCookie(res);
      return res.status(401).json({ error: 'Account not found. Please sign in again.' });
    }
    const currentVersion = user.tokenVersion ?? 0;
    const tokenVersion = payload.tv ?? 0;
    if (tokenVersion !== currentVersion) {
      clearAuthCookie(res);
      return res.status(401).json({ error: 'Session invalidated. Please log in again.' });
    }
    req.user = user;
    next();
  } catch {
    clearAuthCookie(res);
    return res.status(401).json({ error: 'Session expired. Please log in again.' });
  }
}

export function requireAdmin(req, res, next) {
  if (!req.user || req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Admin access required.' });
  }
  next();
}
