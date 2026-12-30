import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';
import { connectDB } from './config/db.js';
import { createApp } from './app.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');

dotenv.config({ path: path.join(ROOT_DIR, '.env') });

const PORT = Number(process.env.PORT) || 3001;
const IS_PROD = process.env.NODE_ENV === 'production';
const app = createApp({ serveStatic: true });

async function bootstrap() {
  await connectDB();
  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`\n  Portfolio Monolith Server ready on http://0.0.0.0:${PORT}`);
    console.log(`  Mode: ${IS_PROD ? 'production' : 'development'}`);
    console.log(`  Health check: http://localhost:${PORT}/api/health\n`);
  });

  const shutdown = (signal) => {
    console.log(`  [Server] Received ${signal}, shutting down gracefully...`);
    server.close(async () => {
      try {
        if (mongoose.connection.readyState !== 0) {
          await mongoose.disconnect();
        }
      } finally {
        process.exit(0);
      }
    });
  };
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

bootstrap();
