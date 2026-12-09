import { Link } from 'react-router-dom'
import step1RiceImg from '../assets/step1-rice.jpg'
import { useAuth } from '../context/useAuth'

const SAMPLE_FEED_ROWS = [
  {
    id: 'sample-rice',
    title: 'Rice (5 kg)',
    location: 'FC Road, Pune',
    hoursLeft: '2.8 hrs left',
    initial: 'R',
  },
  {
    id: 'sample-dal',
    title: 'Dal (8.5 kg)',
    location: 'Koregaon Park, Pune',
    hoursLeft: '4.2 hrs left',
    initial: 'D',
  },
  {
    id: 'sample-chapati',
    title: 'Chapati (12 kg)',
    location: 'Baner Road, Pune',
    hoursLeft: '6.1 hrs left',
    initial: 'C',
  },
]

const PROTOCOL_ITEMS = [
  {
    label: 'Automated Safety Estimates',
    description:
      'Every cooked or raw surplus batch receives a conservative shelf-life prediction based on preparation time, temperature, humidity, storage, and packaging. When uncertain, the estimate leans toward a shorter window to protect recipients.',
  },
  {
    label: 'Built for Event Surplus',
    description:
      'Designed specifically for weddings, shaadi receptions, birthday celebrations, sangeet venues, banquets, and community feasts, routing untouched surplus directly to local NGOs.',
  },
  {
    label: 'Atomic Single-NGO Claims',
    description:
      'A database-level constraint ensures only one NGO can accept an available listing, eliminating duplicate claims and wasted dispatch trips.',
  },
  {
    label: 'Private Contact Exchange',
    description:
      'Donor organization names and phone numbers remain private under row-level security and are revealed only after an NGO confirms a claim.',
  },
]

export default function LandingPage() {
  const { user, profile } = useAuth()

  const primaryAction =
    profile?.role === 'ngo'
      ? { to: '/ngo', label: 'Browse NGO Feed' }
      : { to: '/donor', label: 'List Event Surplus' }

  const secondaryAction =
    profile?.role === 'ngo'
      ? { to: '/ngo/claims', label: 'View My Claims' }
      : profile?.role === 'donor'
        ? { to: '/donor/my-listings', label: 'View My Listings' }
        : { to: '/ngo', label: 'Browse NGO Feed' }

  return (
    <main className="main-content">
      <div className="page-container">
        <section className="hero-section">
          <h1 className="hero-title">
            No food wasted.
            <br />
            No hunger unanswered.
          </h1>
          <p className="lead-copy">
            A surplus food redistribution platform for weddings, birthday
            celebrations, banquets, and community events. Verify safe shelf life
            in seconds and route extra meals directly to verified NGOs nearby.
          </p>
          <div className="hero-actions">
            <Link to={primaryAction.to} className="btn btn-primary">
              {primaryAction.label}
            </Link>
            <Link to={secondaryAction.to} className="btn btn-outline">
              {secondaryAction.label}
            </Link>
            {!user && (
              <Link to="/signup" className="btn btn-outline">
                Create Account
              </Link>
            )}
          </div>
        </section>

        <hr className="hairline-divider" />

        <section aria-label="Redistribution workflow" className="workflow-rail">
          <div className="workflow-step">
            <span className="step-badge" aria-hidden="true">
              1
            </span>
            <div className="step-body">
              <h2 className="section-title">Add Surplus</h2>
              <p className="step-subtitle">
                A gentle, conversational event surplus questionnaire.
              </p>

              <div className="step-split">
                <div>
                  <div className="editorial-prompt-box">
                    I am donating Cooked Rice (5 kg) from a wedding reception,
                    prepared 2 hours ago, stored covered at room temperature at
                    FC Road, Pune.
                  </div>
                  <div className="step-cta-row">
                    <Link to="/donor" className="btn btn-outline">
                      Calculate Shelf Life
                    </Link>
                  </div>
                </div>

                <div className="editorial-photo-frame">
                  <img
                    src={step1RiceImg}
                    alt="Steamed basmati rice served in a ceramic bowl on warm linen"
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="workflow-step">
            <span className="step-badge" aria-hidden="true">
              2
            </span>
            <div className="step-body">
              <h2 className="section-title">AI Shelf Life Verification</h2>
              <p className="step-subtitle">
                Quiet, safety-first status. Conservative estimate for safe
                pickup.
              </p>

              <div className="verification-panel">
                <p className="verification-hours">
                  <span className="mono-num">2.8</span> Hours Safe Shelf Life
                </p>
                <div className="verification-meta">
                  <span>
                    Freshness score: <span className="mono-num">74%</span>
                  </span>
                  <span aria-label="4 out of 5 stars">★★★★☆</span>
                  <span>Estimate only, not a guarantee.</span>
                </div>
              </div>
            </div>
          </div>

          <div className="workflow-step">
            <span className="step-badge" aria-hidden="true">
              3
            </span>
            <div className="step-body">
              <h2 className="section-title">Live NGO Feed</h2>
              <p className="step-subtitle">
                Airy, open list showing pickup address, remaining time, and
                single-click claim.
              </p>

              <div className="feed-list">
                {SAMPLE_FEED_ROWS.map((row) => (
                  <div key={row.id} className="feed-row">
                    <div className="feed-row-main">
                      <div className="feed-thumb" aria-hidden="true">
                        {row.id === 'sample-rice' ? (
                          <img src={step1RiceImg} alt="" />
                        ) : (
                          row.initial
                        )}
                      </div>
                      <span className="feed-food-title">{row.title}</span>
                    </div>
                    <span className="feed-location">{row.location}</span>
                    <span className="feed-countdown mono-num">
                      {row.hoursLeft}
                    </span>
                    <Link to="/ngo" className="btn btn-outline btn-compact">
                      Claim Food
                    </Link>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        <hr className="hairline-divider" />

        <section id="how-it-works" className="protocol-section">
          <h2 className="section-title">
            How Annapurna AI protects food safety and privacy
          </h2>
          <p className="lead-copy">
            Built for event organizers and verified local NGOs to coordinate
            pickup before surplus food spoils.
          </p>

          <div className="protocol-list">
            {PROTOCOL_ITEMS.map((item) => (
              <div key={item.label} className="protocol-row">
                <div className="protocol-label">{item.label}</div>
                <p className="protocol-desc">{item.description}</p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </main>
  )
}
