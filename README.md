# Portfolio Monolith — React + Node.js / Express

A **responsive, animated, and interactive full-stack portfolio** built as a single monolithic web application for university submission. One Node.js/Express server serves both the REST API and the compiled React single-page application from the same origin.

## Highlights

- **True Monolithic Architecture**: Single root `package.json`, shared origin API (`/api/*`), and production SPA fallback routing in `server/index.js`.
- **Responsive Design**: Mobile-first Tailwind CSS v4 layouts with adaptive navigation drawer, fluid grids, persistent dark/light themes, and a purple-and-gold brand palette.
- **Smooth Motion Choreography**: Framer Motion scroll progress indicator, ambient animated gradients, interactive hero cursor spotlight, `layoutId` sliding tab/nav indicators, 3D tilt project cards, and spring-animated modals & drawers (with `prefers-reduced-motion` support).
- **Scroll-to-Enter Intro**: The supplied gold monogram has a transparent background and stays on a responsive, editorial intro screen until a scroll, swipe, keyboard action, or button continues into the portfolio.
- **Spring-Driven Wordmark**: The hero name flows toward the top-left brand position as the navbar mark fades in, with scroll smoothing and staggered word motion.
- **Curtain Page Transitions**: Customizable split-curtain transitions on first entry, section navigation, and project selection, with reduced-motion support.
- **Real Backend Interactivity**:
  - **Persistent Project Appreciations**: Toggle hearts on project cards (`POST /api/projects/:id/like`) persisted across reloads and restarts.
  - **Private Contact Workflow**: Client + server validation for the contact form; stored submissions are not displayed publicly.
  - **Command Palette (`⌘K` / `Ctrl+K`)**: Quick navigation, case study launcher, and theme toggle.

## Tech Stack

| Layer | Technology |
| --- | --- |
| Frontend | React 19, Vite 7, Tailwind CSS 4, Framer Motion 12, Lucide Icons |
| Backend | Node.js (ESM, `>=20`), Express 5 |
| Persistence | MongoDB for contact submissions and users; file-backed JSON for visits and likes |

## Project Structure

```text
portfolio-app/
├── package.json               # Root scripts for dev, build, start, preview
├── vite.config.js             # Vite React + Tailwind v4 + /api proxy to Express
├── index.html                 # Typography & metadata
├── public/
│   ├── favicon.svg
│   └── images/
│       └── aditya-sood-mark.png
├── server/
│   ├── index.js               # Express monolith server (API + static dist + SPA fallback)
│   ├── routes/
│   │   └── api.js             # REST endpoints (/api/health, /api/portfolio, etc.)
│   └── data/
│       ├── portfolioData.js   # Central config: customize your name, projects, skills, bio
│       └── store.js           # Atomic JSON persistence for visits, likes, and fallback messages
└── src/
    ├── main.jsx
    ├── index.css              # Design tokens, themes, spotlight, utilities
    ├── App.jsx                # Root app orchestration
    ├── lib/api.js             # Fetch wrapper with session tracking
    └── components/
        ├── Navbar.jsx
        ├── Hero.jsx
        ├── About.jsx          # Architecture overview
        ├── PortfolioTransition.jsx # Intro and navigation curtain transition
        ├── Projects.jsx       # Search, category filters, sorting, tilt cards, likes
        ├── ProjectModal.jsx   # Case study modal
        ├── Skills.jsx         # Tabbed skills + animated bars + coursework
        ├── Timeline.jsx       # Filterable education, experience & awards
        ├── Contact.jsx        # Validated full-stack contact form
        ├── CommandPalette.jsx # Cmd+K quick navigator
        ├── Toast.jsx
        └── Footer.jsx         # Live backend uptime, visits & total likes
```

## Quick Start

### Prerequisites
- Node.js **v20+** (verified on `v26.15.1`)
- npm **v10+**

### 1. Install Dependencies
```bash
npm install
```

### 2. Run in Development Mode (Hot Reload + API Proxy)
Starts **both** the Express API (`http://localhost:3001`) and the Vite dev server (`http://localhost:5173`) in one command:
```bash
npm run dev
```
Open **http://localhost:5173** in your browser.

### 3. Build & Run as a Production Monolith
Compiles the React frontend into `dist/` and serves everything from **one Node.js process**:
```bash
npm run build
npm start
```
Open **http://localhost:3001** in your browser.

*(Or run `npm run preview` to build and start in a single step.)*

### Portfolio Transition

`src/components/PortfolioTransition.jsx` keeps the supplied monogram intro visible until the visitor scrolls, swipes, presses an enter/down key, or chooses “Scroll to explore.” It then reveals the portfolio with split curtains. The hero wordmark uses a spring-smoothed scroll to move toward the top-left brand while the navbar mark fades in. Section navigation and project selection use shorter transitions. The standalone component can also be configured with a backdrop, reveal color, logo, accent markers, and duration through props.

## API Endpoints

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/health` | Node version, environment, server uptime, and live stats |
| `GET` | `/api/portfolio` | Complete hydrated payload (profile, projects, skills, timeline, stats) |
| `GET` | `/api/profile` | Profile details and highlights |
| `GET` | `/api/projects?category=&q=` | Filterable and searchable project catalog |
| `POST` | `/api/projects/:id/like` | Toggle & persist appreciation for a project |
| `GET` | `/api/stats` | Visits, total likes, message count, and project count |
| `POST` | `/api/visit` | Increment persisted visit counter |
| `GET` | `/api/messages` | Admin-only list of contact form submissions |
| `POST` | `/api/contact` | Validate and store a new contact submission |

## Personalizing for Your Submission

Open **[`server/data/portfolioData.js`](server/data/portfolioData.js)** and update:
1. `profile` — Your real name, initials, degree/university, location, email, GitHub, and LinkedIn URLs.
2. `projects` — Your real projects, metrics, tech stacks, challenge/solution write-ups, and repository/demo links.
3. `skills` & `coursework` — Your skills, confidence levels, and university modules.
4. `timeline` — Your education, internships, hackathons, and awards.

Also update the page `<title>` in `index.html` and the initials/brand subtitle in `src/components/Navbar.jsx` if desired. Because all portfolio content comes from the Express backend, editing `portfolioData.js` immediately updates the live UI.

## University Submission Checklist

- [x] Single-command installation (`npm install`)
- [x] Single-command production run (`npm run build && npm start`)
- [x] Responsive across mobile, tablet, and desktop breakpoints
- [x] Animated transitions honoring `prefers-reduced-motion`
- [x] Genuine client-server integration with validated REST API & persistence
- [x] Clean documentation (`README.md`) and `.gitignore` (excludes `node_modules`, `dist`, runtime state)
