import { useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/useAuth'

export default function LoginPage() {
  const { user, profile, loading, signIn } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')

  if (!loading && user) {
    if (!profile) {
      return <Navigate to="/profile?setup=1" replace />
    }
    return <Navigate to={profile.role === 'ngo' ? '/ngo' : '/donor'} replace />
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setErrorMsg('')

    if (!email.trim() || !password) {
      setErrorMsg('Please enter your email and password.')
      return
    }

    setSubmitting(true)
    try {
      const { profile: loadedProfile } = await signIn({ email, password })

      if (!loadedProfile) {
        navigate('/profile?setup=1', { replace: true })
        return
      }

      const defaultDest = loadedProfile.role === 'ngo' ? '/ngo' : '/donor'
      const requestedFrom = location.state?.from

      const canHonorFrom =
        requestedFrom &&
        (requestedFrom === '/profile' ||
          (loadedProfile.role === 'ngo' && requestedFrom.startsWith('/ngo')) ||
          (loadedProfile.role === 'donor' &&
            requestedFrom.startsWith('/donor')))

      navigate(canHonorFrom ? requestedFrom : defaultDest, { replace: true })
    } catch (err) {
      setErrorMsg(
        err.message || 'Invalid login credentials. Please check and retry.'
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className="main-content">
      <div className="page-container">
        <div className="form-shell">
          <div className="form-header">
            <h1 className="section-title">Sign in to Annapurna AI</h1>
            <p className="lead-copy">
              Access your event donor portal or live NGO surplus feed.
            </p>
          </div>

          <form className="form-panel" onSubmit={handleSubmit} noValidate>
            <div className="form-grid">
              <div className="field-group">
                <label htmlFor="login-email" className="field-label">
                  Email Address
                </label>
                <input
                  id="login-email"
                  type="email"
                  className="field-input"
                  placeholder="coordinator@example.com"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>

              <div className="field-group">
                <label htmlFor="login-password" className="field-label">
                  Password
                </label>
                <input
                  id="login-password"
                  type="password"
                  className="field-input"
                  placeholder="Enter your password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </div>

              {errorMsg && <div className="banner banner-error">{errorMsg}</div>}
            </div>

            <div className="form-actions">
              <button
                type="submit"
                className="btn btn-primary"
                disabled={submitting}
              >
                {submitting ? 'Signing In...' : 'Sign In'}
              </button>
            </div>

            <div className="form-footer-note">
              Need an account?{' '}
              <Link to="/signup">Register as an Event Host or NGO</Link>
            </div>
          </form>
        </div>
      </div>
    </main>
  )
}
