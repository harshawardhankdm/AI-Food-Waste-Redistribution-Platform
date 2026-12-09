export function toLocalDateTimeInputValue(date) {
  const pad = (n) => String(n).padStart(2, '0')
  const year = date.getFullYear()
  const month = pad(date.getMonth() + 1)
  const day = pad(date.getDate())
  const hours = pad(date.getHours())
  const minutes = pad(date.getMinutes())
  return `${year}-${month}-${day}T${hours}:${minutes}`
}

export function formatTimestamp(isoString) {
  if (!isoString) return ''
  const date = new Date(isoString)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
}

export function getTimeRemainingInfo(expiresAt, nowMs = Date.now()) {
  if (!expiresAt) {
    return { expired: false, urgent: false, label: '' }
  }
  const targetMs = new Date(expiresAt).getTime()
  if (Number.isNaN(targetMs)) {
    return { expired: false, urgent: false, label: '' }
  }
  const diffMs = targetMs - nowMs
  if (diffMs <= 0) {
    return { expired: true, urgent: true, label: 'Expired' }
  }

  const totalMinutes = Math.floor(diffMs / 60000)
  const hours = Math.floor(totalMinutes / 60)
  const minutes = totalMinutes % 60
  const urgent = diffMs < 2 * 60 * 60 * 1000

  if (hours >= 24) {
    const days = Math.floor(hours / 24)
    const remHours = hours % 24
    return {
      expired: false,
      urgent: false,
      label: `${days}d ${remHours}h left`,
    }
  }

  if (hours > 0) {
    return {
      expired: false,
      urgent,
      label: `${hours}h ${minutes}m left`,
    }
  }

  return {
    expired: false,
    urgent: true,
    label: `${Math.max(1, minutes)}m left`,
  }
}
