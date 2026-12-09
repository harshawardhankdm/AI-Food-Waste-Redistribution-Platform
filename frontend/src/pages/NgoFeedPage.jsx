import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import SignedFoodPhoto from '../components/SignedFoodPhoto'
import { useAuth } from '../context/useAuth'
import { cacheClaimedListing } from '../lib/claimedListingCache'
import { FOOD_GROUPS } from '../lib/foodCatalog'
import { supabase } from '../lib/supabaseClient'
import { formatTimestamp, getTimeRemainingInfo } from '../lib/timeFormat'

const CATEGORY_OPTIONS = ['All', 'Cooked', 'Raw']
const SORT_OPTIONS = [
  { value: 'expiring_soonest', label: 'Expiring Soonest' },
  { value: 'highest_freshness', label: 'Highest Freshness' },
  { value: 'largest_quantity', label: 'Largest Quantity' },
]

function renderStars(starRating) {
  const count = Math.min(5, Math.max(0, Number(starRating || 0)))
  return '★'.repeat(count) + '☆'.repeat(5 - count)
}

function getFreshnessTier(scorePct, hours) {
  if (Number(hours) <= 0 || Number(scorePct) < 15) return 'unsafe'
  if (Number(scorePct) < 60) return 'soon'
  return 'fresh'
}

async function queryAvailableListings() {
  if (!supabase) return []
  const { data, error } = await supabase
    .from('listings')
    .select('*')
    .order('expires_at', { ascending: true })

  if (error) {
    throw error
  }
  return data || []
}

