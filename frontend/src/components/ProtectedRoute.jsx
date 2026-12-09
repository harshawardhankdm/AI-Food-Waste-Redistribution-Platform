import { Link, Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../context/useAuth'

export default function ProtectedRoute({
  children,
  allowedRole,
  requireProfile = true,
}) {
  const { user, profile, loading } = useAuth()
  const location = useLocation()

  if (loading) {
    return (
      <main className="main-content">
        <div className="page-container">
          <div className="portal-shell-panel">
            <p className="meta-text">Loading account session...</p>
          </div>
        </div>
      </main>
    )
  }

  if (!user) {
    return (
      <Navigate
        to="/login"
        replace
        state={{ from: `${location.pathname}${location.search}` }}
      />
    )
  }

  if (requireProfile && !profile) {
    return <Navigate to="/profile?setup=1" replace />
  }

  if (allowedRole && profile?.role !== allowedRole) {
    const targetPath = profile?.role === 'ngo' ? '/ngo' : '/donor'
    const targetLabel =
      profile?.role === 'ngo' ? 'Go to NGO Feed' : 'Go to Donor Portal'
    const requiredLabel =
      allowedRole === 'ngo' ? 'NGO Partner' : 'Event Host / Donor'

    return (
      <main className="main-content">
        <div className="page-container">
          <div className="portal-shell-panel">
            <h1 className="section-title">
              Restricted to {requiredLabel} accounts
            </h1>
            <p className="lead-copy">
              You are signed in as {profile?.org_name || user.email} ({profile?.role}).
              This section is reserved for {requiredLabel} accounts under row-level
              security.
            </p>
            <div className="form-actions">
              <Link to={targetPath} className="btn btn-primary">
                {targetLabel}
              </Link>
              <Link to="/" className="btn btn-outline">
                Return Home
              </Link>
            </div>
          </div>
        </div>
      </main>
    )
  }

  return children
}
