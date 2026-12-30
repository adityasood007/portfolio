# Hosting Migration Plan — Aditya Sood Portfolio

**Website:** https://adityasood.in  
**Repository:** https://github.com/adityasood007/portfolio.git (`main`)  
**Target Architecture:** Cloudflare Pages (Frontend) + Google Cloud Run (Backend API) + MongoDB Atlas (Existing DB)  
**Target Budget:** ₹0/month (within free tiers; see Cost Control & Caveats below)  
**Status:** Phase 1 Complete — Read-Only Audit & Plan (awaiting approval before any production or DNS changes)

---

## 1. Repository Architecture Audit

| Area | Actual Finding (verified from repo) |
| --- | --- |
| **Repo layout** | Single root monorepo (`package.json`, npm, `"type": "module"`, Node `>=20.0.0`). |
| **Frontend** | **Plain HTML / CSS / vanilla ES-module JavaScript built with Vite 7** (`vite@^7.1.5`, `gsap`, `lenis`). **Not React** (stale `README.md` still references React/Tailwind). |
| **Build entries** | Multi-page Vite build (`vite.config.js`): `index.html` (`src/main.js`) → public portfolio, `admin.html` (`src/admin/main.js`) → DevFolio Admin. |
| **Routing** | Public site uses hash/GSAP transitions; DevFolio Admin uses hash routing (`#/overview`, `#/projects`, etc.) at `/admin` and `/admin/login`. No React Router is installed. |
| **Build output** | `npm run build` → `dist/` (`774` files, `54 MB` total, largest single file `2.8 MB` video `aditya-sood-intro.mp4`). |
| **Backend** | Express 5 (`express@^5.1.0`), Mongoose 9 (`mongoose@^9.13.6`), `bcryptjs`, `jsonwebtoken`, `cookie-parser`, `dotenv`. Entry point: `server/index.js` (`PORT = Number(process.env.PORT) || 3001`). |
| **Bundled asset** | `server/assets/Aditya_Sood_CV.pdf` (`3.6 KB`) — used as fallback when no custom CV is stored in MongoDB `CvDocument`. |
| **MongoDB** | Existing MongoDB Atlas cluster connected via `process.env.MONGODB_URI` (`server/config/db.js`, `serverSelectionTimeoutMS: 4000`). Models: `User`, `Message`, `SiteState`, `PortfolioProfile`, `Project`, `Skill`, `Experience`, `Education`, `CvDocument`, `MediaAsset`. |
| **Authentication** | JWT stored in `HttpOnly` cookie `as_auth_token` (`sameSite: 'lax'`, `secure` when `NODE_ENV === 'production' || NETLIFY`). Includes `tokenVersion` invalidation and strict `requireAuth` + `requireAdmin` RBAC on `/api/admin/*`. |
| **Existing Netlify config** | `netlify.toml` (redirects `/api/*` → `/.netlify/functions/api/:splat`, `/admin` & `/admin/*` → `/admin.html`, `/*` → `/index.html`) + `netlify/functions/api.js` (`serverless-http`). Keep untouched until migration is verified for instant rollback. |
| **API communication** | **All** frontend fetches, `<img>` URLs (`/api/media/:id/file`), and `<a href="/api/cv/download">` links use **relative same-origin `/api/*` paths**. `server/app.js` currently has **no CORS middleware**. |
| **Music feature** | **Not present** (zero music/Spotify references found in `src/`, `public/`, `index.html`, or `admin.html`). |
| **Local CLI tooling** | `gcloud` CLI is not installed yet. Cloudflare MCP plugin is connected to `munishsood3067@gmail.com` (`0` zones, `0` Workers, `0` Pages projects). |

### Discovered API Endpoints

- **Public:** `GET /api/health`, `GET /api/portfolio`, `GET /api/profile`, `GET /api/projects`, `GET /api/skills`, `GET /api/experience`, `GET /api/education`, `GET /api/media/:id/file`, `POST /api/projects/:id/like`, `GET /api/stats`, `POST /api/visit`, `POST /api/contact`
- **Auth:** `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`
- **Protected (any authenticated user):** `GET /api/cv/download`
- **Protected (admin only — `requireAuth` + `requireAdmin`):**
  - `GET /api/messages` (legacy alias)
  - `GET /api/auth/recruiters` (legacy alias)
  - `GET /api/admin/overview`
  - `GET/PUT /api/admin/profile`
  - `GET/POST /api/admin/projects`, `PATCH /api/admin/projects/reorder`, `GET/PUT/DELETE /api/admin/projects/:id`
  - `GET/POST /api/admin/skills`, `PUT/DELETE /api/admin/skills/:id`
  - `GET/POST /api/admin/experience`, `PUT/DELETE /api/admin/experience/:id`
  - `GET/POST /api/admin/education`, `PUT/DELETE /api/admin/education/:id`
  - `GET/POST/DELETE /api/admin/cv` (6 MB JSON parser only after auth)
  - `GET /api/admin/messages`, `PATCH/DELETE /api/admin/messages/:id`
  - `GET/POST /api/admin/media`, `PATCH/DELETE /api/admin/media/:id` (6 MB JSON parser only after auth)
  - `GET/PUT /api/admin/account`, `POST /api/admin/account/password`, `GET /api/admin/recruiters`, `DELETE /api/admin/recruiters/:id`

