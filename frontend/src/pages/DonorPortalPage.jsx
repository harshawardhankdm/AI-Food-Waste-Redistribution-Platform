import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import step1RiceImg from '../assets/step1-rice.jpg'
import { useAuth } from '../context/useAuth'
import {
  getFoodGroupForItem,
  getFoodItemsByCategory,
  VALIDATION_BOUNDS,
} from '../lib/foodCatalog'
import { predictListing, wakePredictionService } from '../lib/predictApi'
import { supabase } from '../lib/supabaseClient'
import { toLocalDateTimeInputValue } from '../lib/timeFormat'

const OCCASION_CHIPS = [
  'Wedding / Shaadi',
  'Birthday',
  'Reception / Sangeet',
  'Community Feast',
]

const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp']
const MAX_PHOTO_BYTES = 5 * 1024 * 1024

function getDefaultPreparedAt() {
  return toLocalDateTimeInputValue(new Date(Date.now() - 2 * 3600 * 1000))
}

function getPrepBounds() {
  const nowMs = Date.now()
  return {
    maxLocalAttr: toLocalDateTimeInputValue(new Date(nowMs)),
    minLocalAttr: toLocalDateTimeInputValue(
      new Date(nowMs - VALIDATION_BOUNDS.maxPrepHours * 3600 * 1000)
    ),
  }
}

function getFreshnessTier(scorePct, hours) {
  if (hours <= 0 || scorePct < 15) return 'unsafe'
  if (scorePct < 60) return 'soon'
  return 'fresh'
}

function getFileExtension(file) {
  if (file.type === 'image/png') return 'png'
  if (file.type === 'image/webp') return 'webp'
  return 'jpg'
}

