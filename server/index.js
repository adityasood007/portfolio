import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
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
  app.listen(PORT, () => {
    console.log(`\n  Portfolio Monolith Server ready on http://localhost:${PORT}`);
    console.log(`  Mode: ${IS_PROD ? 'production (API + static site)' : 'development (API only, Vite proxies /api)'}`);
    console.log(`  Health check: http://localhost:${PORT}/api/health\n`);
  });
}

bootstrap();