---

## 2. Current Live DNS Audit (`adityasood.in`)

| Record | Value |
| --- | --- |
| `NS` | `dns1.p06.nsone.net`, `dns2.p06.nsone.net`, `dns3.p06.nsone.net`, `dns4.p06.nsone.net` (Netlify DNS) |
| `A` (`adityasood.in`) | `63.176.8.218`, `35.157.26.135` |
| `A` (`www.adityasood.in`) | `35.157.26.135`, `63.176.8.218` |
| `MX` | None returned |
| `TXT` | None returned |

> Before switching nameservers to Cloudflare, export/screenshot all records from the Netlify DNS panel in case any subdomains or verification TXT records exist that were not queried at the apex.

---

## 3. Critical Architectural Decision: `/api/*` Routing & Cookies

Because the app uses `HttpOnly; SameSite=Lax` cookies and relative `/api/*` URLs (including direct browser `<a href="/api/cv/download">` and `<img src="/api/media/:id/file">`), calling `*.run.app` directly across origins would break cookies on **iPhone Safari** (third-party cookie blocking / ITP).

### Recommended Solution: Same-Origin Pages Function Proxy (`functions/api/[[path]].js`)
- Keep frontend URLs **100% same-origin `/api/*`** (zero frontend rewrite required, works seamlessly on preview `.pages.dev` URLs and production `adityasood.in`).
- Add a lightweight Cloudflare Pages Function at `functions/api/[[path]].js` that forwards `/api/*` (preserving method, body, `Cookie`, `Set-Cookie`, and binary PDF/image responses) to `env.API_ORIGIN` (your Cloud Run HTTPS URL).
- Cookies remain first-party `HttpOnly; Secure; SameSite=Lax` on `adityasood.in` (and `*.pages.dev`).
- Add optional `CORS_ORIGINS` middleware in `server/app.js` as defense-in-depth for any future direct origin requests (while still blocking arbitrary origins).
- **Important check:** Request body limit on Cloudflare Pages Functions / Workers is 100 MB (free plan), and Cloud Run HTTP/1 request limit is 32 MB — so existing 4 MB PDF and 3 MB image uploads work with far more headroom than Netlify's 6 MB limit.

*(Alternative if you ever prefer zero Pages Function invocations: map `api.adityasood.in` to Cloud Run, update frontend API URLs to use `VITE_API_BASE_URL`, add `cors({ credentials: true })`, and switch cookie `domain: '.adityasood.in'` — slightly more complex because preview `.pages.dev` deploys would still be cross-site.)*

---

## 4. Incremental Migration Phases

### Phase 1 — Audit & Plan *(Complete)*
- Read-only repository, env-name, API, auth, and DNS audit complete.
- Documentation created (`HOSTING_MIGRATION_PLAN.md`, `DEPLOYMENT_GUIDE.md`, `ENVIRONMENT_VARIABLES.md`).
- Zero production, database, or DNS changes made.

### Phase 2 — Deployment Config Files *(Awaiting Your Approval)*
1. Add `Dockerfile` (multi-stage or lean Node 22 Alpine running `npm ci --omit=dev` + `CMD ["node", "server/index.js"]`, copying `server/` including `server/assets/Aditya_Sood_CV.pdf`).
2. Add `.dockerignore` (exclude `.env*`, `atlas-credentials.env`, `dist`, `public/tracking`, `public/startup-animation`, `node_modules`, `.git`, `tests`).
3. Add `public/_redirects` for Cloudflare Pages SPA & `/admin` routing:
   ```text
   /admin /admin.html 200
   /admin/* /admin.html 200
   /* /index.html 200
   ```
4. Add `functions/api/[[path]].js` transparent reverse proxy forwarding `/api/*` → `env.API_ORIGIN`.
5. Minimal updates to `server/app.js`, `server/index.js`, and `server/middleware/auth.js`:
   - Add `app.set('trust proxy', 1)` for Cloud Run HTTPS proxy headers.
   - Add safe optional `CORS_ORIGINS` handling (zero wildcard `*` with credentials).
   - Detect `K_SERVICE` (Cloud Run env var) inside `isSecureCookie()` alongside `NODE_ENV === 'production'` and `NETLIFY`.
   - Confirm `server/index.js` runs cleanly with `PORT` injected by Cloud Run (`8080`) and handles `SIGTERM` graceful shutdown.
