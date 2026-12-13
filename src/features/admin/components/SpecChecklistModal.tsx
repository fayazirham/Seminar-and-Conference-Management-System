import { useNavigate } from 'react-router-dom'
import { AdminModal } from '../../../shared/components/AdminModal'

interface SpecChecklistModalProps {
  open: boolean
  onClose: () => void
}

const utamaItems = [
  { code: 'Utama-A', text: 'Login & Register pengguna dengan hak akses peran', path: '/admin' },
  { code: 'Utama-B', text: 'CRUD data kegiatan (seminar, workshop, webinar, konferensi)', path: '/admin/events' },
  { code: 'Utama-C', text: 'Pengelolaan data narasumber (foto, nama, institusi, jabatan, profil)', path: '/admin/speakers' },
  { code: 'Utama-D', text: 'Pengelolaan data peserta (nama, NIM/NIP, email, telp, institusi)', path: '/admin/registrations' },
  { code: 'Utama-E', text: 'Pemantauan pendaftaran kegiatan online peserta', path: '/admin/registrations' },
  { code: 'Utama-F', text: 'Pratinjau & verifikasi makalah PDF peserta konferensi', path: '/admin/registrations' },
  { code: 'Utama-G', text: 'Pengelolaan kategori kegiatan akademik', path: '/admin/events' },
  { code: 'Utama-H', text: 'Pengelolaan jadwal & rundown (waktu, sesi, narasumber, moderator)', path: '/admin/rundown' },
  { code: 'Utama-I', text: 'Pengelolaan status pendaftaran (Menunggu Verifikasi, Diterima, Ditolak)', path: '/admin/registrations' },
  { code: 'Utama-J', text: 'Penerbitan & pengelolaan sertifikat digital peserta', path: '/admin/certificates' },
  { code: 'Utama-K', text: 'Pengelolaan hak akses pengguna (Admin/Panitia)', path: '/admin' },
  { code: 'Utama-L', text: 'Language Switcher aktif (Indonesia / Inggris)', path: '/admin' },
]

const bonusItems = [
  { code: 'Bonus-A', text: 'Dashboard statistik jumlah kegiatan, peserta, dan narasumber', path: '/admin' },
  { code: 'Bonus-B', text: 'Pencarian kegiatan (judul, kategori, tanggal, narasumber)', path: '/admin/events' },
  { code: 'Bonus-C', text: 'Pratinjau lampiran bukti pembayaran pendaftaran', path: '/admin/registrations' },
  { code: 'Bonus-D', text: 'Verifikasi pembayaran pendaftaran oleh Admin', path: '/admin/registrations' },
  { code: 'Bonus-E', text: 'QR Code pada sertifikat untuk validasi keaslian', path: '/admin/certificates' },
  { code: 'Bonus-G', text: 'Notifikasi sistem & log aktivitas admin', path: '/admin' },
  { code: 'Bonus-H', text: 'Ringkasan rating & komentar peserta terhadap kegiatan', path: '/admin/reports' },
  { code: 'Bonus-I', text: 'Pagination pada daftar kegiatan dan daftar peserta', path: '/admin/registrations' },
  { code: 'Bonus-J', text: 'Download / cetak sertifikat format PDF', path: '/admin/certificates' },
  { code: 'Bonus-K', text: 'Laporan jumlah peserta berdasarkan kegiatan', path: '/admin/reports' },
  { code: 'Bonus-M', text: 'Ekspor data peserta & laporan ke format Excel (.xls)', path: '/admin/registrations' },
]

export function SpecChecklistModal({ open, onClose }: SpecChecklistModalProps) {
  const navigate = useNavigate()

  const handleJump = (path: string) => {
    onClose()
    navigate(path)
  }

  return (
    <AdminModal
      open={open}
      title="Pemetaan Fitur Admin & Panitia (Spesifikasi UAS)"
      subtitle='Klik tombol "Buka →" untuk langsung menuju modul implementasi setiap fitur.'
      onClose={onClose}
      maxWidthClass="max-w-4xl"
    >
      <div className="grid grid-cols-1 gap-4 text-xs md:grid-cols-2">
        <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-4">
          <div className="border-b border-slate-200 pb-2 font-bold text-slate-800">
            4a. Fitur Utama Sisi Admin (a–l)
          </div>
          {utamaItems.map((it) => (
            <div
              key={it.code}
              className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white p-2"
            >
              <div>
                <span className="spec-badge spec-utama !inline-flex">[{it.code}]</span>
                <span className="ml-1.5 text-slate-700">{it.text}</span>
              </div>
              <button
                type="button"
                onClick={() => handleJump(it.path)}
                className="shrink-0 rounded bg-slate-100 px-2.5 py-1 font-mono text-[10px] font-semibold transition hover:bg-blue-700 hover:text-white"
              >
                Buka →
              </button>
            </div>
          ))}
        </div>

        <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-4">
          <div className="border-b border-slate-200 pb-2 font-bold text-slate-800">
            4b. Fitur Tambahan / Bonus Sisi Admin (a–m)
          </div>
          {bonusItems.map((it) => (
            <div
              key={it.code}
              className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white p-2"
            >
              <div>
                <span className="spec-badge spec-bonus !inline-flex">[{it.code}]</span>
                <span className="ml-1.5 text-slate-700">{it.text}</span>
              </div>
              <button
                type="button"
                onClick={() => handleJump(it.path)}
                className="shrink-0 rounded bg-slate-100 px-2.5 py-1 font-mono text-[10px] font-semibold transition hover:bg-blue-700 hover:text-white"
              >
                Buka →
              </button>
            </div>
          ))}
        </div>
      </div>
    </AdminModal>
  )
}
