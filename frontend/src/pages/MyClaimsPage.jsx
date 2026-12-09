import { Link } from 'react-router-dom'
import { useAuth } from '../context/useAuth'

export default function MyClaimsPage() {
  const { profile } = useAuth()

  return (
    <main className="main-content">
      <div className="page-container">
        <div className="portal-header">
          <div>
            <h1 className="section-title">My Claimed Pickups</h1>
            <p className="lead-copy">
              Surplus food batches claimed by{' '}
              <strong>{profile?.org_name}</strong>.
            </p>
          </div>
          <Link to="/ngo" className="btn btn-primary">
            Browse NGO Feed
          </Link>
        </div>

        <section className="portal-shell-panel">
          <h2 className="subsection-title">
            Milestone 1 Shell: Claimed Batches &amp; Donor Contact Details
          </h2>
          <p className="lead-copy">
            Milestone 3 will populate this view with claimed listings, live
            pickup windows, and donor organization names and phone numbers
            retrieved exclusively via <code>get_claim_contact</code>.
          </p>
        </section>
      </div>
    </main>
  )
}
