import { Printer, QrCode, ShieldCheck } from 'lucide-react'
import { AdminModal } from './AdminModal'
import type { RegistrationRow } from '../types/db'

interface CertificatePreviewModalProps {
  registration: RegistrationRow | null
  onClose: () => void
}

export function CertificatePreviewModal({ registration, onClose }: CertificatePreviewModalProps) {
  if (!registration || !registration.certificates) return null

  const cert = registration.certificates
  const participantName = registration.profiles?.full_name || 'Peserta Kegiatan'
  const eventTitle = registration.events?.title || 'Kegiatan Akademik'
  const verifyUrl = `${window.location.origin}/verify/${cert.verification_code}`
  const qrImageUrl = `https://api.qrserver.com/v1/create-qr-code/?size=140x140&data=${encodeURIComponent(verifyUrl)}`

  return (
    <AdminModal
      open={Boolean(registration)}
      title="Pratinjau Sertifikat Digital & QR Validasi"
      subtitle={`Nomor Seri: ${cert.certificate_number}`}
      onClose={onClose}
      maxWidthClass="max-w-3xl"
    >
      <div
        id="printable-certificate"
        className="relative border-4 border-double border-[#263a30] bg-[#fcfdfb] p-8 text-center"
      >
        <p className="text-[10px] font-bold uppercase tracking-[0.25em] text-[#6f8b21]">
          FAKULTAS SAINS DAN TEKNOLOGI • SEMINARHUB
        </p>
        <h2 className="mt-2 font-serif text-3xl font-bold tracking-tight text-[#182321]">
          SERTIFIKAT PENGHARGAAN
        </h2>
        <p className="mt-1 font-mono text-[11px] text-[#77827b]">No: {cert.certificate_number}</p>

        <p className="mt-6 text-xs text-[#647068]">Diberikan kepada:</p>
        <p className="mt-1 border-b border-[#cbd3c6] pb-2 text-2xl font-bold text-[#263a30]">
          {participantName}
        </p>
        {registration.profiles?.institution && (
          <p className="mt-1 text-xs font-medium text-[#647068]">{registration.profiles.institution}</p>
        )}
        {registration.registration_category_name && (
          <p className="mt-1 text-[11px] font-semibold uppercase tracking-wide text-[#3c5128]">
            Kategori: {registration.registration_category_name}
          </p>
        )}

        <p className="mx-auto mt-5 max-w-xl text-xs leading-relaxed text-[#4b5850]">
          Atas partisipasi aktif sebagai <strong>PESERTA</strong> dalam kegiatan akademik{' '}
          <strong className="text-[#182321]">&quot;{eventTitle}&quot;</strong> yang diselenggarakan pada{' '}
          {registration.events?.starts_at
            ? new Date(registration.events.starts_at).toLocaleDateString('id-ID', {
                day: 'numeric',
                month: 'long',
                year: 'numeric',
              })
            : '-'}
          .
        </p>

        <div className="mt-8 flex flex-wrap items-end justify-between gap-6 border-t border-[#e5e9e2] pt-5 text-left">
          <div className="flex items-center gap-3">
            <img
              src={qrImageUrl}
              alt="QR Validasi Sertifikat"
              className="h-20 w-20 border border-[#dfe5dc] bg-white p-1"
            />
            <div className="text-[10px] leading-relaxed text-[#647068]">
              <span className="inline-flex items-center gap-1 font-bold text-[#3c5128]">
                <ShieldCheck className="h-3.5 w-3.5" /> TERVERIFIKASI DIGITAL
              </span>
              <p className="mt-0.5 font-mono text-[10px] text-[#182321]">
                Kode: {cert.verification_code}
              </p>
              <p className="max-w-[200px] break-all text-[9px] text-[#89928c]">{verifyUrl}</p>
            </div>
          </div>

          <div className="text-center text-xs">
            <p className="text-[#647068]">Ketua Panitia Pelaksana,</p>
            <div className="mt-10 border-t border-[#182321] px-6 pt-1 font-semibold text-[#182321]">
              Dekanat Fakultas Sains & Teknologi
            </div>
          </div>
        </div>
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <span className="inline-flex items-center gap-1.5 text-[11px] text-[#77827b]">
          <QrCode className="h-3.5 w-3.5 text-[#6f8b21]" />
          Gunakan dialog cetak browser dan pilih <strong>Save as PDF</strong> untuk mengunduh PDF resmi.
        </span>
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-2 rounded bg-[#263a30] px-4 py-2 text-xs font-medium text-white hover:bg-[#1b2b23]"
        >
          <Printer className="h-3.5 w-3.5 text-[#d9f36a]" /> Cetak / Unduh PDF
        </button>
      </div>
    </AdminModal>
  )
}
