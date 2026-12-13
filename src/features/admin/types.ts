
export type AdminLang = 'id' | 'en'

export interface CategoryRow {
  id: string
  name: string
  slug: string
  description: string | null
}

export interface EventRow {
  id: string
  category_id: string
  created_by: string
  title: string
  theme: string | null
  description: string
  starts_at: string
  ends_at: string
  location: string
  registration_fee: number
  capacity: number | null
  status: 'draft' | 'published' | 'cancelled' | 'completed'
  created_at: string
  categories?: { id: string; name: string; slug: string } | null
}

export interface SpeakerRow {
  id: string
  full_name: string
  photo_path: string | null
  institution: string | null
  position: string | null
  bio: string | null
}

export interface ScheduleRow {
  id: string
  event_id: string
  speaker_id: string | null
  moderator_id: string | null
  title: string
  description: string | null
  starts_at: string
  ends_at: string
  location: string | null
  sort_order: number
  speaker?: { id: string; full_name: string } | null
  moderator?: { id: string; full_name: string } | null
}

export interface PaperRow {
  id: string
  registration_id: string
  title: string
  abstract: string | null
  file_path: string
  review_status: 'submitted' | 'under_review' | 'accepted' | 'rejected'
  reviewer_notes: string | null
  uploaded_at: string
}

export interface CertificateRow {
  id: string
  registration_id: string
  certificate_number: string
  pdf_path: string
  verification_code: string
  issued_at: string
}

export interface RegistrationRow {
  id: string
  event_id: string
  participant_id: string
  status: 'pending' | 'accepted' | 'rejected' | 'attended'
  registered_at: string
  attended_at: string | null
  payment_proof_path: string | null
  payment_status: 'unpaid' | 'pending' | 'verified' | 'rejected'
  payment_verified_at: string | null
  profiles?: {
    id: string
    full_name: string
    student_or_employee_number: string | null
    email: string
    phone: string | null
    institution: string | null
  } | null
  events?: {
    id: string
    title: string
    starts_at: string
    location: string
    registration_fee: number
    categories?: { name: string; slug: string } | null
  } | null
  papers?: PaperRow | null
  certificates?: CertificateRow | null
}

export interface ReviewRow {
  id: string
  event_id: string
  participant_id: string
  rating: number
  comment: string
  created_at: string
  profiles?: { full_name: string; institution: string | null } | null
  events?: { title: string } | null
}