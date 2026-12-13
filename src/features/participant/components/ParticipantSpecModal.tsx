import { useNavigate } from 'react-router-dom'
import { AdminModal } from '../../../shared/components/AdminModal'

interface ParticipantSpecModalProps {
  open: boolean
  onClose: () => void
}

const utamaItems = [
  { code: 'Utama-A', text: 'Login & Register pengguna dengan hak akses peran Peserta', path: '/participant' },
  { code: 'Utama-B', text: 'Menampilkan informasi seminar, workshop, webinar & konferensi', path: '/participant' },
  { code: 'Utama-C', text: 'Menampilkan profil narasumber (foto/inisial, institusi, jabatan, bio)', path: '/participant' },
  { code: 'Utama-D', text: 'Pengelolaan biodata peserta (nama, NIM/NIP, email, telp, institusi)', path: '/participant/profile' },
  { code: 'Utama-E', text: 'Pendaftaran kegiatan secara online oleh peserta', path: '/participant' },
  { code: 'Utama-F', text: 'Upload dokumen makalah / artikel ilmiah PDF untuk konferensi', path: '/participant/registrations' },
  { code: 'Utama-G', text: 'Filter berdasarkan kategori kegiatan akademik', path: '/participant' },
  { code: 'Utama-H', text: 'Informasi jadwal & rundown kegiatan (waktu, sesi, narasumber)', path: '/participant' },
  { code: 'Utama-I', text: 'Pemantauan status pendaftaran (Menunggu Verifikasi, Diterima, Ditolak)', path: '/participant/registrations' },
  { code: 'Utama-J', text: 'Pengelolaan & akses sertifikat digital bagi peserta', path: '/participant/certificates' },
  { code: 'Utama-K', text: 'Pemisahan hak akses peran Peserta dengan Admin/Panitia', path: '/participant' },
  { code: 'Utama-L', text: 'Language Switcher aktif (Indonesia / Inggris)', path: '/participant' },
]

const bonusItems = [
  { code: 'Bonus-B', text: 'Pencarian kegiatan berdasarkan judul, kategori, tanggal, narasumber', path: '/participant' },
  { code: 'Bonus-C', text: 'Upload bukti pembayaran pendaftaran kegiatan', path: '/participant/registrations' },
  { code: 'Bonus-E', text: 'QR Code pada sertifikat untuk validasi keaslian publik', path: '/participant/certificates' },
  { code: 'Bonus-F', text: 'Cetak kartu peserta atau E-Ticket kegiatan', path: '/participant/registrations' },
  { code: 'Bonus-G', text: 'Notifikasi pendaftaran & pengingat jadwal kegiatan', path: '/participant' },
  { code: 'Bonus-H', text: 'Fitur rating dan komentar peserta terhadap kegiatan', path: '/participant/history' },
  { code: 'Bonus-I', text: 'Pagination pada tampilan daftar katalog kegiatan', path: '/participant' },
  { code: 'Bonus-J', text: 'Download / cetak sertifikat dalam format PDF', path: '/participant/certificates' },
  { code: 'Bonus-L', text: 'Riwayat kegiatan yang pernah diikuti oleh pengguna', path: '/participant/history' },
]

export function ParticipantSpecModal({ open, onClose }: ParticipantSpecModalProps) {
  const navigate = useNavigate()

  const handleJump = (path: string) => {
    onClose()
    navigate(path)
  }

  return (
    <AdminModal
      open={open}
      title="Pemetaan Fitur Sisi Peserta (Spesifikasi UAS)"
      subtitle='Klik tombol "Buka →" untuk langsung menuju modul implementasi setiap fitur.'
      onClose={onClose}
      maxWidthClass="max-w-4xl"
    >
      <div className="grid grid-cols-1 gap-4 text-xs md:grid-cols-2">
        <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-4">
          <div className="border-b border-slate-200 pb-2 font-bold text-slate-800">
            4a. Fitur Utama Sisi Peserta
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
            4b. Fitur Tambahan / Bonus Sisi Peserta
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
