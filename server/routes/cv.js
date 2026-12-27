import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';

const router = Router();
const MODULE_DIR = typeof import.meta?.url === 'string'
  ? path.dirname(fileURLToPath(import.meta.url))
  : process.cwd();

function resolveCvPath() {
  const candidates = [
    path.resolve(MODULE_DIR, '../assets/Aditya_Sood_CV.pdf'),
    path.resolve(process.cwd(), 'server/assets/Aditya_Sood_CV.pdf'),
  ];
  return candidates.find((candidate) => fs.existsSync(candidate)) || null;
}

// Protected CV download route — only accessible after registering/logging in
router.get('/download', requireAuth, (_req, res) => {
  const cvPath = resolveCvPath();
  if (!cvPath) {
    return res.status(404).json({ error: 'CV file not found on the server.' });
  }
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', 'attachment; filename="Aditya_Sood_CV.pdf"');
  res.setHeader('Cache-Control', 'private, no-store');
  res.send(fs.readFileSync(cvPath));
});

export default router;
