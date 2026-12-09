import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import SignedFoodPhoto from '../components/SignedFoodPhoto'
import { useAuth } from '../context/useAuth'
import { predictListing, wakePredictionService } from '../lib/predictApi'
import { supabase } from '../lib/supabaseClient'
import { formatTimestamp, getTimeRemainingInfo } from '../lib/timeFormat'

function renderStars(starRating) {
  const count = Math.min(5, Math.max(0, Number(starRating || 0)))
  return '★'.repeat(count) + '☆'.repeat(5 - count)
}

export default function MyListingsPage() {
  const { user, profile } = useAuth()
  const [listings, setListings] = useState([])
  const [claimContacts, setClaimContacts] = useState({})
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [retryingId, setRetryingId] = useState('')
  const [retryErrors, setRetryErrors] = useState({})
  const [nowMs, setNowMs] = useState(() => Date.now())

  const fetchListingsAndContacts = useCallback(async () => {
    if (!supabase || !user) return

    const { data, error } = await supabase
      .from('listings')
      .select('*')
      .order('created_at', { ascending: false })

    if (error) {
      throw error
    }

    const rows = data || []
    setListings(rows)

    if (rows.some((r) => r.status === 'pending')) {
      wakePredictionService()
    }

    const claimedRows = rows.filter((r) => r.status === 'claimed')
    if (claimedRows.length === 0) {
      setClaimContacts({})
      return
    }

    const contactEntries = await Promise.all(
      claimedRows.map(async (row) => {
        try {
          const { data: contactRows, error: rpcError } = await supabase.rpc(
            'get_claim_contact',
            { p_listing_id: row.id }
          )
          if (rpcError || !Array.isArray(contactRows) || !contactRows[0]) {
            return [row.id, null]
          }
          return [row.id, contactRows[0]]
        } catch {
          return [row.id, null]
        }
      })
    )

    setClaimContacts(Object.fromEntries(contactEntries))
  }, [user])

  useEffect(() => {
    let active = true

    fetchListingsAndContacts()
      .catch((err) => {
        if (active) {
          setLoadError(err.message || 'Could not load your listings.')
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [fetchListingsAndContacts])

  useEffect(() => {
    const timer = setInterval(() => {
      setNowMs(Date.now())
    }, 15000)
    return () => clearInterval(timer)
  }, [])

  async function handleRetryPrediction(listing) {
    if (!supabase || retryingId) return

    setRetryingId(listing.id)
    setRetryErrors((prev) => ({ ...prev, [listing.id]: '' }))

    try {
      const {
        data: { session: activeSession },
      } = await supabase.auth.getSession()

      const res = await predictListing(listing.id, activeSession?.access_token)

      if (res.ok || res.code === 'ALREADY_PROCESSED') {
        await fetchListingsAndContacts()
        return
      }

      setRetryErrors((prev) => ({
        ...prev,
        [listing.id]:
          res.message || 'Could not verify this listing. Please try again.',
      }))
    } catch (err) {
      setRetryErrors((prev) => ({
        ...prev,
        [listing.id]: err.message || 'Could not verify this listing.',
      }))
    } finally {
      setRetryingId('')
    }
  }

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

        {loading && (
          <div className="portal-shell-panel">
            <p className="meta-text" style={{ margin: 0 }}>
              Loading your listings...
            </p>
          </div>
        )}

        {!loading && loadError && (
          <div className="banner banner-error">{loadError}</div>
        )}

        {!loading && !loadError && listings.length === 0 && (
          <section className="portal-shell-panel">
            <h2 className="subsection-title">No surplus listings yet</h2>
            <p className="lead-copy">
              When you have leftover cooked or raw food from an event, publish a
              batch to receive a shelf-life estimate and connect with local NGOs.
            </p>
            <div className="form-actions">
              <Link to="/donor" className="btn btn-primary">
                Add Surplus Listing
              </Link>
            </div>
          </section>
        )}

        {!loading && !loadError && listings.length > 0 && (
          <section aria-label="Donor listings history" className="history-list">
            {listings.map((item) => {
              const countdown =
                item.status === 'available'
                  ? getTimeRemainingInfo(item.expires_at, nowMs)
                  : null
              const effectiveStatus =
                item.status === 'available' && countdown?.expired
                  ? 'expired'
                  : item.status

              const hasPrediction =
                item.remaining_shelf_life_hours !== null &&
                item.remaining_shelf_life_hours !== undefined

              const ngoContact = claimContacts[item.id]
              const retryError = retryErrors[item.id]
              const isRetrying = retryingId === item.id

              return (
                <article key={item.id} className="history-row">
                  <div className="history-row-header">
                    <div className="history-row-identity">
                      {item.photo_url ? (
                        <div className="feed-thumb">
                          <SignedFoodPhoto
                            photoPath={item.photo_url}
                            alt={`${item.food_name} batch`}
                            fallbackLabel={item.food_name.slice(0, 1)}
                          />
                        </div>
                      ) : (
                        <div className="feed-thumb" aria-hidden="true">
                          {item.food_name.slice(0, 1)}
                        </div>
                      )}

                      <div>
                        <div className="history-title-line">
                          <h2 className="history-food-title">
                            {item.food_name}
                          </h2>
                          <span className="mono-num history-qty">
                            {item.quantity_kg} kg
                          </span>
                          <span
                            className={`status-pill status-${effectiveStatus}`}
                          >
                            {effectiveStatus}
                          </span>
                        </div>
                        <p className="meta-text" style={{ margin: '2px 0 0' }}>
                          {item.category} / {item.food_group} ·{' '}
                          {item.storage_condition} · {item.packaging} · Added{' '}
                          {formatTimestamp(item.created_at)}
                        </p>
                        <p className="meta-text" style={{ margin: '2px 0 0' }}>
                          Pickup: {item.pickup_address}
                        </p>
                      </div>
                    </div>

                    {item.status === 'available' && countdown?.label && (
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

                  {item.notes && (
                    <p className="history-notes">Notes: {item.notes}</p>
                  )}

                  {item.status === 'pending' && (
                    <div className="history-pending-box">
                      <p className="meta-text" style={{ margin: 0 }}>
                        Awaiting AI shelf-life verification. Pending listings
                        are not visible to NGOs.
                      </p>
                      <div>
                        <button
                          type="button"
                          className="btn btn-outline btn-compact"
                          disabled={isRetrying}
                          onClick={() => handleRetryPrediction(item)}
                        >
                          {isRetrying
                            ? 'Verifying (may take 30 to 60s)...'
                            : 'Retry AI Verification'}
                        </button>
                      </div>
                      {retryError && (
                        <div className="banner banner-error">{retryError}</div>
                      )}
                    </div>
                  )}

                  {hasPrediction && (
                    <div className="history-prediction-summary">
                      <div className="verification-meta">
                        <span>
                          <strong className="mono-num">
                            {item.remaining_shelf_life_hours} hrs
                          </strong>{' '}
                          remaining
                        </span>
                        <span
                          className="star-display"
                          aria-label={`${item.star_rating} out of 5 stars`}
                        >
                          {renderStars(item.star_rating)}
                        </span>
                        <span>
                          Freshness:{' '}
                          <span className="mono-num">
                            {item.freshness_score_pct}%
                          </span>
                        </span>
                        <span>Estimate only, not a guarantee.</span>
                      </div>

                      {(item.ai_message || item.recommendation) && (
                        <p className="history-ai-message">
                          {item.ai_message || item.recommendation}
                        </p>
                      )}

                      {item.needs_manual_check && (
                        <div className="banner banner-warning">
                          Manual human check recommended before distribution.
                        </div>
                      )}
                    </div>
                  )}

                  {item.status === 'claimed' && (
                    <div className="contact-strip">
                      <span className="contact-strip-heading">
                        Claiming NGO Contact
                      </span>
                      {ngoContact ? (
                        <div className="contact-strip-details">
                          <span>
                            <strong>{ngoContact.org_name}</strong>
                          </span>
                          {ngoContact.phone && (
                            <a
                              href={`tel:${ngoContact.phone}`}
                              className="mono-num contact-phone-link"
                            >
                              {ngoContact.phone}
                            </a>
                          )}
                          {(ngoContact.address || ngoContact.city) && (
                            <span className="meta-text">
                              {[ngoContact.address, ngoContact.city]
                                .filter(Boolean)
                                .join(', ')}
                            </span>
                          )}
                        </div>
                      ) : (
                        <span className="meta-text">
                          Claimed by an NGO partner. Contact details unavailable.
                        </span>
                      )}
                    </div>
                  )}
                </article>
              )
            })}
          </section>
        )}
      </div>
    </main>
  )
}
