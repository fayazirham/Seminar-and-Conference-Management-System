import { useEffect, useState } from 'react'
import { Award, Eye, Sparkles } from 'lucide-react'
import { supabase } from '../../../../lib/supabase/client'
import type { RegistrationRow } from '../../types'
import { CertificatePreviewModal } from '../../../../shared/components/CertificatePreviewModal'

export function AdminCertificatesPage() {
  const [attendees, setAttendees] = useState<RegistrationRow[]>([])
  const [loading, setLoading] = useState(true)
  const [previewReg, setPreviewReg] = useState<RegistrationRow | null>(null)

  async function loadAttendees() {
    if (!supabase) return
    setLoading(true)
    const { data } = await supabase
      .from('registration')
      .select(`
        *,
        profiles:participant_id(id, full_name, student_or_employee_number, email, institution),
        events:event_id(id, title, starts_at, location, registration_fee),
        certificates(*)
      `)
      .eq('status', 'attended')
      .order('attended_at', { ascending: false })

    setAttendees((data as RegistrationRow[]) || [])
    setLoading(false)
  }

  useEffect(() => {
    loadAttendees()
  }, [])

  async function issueCertificate(reg: RegistrationRow) {
    if (!supabase || reg.certificates) return

    const year = new Date().getFullYear()
    const randomSuffix = Math.floor(100000 + Math.random() * 900000)
    const certNumber = `CERT-FST-${year}-${randomSuffix}`
    const verificationCode = `VRF-${crypto.randomUUID().slice(0, 8).toUpperCase()}`

    await supabase.from('certificates').insert({
      registration_id: reg.id,
      certificate_number: certNumber,
      pdf_path: `/certificates/${certNumber}.pdf`,
      verification_code: verificationCode,
    })

    await supabase.from('notifications').insert({
      user_id: reg.participant_id,
      title: 'Sertifikat Digital Telah Terbit',
      message: `Sertifikat untuk kegiatan "${reg.events?.title}" sudah dapat diunduh di portal peserta.`,
    })

    loadAttendees()
  }

  async function issueAllMissing() {
    const unissued = attendees.filter((a) => !a.certificates)
    for (const item of unissued) {
      await issueCertificate(item)
    }
  }

  return (
    <section className="workspace-page">
      <p className="eyebrow">ADMIN / SERTIFIKAT DIGITAL & QR</p>
      <div className="page-heading-row">
        <div>
          <h1 className="workspace-title">Penerbitan sertifikat</h1>
          <p className="muted-copy">
            Terbitkan sertifikat digital otomatis dengan QR Code validasi bagi peserta berstatus hadir (attended).
          </p>
        </div>
        <button
          type="button"
          onClick={issueAllMissing}
          className="primary-button inline-flex cursor-pointer items-center gap-2"
        >
          <Sparkles className="h-3.5 w-3.5 text-[#d9f36a]" /> Terbitkan Semua Sertifikat
        </button>
      </div>

      <div className="mt-7 overflow-x-auto border border-[#e6eae3] bg-white">
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-[#e6eae3] bg-[#f7f8f6] text-[10px] font-bold uppercase tracking-wider text-[#647068]">
              <th className="p-3.5">Peserta Hadir</th>
              <th className="p-3.5">Kegiatan</th>
              <th className="p-3.5">Nomor Sertifikat & Kode QR</th>
              <th className="p-3.5 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#edf0eb]">
            {loading ? (
              <tr>
                <td colSpan={4} className="p-8 text-center text-[#78827c]">
                  Memuat daftar peserta hadir...
                </td>
              </tr>
            ) : attendees.length === 0 ? (
              <tr>
                <td colSpan={4} className="p-8 text-center text-[#78827c]">
                  Belum ada peserta berstatus <strong>Hadir (Attended)</strong>. Ubah status di menu Pendaftaran.
                </td>
              </tr>
            ) : (
              attendees.map((reg) => (
                <tr key={reg.id} className="hover:bg-[#fafbf9]">
                  <td className="p-3.5">
                    <strong className="block text-[#182321]">{reg.profiles?.full_name}</strong>
                    <span className="text-[11px] text-[#78827c]">{reg.profiles?.institution || '-'}</span>
                  </td>
                  <td className="p-3.5 font-medium text-[#182321]">{reg.events?.title}</td>
                  <td className="p-3.5">
                    {reg.certificates ? (
                      <div>
                        <span className="font-mono text-[11px] font-semibold text-[#263a30]">
                          {reg.certificates.certificate_number}
                        </span>
                        <span className="ml-2 bg-[#eff3e8] px-2 py-0.5 font-mono text-[10px] text-[#3c5128]">
                          QR: {reg.certificates.verification_code}
                        </span>
                      </div>
                    ) : (
                      <span className="text-[11px] text-amber-700">Belum diterbitkan</span>
                    )}
                  </td>
                  <td className="p-3.5 text-right">
                    {reg.certificates ? (
                      <button
                        type="button"
                        onClick={() => setPreviewReg(reg)}
                        className="inline-flex items-center gap-1.5 border border-[#263a30] bg-white px-3 py-1.5 text-[11px] font-medium text-[#263a30] hover:bg-[#eff3e8]"
                      >
                        <Eye className="h-3.5 w-3.5" /> Pratinjau & Cetak PDF
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => issueCertificate(reg)}
                        className="inline-flex items-center gap-1.5 bg-[#263a30] px-3 py-1.5 text-[11px] font-medium text-white"
                      >
                        <Award className="h-3.5 w-3.5 text-[#d9f36a]" /> Terbitkan Sertifikat
                      </button>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <CertificatePreviewModal registration={previewReg} onClose={() => setPreviewReg(null)} />
    </section>
  )
}
