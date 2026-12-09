import { Link, Route, Routes } from 'react-router-dom'
import { supabase } from './lib/supabaseClient'

const apiBaseUrl =
  import.meta.env.VITE_RENDER_API_URL || 'http://localhost:8000'

function HomePage() {
  return (
    <main className="container">
      <header className="hero">
        <span className="badge">AI Food Waste Redistribution Platform</span>
        <h1>Connecting Surplus Food with Nearby NGOs</h1>
        <p className="subtitle">
          ML-powered shelf-life prediction, Gemini safety verification, and
          real-time donor-to-NGO coordination.
        </p>
      </header>

      <section className="status-grid" aria-label="Configuration status">
        <div className="card">
          <h2>Backend API</h2>
          <p className="muted">Configured endpoint:</p>
          <code>{apiBaseUrl}</code>
        </div>
        <div className="card">
          <h2>Supabase Client</h2>
          <p className="muted">
            {supabase
              ? 'Initialized from environment variables.'
              : 'Not configured yet. Copy frontend/.env.example to frontend/.env.'}
          </p>
        </div>
      </section>
    </main>
  )
}

function NotFoundPage() {
  return (
    <main className="container">
      <h1>Page not found</h1>
      <p className="subtitle">
        <Link to="/">Return home</Link>
      </p>
    </main>
  )
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  )
}
