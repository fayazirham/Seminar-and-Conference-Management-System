export type ParticipantLang = 'id' | 'en'

export interface ParticipantEventRow {
  id: string
  title: string
  theme: string | null
  description: string | null
  starts_at: string
  ends_at: string
  location: string
  registration_fee: number
  capacity: number
  category_id: string | null
  categories?: { id: string; name: string; slug: string } | null
}

export interface ParticipantSpeakerRow {
  id: string
  full_name: string
  institution: string | null
  title: string | null
  bio: string | null
  photo_url: string | null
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
  status: 'pending' | 'accepted' | 'rejected' | 'attended'
  payment_status: 'pending' | 'verified' | 'rejected'
  payment_proof_url: string | null
  paper_url: string | null
  paper_title: string | null
  registered_at: string
  events?: {
    id: string
    title: string
    starts_at: string
    ends_at: string
    location: string
    registration_fee: number
    categories?: { name: string } | null
  } | null
  certificates?: Array<{
    id: string
    certificate_code: string
    issued_at: string
  }>
}