# Tasky — Separated Frontend & Backend

This repository is split into two independent apps so you can deploy the **frontend on Vercel** and the **backend on Render, Railway, Fly.io, or any Node.js host**.

```text
.
├── frontend/          # Standalone React + Vite + Tailwind app (deploy to Vercel)
│   ├── vercel.json
│   ├── package.json
│   ├── vite.config.ts
│   ├── .env.example
│   └── src/
├── backend/           # Standalone Node.js + Express + Zod API (deploy separately)
│   ├── package.json
│   ├── tsconfig.json
│   ├── .env.example
│   └── src/
│       ├── app.ts
│       ├── server.ts
│       ├── store.ts
│       └── types.ts
└── server.ts          # Root preview launcher (combines both on port 3000)
```

---

## 1. Deploy Backend (Render / Railway / Fly.io / VPS)

1. Set the service **Root Directory** to `backend`.
2. **Build Command**: `npm install && npm run build`
3. **Start Command**: `npm start`
4. Set environment variables:
   - `PORT=4000` (usually injected automatically by your host)
   - `FRONTEND_ORIGIN=https://your-app.vercel.app` (comma-separated allowed origins, no trailing slash)
   - `DATA_DIR=./data` (mount a persistent disk if your host uses ephemeral storage)
5. Verify health check: `GET https://your-backend-url/api/health`

---

## 2. Deploy Frontend on Vercel

1. Push this repo to GitHub and import it in **Vercel**.
2. Set **Root Directory** to `frontend`.
3. Vercel automatically detects `frontend/vercel.json` (Vite framework, build `npm run build`, output `dist`, SPA rewrites).
4. Add environment variable in Vercel Project Settings:
   - `VITE_API_URL=https://your-backend-url` (no trailing slash)
5. Deploy! After Vercel gives you the live domain, copy it into your backend's `FRONTEND_ORIGIN` variable so CORS allows your frontend requests.

---

## 3. Run Locally (Two Separate Terminals)

**Terminal 1 — Backend:**
```bash
cd backend
npm install
cp .env.example .env
npm run dev
```
Runs at `http://localhost:4000`.

**Terminal 2 — Frontend:**
```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```
Runs at `http://localhost:5173` (automatically proxies `/api` to `http://localhost:4000` in dev).
