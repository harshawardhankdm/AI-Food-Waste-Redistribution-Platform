# AI Food Waste Redistribution Platform

Production monorepo for the AI Food Waste Redistribution Platform, connecting food donors (restaurants, hostels, and event organizers) with nearby NGOs using ML shelf-life prediction, Gemini safety verification, and Supabase-backed workflows.

## Repository Structure

```text
/
├── backend/                     # FastAPI + XGBoost + Gemini prediction service (Render)
│   ├── app.py
│   ├── requirements.txt
│   ├── Dockerfile
│   ├── shelf_life_model.json
│   ├── shelf_life_encoders.pkl
│   └── shelf_life_feature_cols.pkl
├── frontend/                    # React + Vite SPA (Vercel)
│   ├── index.html
│   ├── package.json
│   ├── vite.config.js
│   ├── vercel.json
│   ├── .env.example
│   └── src/
│       ├── main.jsx
│       ├── App.jsx
│       ├── index.css
│       └── lib/
│           └── supabaseClient.js
├── docs/                        # Design and API specifications
├── .gitignore
└── README.md
```

## Local Development

### 1. Backend (`backend/`)

Run from inside `backend/` so relative model and encoder paths resolve correctly:

```bash
cd backend
python -m venv .venv
# Windows PowerShell: .\.venv\Scripts\Activate.ps1
# macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
uvicorn app:app --reload
```

Optional environment variables in `backend/.env`:
- `GEMINI_API_KEY` — enables Gemini plausibility review on predictions
- `GEMINI_MODEL` — overrides the default Gemini model
- `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY` — required for `POST /listings/{listing_id}/predict`

Health check: `GET http://localhost:8000/health`

### 2. Frontend (`frontend/`)

```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

Required environment variables in `frontend/.env`:
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_PUBLISHABLE_KEY`
- `VITE_RENDER_API_URL`

## Deployment

### Backend on Render (Docker)
- **Root Directory:** `backend`
- **Environment:** Docker (`backend/Dockerfile`)
- **Port:** `7860` (configured in `backend/Dockerfile`)
- Set `GEMINI_API_KEY`, `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, and `SUPABASE_SECRET_KEY` in Render environment variables.

### Frontend on Vercel (Vite)
- **Root Directory:** `frontend`
- **Framework Preset:** Vite
- **Build Command:** `npm run build`
- **Output Directory:** `dist`
- SPA routing fallback is handled by `frontend/vercel.json`.
- Set `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, and `VITE_RENDER_API_URL` in Vercel project environment variables.
