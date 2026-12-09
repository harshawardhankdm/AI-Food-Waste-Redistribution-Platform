import { Link } from 'react-router-dom'
import { useAuth } from '../context/useAuth'

export default function NgoFeedPage() {
  const { profile } = useAuth()

  return (
    <main className="main-content">
      <div className="page-container">
        <div className="portal-header">
          <div>
            <h1 className="section-title">Live NGO Surplus Feed</h1>
            <p className="lead-copy">
              Signed in as <strong>{profile?.org_name}</strong>
              {profile?.city ? ` (${profile.city})` : ''}.
            </p>
          </div>
          <Link to="/ngo/claims" className="btn btn-outline">
            View My Claims
          </Link>
        </div>

        <section className="portal-shell-panel">
          <h2 className="subsection-title">
            Milestone 1 Shell: Real-Time NGO Redistribution Feed
          </h2>
          <p className="lead-copy">
            Role-protected NGO access is active. Milestone 3 will implement the
            full Step 3 live feed in this view:
          </p>
          <ul className="shell-checklist">
            <li>
              Live listings query filtered client-side for unexpired{' '}
              <code>expires_at</code> timestamps
            </li>
            <li>
              Supabase Realtime subscription paired with a 60-second fallback
              re-fetch
            </li>
            <li>
              Signed photo URLs from <code>food-photos</code>, live pickup
              countdowns, and category/food-group filters
            </li>
            <li>
              Atomic single-NGO claiming via <code>claim_listing</code> and
              post-claim donor contact exchange via{' '}
              <code>get_claim_contact</code>
            </li>
          </ul>
        </section>
      </div>
    </main>
  )
}
