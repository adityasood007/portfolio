import express from 'express';
import cookieParser from 'cookie-parser';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import apiRouter from './routes/api.js';
import authRouter from './routes/auth.js';
import cvRouter from './routes/cv.js';

const ROOT_DIR = typeof import.meta?.url === 'string'
  ? path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
  : process.cwd();
const DIST_DIR = path.join(ROOT_DIR, 'dist');

export function createApp({ serveStatic = true } = {}) {
  const IS_PROD = process.env.NODE_ENV === 'production';
  const app = express();

  app.disable('x-powered-by');
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // Normalize Netlify Function prefix when rewritten by netlify.toml.
  app.use((req, _res, next) => {
    const fnPrefix = '/.netlify/functions/api';
    if (req.url.startsWith(fnPrefix)) {
      const stripped = req.url.slice(fnPrefix.length) || '/';
      req.url = stripped.startsWith('/api') ? stripped : `/api${stripped.startsWith('/') ? '' : '/'}${stripped}`;
    }
    next();
  });

  app.use(express.json({ limit: '100kb' }));
  app.use(cookieParser());

  if (!IS_PROD) {
    app.use('/api', (req, res, next) => {
      const start = Date.now();
      res.on('finish', () => {
        console.log(`[API] ${req.method} ${req.originalUrl} -> ${res.statusCode} (${Date.now() - start}ms)`);
      });
      next();
    });
  }

  app.use('/api/auth', authRouter);
  app.use('/api/cv', cvRouter);
  app.use('/api', apiRouter);

  if (serveStatic) {
    const distIndexPath = path.join(DIST_DIR, 'index.html');
    if (fs.existsSync(distIndexPath)) {
      app.use(express.static(DIST_DIR, { maxAge: IS_PROD ? '7d' : 0 }));
      app.use((req, res) => {
        if (req.path.startsWith('/api')) {
          return res.status(404).json({ error: 'API route not found.' });
        }
        res.sendFile(distIndexPath);
      });
    } else {
      app.use((req, res) => {
        if (req.path.startsWith('/api')) {
          return res.status(404).json({ error: 'API route not found.' });
        }
        res.status(200).send(
          `<!doctype html><html><body style="font-family:system-ui;background:#0b0b0b;color:#f5f2ed;padding:3rem">
            <h1>Aditya Sood Portfolio API is running</h1>
            <p>Run <code>npm run build &amp;&amp; npm start</code> or <code>npm run dev</code>.</p>
          </body></html>`
        );
      });
    }
  } else {
    app.use((req, res) => {
      res.status(404).json({ error: `API route not found: ${req.method} ${req.path}` });
    });
  }

  app.use((err, _req, res, _next) => {
    if (err?.type === 'entity.parse.failed') {
      return res.status(400).json({ error: 'Malformed JSON request body.' });
    }
    console.error('[SERVER ERROR]', err);
    res.status(500).json({ error: 'Internal server error.' });
  });

  return app;
}
