export type UserRole = 'admin' | 'participant'

export type EventStatus = 'draft' | 'published' | 'cancelled' | 'completed'
export type EventDeliveryMode = 'offline' | 'online' | 'hybrid'
export type RegistrationStatus = 'pending' | 'accepted' | 'rejected' | 'attended' | 'cancelled'
export type PaperReviewStatus = 'submitted' | 'under_review' | 'accepted' | 'rejected'
export type PaymentStatus = 'pending' | 'verified' | 'rejected'
export type RegistrationRequirementType = 'student_card' | 'paper' | 'custom'

export interface ProfileRow {
  id: string
  full_name: string
  student_or_employee_number: string | null
  email: string
  avatar_url: string | null
  phone: string | null
  institution: string | null
  role: UserRole
  preferred_language: 'id' | 'en'
  created_at: string
}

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
  delivery_mode: EventDeliveryMode
  registration_fee: number
  capacity: number | null
  status: EventStatus
  image_url: string | null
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
  review_status: PaperReviewStatus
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
  template_snapshot?: CertificateTemplateRow | null
}

export type CertificateBorderStyle = 'none' | 'simple' | 'double'

export interface CertificateTemplateRow {
  id: string
  name: string
  description: string | null
  background_color: string
  primary_color: string
  secondary_color: string
  text_color: string
  border_style: CertificateBorderStyle
  institution_name: string
  title_text: string
  subtitle_text: string
  issuer_name: string
  logo_url: string | null
  signature_url: string | null
  is_default: boolean
  is_active: boolean
  created_at: string
  updated_at: string
}

export interface RegistrationRow {
  id: string
  event_id: string
  participant_id: string
  status: RegistrationStatus
  registered_at: string
  attended_at: string | null
  cancelled_at: string | null
  payment_status: PaymentStatus
  payment_proof_url: string | null
  payment_verified_at: string | null
  registration_category_id: string | null
  registration_price: number | null
  registration_category_name: string | null
  student_or_employee_number_snapshot: string | null
  profiles?: {
    id: string
    full_name: string
    student_or_employee_number: string | null
    email: string
    avatar_url: string | null
    phone: string | null
    institution: string | null
  } | null
  events?: {
    id: string
    title: string
    starts_at: string
    location: string
    registration_fee: number
    capacity?: number | null
    categories?: { name: string; slug?: string } | null
  } | null
  papers?: PaperRow | null
  certificates?: CertificateRow | null
  registration_documents?: RegistrationDocumentRow[] | null
}

export interface EventRegistrationCategoryRow {
  id: string
  event_id: string
  name: string
  slug: string
  description: string | null
  price: number
  capacity: number | null
  requires_student_number: boolean
  requires_student_card: boolean
  is_active: boolean
  sort_order: number
  created_at: string
}

export interface RegistrationRequirementRow {
  id: string
  registration_category_id: string
  label: string
  requirement_type: RegistrationRequirementType
  is_required: boolean
  is_active: boolean
  allowed_mime_types: string[]
  max_file_size: number
  sort_order: number
  created_at: string
}

export type RegistrationDocumentReviewStatus = 'pending' | 'verified' | 'rejected'

export interface RegistrationDocumentRow {
  id: string
  registration_id: string
  requirement_id: string
  label_snapshot: string
  file_path: string
  original_name: string
  mime_type: string
  file_size: number
  review_status: RegistrationDocumentReviewStatus
  reviewed_at: string | null
  reviewer_notes: string | null
  uploaded_at: string
}

export interface EventReviewRow {
  id: string
  event_id: string
  participant_id: string
  rating: number
  comment: string
  created_at: string
  profiles?: { full_name: string; institution: string | null } | null
  events?: { title: string } | null
}

export interface NotificationRow {
  id: string
  user_id: string
  title: string
  message: string
  is_read: boolean
  created_at: string
}
