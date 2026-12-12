import { useEffect, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from '../../../lib/supabase/client'
import type { UserProfile } from '../types'
import { AuthContext } from './auth-context'

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [profile, setProfile] = useState<UserProfile | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!supabase) {
      setLoading(false)
      return
    }

    const client = supabase
    let active = true

    const loadProfile = async (userId: string) => {
      const { data, error: profileError } = await client
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .maybeSingle()

      if (!active) return

      if (profileError) {
        setProfile(null)
        setError(profileError.message)
        return
      }

      setProfile(data as UserProfile | null)
      setError(data ? null : 'Profil akun belum tersedia. Coba muat ulang atau hubungi admin.')
    }

    const applySession = async (nextSession: Session | null) => {
      setSession(nextSession)
      setError(null)

      if (nextSession?.user) {
        await loadProfile(nextSession.user.id)
      } else {
        setProfile(null)
      }

      if (active) setLoading(false)
    }

    void client.auth.getSession().then(({ data, error: sessionError }) => {
      if (sessionError) setError(sessionError.message)
      return applySession(data.session)
    })

    const { data: authListener } = client.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession)
      setError(null)
      if (!nextSession?.user) {
        setProfile(null)
        setLoading(false)
        return
      }

      window.setTimeout(() => {
        void loadProfile(nextSession.user.id).finally(() => {
          if (active) setLoading(false)
        })
      }, 0)
    })

    return () => {
      active = false
      authListener.subscription.unsubscribe()
    }
  }, [])

  const refreshProfile = async () => {
    if (!supabase || !session?.user) return
    setLoading(true)
    const { data, error: profileError } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', session.user.id)
      .maybeSingle()

    setProfile(data as UserProfile | null)
    setError(profileError?.message ?? (data ? null : 'Profil akun belum tersedia.'))
    setLoading(false)
  }

  return (
    <AuthContext.Provider value={{ session, user: session?.user ?? null, profile, loading, error, refreshProfile }}>
      {children}
    </AuthContext.Provider>
  )
}
