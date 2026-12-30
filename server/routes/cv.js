import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Router } from 'express';
import { isDBConnected } from '../config/db.js';
import { CvDocument } from '../models/CvDocument.js';
import { requireAuth } from '../middleware/auth.js';
import { sanitizeFilename } from '../utils/validators.js';

const router = Router();
const MODULE_DIR = typeof import.meta?.url === 'string'
  ? path.dirname(fileURLToPath(import.meta.url))
  : process.cwd();

export function resolveBundledCvPath() {
  const candidates = [
    path.resolve(MODULE_DIR, '../assets/Aditya_Sood_CV.pdf'),
    path.resolve(process.cwd(), 'server/assets/Aditya_Sood_CV.pdf'),
  ];
  return candidates.find((candidate) => fs.existsSync(candidate)) || null;
}

// Protected CV download route — only accessible after registering/logging in
router.get('/download', requireAuth, async (_req, res, next) => {
  try {
    if (isDBConnected()) {
      const activeDoc = await CvDocument.findOne({ isActive: true }).sort({ updatedAt: -1 }).select('+data');
      if (activeDoc?.data?.length) {
        const safeName = sanitizeFilename(activeDoc.filename || 'Aditya_Sood_CV.pdf', 'Aditya_Sood_CV.pdf');
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `attachment; filename="${safeName}"`);
        res.setHeader('Cache-Control', 'private, no-store');
        return res.send(activeDoc.data);
      }
    }

    const cvPath = resolveBundledCvPath();
    if (!cvPath) {
      return res.status(404).json({ error: 'CV file not found on the server.' });
    }
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', 'attachment; filename="Aditya_Sood_CV.pdf"');
    res.setHeader('Cache-Control', 'private, no-store');
    return res.send(fs.readFileSync(cvPath));
  } catch (err) {
    return next(err);
  }
});

export default router;
