import type { EventReviewRow } from '../../shared/types/db'

export type AdminLang = 'id' | 'en'

export type {
  CategoryRow,
  CertificateRow,
  EventRow,
  EventStatus,
  NotificationRow,
  PaperReviewStatus,
  PaperRow,
  PaymentStatus,
  ProfileRow,
  RegistrationRow,
  RegistrationStatus,
  ScheduleRow,
  SpeakerRow,
  UserRole,
} from '../../shared/types/db'

export type ReviewRow = EventReviewRow
