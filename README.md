# Aditya Sood Portfolio + DevFolio Admin

Full-stack portfolio website (**https://adityasood.in**) built with **Vite 7 (multi-page plain HTML/CSS/ES-module JS)**, **GSAP**, **Lenis**, **Express 5**, and **Mongoose 9 / MongoDB Atlas**.

- **Public Portfolio:** `/` (`index.html` + `src/main.js`) — interactive cursor-tracked portrait (light & dark themes with blink animation), live MongoDB-hydrated projects/skills/education/experience/profile, contact/lead flow, protected recruiter CV download, and clickable **AS** logo dropdown (`Visitor` / `Admin`).
- **DevFolio Admin:** `/admin` & `/admin/login` (`admin.html` + `src/admin/`) — role-protected dashboard managing overview stats, projects CRUD, skills, experience, education, profile, CV PDF uploads, contact messages, media library, and admin account settings.

## Tech Stack

| Layer | Technology |
| --- | --- |
| Frontend | Plain HTML/CSS/ES-module JavaScript, Vite 7, GSAP 3, Lenis |
| Backend | Node.js (ESM, `>=20`), Express 5, Mongoose 9 |
| Database | MongoDB Atlas (existing cluster) |
| Auth | `HttpOnly` JWT cookies (`as_auth_token`) with `tokenVersion` invalidation and strict `admin` vs `recruiter` RBAC |

## Local Development

```bash
npm install
cp .env.example .env   # Fill in your local/Atlas values (never commit .env)
npm run dev            # Runs Express API (:3001) + Vite dev server (:5173)
```

- Public site: `http://localhost:5173` (or next free port printed by Vite)
- DevFolio Admin: `http://localhost:5173/admin/login`
- Health check: `http://localhost:3001/api/health`

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start backend API and Vite frontend together |
| `npm run build` | Build multi-page production output (`dist/index.html`, `dist/admin.html`) |
| `npm run build:cloudflare` | Build output and copy `cloudflare/_redirects` into `dist/_redirects` for Cloudflare Pages |
| `npm start` | Run Express server (`PORT` env var, defaults to `3001`) |
| `npm test` | Run validator, RBAC, Admin API CRUD, CORS, and proxy unit/integration tests |
| `npm run test:tracking` | Verify gaze-tracker spoke and circular frame logic |

## Production Deployment

Migration documentation for **Cloudflare Pages** (frontend + `/api/*` same-origin proxy) + **Google Cloud Run** (Express backend) + **MongoDB Atlas** (preserved existing DB):

- [HOSTING_MIGRATION_PLAN.md](./HOSTING_MIGRATION_PLAN.md) — Architecture audit, cost caveats, phases, and rollback plan.
- [DEPLOYMENT_GUIDE.md](./DEPLOYMENT_GUIDE.md) — Step-by-step Cloud Run, Secret Manager, Cloudflare Pages, and DNS cutover guide.
- [ENVIRONMENT_VARIABLES.md](./ENVIRONMENT_VARIABLES.md) — Environment variable names and descriptions only (never actual secrets).

### Summary
- **Cloudflare Pages:** Framework `Vite`, build `npm run build:cloudflare`, output `dist`, branch `main`, plus server-side Pages Function binding `API_ORIGIN` pointing to your Cloud Run HTTPS URL. SPA & `/admin` routing handled by `cloudflare/_redirects`.
- **Google Cloud Run:** Built from `Dockerfile` (`node:22-alpine`, non-root `USER node`, `PORT=8080`, `--min-instances=0`, `--max-instances=2`, Tier 1 region `us-central1`) with `MONGODB_URI`, `JWT_SECRET`, and `ADMIN_EMAIL` stored in Secret Manager.
- **Legacy Netlify config:** `netlify.toml` and `netlify/functions/api.js` remain intact until migration cutover is verified.
