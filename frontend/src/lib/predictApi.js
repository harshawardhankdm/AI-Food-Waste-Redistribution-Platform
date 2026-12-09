const API_BASE = (import.meta.env.VITE_RENDER_API_URL || '').replace(
  /\/+$/,
  ''
)

export async function wakePredictionService() {
  if (!API_BASE) return { ok: false }
  try {
    const res = await fetch(`${API_BASE}/health`, { method: 'GET' })
    return { ok: res.ok }
  } catch {
    return { ok: false }
  }
}

export async function predictListing(listingId, accessToken) {
  if (!API_BASE) {
    return {
      ok: false,
      status: 0,
      code: 'CONFIG_ERROR',
      retryable: false,
      message: 'VITE_RENDER_API_URL is not configured in frontend/.env.',
    }
  }

  if (!accessToken) {
    return {
      ok: false,
      status: 401,
      code: 'UNAUTHORIZED',
      retryable: false,
      message: 'Your session has expired. Please sign in again to verify this listing.',
    }
  }

  try {
    const res = await fetch(`${API_BASE}/listings/${listingId}/predict`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    })

    let data = null
    try {
      data = await res.json()
    } catch {
      data = null
    }

    const detail =
      typeof data?.detail === 'string'
        ? data.detail
        : typeof data?.message === 'string'
          ? data.message
          : ''

    if (res.ok) {
      return { ok: true, status: res.status, data }
    }

    if (res.status === 401) {
      return {
        ok: false,
        status: 401,
        code: 'UNAUTHORIZED',
        retryable: false,
        message:
          'Your login session expired or is invalid. Please sign in again.',
      }
    }

    if (res.status === 403) {
      return {
        ok: false,
        status: 403,
        code: 'FORBIDDEN',
        retryable: false,
        message: detail || 'You do not have permission to verify this listing.',
      }
    }

    if (res.status === 404) {
      return {
        ok: false,
        status: 404,
        code: 'NOT_FOUND',
        retryable: false,
        message: detail || 'This listing could not be found.',
      }
    }

    if (res.status === 409) {
      return {
        ok: false,
        status: 409,
        code: 'ALREADY_PROCESSED',
        retryable: false,
        message: detail || 'This listing was already processed.',
      }
    }

    if (res.status === 422) {
      return {
        ok: false,
        status: 422,
        code: 'VALIDATION_ERROR',
        retryable: false,
        message:
          detail ||
          'Preparation time must be within the last 72 hours (not in the future), and temperature, humidity, and quantity must be within allowed ranges.',
      }
    }

    if (res.status === 400) {
      return {
        ok: false,
        status: 400,
        code: 'UNSUPPORTED_FOOD',
        retryable: false,
        message:
          detail ||
          'Unsupported food item name. Please select one of the 18 supported food items.',
      }
    }

    return {
      ok: false,
      status: res.status,
      code: 'SERVER_ERROR',
      retryable: true,
      message:
        detail ||
        'The AI verification service encountered a temporary error. Your listing is saved as pending and can be safely retried.',
    }
  } catch {
    return {
      ok: false,
      status: 0,
      code: 'NETWORK_ERROR',
      retryable: true,
      message:
        'Could not reach the prediction service. The server may still be waking up from idle. Please retry verification in a moment.',
    }
  }
}
