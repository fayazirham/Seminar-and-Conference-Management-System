import { isSupabaseConfigured } from '../../lib/supabase/client'

export function getAuthConfigurationMessage() {
  return isSupabaseConfigured
    ? null
    : 'Supabase belum dikonfigurasi. Periksa VITE_SUPABASE_URL dan VITE_SUPABASE_ANON_KEY di .env.local.'
}
