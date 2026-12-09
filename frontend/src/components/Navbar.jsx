import { useState } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/useAuth'

function BrandEmblem() {
  return (
    <svg
      width="26"
      height="26"
      viewBox="0 0 28 28"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      {/* Central wheat / grain stalk */}
      <path
        d="M14 4V19"
        stroke="#846648"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <path
        d="M14 7.5C11.8 7.5 10.6 6.2 10.6 4.5C12.4 4.5 14 5.7 14 7.5Z"
        fill="#846648"
      />
      <path
        d="M14 7.5C16.2 7.5 17.4 6.2 17.4 4.5C15.6 4.5 14 5.7 14 7.5Z"
        fill="#846648"
      />
      <path
        d="M14 11.5C11.4 11.5 10 10.1 10 8.2C12 8.2 14 9.5 14 11.5Z"
        fill="#846648"
      />
      <path
        d="M14 11.5C16.6 11.5 18 10.1 18 8.2C16 8.2 14 9.5 14 11.5Z"
        fill="#846648"
      />
      <path
        d="M14 15.5C11.6 15.5 10.3 14.2 10.3 12.4C12.2 12.4 14 13.7 14 15.5Z"
        fill="#846648"
      />
      <path
        d="M14 15.5C16.4 15.5 17.7 14.2 17.7 12.4C15.8 12.4 14 13.7 14 15.5Z"
        fill="#846648"
      />
      {/* Cupped hands cradling the grain */}
      <path
        d="M5.5 14.5C5.5 19.2 8.8 22.8 13.3 23.6"
        stroke="#846648"
        strokeWidth="1.9"
        strokeLinecap="round"
      />
      <path
        d="M22.5 14.5C22.5 19.2 19.2 22.8 14.7 23.6"
        stroke="#846648"
        strokeWidth="1.9"
        strokeLinecap="round"
      />
      <path
        d="M4.5 16.5C7 17.2 9.4 19 11 21.5"
        stroke="#846648"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <path
        d="M23.5 16.5C21 17.2 18.6 19 17 21.5"
        stroke="#846648"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  )
}

export default function Navbar() {
  const { user, profile, loading, signOut } = useAuth()
  const [mobileOpen, setMobileOpen] = useState(false)
  const [signingOut, setSigningOut] = useState(false)
  const navigate = useNavigate()

  async function handleSignOut() {
    setSigningOut(true)
    try {
      await signOut()
      setMobileOpen(false)
      navigate('/')
    } catch (err) {
      console.error('Sign out failed:', err)
    } finally {
      setSigningOut(false)
    }
  }

  function closeMobile() {
    setMobileOpen(false)
  }

  const navItems = (() => {
    if (!user) {
      return [
        { to: '/donor', label: 'Donate Food' },
        { to: '/ngo', label: 'NGO Feed' },
        { to: '/#how-it-works', label: 'How It Works', isAnchor: true },
      ]
    }
    if (!profile) {
      return [{ to: '/profile', label: 'Complete Profile' }]
    }
    if (profile.role === 'ngo') {
      return [
        { to: '/ngo', label: 'NGO Feed' },
        { to: '/ngo/claims', label: 'My Claims' },
        { to: '/profile', label: 'Profile' },
      ]
    }
    return [
      { to: '/donor', label: 'Donate Food' },
      { to: '/donor/my-listings', label: 'My Listings' },
      { to: '/profile', label: 'Profile' },
    ]
  })()

  const roleBadgeLabel = profile
    ? profile.role === 'ngo'
      ? 'NGO'
      : 'Donor'
    : 'Setup'
  const orgDisplay = profile?.org_name || user?.email || ''

  return (
    <header className="site-header">
      <div className="page-container">
        <div className="nav-inner">
          <Link to="/" className="brand-link" onClick={closeMobile}>
            <BrandEmblem />
            <span className="brand-wordmark">Annapurna AI</span>
          </Link>

          <div className="nav-desktop">
            <nav className="nav-links" aria-label="Primary navigation">
              {navItems.map((item) =>
                item.isAnchor ? (
                  <a key={item.to} href={item.to} className="nav-link">
                    {item.label}
                  </a>
                ) : (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.to === '/donor' || item.to === '/ngo'}
                    className={({ isActive }) =>
                      isActive ? 'nav-link active' : 'nav-link'
                    }
                  >
                    {item.label}
                  </NavLink>
                )
              )}
            </nav>

            <div className="nav-account">
              {loading ? (
                <span className="meta-text">Checking session...</span>
              ) : user ? (
                <>
                  <span className="account-pill" title={orgDisplay}>
                    <span className="account-role">{roleBadgeLabel}</span>
                    <span className="account-org">{orgDisplay}</span>
                  </span>
                  <button
                    type="button"
                    className="btn btn-outline btn-compact"
                    onClick={handleSignOut}
                    disabled={signingOut}
                  >
                    {signingOut ? 'Signing Out...' : 'Sign Out'}
                  </button>
                </>
              ) : (
                <Link to="/login" className="btn btn-outline btn-compact">
                  Sign In
                </Link>
              )}
            </div>
          </div>

          <button
            type="button"
            className="nav-mobile-toggle"
            aria-expanded={mobileOpen}
            aria-controls="mobile-navigation"
            onClick={() => setMobileOpen((prev) => !prev)}
          >
            {mobileOpen ? 'Close' : 'Menu'}
          </button>
        </div>

        {mobileOpen && (
          <div id="mobile-navigation" className="nav-mobile-drawer">
            <nav className="nav-mobile-list" aria-label="Mobile navigation">
              {navItems.map((item) =>
                item.isAnchor ? (
                  <a
                    key={item.to}
                    href={item.to}
                    className="nav-link"
                    onClick={closeMobile}
                  >
                    {item.label}
                  </a>
                ) : (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.to === '/donor' || item.to === '/ngo'}
                    className={({ isActive }) =>
                      isActive ? 'nav-link active' : 'nav-link'
                    }
                    onClick={closeMobile}
                  >
                    {item.label}
                  </NavLink>
                )
              )}
            </nav>

            <div className="nav-mobile-actions">
              {user ? (
                <>
                  <span className="account-pill">
                    <span className="account-role">{roleBadgeLabel}</span>
                    <span className="account-org">{orgDisplay}</span>
                  </span>
                  <button
                    type="button"
                    className="btn btn-outline btn-compact"
                    onClick={handleSignOut}
                    disabled={signingOut}
                  >
                    {signingOut ? 'Signing Out...' : 'Sign Out'}
                  </button>
                </>
              ) : (
                <>
                  <Link
                    to="/login"
                    className="btn btn-outline btn-compact"
                    onClick={closeMobile}
                  >
                    Sign In
                  </Link>
                  <Link
                    to="/signup"
                    className="btn btn-primary btn-compact"
                    onClick={closeMobile}
                  >
                    Create Account
                  </Link>
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </header>
  )
}
