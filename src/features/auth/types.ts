export type UserRole = 'admin' | 'participant'

export interface UserProfile {
  id: string
  full_name: string
  student_or_employee_number: string | null
  email: string
  phone: string | null
  institution: string | null
  role: UserRole
  preferred_language: 'id' | 'en'
  created_at: string
}
