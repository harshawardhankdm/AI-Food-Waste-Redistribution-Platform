import { useState } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '../context/useAuth'

export default function SignupPage() {
  const { user, profile, loading, signUp } = useAuth()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()

  const initialRole = searchParams.get('role') === 'ngo' ? 'ngo' : 'donor'

  const [role, setRole] = useState(initialRole)
  const [orgName, setOrgName] = useState('')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [address, setAddress] = useState('')
  const [city, setCity] = useState('')

  const [submitting, setSubmitting] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const [confirmationEmail, setConfirmationEmail] = useState('')
  const [needsProfileRedirect, setNeedsProfileRedirect] = useState(false)

  if (!loading && user && profile) {
    return <Navigate to={profile.role === 'ngo' ? '/ngo' : '/donor'} replace />
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setErrorMsg('')

    if (!orgName.trim() || !phone.trim() || !email.trim() || !password) {
      setErrorMsg('Please fill in all required fields.')
      return
    }
    if (password.length < 6) {
      setErrorMsg('Password must be at least 6 characters.')
      return
    }

    setSubmitting(true)
    try {
      const result = await signUp({
        email,
        password,
        role,
        orgName,
        phone,
        address,
        city,
      })

      if (result.needsEmailConfirmation) {
        setConfirmationEmail(result.email)
        return
      }

      if (result.needsProfileCompletion) {
        setErrorMsg(
          result.profileError ||
            'Account created, but profile setup could not finish. Please complete your profile.'
        )
        setNeedsProfileRedirect(true)
        return
      }

      navigate(role === 'ngo' ? '/ngo' : '/donor', { replace: true })
    } catch (err) {
      setErrorMsg(err.message || 'Could not create account. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  if (confirmationEmail) {
    return (
      <main className="main-content">
        <div className="page-container">
          <div className="form-shell">
            <div className="form-panel">
              <h1 className="section-title">Confirm your email address</h1>
              <p className="lead-copy">
                We sent a confirmation link to{' '}
                <strong className="mono-num">{confirmationEmail}</strong>.
              </p>
              <div className="banner banner-info" style={{ marginTop: '16px' }}>
                Please open the link in your email to verify your account, then
                sign in to activate your{' '}
                {role === 'ngo' ? 'NGO Partner' : 'Event Host / Donor'} profile.
              </div>
              <div className="form-actions">
                <Link to="/login" className="btn btn-primary">
                  Go to Sign In
                </Link>
                <Link to="/" className="btn btn-outline">
                  Return Home
                </Link>
              </div>
            </div>
          </div>
        </div>
      </main>
    )
  }

  return (
    <main className="main-content">
      <div className="page-container">
        <div className="form-shell">
          <div className="form-header">
            <h1 className="section-title">Create your Annapurna AI account</h1>
            <p className="lead-copy">
              Register as an event host donating surplus meals or as a verified
              NGO partner accepting pickups.
            </p>
          </div>

          <form className="form-panel" onSubmit={handleSubmit} noValidate>
            <div className="form-grid">
              <div className="field-group">
                <span className="field-label">Account Role</span>
                <div
                  className="segmented-control"
                  role="group"
                  aria-label="Account role"
                >
                  <button
                    type="button"
                    className={
                      role === 'donor'
                        ? 'segmented-option active'
                        : 'segmented-option'
                    }
                    onClick={() => setRole('donor')}
                  >
                    Event Host / Donor
                  </button>
                  <button
                    type="button"
                    className={
                      role === 'ngo'
                        ? 'segmented-option active'
                        : 'segmented-option'
                    }
                    onClick={() => setRole('ngo')}
                  >
                    NGO Partner
                  </button>
                </div>
              </div>

              <div className="field-group">
                <label htmlFor="signup-org-name" className="field-label">
                  {role === 'ngo'
                    ? 'NGO Organization Name *'
                    : 'Event Host / Venue Name *'}
                </label>
                <input
                  id="signup-org-name"
                  type="text"
                  className="field-input"
                  placeholder={
                    role === 'ngo'
                      ? 'e.g. Seva Community Kitchen'
                      : 'e.g. Grand Celebration Banquets'
                  }
                  value={orgName}
                  onChange={(e) => setOrgName(e.target.value)}
                  required
                />
              </div>

              <div className="form-grid form-grid-two">
                <div className="field-group">
                  <label htmlFor="signup-phone" className="field-label">
                    Phone Number *
                  </label>
                  <input
                    id="signup-phone"
                    type="tel"
                    className="field-input"
                    placeholder="e.g. 9876543210"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    required
                  />
                  <span className="field-hint">
                    Shared only after a confirmed claim.
                  </span>
                </div>

                <div className="field-group">
                  <label htmlFor="signup-city" className="field-label">
                    City (Optional)
                  </label>
                  <input
                    id="signup-city"
                    type="text"
                    className="field-input"
                    placeholder="e.g. Pune"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                  />
                </div>
              </div>

              <div className="field-group">
                <label htmlFor="signup-address" className="field-label">
                  Default Venue / Organization Address (Optional)
                </label>
                <input
                  id="signup-address"
                  type="text"
                  className="field-input"
                  placeholder="Street, area, landmark"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                />
              </div>

              <div className="form-grid form-grid-two">
                <div className="field-group">
                  <label htmlFor="signup-email" className="field-label">
                    Email Address *
                  </label>
                  <input
                    id="signup-email"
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
                  <label htmlFor="signup-password" className="field-label">
                    Password *
                  </label>
                  <input
                    id="signup-password"
                    type="password"
                    className="field-input"
                    placeholder="Minimum 6 characters"
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                </div>
              </div>

              {errorMsg && <div className="banner banner-error">{errorMsg}</div>}

              {needsProfileRedirect && (
                <div>
                  <Link to="/profile?setup=1" className="btn btn-outline">
                    Complete Profile Setup
                  </Link>
                </div>
              )}
            </div>

            <div className="form-actions">
              <button
                type="submit"
                className="btn btn-primary"
                disabled={submitting}
              >
                {submitting ? 'Creating Account...' : 'Create Account'}
              </button>
            </div>

            <div className="form-footer-note">
              Already registered? <Link to="/login">Sign in to your account</Link>
            </div>
          </form>
        </div>
      </div>
    </main>
  )
}