export default function NgoFeedPage() {
  const { profile } = useAuth()

  const [listings, setListings] = useState([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [loadError, setLoadError] = useState('')
  const [lastSyncedAt, setLastSyncedAt] = useState('')

  const [categoryFilter, setCategoryFilter] = useState('All')
  const [groupFilter, setGroupFilter] = useState('All')
  const [sortBy, setSortBy] = useState('expiring_soonest')

  const [nowMs, setNowMs] = useState(() => Date.now())
  const [claimingId, setClaimingId] = useState('')
  const [claimBanner, setClaimBanner] = useState(null)
  const [confirmedClaim, setConfirmedClaim] = useState(null)

  const fetchFeed = useCallback(async ({ showRefresh = false } = {}) => {
    if (!supabase) return

    if (showRefresh) {
      setRefreshing(true)
    }

    try {
      const rows = await queryAvailableListings()
      setListings(rows)
      setLoadError('')
      setLastSyncedAt(new Date().toISOString())
    } catch (err) {
      setLoadError(err.message || 'Could not load available surplus listings.')
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [])

  useEffect(() => {
    if (!supabase) return undefined

    let active = true

    queryAvailableListings()
      .then((rows) => {
        if (!active) return
        setListings(rows)
        setLoadError('')
        setLastSyncedAt(new Date().toISOString())
      })
      .catch((err) => {
        if (!active) return
        setLoadError(err.message || 'Could not load available surplus listings.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    const channel = supabase
      .channel('ngo-live-listings')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'listings' },
        () => {
          queryAvailableListings()
            .then((rows) => {
              if (!active) return
              setListings(rows)
              setLoadError('')
              setLastSyncedAt(new Date().toISOString())
            })
            .catch(() => {})
        }
      )
      .subscribe()

    const fallbackPoll = setInterval(() => {
      queryAvailableListings()
        .then((rows) => {
          if (!active) return
          setListings(rows)
          setLoadError('')
          setLastSyncedAt(new Date().toISOString())
        })
        .catch(() => {})
    }, 60000)

    return () => {
      active = false
      supabase.removeChannel(channel)
      clearInterval(fallbackPoll)
    }
  }, [])

  useEffect(() => {
    const countdownTimer = setInterval(() => {
      setNowMs(Date.now())
    }, 15000)
    return () => clearInterval(countdownTimer)
  }, [])

  const visibleListings = useMemo(() => {
    const unexpired = listings.filter((row) => {
      if (row.status !== 'available') return false
      if (!row.expires_at) return false
      const expMs = new Date(row.expires_at).getTime()
      if (Number.isNaN(expMs) || expMs <= nowMs) return false
      if (categoryFilter !== 'All' && row.category !== categoryFilter) {
        return false
      }
      if (groupFilter !== 'All' && row.food_group !== groupFilter) {
        return false
      }
      return true
    })

    const sorted = [...unexpired]
    sorted.sort((a, b) => {
      if (sortBy === 'highest_freshness') {
        return (
          Number(b.freshness_score_pct ?? 0) -
          Number(a.freshness_score_pct ?? 0)
        )
      }
      if (sortBy === 'largest_quantity') {
        return Number(b.quantity_kg ?? 0) - Number(a.quantity_kg ?? 0)
      }
      return (
        new Date(a.expires_at).getTime() - new Date(b.expires_at).getTime()
      )
    })

    return sorted
  }, [listings, nowMs, categoryFilter, groupFilter, sortBy])

  async function handleClaim(listing) {
    if (!supabase || claimingId) return

    setClaimingId(listing.id)
    setClaimBanner(null)

    try {
      const { error: claimError } = await supabase.rpc('claim_listing', {
        p_listing_id: listing.id,
      })

      if (claimError) {
        const msg = claimError.message || ''
        if (msg.toLowerCase().includes('only ngos can claim')) {
          setClaimBanner({
            tone: 'error',
            text: 'Only NGO accounts can claim surplus food listings.',
          })
        } else if (msg.toLowerCase().includes('no longer available')) {
          setClaimBanner({
            tone: 'warning',
            text: 'This listing is no longer available. Another NGO claimed it or its safe pickup window expired.',
          })
        } else {
          setClaimBanner({
            tone: 'error',
            text: msg || 'Could not claim this listing. Refreshing the feed.',
          })
        }
        await fetchFeed()
        return
      }

      cacheClaimedListing(listing)

      let contact = null
      try {
        const { data: contactRows, error: contactError } = await supabase.rpc(
          'get_claim_contact',
          { p_listing_id: listing.id }
        )
        if (!contactError && Array.isArray(contactRows) && contactRows[0]) {
          contact = contactRows[0]
        }
      } catch {
        contact = null
      }

      setConfirmedClaim({
        listing,
        contact,
        claimedAt: new Date().toISOString(),
      })

      await fetchFeed()
    } catch (err) {
      setClaimBanner({
        tone: 'error',
        text: err.message || 'Could not complete the claim request.',
      })
      await fetchFeed()
    } finally {
      setClaimingId('')
    }
  }

  return (
    <main className="main-content">
      <div className="page-container">
        <div className="portal-header">
          <div>
            <h1 className="section-title">Live NGO Surplus Feed</h1>
            <p className="lead-copy">
              Signed in as <strong>{profile?.org_name}</strong>
              {profile?.city ? ` (${profile.city})` : ''}. Claim available
              event batches for immediate pickup.
            </p>
          </div>
          <div className="portal-header-actions">
            <button
              type="button"
              className="btn btn-outline btn-compact"
              onClick={() => fetchFeed({ showRefresh: true })}
              disabled={refreshing || loading}
            >
              {refreshing ? 'Refreshing...' : 'Refresh Feed'}
            </button>
            <Link to="/ngo/claims" className="btn btn-outline">
              View My Claims
            </Link>
          </div>
        </div>

        {confirmedClaim && (
          <section
            aria-label="Claim confirmation"
            className="verification-panel claim-confirmation-panel"
          >
            <div className="claim-confirmation-header">
              <div>
                <h2 className="subsection-title">Pickup Claim Confirmed</h2>
                <p className="meta-text" style={{ margin: '4px 0 0' }}>
                  {confirmedClaim.listing.food_name} (
                  <span className="mono-num">
                    {confirmedClaim.listing.quantity_kg} kg
                  </span>
                  ) at {confirmedClaim.listing.pickup_address}
                </p>
              </div>
              <button
                type="button"
                className="btn btn-outline btn-compact"
                onClick={() => setConfirmedClaim(null)}
              >
                Dismiss
              </button>
            </div>

            <div className="contact-strip" style={{ marginTop: '16px' }}>
              <span className="contact-strip-heading">
                Event Donor Contact Details
              </span>
              {confirmedClaim.contact ? (
                <div className="contact-strip-details">
                  <span>
                    <strong>{confirmedClaim.contact.org_name}</strong>
                  </span>
                  {confirmedClaim.contact.phone && (
                    <a
                      href={`tel:${confirmedClaim.contact.phone}`}
                      className="mono-num contact-phone-link"
                    >
                      {confirmedClaim.contact.phone}
                    </a>
                  )}
                  {(confirmedClaim.contact.address ||
                    confirmedClaim.contact.city) && (
                    <span className="meta-text">
                      {[
                        confirmedClaim.contact.address,
                        confirmedClaim.contact.city,
                      ]
                        .filter(Boolean)
                        .join(', ')}
                    </span>
                  )}
                </div>
              ) : (
                <span className="meta-text">
                  Claim recorded. View My Claims to retrieve donor contact
                  details.
                </span>
              )}
            </div>

            <div className="form-actions" style={{ marginTop: '16px' }}>
              <Link to="/ngo/claims" className="btn btn-primary btn-compact">
                Open My Claims
              </Link>
            </div>
          </section>
        )}

        {claimBanner && (
          <div
            className={`banner banner-${claimBanner.tone}`}
            style={{ marginBottom: '24px' }}
          >
            {claimBanner.text}
          </div>
        )}

        {/* Filters & Sort Bar */}
        <section aria-label="Feed filters" className="feed-controls-bar">
          <div className="feed-tabs" role="group" aria-label="Category filter">
            {CATEGORY_OPTIONS.map((cat) => (
              <button
                key={cat}
                type="button"
                className={
                  categoryFilter === cat ? 'feed-tab active' : 'feed-tab'
                }
                onClick={() => setCategoryFilter(cat)}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="feed-selects">
            <label className="feed-select-group">
              <span className="meta-text">Group</span>
              <select
                className="field-select field-select-compact"
                aria-label="Filter by food group"
                value={groupFilter}
                onChange={(e) => setGroupFilter(e.target.value)}
              >
                <option value="All">All Groups</option>
                {FOOD_GROUPS.map((group) => (
                  <option key={group} value={group}>
                    {group}
                  </option>
                ))}
              </select>
            </label>

            <label className="feed-select-group">
              <span className="meta-text">Sort</span>
              <select
                className="field-select field-select-compact"
                aria-label="Sort listings"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
              >
                {SORT_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </section>

        <div className="feed-sync-meta">
          <span className="meta-text">
            Showing{' '}
            <strong className="mono-num">{visibleListings.length}</strong>{' '}
            available batch{visibleListings.length === 1 ? '' : 'es'}
          </span>
          {lastSyncedAt && (
            <span className="meta-text">
              Live updates active · Synced {formatTimestamp(lastSyncedAt)}
            </span>
          )}
        </div>

        {loading && (
          <div className="portal-shell-panel">
            <p className="meta-text" style={{ margin: 0 }}>
              Loading available surplus food...
            </p>
          </div>
        )}

        {!loading && loadError && (
          <div className="banner banner-error">{loadError}</div>
        )}

        {!loading && !loadError && visibleListings.length === 0 && (
          <section className="portal-shell-panel">
            <h2 className="subsection-title">No matching surplus batches</h2>
            <p className="lead-copy">
              {categoryFilter !== 'All' || groupFilter !== 'All'
                ? 'No available unexpired batches match your current filters. Clear filters or check back shortly.'
                : 'New event surplus listings appear here automatically in real time as event organizers verify batches.'}
            </p>
            {(categoryFilter !== 'All' || groupFilter !== 'All') && (
              <div className="form-actions">
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() => {
                    setCategoryFilter('All')
                    setGroupFilter('All')
                  }}
                >
                  Clear Filters
                </button>
              </div>
            )}
          </section>
        )}

        {!loading && !loadError && visibleListings.length > 0 && (
          <section aria-label="Available surplus listings" className="history-list">
            {visibleListings.map((item) => {
              const countdown = getTimeRemainingInfo(item.expires_at, nowMs)
              const score = Number(item.freshness_score_pct ?? 0)
              const hours = Number(item.remaining_shelf_life_hours ?? 0)
              const tier = getFreshnessTier(score, hours)
              const isClaiming = claimingId === item.id

              return (
                <article key={item.id} className="ngo-feed-row">
                  <div className="ngo-feed-row-top">
                    <div className="history-row-identity">
                      <div className="feed-thumb">
                        {item.photo_url ? (
                          <SignedFoodPhoto
                            photoPath={item.photo_url}
                            alt={`${item.food_name} batch`}
                            fallbackLabel={item.food_name.slice(0, 1)}
                          />
                        ) : (
                          <span aria-hidden="true">
                            {item.food_name.slice(0, 1)}
                          </span>
                        )}
                      </div>

                      <div className="ngo-feed-details">
                        <div className="history-title-line">
                          <h2 className="history-food-title">
                            {item.food_name}
                          </h2>
                          <span className="mono-num history-qty">
                            {item.quantity_kg} kg
                          </span>
                          <span className="meta-text">
                            {item.category} / {item.food_group}
                          </span>
                        </div>

                        <p className="ngo-pickup-address">
                          Pickup: {item.pickup_address}
                        </p>

                        <p className="meta-text" style={{ margin: '2px 0 0' }}>
                          {item.storage_condition} storage · {item.packaging}{' '}
                          packaging
                          {item.predicted_at
                            ? ` · Verified ${formatTimestamp(item.predicted_at)}`
                            : ''}
                        </p>
                      </div>
                    </div>

                    <div className="ngo-feed-action-col">
                      <div className="ngo-timer-group">
                        <span
                          className={
                            countdown.urgent
                              ? 'feed-countdown-urgent mono-num'
                              : 'feed-countdown mono-num'
                          }
                        >
                          {countdown.label}
                        </span>
                        <span className="meta-text mono-num">
                          {item.remaining_shelf_life_hours} hrs est.
                        </span>
                      </div>

                      <button
                        type="button"
                        className="btn btn-primary btn-compact"
                        disabled={Boolean(claimingId)}
                        onClick={() => handleClaim(item)}
                      >
                        {isClaiming ? 'Claiming...' : 'Claim Food'}
                      </button>
                    </div>
                  </div>

                  <div className="ngo-feed-metrics">
                    <div className="verification-meta">
                      <span
                        className="star-display"
                        aria-label={`${item.star_rating} out of 5 stars`}
                      >
                        {renderStars(item.star_rating)}
                      </span>
                      <span>
                        Freshness:{' '}
                        <strong className="mono-num">
                          {item.freshness_score_pct}%
                        </strong>
                      </span>
                      <span>Estimate only, not a guarantee.</span>
                    </div>

                    <div
                      className="freshness-track"
                      role="progressbar"
                      aria-valuenow={score}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-label={`Freshness score ${score}%`}
                    >
                      <div
                        className={`freshness-fill freshness-${tier}`}
                        style={{
                          width: `${Math.min(100, Math.max(0, score))}%`,
                        }}
                      />
                    </div>

                    {(item.ai_message || item.recommendation) && (
                      <p className="history-ai-message">
                        {item.ai_message || item.recommendation}
                      </p>
                    )}

                    {item.notes && (
                      <p className="history-notes">Notes: {item.notes}</p>
                    )}

                    {item.needs_manual_check && (
                      <div className="banner banner-warning">
                        Manual human inspection advised at pickup before
                        distribution.
                      </div>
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
