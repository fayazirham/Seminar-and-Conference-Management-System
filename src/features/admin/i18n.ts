import type { AdminLang } from './types'

export const adminDict = {
  id: {
    roleLabel: 'Hak Akses Aktif:',
    menuGroupMain: 'Menu Utama Manajemen',
    menuGroupOutput: 'Sertifikat & Laporan',
    navDashboard: '1. Dashboard & Statistik',
    navEvents: '2. Kegiatan & Kategori',
    navRundown: '3. Jadwal & Rundown',
    navSpeakers: '4. Data Narasumber',
    navRegistrations: '5. Peserta & Verifikasi',
    navCertificates: '6. Sertifikat & QR Validasi',
    navReports: '7. Laporan & Rating',
    topbarSub: 'Sistem Informasi Manajemen Seminar, Workshop, Webinar & Konferensi Ilmiah',
    specMode: 'Mode Anotasi',
    notifHeader: 'Notifikasi Sistem & Log Aktivitas',
    kpiSectionTitle: 'Ringkasan Statistik Akademik',
    kpiEvents: 'Total Kegiatan',
    kpiParticipants: 'Total Peserta Terdaftar',
    kpiSpeakers: 'Total Narasumber',
    kpiRevenue: 'Dana Terverifikasi / Pending',
    chartTitle: 'Grafik Jumlah Peserta per Kegiatan',
    queueTitle: 'Antrean Verifikasi Cepat',
    recentReviewsTitle: 'Ringkasan Rating & Ulasan Peserta Terbaru',
    signOut: 'Keluar',
  },
  en: {
    roleLabel: 'Active Role:',
    menuGroupMain: 'Main Management Menu',
    menuGroupOutput: 'Certificates & Reports',
    navDashboard: '1. Dashboard & Analytics',
    navEvents: '2. Events & Categories',
    navRundown: '3. Schedule & Rundown',
    navSpeakers: '4. Speakers Management',
    navRegistrations: '5. Participants & Verification',
    navCertificates: '6. Digital Certificates & QR',
    navReports: '7. Reports & Ratings',
    topbarSub: 'Academic Seminar, Workshop, Webinar & Scientific Conference Management System',
    specMode: 'Spec Badges',
    notifHeader: 'System Notifications & Activity Log',
    kpiSectionTitle: 'Academic Analytics Overview',
    kpiEvents: 'Total Events',
    kpiParticipants: 'Registered Participants',
    kpiSpeakers: 'Total Speakers',
    kpiRevenue: 'Verified Funds / Pending',
    chartTitle: 'Participants per Event Chart',
    queueTitle: 'Quick Verification Queue',
    recentReviewsTitle: 'Latest Participant Ratings & Reviews',
    signOut: 'Sign Out',
  },
} as const

export function getStoredAdminLang(): AdminLang {
  const saved = localStorage.getItem('seminarhub_admin_lang')
  return saved === 'en' ? 'en' : 'id'
}