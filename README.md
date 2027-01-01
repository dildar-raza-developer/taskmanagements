# Tasky — Separate Frontend & Backend Structure

This repository is cleanly separated into **`frontend/`** (Vercel-ready React + Vite) and **`backend/`** (standalone Node.js + Express API).

```text
.
├── frontend/                  # Deploy on Vercel
│   ├── public/images/         # Team portraits served statically at /images/*
│   ├── src/                   # React components, views, API client, types
│   ├── index.html
│   ├── package.json           # Frontend-only dependencies
│   ├── tsconfig.json
│   ├── vite.config.ts
│   ├── vercel.json            # SPA rewrite + Vite config for Root Directory = frontend
│   └── .env.example           # VITE_API_URL
│
├── backend/                   # Deploy on Render / Railway / Fly.io / VPS
│   ├── src/
│   │   ├── app.ts             # Express app + strict FRONTEND_ORIGIN CORS
│   │   ├── server.ts          # Standalone HTTP server entry point
│   │   ├── store.ts           # Persistent JSON store + reports computation
│   │   └── types.ts           # Backend domain types (no cross-folder imports)
│   ├── package.json           # Backend-only dependencies
│   ├── tsconfig.json
│   └── .env.example           # PORT, FRONTEND_ORIGIN, DATA_DIR
│
├── vercel.json                # Root Vercel fallback (builds frontend/dist automatically)
├── server.ts                  # Preview runner combining backend API + frontend on port 3000
├── vite.config.ts             # Root build config targeting frontend/
├── tsconfig.json              # Workspace type-check config
└── package.json               # Root scripts (dev, build, lint, dev:frontend, dev:backend)
```

---

## Deploy Frontend on Vercel

**Option A (Recommended):**
1. Import the GitHub repo in Vercel.
2. Set **Root Directory** to `frontend`.
3. Add environment variable:
   - `VITE_API_URL=https://your-backend-url` *(no trailing slash)*
4. Deploy.

**Option B (Deploy from repo root):**
- Root `vercel.json` is also configured to install and build `frontend/` into `frontend/dist` automatically. Just set `VITE_API_URL` in Vercel Project Settings.

---

## Deploy Backend (Render / Railway / Fly.io / VPS)

1. Set **Root Directory** to `backend`.
2. **Build Command**: `npm install && npm run build`
3. **Start Command**: `npm start`
4. Set environment variables:
   - `PORT=4000` *(usually injected automatically)*
   - `FRONTEND_ORIGIN=https://your-app.vercel.app` *(comma-separated allowed origins, no trailing slash)*
   - `DATA_DIR=./data` *(mount a persistent volume if desired)*
5. Health check endpoint: `GET /api/health`

---

## Run Locally (Separate Frontend & Backend)

**Terminal 1 — Backend (`http://localhost:4000`):**
```bash
cd backend
npm install
cp .env.example .env
npm run dev
```

**Terminal 2 — Frontend (`http://localhost:5173`):**
```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```

The frontend dev server automatically proxies `/api` to `http://localhost:4000`.
