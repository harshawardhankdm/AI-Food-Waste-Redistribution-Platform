import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useAuth } from '../context/useAuth'
import { supabase } from '../lib/supabaseClient'

function ProfileForm({ user, profile, refreshProfile, showSetupBanner }) {
  const isSetupMode = !profile
  const metadata = user?.user_metadata || {}

  const [role, setRole] = useState(
    profile?.role || (metadata.role === 'ngo' ? 'ngo' : 'donor')
  )
  const [orgName, setOrgName] = useState(
    profile?.org_name || metadata.org_name || ''
  )
  const [phone, setPhone] = useState(profile?.phone || metadata.phone || '')
  const [address, setAddress] = useState(
    profile?.address || metadata.address || ''
  )
  const [city, setCity] = useState(profile?.city || metadata.city || '')

  const [saving, setSaving] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const [successMsg, setSuccessMsg] = useState('')

  async function handleSubmit(e) {
    e.preventDefault()
    setErrorMsg('')
    setSuccessMsg('')

    if (!supabase || !user) {
      setErrorMsg('No active user session found.')
      return
    }

    if (!orgName.trim() || !phone.trim()) {
      setErrorMsg('Organization name and phone number are required.')
      return
    }

    setSaving(true)
    try {
      if (isSetupMode) {
        const { error } = await supabase
          .from('profiles')
          .insert({
            id: user.id,
            role,
            org_name: orgName.trim(),
            phone: phone.trim(),
            address: address.trim() || null,
            city: city.trim() || null,
          })
          .select('*')
          .single()

        if (error) throw error
        await refreshProfile()
        setSuccessMsg('Profile activated. You can now use your portal.')
      } else {
        const { error } = await supabase
          .from('profiles')
          .update({
            org_name: orgName.trim(),
            phone: phone.trim(),
            address: address.trim() || null,
            city: city.trim() || null,
          })
          .eq('id', user.id)
          .select('*')
          .single()

        if (error) throw error
        await refreshProfile()
        setSuccessMsg('Profile details saved.')
      }
    } catch (err) {
      setErrorMsg(err.message || 'Could not save profile changes.')
    } finally {
      setSaving(false)
    }
  }

  const portalLink = role === 'ngo' ? '/ngo' : '/donor'
  const portalLabel =
    role === 'ngo' ? 'Open NGO Feed' : 'Open Event Donor Portal'

  return (
    <div className="form-shell">
      <div className="form-header">
        <h1 className="section-title">
          {isSetupMode ? 'Complete your profile' : 'Organization profile'}
        </h1>
        <p className="lead-copy">
          {isSetupMode
            ? 'Confirm your role and contact details to activate surplus listing or NGO claiming.'
            : 'Manage your organization details. Phone numbers remain private under row-level security until a claim is confirmed.'}
        </p>
      </div>

      {isSetupMode && showSetupBanner && (
        <div className="banner banner-info" style={{ marginBottom: '16px' }}>
          Your email is verified, and your profile record has not been saved
          yet. Review your details below and click Complete Profile.
        </div>
      )}

      <form className="form-panel" onSubmit={handleSubmit} noValidate>
        <div className="form-grid">
          <div className="field-group">
            <label htmlFor="profile-email" className="field-label">
              Account Email
            </label>
            <input
              id="profile-email"
              type="email"
              className="field-input"
              value={user?.email || ''}
              disabled
            />
          </div>

          {isSetupMode ? (
            <div className="field-group">
              <span className="field-label">Account Role</span>
              <div
                className="segmented-control"
                role="group"
                aria-label="Account role"
              >
                <button
                  type="button"
                  className={
                    role === 'donor'
                      ? 'segmented-option active'
                      : 'segmented-option'
                  }
                  onClick={() => setRole('donor')}
                >
                  Event Host / Donor
                </button>
                <button
                  type="button"
                  className={
                    role === 'ngo'
                      ? 'segmented-option active'
                      : 'segmented-option'
                  }
                  onClick={() => setRole('ngo')}
                >
                  NGO Partner
                </button>
              </div>
            </div>
          ) : (
            <div className="field-group">
              <label htmlFor="profile-role" className="field-label">
                Account Role
              </label>
              <input
                id="profile-role"
                type="text"
                className="field-input"
                value={
                  profile.role === 'ngo'
                    ? 'NGO Partner (ngo)'
                    : 'Event Host / Donor (donor)'
                }
                disabled
              />
            </div>
          )}

          <div className="field-group">
            <label htmlFor="profile-org-name" className="field-label">
              {role === 'ngo'
                ? 'NGO Organization Name *'
                : 'Event Host / Venue Name *'}
            </label>
            <input
              id="profile-org-name"
              type="text"
              className="field-input"
              value={orgName}
              onChange={(e) => setOrgName(e.target.value)}
              required
            />
          </div>

          <div className="form-grid form-grid-two">
            <div className="field-group">
              <label htmlFor="profile-phone" className="field-label">
                Phone Number *
              </label>
              <input
                id="profile-phone"
                type="tel"
                className="field-input"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                required
              />
            </div>

            <div className="field-group">
              <label htmlFor="profile-city" className="field-label">
                City (Optional)
              </label>
              <input
                id="profile-city"
                type="text"
                className="field-input"
                value={city}
                onChange={(e) => setCity(e.target.value)}
              />
            </div>
          </div>

          <div className="field-group">
            <label htmlFor="profile-address" className="field-label">
              Address (Optional)
            </label>
            <input
              id="profile-address"
              type="text"
              className="field-input"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
            />
          </div>

          {errorMsg && <div className="banner banner-error">{errorMsg}</div>}
          {successMsg && (
            <div className="banner banner-success">{successMsg}</div>
          )}
        </div>

        <div className="form-actions">
          <button
            type="submit"
            className="btn btn-primary"
            disabled={saving}
          >
            {saving
              ? 'Saving...'
              : isSetupMode
                ? 'Complete Profile'
                : 'Save Changes'}
          </button>

          {profile && (
            <Link to={portalLink} className="btn btn-outline">
              {portalLabel}
            </Link>
          )}
        </div>
      </form>
    </div>
  )
}

export default function ProfilePage() {
  const { user, profile, refreshProfile } = useAuth()
  const [searchParams] = useSearchParams()
  const formKey = `${user?.id || 'none'}-${profile?.id ? 'has-profile' : 'setup'}`

  return (
    <main className="main-content">
      <div className="page-container">
        <ProfileForm
          key={formKey}
          user={user}
          profile={profile}
          refreshProfile={refreshProfile}
          showSetupBanner={searchParams.get('setup') === '1'}
        />
      </div>
    </main>
  )
}
