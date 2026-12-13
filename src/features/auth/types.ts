export type UserRole = 'admin' | 'participant'

export interface UserProfile {
  id: string
  email: string
  full_name: string | null
  nim_nip?: string | null
  phone?: string | null
  institution: string | null
  role: UserRole
  created_at?: string
}