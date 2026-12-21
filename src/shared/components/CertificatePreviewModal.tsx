import { Printer, QrCode, ShieldCheck } from 'lucide-react'
import { AdminModal } from './AdminModal'
import type { CertificateTemplateRow, RegistrationRow } from '../types/db'

const DEFAULT_TEMPLATE: CertificateTemplateRow = {
  id: 'default',
  name: 'Sertifikat Folio FST',
  description: null,
  background_color: '#FCFDFB',
  primary_color: '#1E3A8A',
  secondary_color: '#0284C7',
  text_color: '#0F172A',
  border_style: 'double',
  institution_name: 'FAKULTAS SAINS DAN TEKNOLOGI • FOLIO',
  title_text: 'SERTIFIKAT PENGHARGAAN',
  subtitle_text: 'Diberikan kepada:',
  issuer_name: 'Dekanat Fakultas Sains & Teknologi',
  logo_url: null,
  signature_url: null,
  is_default: true,
  is_active: true,
  created_at: '',
  updated_at: '',
}

interface CertificatePreviewModalProps {
  registration: RegistrationRow | null
  onClose: () => void
}

type RegistrationWithCategory = RegistrationRow & {
  registration_category?: { name: string } | null
}

export function CertificatePreviewModal({ registration, onClose }: CertificatePreviewModalProps) {
  if (!registration || !registration.certificates) return null

  const cert = registration.certificates
  const template = cert.template_snapshot || DEFAULT_TEMPLATE
  const institutionName = template.institution_name || DEFAULT_TEMPLATE.institution_name
  const participantName = registration.profiles?.full_name || 'Peserta Kegiatan'
  const eventTitle = registration.events?.title || 'Kegiatan Akademik'
  const eventDate = registration.events?.starts_at
    ? new Date(registration.events.starts_at).toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      })
    : '-'
  const categoryName =
    registration.registration_category_name ||
    (registration as RegistrationWithCategory).registration_category?.name ||
    'Peserta Umum'
  const verifyUrl = `${window.location.origin}/verify/${cert.verification_code}`
  const qrImageUrl = `https://api.qrserver.com/v1/create-qr-code/?size=140x140&data=${encodeURIComponent(verifyUrl)}`

  const borderStyle = template.border_style === 'double' ? 'double' : template.border_style === 'simple' ? 'solid' : 'none'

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
        className="certificate-print relative rounded-lg border-4 p-8 text-center"
        style={{
          backgroundColor: template.background_color,
          borderColor: template.primary_color,
          borderStyle,
          color: template.text_color,
        }}
      >
        {template.logo_url && (
          <img src={template.logo_url} alt="Logo sertifikat" className="mx-auto mb-4 h-16 max-w-[180px] object-contain" />
        )}
        <p className="text-[10px] font-bold uppercase tracking-[0.25em]" style={{ color: template.secondary_color }}>
          {institutionName}
        </p>
        <h2 className="mt-2 font-serif text-3xl font-bold tracking-tight" style={{ color: template.text_color }}>
          {template.title_text}
        </h2>
        <p className="mt-1 font-mono text-[11px]" style={{ color: template.text_color }}>No: {cert.certificate_number}</p>

        <p className="mt-6 text-xs" style={{ color: template.text_color }}>{template.subtitle_text}</p>
        <p className="mt-1 border-b pb-2 text-2xl font-bold" style={{ color: template.primary_color, borderColor: template.primary_color }}>
          {participantName}
        </p>
        {registration.profiles?.institution && (
          <p className="mt-1 text-xs font-medium" style={{ color: template.text_color }}>{registration.profiles.institution}</p>
        )}
        <p className="mt-1 text-[11px] font-semibold uppercase tracking-wide" style={{ color: template.secondary_color }}>
          Kategori pendaftaran: {categoryName}
        </p>

        <p className="mx-auto mt-5 max-w-xl text-xs leading-relaxed" style={{ color: template.text_color }}>
          Atas partisipasi aktif sebagai <strong>PESERTA</strong> dalam kegiatan akademik{' '}
          <strong>&quot;{eventTitle}&quot;</strong> pada <strong>{eventDate}</strong>.
        </p>

        <div className="mt-8 flex flex-wrap items-end justify-between gap-6 border-t pt-5 text-left" style={{ borderColor: `${template.primary_color}40` }}>
          <div className="flex items-center gap-3">
            <img
              src={qrImageUrl}
              alt="QR Validasi Sertifikat"
              className="h-20 w-20 border bg-white p-1"
              style={{ borderColor: template.primary_color }}
            />
            <div className="text-[10px] leading-relaxed" style={{ color: template.text_color }}>
              <span className="inline-flex items-center gap-1 font-bold" style={{ color: template.secondary_color }}>
                <ShieldCheck className="h-3.5 w-3.5" /> TERVERIFIKASI DIGITAL
              </span>
              <p className="mt-0.5 font-mono text-[10px]">
                Kode: {cert.verification_code}
              </p>
              <p className="max-w-[200px] break-all text-[9px] opacity-70">{verifyUrl}</p>
            </div>
          </div>

          <div className="text-center text-xs">
            <p>Ketua Panitia Pelaksana,</p>
            {template.signature_url && (
              <img src={template.signature_url} alt="Tanda tangan" className="mx-auto mt-3 h-12 max-w-[140px] object-contain" />
            )}
            <div className={`${template.signature_url ? 'mt-3' : 'mt-10'} border-t px-6 pt-1 font-semibold`} style={{ borderColor: template.primary_color }}>
              {template.issuer_name}
            </div>
          </div>
        </div>
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <span className="inline-flex items-center gap-1.5 text-[11px] text-slate-400">
          <QrCode className="h-3.5 w-3.5 text-sky-400" />
          Gunakan dialog cetak browser dan pilih <strong className="text-slate-200">Save as PDF</strong> untuk mengunduh PDF resmi.
        </span>
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-blue-500"
        >
          <Printer className="h-3.5 w-3.5" /> Cetak / Unduh PDF
        </button>
      </div>
    </AdminModal>
  )
}
