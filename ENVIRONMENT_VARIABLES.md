# Environment Variables Reference

> **Names and descriptions only.** Never commit real secret values, credentials, or `.env` files to Git or share them in chat/logs.

---

## A. Cloudflare Pages

| Variable | Visibility | Required | Description |
| --- | --- | --- | --- |
| `API_ORIGIN` | Server-side (Pages Function `functions/api/[[path]].js` only) | Yes (Phase 2+) | HTTPS base URL of the Google Cloud Run backend (e.g. `https://adityasood-portfolio-api-xxxx.a.run.app`). Proxied at `/api/*` so cookies stay first-party. **Not exposed to browser JS.** |
| `VITE_BUSINESS_WHATSAPP_NUMBER` | Public (bundled into frontend JS) | No | Optional business WhatsApp number in digits only (country code + number, no `+`, spaces, or dashes) used by `src/config/whatsapp.js`. |

> **Never** add `MONGODB_URI`, `JWT_SECRET`, `ADMIN_EMAIL`, or any `VITE_`-prefixed secrets to Cloudflare Pages.

---

## B. Google Cloud Run (Backend)

| Variable | Storage | Required | Description |
| --- | --- | --- | --- |
| `PORT` | Injected automatically by Cloud Run (`8080`) | Auto | Port the Express server listens on (falls back to `3001` locally in `server/index.js`). |
| `NODE_ENV` | Plain env var | Yes | Must be set to `production` in Cloud Run (enables `Secure` cookies and disables dev request logs). |
| `MONGODB_URI` | **Secret Manager** | Yes | Connection string for the existing MongoDB Atlas database (`server/config/db.js`). |
| `JWT_SECRET` | **Secret Manager** | Yes | Strong random string (32+ chars) used to sign and verify `as_auth_token` JWT cookies (`server/middleware/auth.js`). |
| `ADMIN_EMAIL` | **Secret Manager** (or env var) | Yes | Email address allowed initial admin bootstrap if no admin exists yet and displayed in DevFolio Admin security posture (`server/routes/auth.js`, `server/routes/admin.js`). |
| `CORS_ORIGINS` | Plain env var | Optional (Phase 2+) | Comma-separated allowlist of origins (e.g. `https://adityasood.in,https://www.adityasood.in`) used if optional direct cross-origin requests are made. Not required when proxying through same-origin `/api/*`. |

---

## C. Legacy / Local-Only Variables

| Variable | Where Found | Description |
| --- | --- | --- |
| `NETLIFY` | Automatically injected by Netlify | Triggers `/tmp/runtime.json` fallback path and `Secure` cookie flag on Netlify Functions. |
| `AWS_LAMBDA_FUNCTION_NAME` | Automatically injected on Lambda-based runtimes | Triggers `/tmp/runtime.json` fallback path in `server/data/store.js`. |
| `MONGODB_USERNAME` / `MONGODB_PASSWORD` | Local `atlas-credentials.env` (gitignored) | Local credential reference only — **not read** by application code (code uses `MONGODB_URI`). |