6. Update `README.md` with accurate Vite/Express/Cloudflare Pages/Cloud Run docs (without touching UI, animations, or MongoDB data).
7. Run `npm test`, `npm run build`, and `npm run test:tracking` to verify zero regressions.

### Phase 3 — Deploy Backend to Google Cloud Run *(Staging URL first)*
- User installs/authenticates `gcloud` (or uses Google Cloud Console Cloud Shell).
- Choose Tier 1 free-tier region **`us-central1`** (critical — `asia-south1` is NOT Tier 1 for CPU/memory free tier).
- Store `MONGODB_URI`, `JWT_SECRET`, and `ADMIN_EMAIL` in **Google Cloud Secret Manager** (never committed, never printed).
- Deploy `adityasood-portfolio-api` with:
  - `--min-instances=0` (scales to zero = idle cost ₹0)
  - `--max-instances=2` (protects against traffic spikes)
  - `--memory=512Mi`, `--cpu=1`, `--cpu-throttling`
  - `--allow-unauthenticated` (API enforces its own JWT auth)
- Set a **Cloud Billing Budget Alert** (e.g., $1 / ₹100 at 50%, 90%, 100%).
- Verify `https://<cloud-run-url>/api/health` returns `connected: true`, `environment: "production"`.

### Phase 4 — Deploy Frontend to Cloudflare Pages (`*.pages.dev` first)
- Connect GitHub repo `adityasood007/portfolio` (`main`) in Cloudflare **Workers & Pages → Pages → Connect to Git**.
- Framework preset: `Vite`, Build command: `npm run build`, Output directory: `dist`, Production branch: `main`.
- Set Cloudflare Pages env var `API_ORIGIN` = your Cloud Run URL (server-side binding for `functions/api/[[path]].js`, NOT exposed to frontend bundle).
- Verify on `*.pages.dev`: homepage, character tracking/blink, light/dark toggle, AS logo dropdown, `/admin/login` sign-in (`adityasood219@gmail.com`), CRUD updates, CV download, contact form, recruiter registration, responsive mobile & desktop.

### Phase 5 — Domain Migration (`adityasood.in` & `www.adityasood.in`)
- **Only after Phase 4 passes completely:**
  1. Add `adityasood.in` zone in Cloudflare (keeping GoDaddy as registrar).
  2. Recreate any existing records (none besides Netlify apex/www `A` found; verify Netlify DNS panel manually first).
  3. Update GoDaddy nameservers to the two Cloudflare nameservers assigned to your account.
  4. Attach `adityasood.in` and `www.adityasood.in` to Cloudflare Pages, verify SSL/HTTPS, set canonical redirect (`www` → apex or apex → `www`), and test live `/api/health`.
  5. Keep the old Netlify deployment alive for 7 days as rollback insurance — do not delete it.

---

## 5. Cost Control & Honest Free-Tier Caveats

| Service | Free Tier Allowance | Possible Charge Triggers |
| --- | --- | --- |
| **Cloudflare Pages** | Free: unlimited static bandwidth, 500 builds/month, 20,000 files, 25 MiB/file (`dist/` is 774 files, max 2.8 MB). | Pages Functions `/api/*` proxy shares the Workers Free quota (**100,000 requests/day**). Very unlikely to exceed for a personal portfolio. |
| **Google Cloud Run** | Always Free (Tier 1 regions like `us-central1`): 2M requests/mo, 180k vCPU-sec/mo, 360k GiB-sec/mo, 1 GiB egress/mo (NA). | **Requires a billing account attached.** Charges can happen if you pick a non-Tier-1 region (e.g. `asia-south1`), exceed 1 GiB outbound egress/mo, keep `min-instances > 0`, store > 500 MB in Artifact Registry (old Docker images — set cleanup policy!), or use Secret Manager beyond 6 active secret versions / 10k accesses/mo (free tier covers 3 secrets easily). |
| **MongoDB Atlas** | Existing M0 cluster: ₹0/month (512 MB storage). | Stay within 512 MB (watch CV/media uploads in DevFolio Admin). |
| **GoDaddy Domain** | Existing annual domain registration fee (unchanged). | Renewal only. |

> **Important:** Free allowances are not an absolute guarantee of ₹0 charges under traffic spikes or misconfiguration. Setting `--max-instances=2`, `--min-instances=0`, Artifact Registry cleanup, and a **$1 / ₹100 billing budget alert** minimizes risk.

---

## 6. Rollback Plan

If anything breaks during or after Phase 5:
1. Revert GoDaddy nameservers back to Netlify's `dns1–4.p06.nsone.net`.
2. Because the old Netlify deployment and MongoDB Atlas data are preserved untouched, `adityasood.in` falls right back to Netlify once DNS propagates (typically minutes to a few hours).
3. If Cloud Run needs rollback, deploy the previous container revision directly in **Cloud Run → Revisions → Manage Traffic**.
