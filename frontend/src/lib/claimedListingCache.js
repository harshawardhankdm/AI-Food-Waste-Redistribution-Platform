const STORAGE_KEY = 'annapurna_claimed_listings_v1'

function readMap() {
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY)
    if (!raw) return {}
    const parsed = JSON.parse(raw)
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch {
    return {}
  }
}

export function cacheClaimedListing(listing) {
  if (!listing?.id) return
  try {
    const current = readMap()
    current[listing.id] = {
      id: listing.id,
      food_name: listing.food_name,
      category: listing.category,
      food_group: listing.food_group,
      quantity_kg: listing.quantity_kg,
      pickup_address: listing.pickup_address,
      storage_condition: listing.storage_condition,
      packaging: listing.packaging,
      photo_url: listing.photo_url || null,
      remaining_shelf_life_hours: listing.remaining_shelf_life_hours,
      freshness_score_pct: listing.freshness_score_pct,
      star_rating: listing.star_rating,
      ai_message: listing.ai_message || null,
      recommendation: listing.recommendation || null,
      notes: listing.notes || null,
      expires_at: listing.expires_at || null,
      needs_manual_check: Boolean(listing.needs_manual_check),
    }
    window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(current))
  } catch {
    // Ignore storage quota or private-mode restrictions.
  }
}

export function getCachedClaimedListing(listingId) {
  if (!listingId) return null
  const current = readMap()
  return current[listingId] || null
}
