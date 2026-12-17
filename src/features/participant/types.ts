import type {
  CategoryRow,
  CertificateRow,
  EventDeliveryMode,
  PaperRow,
  PaymentStatus,
  RegistrationDocumentRow,
  RegistrationStatus,
} from '../../shared/types/db'

export type {
  EventRegistrationCategoryRow,
  RegistrationDocumentRow,
  RegistrationRequirementRow,
} from '../../shared/types/db'

export interface ParticipantEventRow {
  id: string
  title: string
  theme: string | null
  description: string | null
  starts_at: string
  ends_at: string
  location: string
  delivery_mode: EventDeliveryMode
  registration_fee: number
  capacity: number | null
  image_url: string | null
  category_id: string
  categories?: Pick<CategoryRow, 'id' | 'name' | 'slug'> | null
}

export interface ParticipantSpeakerRow {
  id: string
  full_name: string
  institution: string | null
  position: string | null
  bio: string | null
  photo_path: string | null
}

export interface ParticipantScheduleRow {
  id: string
  event_id: string
  title: string
  starts_at: string
  ends_at: string
  location: string | null
  speaker_id: string | null
  speaker?: { id: string; full_name: string } | null
}

export interface ParticipantRegistrationRow {
  id: string
  event_id: string
  participant_id: string
  status: RegistrationStatus
  payment_status: PaymentStatus
  payment_proof_url: string | null
  registration_category_name: string | null
  registration_price: number | null
  registration_category?: {
    id: string
    name: string
    registration_requirements?: Array<{
      id: string
      label: string
      requirement_type: string
      is_required: boolean
      is_active: boolean
    }>
  } | null
  registration_documents?: RegistrationDocumentRow[] | null
  registered_at: string
  events?: {
    id: string
    title: string
    starts_at: string
    ends_at: string
    location: string
    delivery_mode: EventDeliveryMode
    registration_fee: number
    categories?: { name: string } | null
  } | null
  papers?: PaperRow | null
  certificates?: CertificateRow[] | CertificateRow | null
}
