import { Link } from 'react-router-dom'
import { useAuth } from '../context/useAuth'

export default function DonorPortalPage() {
  const { profile } = useAuth()

  return (
    <main className="main-content">
      <div className="page-container">
        <div className="portal-header">
          <div>
            <h1 className="section-title">Event Donor Portal</h1>
            <p className="lead-copy">
              Signed in as <strong>{profile?.org_name}</strong>
              {profile?.city ? ` (${profile.city})` : ''}.
            </p>
          </div>
          <Link to="/donor/my-listings" className="btn btn-outline">
            View My Listings
          </Link>
        </div>

        <section className="portal-shell-panel">
          <h2 className="subsection-title">
            Milestone 1 Shell: Event Surplus &amp; Shelf-Life Verification
          </h2>
          <p className="lead-copy">
            Role-protected donor access is active. Milestone 2 will implement
            the full Step 1 questionnaire and Step 2 verification workflow in
            this view:
          </p>
          <ul className="shell-checklist">
            <li>
              Silent Render warm-up check via <code>GET /health</code> on mount
            </li>
            <li>
              Event occasion presets, exact 18 food items, and strict
              preparation time, temperature, humidity, and weight validation
            </li>
            <li>
              Optional private photo upload to the <code>food-photos</code>{' '}
              bucket under <code>&lt;donor_id&gt;/&lt;unique-name&gt;.jpg</code>
            </li>
            <li>
              Supabase listing insert followed by{' '}
              <code>POST /listings/&#123;id&#125;/predict</code> and live
              shelf-life result display
            </li>
          </ul>
        </section>
      </div>
    </main>
  )
}
