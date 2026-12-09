import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import SignedFoodPhoto from '../components/SignedFoodPhoto'
import { useAuth } from '../context/useAuth'
import { getCachedClaimedListing } from '../lib/claimedListingCache'
import { supabase } from '../lib/supabaseClient'
import { formatTimestamp, getTimeRemainingInfo } from '../lib/timeFormat'

function renderStars(starRating) {
  const count = Math.min(5, Math.max(0, Number(starRating || 0)))
  return '★'.repeat(count) + '☆'.repeat(5 - count)
}

async function queryClaimsAndContacts(userId) {
  if (!supabase || !userId) {
    return { rows: [], contactMap: {} }
  }

  const { data, error } = await supabase
    .from('claims')
    .select('id, listing_id, claimed_at, listings(*)')
    .order('claimed_at', { ascending: false })

  if (error) {
    throw error
  }

  const rows = data || []
  if (rows.length === 0) {
    return { rows: [], contactMap: {} }
  }

  const contactEntries = await Promise.all(
    rows.map(async (claim) => {
      try {
        const { data: contactRows, error: rpcError } = await supabase.rpc(
          'get_claim_contact',
          { p_listing_id: claim.listing_id }
        )
        if (rpcError || !Array.isArray(contactRows) || !contactRows[0]) {
          return [claim.listing_id, null]
        }
        return [claim.listing_id, contactRows[0]]
      } catch {
        return [claim.listing_id, null]
      }
    })
  )

  return { rows, contactMap: Object.fromEntries(contactEntries) }
}

