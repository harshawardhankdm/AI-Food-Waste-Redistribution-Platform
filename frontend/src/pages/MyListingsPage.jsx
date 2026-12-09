import { Link } from 'react-router-dom'
import { useAuth } from '../context/useAuth'

export default function MyListingsPage() {
  const { profile } = useAuth()

  return (
    <main className="main-content">
      <div className="page-container">
        <div className="portal-header">
          <div>
            <h1 className="section-title">My Event Listings</h1>
            <p className="lead-copy">
              Surplus batches published by <strong>{profile?.org_name}</strong>.
            </p>
          </div>
          <Link to="/donor" className="btn btn-primary">
            Add Surplus Listing
          </Link>
        </div>

        <section className="portal-shell-panel">
          <h2 className="subsection-title">
            Milestone 1 Shell: Donor Listings &amp; NGO Contact Exchange
          </h2>
          <p className="lead-copy">
            Milestone 2 will populate this page with live listing statuses
            (pending, available, claimed, expired), signed photo previews, and
            post-claim NGO contact details fetched via{' '}
            <code>get_claim_contact</code>.
          </p>
        </section>
      </div>
    </main>
  )
}
