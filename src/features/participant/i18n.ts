import type { ParticipantLang } from './types'

export const participantDict = {
  id: {
    roleLabel: 'Peran Aktif:',
    menuGroupExplore: 'Eksplorasi & Pendaftaran',
    menuGroupArchive: 'Arsip Akademik & Akun',
    navExplore: '1. Katalog Kegiatan',
    navRegistrations: '2. Pendaftaran & E-Ticket',
    navCertificates: '3. Sertifikat Saya',
    navHistory: '4. Riwayat & Rating',
    navProfile: '5. Profil & Biodata',
    topbarSub: 'Jelajahi Seminar, Workshop, Webinar & Konferensi Ilmiah FST',
    specMode: 'Mode Anotasi',
    notifHeader: 'Notifikasi & Pengingat Jadwal',
    signOut: 'Keluar',
  },
  en: {
    roleLabel: 'Active Role:',
    menuGroupExplore: 'Explore & Registration',
    menuGroupArchive: 'Academic Archive & Account',
    navExplore: '1. Events Catalog',
    navRegistrations: '2. My Registrations & E-Ticket',
    navCertificates: '3. My Certificates',
    navHistory: '4. History & Ratings',
    navProfile: '5. Profile & Biodata',
    topbarSub: 'Explore FST Seminars, Workshops, Webinars & Scientific Conferences',
    specMode: 'Spec Badges',
    notifHeader: 'Notifications & Schedule Reminders',
    signOut: 'Sign Out',
  },
} as const

export function getStoredParticipantLang(): ParticipantLang {
  const saved = localStorage.getItem('seminarhub_participant_lang')
  return saved === 'en' ? 'en' : 'id'
}