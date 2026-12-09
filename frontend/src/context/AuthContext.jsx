import { useCallback, useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabaseClient'
import { AuthContext } from './useAuth'

async function loadUserProfile(userId) {
  if (!supabase || !userId) return null
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .maybeSingle()

  if (error) {
    throw error
  }
  return data
}

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null)
  const [user, setUser] = useState(null)
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(true)

  const syncSession = useCallback(async (nextSession) => {
    setSession(nextSession)
    const nextUser = nextSession?.user ?? null
    setUser(nextUser)

    if (!nextUser) {
      setProfile(null)
      return null
    }

    try {
      const nextProfile = await loadUserProfile(nextUser.id)
      setProfile(nextProfile)
      return nextProfile
    } catch (err) {
      console.error('Failed to load user profile:', err)
      setProfile(null)
      return null
    }
  }, [])

  useEffect(() => {
    let active = true

    async function initAuth() {
      if (!supabase) {
        if (active) setLoading(false)
        return
      }

      try {
        const {
          data: { session: initialSession },
        } = await supabase.auth.getSession()
        if (active) {
          await syncSession(initialSession)
        }
      } catch (err) {
        console.error('Auth initialization failed:', err)
      } finally {
        if (active) setLoading(false)
      }
    }

    initAuth()

    if (!supabase) return undefined

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      syncSession(nextSession).finally(() => {
        if (active) setLoading(false)
      })
    })

    return () => {
      active = false
      subscription.unsubscribe()
    }
  }, [syncSession])

  const refreshProfile = useCallback(async () => {
    if (!supabase || !user) {
      setProfile(null)
      return null
    }
    const nextProfile = await loadUserProfile(user.id)
    setProfile(nextProfile)
    return nextProfile
  }, [user])

  const signUp = useCallback(
    async ({ email, password, role, orgName, phone, address, city }) => {
      if (!supabase) {
        throw new Error(
          'Supabase client is not configured. Check frontend/.env.'
        )
      }

      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: {
            role,
            org_name: orgName.trim(),
            phone: phone.trim(),
            address: address?.trim() || null,
            city: city?.trim() || null,
          },
        },
      })

      if (error) throw error

      // If email confirmation is enabled, Supabase returns user without an active session.
      if (!data.session || !data.user) {
        return {
          needsEmailConfirmation: true,
          email: email.trim(),
          profile: null,
        }
      }

      const { data: insertedProfile, error: profileError } = await supabase
        .from('profiles')
        .insert({
          id: data.user.id,
          role,
          org_name: orgName.trim(),
          phone: phone.trim(),
          address: address?.trim() || null,
          city: city?.trim() || null,
        })
        .select('*')
        .single()

      if (profileError) {
        setSession(data.session)
        setUser(data.user)
        setProfile(null)
        return {
          needsEmailConfirmation: false,
          needsProfileCompletion: true,
          profileError: profileError.message,
          profile: null,
        }
      }

      setSession(data.session)
      setUser(data.user)
      setProfile(insertedProfile)

      return {
        needsEmailConfirmation: false,
        needsProfileCompletion: false,
        profile: insertedProfile,
      }
    },
    []
  )

  const signIn = useCallback(
    async ({ email, password }) => {
      if (!supabase) {
        throw new Error(
          'Supabase client is not configured. Check frontend/.env.'
        )
      }

      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      })

      if (error) throw error

      const loadedProfile = await syncSession(data.session)
      return {
        session: data.session,
        user: data.user,
        profile: loadedProfile,
      }
    },
    [syncSession]
  )

  const signOut = useCallback(async () => {
    if (!supabase) return
    const { error } = await supabase.auth.signOut()
    if (error) throw error
    setSession(null)
    setUser(null)
    setProfile(null)
  }, [])

  const value = useMemo(
    () => ({
      session,
      user,
      profile,
      loading,
      signUp,
      signIn,
      signOut,
      refreshProfile,
    }),
    [session, user, profile, loading, signUp, signIn, signOut, refreshProfile]
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
