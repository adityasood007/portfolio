# Deployment Guide — Cloudflare Pages + Render Free (Staging First)

> **Current Plan:** Keep `adityasood.in` on **Netlify** with **zero DNS/nameserver changes** until **both** Render (backend API) and Cloudflare Pages (frontend + `/api/*` proxy) pass end-to-end staging tests. Never commit `.env`, `atlas-credentials.env`, or any real secrets.

## Path A — Render Free Backend + Cloudflare Pages Frontend (₹0, No Card)

### Step A1 — Deploy Backend to Render Free
1. Sign in to [Render](https://render.com) with GitHub.
2. Click **New → Blueprint** *(uses `render.yaml`)* — or **New → Web Service** — and select **`adityasood007/portfolio`**, branch **`main`**.
   - **Plan:** `Free`
   - **Build Command:** `npm ci --omit=dev`
   - **Start Command:** `node server/index.js`
   - **Health Check Path:** `/api/health`
3. Add the **Environment Variables** in Render (never commit secrets):
   - `NODE_ENV` = `production`
   - `MONGODB_URI` = *(copy exact value from your local `.env`)*
   - `JWT_SECRET` = *(strong random 32+ character string)*
   - `ADMIN_EMAIL` = `adityasood219@gmail.com`
   - `CORS_ORIGINS` = `https://adityasood.in,https://www.adityasood.in` *(optional defense-in-depth)*
4. Deploy and copy your staging URL (`https://adityasood-portfolio-api.onrender.com` or assigned URL).
5. Verify MongoDB Atlas connectivity:
   ```bash
   curl -sS https://<YOUR_RENDER_URL>/api/health
   ```
   Confirm `"connected": true` and `"environment": "production"`. *(Note: Render Free sleeps after ~15 min idle and wakes in ~20–30s on the first request.)*

### Step A2 — Deploy Frontend to Cloudflare Pages (`*.pages.dev` Staging)
1. Open **Cloudflare Dashboard → Workers & Pages → Create application → Pages → Connect to Git**.
2. Select **`adityasood007/portfolio`**, branch **`main`**.
3. Configure:
   - **Framework preset:** `Vite`
   - **Build command:** `npm run build:cloudflare`
   - **Build output directory:** `dist`
   - **Production branch:** `main`
4. Under **Environment variables** (Production & Preview), add:
   - `API_ORIGIN` = `https://<YOUR_RENDER_URL>` *(server-side only for `functions/api/[[path]].js`)*
   - `VITE_BUSINESS_WHATSAPP_NUMBER` = *(optional public number if used)*
5. Click **Save and Deploy** — you'll get a `*.pages.dev` URL.
6. Test **everything** on `*.pages.dev` *(without touching GoDaddy/Netlify DNS!)*:
   - `/api/health` returns `connected: true`
   - Homepage animations, portrait tracking, blink, light/dark toggle
   - AS logo dropdown → `Visitor` / `Admin` (`/admin/login`)
   - Sign in as `adityasood219@gmail.com` on `/admin/login`
   - DevFolio Admin modules, CV download, contact form, recruiter signup, mobile & desktop views

### Step A3 — Cut Over Domain Only After Both Pass
Follow **Step 5** below to move `adityasood.in` and `www.adityasood.in` to Cloudflare Pages while keeping the old Netlify site intact for 7 days as rollback insurance.

---

## Path B — Google Cloud Run Alternative (Optional Later)

## Prerequisites

1. **Google Cloud account** with billing enabled (required for Cloud Run free tier) + a **Billing Budget Alert** set ($1 / ₹100).
2. **Cloudflare account** (`munishsood3067@gmail.com`).
3. **Existing MongoDB Atlas cluster** (unchanged — do not create a new DB or delete collections).
4. **GoDaddy access** (used only in Step 5 after everything else is verified).

---

## Step 1 — Set Up Google Cloud Billing Alert (Do This First)

1. Open Google Cloud Console → **Billing → Budgets & alerts → Create budget**.
2. Set amount to **$1** (or **₹100**), with email alerts at **50%**, **90%**, and **100%**.
3. Create/select a project (e.g. `adityasood-portfolio`) and enable APIs:
   - Cloud Run Admin API
   - Cloud Build API
   - Artifact Registry API
   - Secret Manager API

---

## Step 2 — Create Secrets in Secret Manager

Store backend secrets securely (never paste them into Git or frontend env vars):
- `MONGODB_URI` (exact value from your local `.env`)
- `JWT_SECRET` (strong random 32+ character string)
- `ADMIN_EMAIL` (`adityasood219@gmail.com`)

*(To stay inside Secret Manager's free allowance of 6 active secret versions, keep only 1 active version per secret and disable older versions after rotation.)*

---

## Step 3 — Deploy Backend (`server/`) to Google Cloud Run

Once Phase 2 adds `Dockerfile` and `.dockerignore`, run from Google Cloud Shell (or local terminal with `gcloud` installed):

```bash
gcloud config set project <YOUR_GCP_PROJECT_ID>

gcloud run deploy adityasood-portfolio-api \
  --source . \
  --region us-central1 \
  --platform managed \
  --allow-unauthenticated \
  --port 8080 \
  --memory 512Mi \
  --cpu 1 \
  --cpu-throttling \
  --min-instances 0 \
  --max-instances 2 \
  --set-env-vars "^@^NODE_ENV=production@CORS_ORIGINS=https://adityasood.in,https://www.adityasood.in" \
  --set-secrets MONGODB_URI=MONGODB_URI:latest,JWT_SECRET=JWT_SECRET:latest,ADMIN_EMAIL=ADMIN_EMAIL:latest
```

Verify the returned Cloud Run HTTPS URL:
```bash
curl -sS https://<CLOUD_RUN_URL>/api/health
```
Confirm `"connected": true` and `"environment": "production"`.

*(Tip: add an Artifact Registry cleanup policy keeping only the 2 most recent container images so storage stays under the 500 MB free limit.)*

---

## Step 4 — Connect Cloudflare Pages (Frontend + `/api/*` Proxy)

1. Open **Cloudflare Dashboard → Workers & Pages → Create application → Pages → Connect to Git**.
2. Select **`adityasood007/portfolio`**, branch **`main`**.
3. Configure build settings:
   - **Framework preset:** `Vite`
   - **Build command:** `npm run build:cloudflare`
   - **Build output directory:** `dist`
   - **Production branch:** `main`
4. Add Pages Environment Variable (Production & Preview):
   - **`API_ORIGIN`** = `https://<CLOUD_RUN_URL>` *(used only by `functions/api/[[path]].js` on the edge; not bundled into client JS)*
   - **`VITE_BUSINESS_WHATSAPP_NUMBER`** = *(optional public number if used)*
5. Click **Save and Deploy**.
6. Verify your `*.pages.dev` preview URL:
   - Homepage loads cleanly, character tracking + blink + Light/Dark switch work
   - `/api/health` returns `connected: true`
   - AS logo dropdown → **Visitor** / **Admin** (`/admin/login`) works
   - Sign in as `adityasood219@gmail.com` on `/admin/login` and test Overview, Projects, Skills, Education, Experience, Profile, CV download, Messages, Media, and Account
   - Submit a test contact inquiry and test recruiter registration (then delete test entries in DevFolio Admin)
   - Verify mobile & desktop responsiveness

---

## Step 5 — Connect `adityasood.in` & `www.adityasood.in` (Only After Step 4 Passes)

1. Screenshot/export all existing DNS records from Netlify (`dns1–4.p06.nsone.net`).
2. Add domain `adityasood.in` to Cloudflare (Free plan).
3. Verify any email/TXT/MX records are preserved (current audit found no MX/TXT at the apex).
4. Update nameservers at **GoDaddy** to the two Cloudflare nameservers provided.
5. Wait for zone status **Active**, then in **Cloudflare Pages → Custom domains**, add:
   - `adityasood.in`
   - `www.adityasood.in`
6. Confirm HTTPS certificates issue cleanly and verify both domains resolve with `HTTP 200` and `connected: true` on `/api/health`.
7. Keep the old **Netlify** deployment untouched for at least 7 days as an instant rollback option.

---

## Updating After Deployment

- **Frontend changes:** Push to `main` → Cloudflare Pages auto-builds and deploys automatically.
- **Backend changes:** Re-run `gcloud run deploy adityasood-portfolio-api --source . --region us-central1` (or optionally wire a Cloud Build GitHub trigger later).

---

## Rollback

If any issue occurs after switching nameservers, revert GoDaddy nameservers back to Netlify (`dns1.p06.nsone.net` – `dns4.p06.nsone.net`). Both the old Netlify site and MongoDB Atlas remain untouched.