export default function MyClaimsPage() {
  const { user, profile } = useAuth()
  const [claims, setClaims] = useState([])
  const [contacts, setContacts] = useState({})
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [nowMs, setNowMs] = useState(() => Date.now())

  useEffect(() => {
    let active = true

    queryClaimsAndContacts(user?.id)
      .then(({ rows, contactMap }) => {
        if (!active) return
        setClaims(rows)
        setContacts(contactMap)
      })
      .catch((err) => {
        if (active) {
          setLoadError(err.message || 'Could not load your claimed pickups.')
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [user])

  useEffect(() => {
    const timer = setInterval(() => {
      setNowMs(Date.now())
    }, 15000)
    return () => clearInterval(timer)
  }, [])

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

        {loading && (
          <div className="portal-shell-panel">
            <p className="meta-text" style={{ margin: 0 }}>
              Loading your claimed pickups...
            </p>
          </div>
        )}

        {!loading && loadError && (
          <div className="banner banner-error">{loadError}</div>
        )}

        {!loading && !loadError && claims.length === 0 && (
          <section className="portal-shell-panel">
            <h2 className="subsection-title">No claimed pickups yet</h2>
            <p className="lead-copy">
              Browse available event surplus listings on the live NGO feed to
              claim a batch and view the event host contact details.
            </p>
            <div className="form-actions">
              <Link to="/ngo" className="btn btn-primary">
                Browse NGO Feed
              </Link>
            </div>
          </section>
        )}

        {!loading && !loadError && claims.length > 0 && (
          <section aria-label="Claimed pickups list" className="history-list">
            {claims.map((claim) => {
              const listingInfo =
                claim.listings || getCachedClaimedListing(claim.listing_id)
              const donorContact = contacts[claim.listing_id]
              const countdown = listingInfo?.expires_at
                ? getTimeRemainingInfo(listingInfo.expires_at, nowMs)
                : null

              const hasPrediction =
                listingInfo &&
                listingInfo.remaining_shelf_life_hours !== null &&
                listingInfo.remaining_shelf_life_hours !== undefined

              return (
                <article key={claim.id} className="history-row">
                  <div className="history-row-header">
                    <div className="history-row-identity">
                      <div className="feed-thumb">
                        {listingInfo?.photo_url ? (
                          <SignedFoodPhoto
                            photoPath={listingInfo.photo_url}
                            alt={`${listingInfo.food_name || 'Surplus food'} batch`}
                            fallbackLabel={(
                              listingInfo.food_name || 'S'
                            ).slice(0, 1)}
                          />
                        ) : (
                          <span aria-hidden="true">
                            {(listingInfo?.food_name || 'S').slice(0, 1)}
                          </span>
                        )}
                      </div>

                      <div>
                        {listingInfo ? (
                          <>
                            <div className="history-title-line">
                              <h2 className="history-food-title">
                                {listingInfo.food_name}
                              </h2>
                              <span className="mono-num history-qty">
                                {listingInfo.quantity_kg} kg
                              </span>
                              <span className="status-pill status-claimed">
                                claimed
                              </span>
                            </div>
                            <p
                              className="meta-text"
                              style={{ margin: '2px 0 0' }}
                            >
                              {listingInfo.category} / {listingInfo.food_group}{' '}
                              · {listingInfo.storage_condition} ·{' '}
                              {listingInfo.packaging} · Claimed{' '}
                              {formatTimestamp(claim.claimed_at)}
                            </p>
                            <p
                              className="meta-text"
                              style={{ margin: '2px 0 0' }}
                            >
                              Pickup: {listingInfo.pickup_address}
                            </p>
                          </>
                        ) : (
                          <>
                            <div className="history-title-line">
                              <h2 className="history-food-title">
                                Claimed Surplus Batch
                              </h2>
                              <span className="mono-num meta-text">
                                #{claim.listing_id.slice(0, 8)}
                              </span>
                              <span className="status-pill status-claimed">
                                claimed
                              </span>
                            </div>
                            <p
                              className="meta-text"
                              style={{ margin: '2px 0 0' }}
                            >
                              Claimed {formatTimestamp(claim.claimed_at)}
                            </p>
                          </>
                        )}
                      </div>
                    </div>

                    {countdown?.label && (
                      <span
                        className={
                          countdown.urgent
                            ? 'feed-countdown-urgent mono-num'
                            : 'feed-countdown mono-num'
                        }
                      >
                        {countdown.label}
                      </span>
                    )}
                  </div>

                  {hasPrediction && (
                    <div className="history-prediction-summary">
                      <div className="verification-meta">
                        <span>
                          <strong className="mono-num">
                            {listingInfo.remaining_shelf_life_hours} hrs
                          </strong>{' '}
                          estimated window
                        </span>
                        <span
                          className="star-display"
                          aria-label={`${listingInfo.star_rating} out of 5 stars`}
                        >
                          {renderStars(listingInfo.star_rating)}
                        </span>
                        <span>
                          Freshness:{' '}
                          <span className="mono-num">
                            {listingInfo.freshness_score_pct}%
                          </span>
                        </span>
                        <span>Estimate only, not a guarantee.</span>
                      </div>

                      {(listingInfo.ai_message ||
                        listingInfo.recommendation) && (
                        <p className="history-ai-message">
                          {listingInfo.ai_message ||
                            listingInfo.recommendation}
                        </p>
                      )}

                      {listingInfo.needs_manual_check && (
                        <div className="banner banner-warning">
                          Manual human inspection advised at pickup.
                        </div>
                      )}
                    </div>
                  )}

                  <div className="contact-strip">
                    <span className="contact-strip-heading">
                      Event Donor Contact
                    </span>
                    {donorContact ? (
                      <div className="contact-strip-details">
                        <span>
                          <strong>{donorContact.org_name}</strong>
                        </span>
                        {donorContact.phone && (
                          <a
                            href={`tel:${donorContact.phone}`}
                            className="mono-num contact-phone-link"
                          >
                            {donorContact.phone}
                          </a>
                        )}
                        {(donorContact.address || donorContact.city) && (
                          <span className="meta-text">
                            {[donorContact.address, donorContact.city]
                              .filter(Boolean)
                              .join(', ')}
                          </span>
                        )}
                      </div>
                    ) : (
                      <span className="meta-text">
                        Donor contact details unavailable for this claim.
                      </span>
                    )}
                  </div>
                </article>
              )
            })}
          </section>
        )}
      </div>
    </main>
  )
}
