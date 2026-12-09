import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabaseClient'

export default function SignedFoodPhoto({
  photoPath,
  alt,
  className = '',
  fallbackSrc = '',
  fallbackLabel = 'No photo',
}) {
  const [signedState, setSignedState] = useState({ path: '', url: '' })

  useEffect(() => {
    if (!photoPath || !supabase) {
      return undefined
    }

    let active = true

    supabase.storage
      .from('food-photos')
      .createSignedUrl(photoPath, 3600)
      .then(({ data, error }) => {
        if (!active) return
        if (!error && data?.signedUrl) {
          setSignedState({ path: photoPath, url: data.signedUrl })
        } else {
          setSignedState({ path: photoPath, url: '' })
        }
      })
      .catch(() => {
        if (active) {
          setSignedState({ path: photoPath, url: '' })
        }
      })

    return () => {
      active = false
    }
  }, [photoPath])

  const resolvedUrl =
    photoPath && signedState.path === photoPath ? signedState.url : ''

  if (resolvedUrl) {
    return <img src={resolvedUrl} alt={alt} className={className} />
  }

  if (fallbackSrc) {
    return <img src={fallbackSrc} alt={alt} className={className} />
  }

  return <span aria-hidden="true">{fallbackLabel}</span>
}