export default function DonorPortalPage() {
  const { user, profile } = useAuth()
  const fileInputRef = useRef(null)

  const [category, setCategory] = useState('Cooked')
  const [foodName, setFoodName] = useState('Rice')
  const [preparedAt, setPreparedAt] = useState(getDefaultPreparedAt)
  const [prepBounds, setPrepBounds] = useState(getPrepBounds)
  const [storageCondition, setStorageCondition] = useState('Room')
  const [packaging, setPackaging] = useState('Covered')
  const [weatherTempC, setWeatherTempC] = useState('30')
  const [humidityPct, setHumidityPct] = useState('60')
  const [quantityKg, setQuantityKg] = useState('5')
  const [pickupAddress, setPickupAddress] = useState(profile?.address || '')
  const [notes, setNotes] = useState('')

  const [photoFile, setPhotoFile] = useState(null)
  const [photoPreviewUrl, setPhotoPreviewUrl] = useState('')
  const [photoError, setPhotoError] = useState('')

  const [formError, setFormError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [predicting, setPredicting] = useState(false)
  const [createdListing, setCreatedListing] = useState(null)
  const [predictionResult, setPredictionResult] = useState(null)
  const [predictError, setPredictError] = useState(null)

  useEffect(() => {
    wakePredictionService()
  }, [])

  useEffect(() => {
    return () => {
      if (photoPreviewUrl) {
        URL.revokeObjectURL(photoPreviewUrl)
      }
    }
  }, [photoPreviewUrl])

  const filteredItems = useMemo(
    () => getFoodItemsByCategory(category),
    [category]
  )
  const foodGroup = getFoodGroupForItem(foodName)

  const isLocked = Boolean(createdListing)

  function handleCategoryChange(nextCategory) {
    if (isLocked) return
    setCategory(nextCategory)
    const nextItems = getFoodItemsByCategory(nextCategory)
    if (nextItems.length > 0) {
      setFoodName(nextItems[0].food_name)
    }
  }

  function handleOccasionChip(chipLabel) {
    if (isLocked) return
    setNotes((prev) => {
      const trimmed = prev.trim()
      if (!trimmed) return `${chipLabel}: `
      if (trimmed.toLowerCase().includes(chipLabel.toLowerCase())) {
        return prev
      }
      return `${chipLabel}: ${trimmed}`
    })
  }

  function handlePhotoChange(e) {
    if (isLocked) return
    setPhotoError('')
    const file = e.target.files?.[0]
    if (!file) return

    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      setPhotoError('Please choose a JPEG, PNG, or WebP image.')
      e.target.value = ''
      return
    }
    if (file.size > MAX_PHOTO_BYTES) {
      setPhotoError('Photo size must be 5 MB or smaller.')
      e.target.value = ''
      return
    }

    if (photoPreviewUrl) {
      URL.revokeObjectURL(photoPreviewUrl)
    }
    setPhotoFile(file)
    setPhotoPreviewUrl(URL.createObjectURL(file))
  }

  function handleClearPhoto() {
    if (isLocked) return
    if (photoPreviewUrl) {
      URL.revokeObjectURL(photoPreviewUrl)
    }
    setPhotoFile(null)
    setPhotoPreviewUrl('')
    setPhotoError('')
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }

  function validateForm() {
    if (!foodName || !foodGroup) {
      return 'Please select a valid food item.'
    }

    if (!preparedAt) {
      return 'Please enter when the food was prepared or bought.'
    }
    const prepDate = new Date(preparedAt)
    if (Number.isNaN(prepDate.getTime())) {
      return 'Please enter a valid preparation date and time.'
    }
    const nowMs = Date.now()
    const diffHours = (nowMs - prepDate.getTime()) / (1000 * 60 * 60)
    if (diffHours < 0) {
      return 'Preparation time cannot be in the future.'
    }
    if (diffHours > VALIDATION_BOUNDS.maxPrepHours) {
      return 'Preparation time must be within the last 72 hours.'
    }

    const temp = Number(weatherTempC)
    if (
      !Number.isFinite(temp) ||
      temp < VALIDATION_BOUNDS.tempMin ||
      temp > VALIDATION_BOUNDS.tempMax
    ) {
      return `Temperature must be between ${VALIDATION_BOUNDS.tempMin}°C and ${VALIDATION_BOUNDS.tempMax}°C.`
    }

    const humidity = Number(humidityPct)
    if (
      !Number.isFinite(humidity) ||
      humidity < VALIDATION_BOUNDS.humidityMin ||
      humidity > VALIDATION_BOUNDS.humidityMax
    ) {
      return `Humidity must be between ${VALIDATION_BOUNDS.humidityMin}% and ${VALIDATION_BOUNDS.humidityMax}%.`
    }

    const qty = Number(quantityKg)
    if (
      !Number.isFinite(qty) ||
      qty < VALIDATION_BOUNDS.quantityMin ||
      qty > VALIDATION_BOUNDS.quantityMax
    ) {
      return `Quantity must be between ${VALIDATION_BOUNDS.quantityMin} kg and ${VALIDATION_BOUNDS.quantityMax} kg.`
    }

    if (!pickupAddress.trim()) {
      return 'Pickup address is required.'
    }

    return ''
  }

  async function runPredictionForListing(listing) {
    setPredicting(true)
    setPredictError(null)

    try {
      const {
        data: { session: activeSession },
      } = await supabase.auth.getSession()

      const res = await predictListing(
        listing.id,
        activeSession?.access_token
      )

      if (res.ok) {
        setPredictionResult(res.data)
        return
      }

      if (res.code === 'ALREADY_PROCESSED') {
        const { data: savedRow, error: fetchError } = await supabase
          .from('listings')
          .select('*')
          .eq('id', listing.id)
          .single()

        if (!fetchError && savedRow) {
          const rating = Number(savedRow.star_rating ?? 0)
          setPredictionResult({
            food_name: savedRow.food_name,
            remaining_shelf_life_hours: savedRow.remaining_shelf_life_hours,
            freshness_score_pct: savedRow.freshness_score_pct,
            star_rating: rating,
            star_rating_display:
              '★'.repeat(rating) + '☆'.repeat(Math.max(0, 5 - rating)),
            recommendation: savedRow.recommendation,
            ai_message: savedRow.ai_message || savedRow.recommendation,
            ai_used: Boolean(savedRow.ai_message),
            needs_manual_check: Boolean(savedRow.needs_manual_check),
            listing_id: savedRow.id,
            status: savedRow.status,
            predicted_at: savedRow.predicted_at,
            expires_at: savedRow.expires_at,
          })
          return
        }
      }

      setPredictError(res)
    } finally {
      setPredicting(false)
    }
  }

  async function handleSubmit(e) {
    e.preventDefault()
    if (isLocked || submitting) return

    setFormError('')
    setPredictError(null)

    if (!supabase || !user) {
      setFormError('Your session is not active. Please sign in again.')
      return
    }

    const validationError = validateForm()
    if (validationError) {
      setFormError(validationError)
      return
    }

    setSubmitting(true)
    try {
      const {
        data: { session: activeSession },
      } = await supabase.auth.getSession()

      if (!activeSession?.access_token) {
        setFormError('Your login session expired. Please sign in again.')
        return
      }

      let uploadedPhotoPath = null
      if (photoFile) {
        const ext = getFileExtension(photoFile)
        const uniquePath = `${user.id}/${crypto.randomUUID()}-${Date.now()}.${ext}`
        const { error: uploadError } = await supabase.storage
          .from('food-photos')
          .upload(uniquePath, photoFile, {
            contentType: photoFile.type,
            upsert: false,
          })

        if (uploadError) {
          setFormError(
            uploadError.message ||
              'Could not upload food photo. Please try again or submit without a photo.'
          )
          return
        }
        uploadedPhotoPath = uniquePath
      }

      const { data: insertedListing, error: insertError } = await supabase
        .from('listings')
        .insert({
          donor_id: user.id,
          category,
          food_name: foodName,
          food_group: foodGroup,
          prepared_at: new Date(preparedAt).toISOString(),
          storage_condition: storageCondition,
          packaging,
          weather_temp_c: Number(weatherTempC),
          humidity_pct: Number(humidityPct),
          quantity_kg: Number(quantityKg),
          pickup_address: pickupAddress.trim(),
          photo_url: uploadedPhotoPath,
          notes: notes.trim() || null,
        })
        .select()
        .single()

      if (insertError) {
        setFormError(
          insertError.message ||
            'Could not save listing. Check your inputs and try again.'
        )
        return
      }

      setCreatedListing(insertedListing)
      await runPredictionForListing(insertedListing)
    } finally {
      setSubmitting(false)
    }
  }

  function handleResetForNewListing() {
    if (photoPreviewUrl) {
      URL.revokeObjectURL(photoPreviewUrl)
    }
    setCategory('Cooked')
    setFoodName('Rice')
    setPreparedAt(getDefaultPreparedAt())
    setPrepBounds(getPrepBounds())
    setStorageCondition('Room')
    setPackaging('Covered')
    setWeatherTempC('30')
    setHumidityPct('60')
    setQuantityKg('5')
    setPickupAddress(profile?.address || '')
    setNotes('')
    setPhotoFile(null)
    setPhotoPreviewUrl('')
    setPhotoError('')
    setFormError('')
    setCreatedListing(null)
    setPredictionResult(null)
    setPredictError(null)
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }

  const { maxLocalAttr, minLocalAttr } = prepBounds

  const summaryAddress = pickupAddress.trim() || 'your event venue'
  const summaryQty = quantityKg || '0'
  const summaryStorage =
    storageCondition === 'Fridge' ? 'refrigerated' : 'at room temperature'

  const tier = predictionResult
    ? getFreshnessTier(
        Number(predictionResult.freshness_score_pct ?? 0),
        Number(predictionResult.remaining_shelf_life_hours ?? 0)
      )
    : 'fresh'

  const isExpiredResult =
    predictionResult &&
    (Number(predictionResult.remaining_shelf_life_hours) === 0 ||
      predictionResult.status === 'expired')

  return (
    <main className="main-content">
      <div className="page-container">
        <div className="portal-header">
          <div>
            <h1 className="section-title">Event Donor Portal</h1>
            <p className="lead-copy">
              Publish surplus food from weddings, receptions, birthdays, and
              community feasts for verified local NGOs.
            </p>
          </div>
          <Link to="/donor/my-listings" className="btn btn-outline">
            View My Listings
          </Link>
        </div>

        <section
          aria-label="Donor surplus workflow"
          className="workflow-rail"
        >
          {/* Step 1: Add Surplus */}
          <div className="workflow-step">
            <span className="step-badge" aria-hidden="true">
              1
            </span>
            <div className="step-body">
              <h2 className="section-title">Add Surplus</h2>
              <p className="step-subtitle">
                Share details about your event batch. Signed in as{' '}
                <strong>{profile?.org_name}</strong>.
              </p>

              <form onSubmit={handleSubmit} noValidate>
                <div className="step-split">
                  <div className="form-panel">
                    <div className="form-grid">
                      <div className="field-group">
                        <span className="field-label">Raw or Cooked *</span>
                        <div
                          className="segmented-control"
                          role="group"
                          aria-label="Food category"
                        >
                          {['Cooked', 'Raw'].map((opt) => (
                            <button
                              key={opt}
                              type="button"
                              disabled={isLocked}
                              className={
                                category === opt
                                  ? 'segmented-option active'
                                  : 'segmented-option'
                              }
                              onClick={() => handleCategoryChange(opt)}
                            >
                              {opt}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="form-grid form-grid-two">
                        <div className="field-group">
                          <label htmlFor="donor-food-name" className="field-label">
                            Food Item *
                          </label>
                          <select
                            id="donor-food-name"
                            className="field-select"
                            value={foodName}
                            disabled={isLocked}
                            onChange={(e) => setFoodName(e.target.value)}
                          >
                            {filteredItems.map((item) => (
                              <option
                                key={item.food_name}
                                value={item.food_name}
                              >
                                {item.food_name}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="field-group">
                          <label
                            htmlFor="donor-food-group"
                            className="field-label"
                          >
                            Food Group
                          </label>
                          <input
                            id="donor-food-group"
                            type="text"
                            className="field-input"
                            value={foodGroup}
                            disabled
                            readOnly
                          />
                        </div>
                      </div>

                      <div className="field-group">
                        <label
                          htmlFor="donor-prepared-at"
                          className="field-label"
                        >
                          When Prepared / Bought *
                        </label>
                        <input
                          id="donor-prepared-at"
                          type="datetime-local"
                          className="field-input"
                          min={minLocalAttr}
                          max={maxLocalAttr}
                          value={preparedAt}
                          disabled={isLocked}
                          onChange={(e) => setPreparedAt(e.target.value)}
                          required
                        />
                        <span className="field-hint">
                          Must be within the last 72 hours and not in the future.
                        </span>
                      </div>

                      <div className="field-group">
                        <span className="field-label">Storage Condition *</span>
                        <div
                          className="segmented-control"
                          role="group"
                          aria-label="Storage condition"
                        >
                          {['Room', 'Fridge'].map((opt) => (
                            <button
                              key={opt}
                              type="button"
                              disabled={isLocked}
                              className={
                                storageCondition === opt
                                  ? 'segmented-option active'
                                  : 'segmented-option'
                              }
                              onClick={() => setStorageCondition(opt)}
                            >
                              {opt}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="field-group">
                        <span className="field-label">Packaging *</span>
                        <div
                          className="segmented-control segmented-control-three"
                          role="group"
                          aria-label="Packaging"
                        >
                          {['Open', 'Covered', 'Airtight'].map((opt) => (
                            <button
                              key={opt}
                              type="button"
                              disabled={isLocked}
                              className={
                                packaging === opt
                                  ? 'segmented-option active'
                                  : 'segmented-option'
                              }
                              onClick={() => setPackaging(opt)}
                            >
                              {opt}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="form-grid form-grid-three">
                        <div className="field-group">
                          <label htmlFor="donor-temp" className="field-label">
                            Temp (°C) *
                          </label>
                          <input
                            id="donor-temp"
                            type="number"
                            className="field-input mono-num"
                            min={VALIDATION_BOUNDS.tempMin}
                            max={VALIDATION_BOUNDS.tempMax}
                            step="0.5"
                            value={weatherTempC}
                            disabled={isLocked}
                            onChange={(e) => setWeatherTempC(e.target.value)}
                            required
                          />
                          <span className="field-hint">18 to 42°C</span>
                        </div>

                        <div className="field-group">
                          <label
                            htmlFor="donor-humidity"
                            className="field-label"
                          >
                            Humidity (%) *
                          </label>
                          <input
                            id="donor-humidity"
                            type="number"
                            className="field-input mono-num"
                            min={VALIDATION_BOUNDS.humidityMin}
                            max={VALIDATION_BOUNDS.humidityMax}
                            step="1"
                            value={humidityPct}
                            disabled={isLocked}
                            onChange={(e) => setHumidityPct(e.target.value)}
                            required
                          />
                          <span className="field-hint">30 to 90%</span>
                        </div>

                        <div className="field-group">
                          <label htmlFor="donor-qty" className="field-label">
                            Quantity (kg) *
                          </label>
                          <input
                            id="donor-qty"
                            type="number"
                            className="field-input mono-num"
                            min={VALIDATION_BOUNDS.quantityMin}
                            max={VALIDATION_BOUNDS.quantityMax}
                            step={VALIDATION_BOUNDS.quantityStep}
                            value={quantityKg}
                            disabled={isLocked}
                            onChange={(e) => setQuantityKg(e.target.value)}
                            required
                          />
                          <span className="field-hint">0.5 to 25 kg</span>
                        </div>
                      </div>

                      <div className="field-group">
                        <label htmlFor="donor-address" className="field-label">
                          Venue / Pickup Address *
                        </label>
                        <input
                          id="donor-address"
                          type="text"
                          className="field-input"
                          placeholder="Hall name, street, landmark, city"
                          value={pickupAddress}
                          disabled={isLocked}
                          onChange={(e) => setPickupAddress(e.target.value)}
                          required
                        />
                      </div>

                      <div className="field-group">
                        <span className="field-label">
                          Event &amp; Pickup Notes (Optional)
                        </span>
                        <div className="occasion-chips">
                          {OCCASION_CHIPS.map((chip) => (
                            <button
                              key={chip}
                              type="button"
                              className="occasion-chip"
                              disabled={isLocked}
                              onClick={() => handleOccasionChip(chip)}
                            >
                              + {chip}
                            </button>
                          ))}
                        </div>
                        <textarea
                          id="donor-notes"
                          className="field-textarea"
                          rows="3"
                          placeholder="Gate instructions, serving containers available, or event context"
                          value={notes}
                          disabled={isLocked}
                          onChange={(e) => setNotes(e.target.value)}
                        />
                      </div>

                      {formError && (
                        <div className="banner banner-error">{formError}</div>
                      )}
                    </div>

                    <div className="form-actions">
                      <button
                        type="submit"
                        className="btn btn-primary"
                        disabled={isLocked || submitting || predicting}
                      >
                        {submitting
                          ? 'Saving Listing...'
                          : predicting
                            ? 'Verifying Shelf Life...'
                            : 'Calculate Shelf Life'}
                      </button>
                      {isLocked && (
                        <button
                          type="button"
                          className="btn btn-outline"
                          onClick={handleResetForNewListing}
                        >
                          List Another Surplus Item
                        </button>
                      )}
                    </div>

                    <p className="field-hint" style={{ marginTop: '12px' }}>
                      Listings and photos cannot be edited once created. To
                      correct a mistake, create a new listing.
                    </p>
                  </div>

                  {/* Right Column: Live Summary + Editorial Photo Preview + Private Photo Upload */}
                  <div className="donor-side-stack">
                    <div className="editorial-photo-frame">
                      <img
                        src={photoPreviewUrl || step1RiceImg}
                        alt={
                          photoPreviewUrl
                            ? 'Selected food batch preview'
                            : 'Warm editorial Indian food reference preview'
                        }
                      />
                    </div>

                    <div className="editorial-prompt-box">
                      I am donating{' '}
                      <strong>
                        {category} {foodName}
                      </strong>{' '}
                      (<span className="mono-num">{summaryQty} kg</span>),
                      stored {packaging.toLowerCase()} and {summaryStorage} at{' '}
                      {summaryAddress}.
                    </div>

                    <div className="photo-upload-box">
                      <label
                        htmlFor="donor-photo-upload"
                        className="field-label"
                      >
                        Batch Photo (Optional)
                      </label>
                      <p className="field-hint" style={{ margin: '4px 0 10px' }}>
                        Stored privately and visible only to signed-in users via
                        short-lived signed links. Max 5 MB (JPEG, PNG, WebP).
                      </p>
                      <input
                        ref={fileInputRef}
                        id="donor-photo-upload"
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        className="file-input"
                        disabled={isLocked}
                        onChange={handlePhotoChange}
                      />
                      {photoFile && !isLocked && (
                        <div style={{ marginTop: '10px' }}>
                          <button
                            type="button"
                            className="btn btn-outline btn-compact"
                            onClick={handleClearPhoto}
                          >
                            Remove Selected Photo
                          </button>
                        </div>
                      )}
                      {photoError && (
                        <div
                          className="banner banner-error"
                          style={{ marginTop: '10px' }}
                        >
                          {photoError}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </form>
            </div>
          </div>

          {/* Step 2: AI Shelf Life Verification */}
          <div className="workflow-step">
            <span className="step-badge" aria-hidden="true">
              2
            </span>
            <div className="step-body">
              <h2 className="section-title">AI Shelf Life Verification</h2>
              <p className="step-subtitle">
                Conservative shelf-life prediction and food-safety check.
              </p>

              <div className="verification-panel">
                {!createdListing && !predicting && (
                  <p className="meta-text" style={{ margin: 0 }}>
                    Complete Step 1 and select Calculate Shelf Life to run
                    shelf-life prediction and publish your batch to the live NGO
                    feed.
                  </p>
                )}

                {predicting && (
                  <div className="banner banner-info">
                    <strong>Running AI shelf-life verification...</strong>{' '}
                    Initial verification may take 30 to 60 seconds if the
                    prediction service is waking up from idle. Your listing is
                    saved and will update here automatically.
                  </div>
                )}

                {!predicting && predictError && (
                  <div className="verification-stack">
                    <div className="banner banner-error">
                      {predictError.message}
                    </div>

                    {predictError.code === 'UNAUTHORIZED' && (
                      <div className="form-actions" style={{ marginTop: 0 }}>
                        <Link to="/login" className="btn btn-primary">
                          Sign In Again
                        </Link>
                      </div>
                    )}

                    {predictError.retryable && createdListing && (
                      <div className="verification-stack">
                        <p className="meta-text" style={{ margin: 0 }}>
                          Your listing is saved with status{' '}
                          <span className="status-pill status-pending">
                            pending
                          </span>{' '}
                          and is not visible to NGOs until verification
                          succeeds.
                        </p>
                        <div className="form-actions" style={{ marginTop: 0 }}>
                          <button
                            type="button"
                            className="btn btn-primary"
                            onClick={() =>
                              runPredictionForListing(createdListing)
                            }
                          >
                            Retry AI Verification
                          </button>
                          <Link
                            to="/donor/my-listings"
                            className="btn btn-outline"
                          >
                            View My Listings
                          </Link>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {!predicting && predictionResult && (
                  <div className="verification-stack">
                    <div className="verification-top-row">
                      <div>
                        <p className="verification-hours">
                          <span className="mono-num">
                            {predictionResult.remaining_shelf_life_hours}
                          </span>{' '}
                          Hours Safe Shelf Life
                        </p>
                        <div className="verification-meta">
                          <span>
                            Freshness score:{' '}
                            <strong className="mono-num">
                              {predictionResult.freshness_score_pct}%
                            </strong>
                          </span>
                          <span
                            className="star-display"
                            aria-label={`${predictionResult.star_rating} out of 5 stars`}
                          >
                            {predictionResult.star_rating_display}
                          </span>
                          <span
                            className={`status-pill status-${predictionResult.status || 'available'}`}
                          >
                            {predictionResult.status || 'available'}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div
                      className="freshness-track"
                      role="progressbar"
                      aria-valuenow={Number(
                        predictionResult.freshness_score_pct ?? 0
                      )}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-label="Freshness score"
                    >
                      <div
                        className={`freshness-fill freshness-${tier}`}
                        style={{
                          width: `${Math.min(
                            100,
                            Math.max(
                              0,
                              Number(predictionResult.freshness_score_pct ?? 0)
                            )
                          )}%`,
                        }}
                      />
                    </div>

                    <p className="verification-message">
                      {predictionResult.ai_message ||
                        predictionResult.recommendation}
                    </p>

                    <p className="meta-text" style={{ margin: 0 }}>
                      <strong>Estimate only, not a guarantee.</strong> Please
                      inspect food visually and by aroma before handing over for
                      distribution.
                    </p>

                    {predictionResult.needs_manual_check && (
                      <div className="banner banner-warning">
                        <strong>Manual human check recommended:</strong>{' '}
                        {predictionResult.concern
                          ? `${predictionResult.concern} `
                          : ''}
                        Please inspect this batch in person before donation.
                      </div>
                    )}

                    {isExpiredResult && (
                      <div className="banner banner-error">
                        <strong>Unsafe to donate (marked expired):</strong>{' '}
                        Remaining safe shelf life is 0 hours. This batch has
                        been withheld from the NGO feed and should be discarded.
                      </div>
                    )}

                    <div className="form-actions" style={{ marginTop: '8px' }}>
                      <Link to="/donor/my-listings" className="btn btn-primary">
                        View My Listings
                      </Link>
                      <button
                        type="button"
                        className="btn btn-outline"
                        onClick={handleResetForNewListing}
                      >
                        List Another Surplus Item
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>
      </div>
    </main>
  )
}
