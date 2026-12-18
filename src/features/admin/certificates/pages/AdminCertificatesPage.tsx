import { useEffect, useMemo, useState } from 'react'
import { AlertTriangle, Award, Eye, Sparkles } from 'lucide-react'
import { supabase } from '../../../../lib/supabase/client'
import type { CertificateTemplateRow, RegistrationRow } from '../../../../shared/types/db'
import { CertificatePreviewModal } from '../../../../shared/components/CertificatePreviewModal'
import { useLanguage } from '../../../../shared/i18n/language-context'

type CertificateCandidate = RegistrationRow & {
  events?: (NonNullable<RegistrationRow['events']> & {
    ends_at: string
    status: 'draft' | 'published' | 'cancelled' | 'completed'
  }) | null
}

interface CertificateEventOption {
  id: string
  title: string
  status: 'draft' | 'published' | 'cancelled' | 'completed'
  ends_at: string
  total: number
  missing: number
}

export function AdminCertificatesPage() {
  const { t } = useLanguage()
  const [attendees, setAttendees] = useState<CertificateCandidate[]>([])
  const [loading, setLoading] = useState(true)
  const [previewReg, setPreviewReg] = useState<RegistrationRow | null>(null)
  const [selectedEventId, setSelectedEventId] = useState('')
  const [pickerOpen, setPickerOpen] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)
  const [actionNotice, setActionNotice] = useState<string | null>(null)
  const [bulkProcessing, setBulkProcessing] = useState(false)
  const [template, setTemplate] = useState<CertificateTemplateRow | null>(null)

  async function loadAttendees() {
    if (!supabase) return
    setLoading(true)
    const { data, error } = await supabase
      .from('registration')
      .select(`
        *,
        profiles:participant_id(id, full_name, student_or_employee_number, email, institution),
        events:event_id(id, title, starts_at, ends_at, location, registration_fee, status),
        certificates(*)
      `)
      .in('status', ['accepted', 'attended'])
      .order('registered_at', { ascending: false })

    if (error) setActionError(`Gagal memuat calon peserta: ${error.message}`)
    const now = Date.now()
    const candidates = ((data as unknown as CertificateCandidate[]) || []).filter((registration) => {
      const event = registration.events
      return Boolean(
        event &&
          event.status !== 'cancelled' &&
          (event.status === 'completed' ||
            (event.status === 'published' && new Date(event.ends_at).getTime() <= now))
      )
    })
    setAttendees(candidates)
    setLoading(false)
  }

  async function loadTemplate() {
    if (!supabase) return
    const { data, error } = await supabase
      .from('certificate_templates')
      .select('*')
      .eq('is_default', true)
      .maybeSingle()
    if (error) setActionError(`Gagal memuat template sertifikat: ${error.message}`)
    setTemplate((data as CertificateTemplateRow | null) || null)
  }

  useEffect(() => {
    void loadAttendees()
    void loadTemplate()
  }, [])

  const eventOptions = useMemo<CertificateEventOption[]>(() => {
    const map = new Map<string, CertificateEventOption>()
    for (const registration of attendees) {
      const event = registration.events
      if (!event) continue
      const current = map.get(event.id) || {
        id: event.id,
        title: event.title,
        status: event.status,
        ends_at: event.ends_at,
        total: 0,
        missing: 0,
      }
      current.total += 1
      if (!registration.certificates) current.missing += 1
      map.set(event.id, current)
    }
    return [...map.values()].sort((a, b) => b.missing - a.missing || a.title.localeCompare(b.title))
  }, [attendees])

  const selectedEvent = eventOptions.find((event) => event.id === selectedEventId) || null
  const selectedAttendees = selectedEventId
    ? attendees.filter((registration) => registration.events?.id === selectedEventId)
    : []
  const unissued = selectedAttendees.filter((registration) => !registration.certificates)

  async function issueCertificate(reg: CertificateCandidate, reload = true) {
    if (!supabase || reg.certificates) return false
    if (!template) {
      setActionError('Template sertifikat default belum tersedia. Atur template terlebih dahulu.')
      return false
    }

    if (reg.status === 'accepted') {
      const { error: attendanceError } = await supabase
        .from('registration')
        .update({ status: 'attended', attended_at: new Date().toISOString() })
        .eq('id', reg.id)
      if (attendanceError) {
        setActionError(`Gagal mencatat kehadiran peserta: ${attendanceError.message}`)
        return false
      }
    }

    const year = new Date().getFullYear()
    const randomSuffix = Math.floor(100000 + Math.random() * 900000)
    const certNumber = `CERT-FST-${year}-${randomSuffix}`
    const verificationCode = `VRF-${crypto.randomUUID().slice(0, 8).toUpperCase()}`

    const { error } = await supabase.from('certificates').insert({
      registration_id: reg.id,
      certificate_number: certNumber,
      pdf_path: `/certificates/${certNumber}.pdf`,
      verification_code: verificationCode,
      template_snapshot: template,
    })

    if (error) {
      setActionError(`Gagal menerbitkan sertifikat: ${error.message}`)
      return false
    }

    await supabase.from('notifications').insert({
      user_id: reg.participant_id,
      title: 'Sertifikat Digital Telah Terbit',
      message: `Sertifikat untuk kegiatan "${reg.events?.title}" sudah dapat diunduh di portal peserta.`,
    })

    if (reload) await loadAttendees()
    return true
  }

  async function issueAllMissing() {
    if (!selectedEvent || unissued.length === 0) return
    if (!window.confirm(`Terbitkan ${unissued.length} sertifikat untuk event "${selectedEvent.title}"?`)) return

    setBulkProcessing(true)
    setActionError(null)
    setActionNotice(null)
    let successCount = 0
    for (const registration of unissued) {
      if (await issueCertificate(registration, false)) successCount += 1
    }
    await loadAttendees()
    setBulkProcessing(false)
    setActionNotice(
      `${successCount} dari ${unissued.length} sertifikat berhasil diterbitkan untuk ${selectedEvent.title}.`
    )
  }

  return (
    <section className="workspace-page">
      <p className="eyebrow">{t('admin.shell.navCertificates')}</p>
      <div className="page-heading-row">
        <div>
          <h1 className="workspace-title">{t('admin.certificates.title')}</h1>
          <p className="muted-copy">
            Pilih event yang sudah selesai atau berakhir, lalu terbitkan sertifikat untuk banyak peserta sekaligus.
          </p>
        </div>
      </div>

      {actionError && (
        <div className="mt-4 border border-[#efd4cf] bg-[#fff8f6] px-3 py-2 text-xs text-[#9b453a]">
          {actionError}
        </div>
      )}
      {actionNotice && (
        <div className="mt-4 border border-[#c5d695] bg-[#eff3e8] px-3 py-2 text-xs text-[#3c5128]">
          {actionNotice}
        </div>
      )}

      <div className="relative mt-7 border border-[#e6eae3] bg-white p-4">
        <span className="mb-2 block text-xs font-semibold text-[#4b5850]">{t('admin.certificates.chooseEvent')}</span>
        <button
          type="button"
          onClick={() => setPickerOpen((open) => !open)}
          className="flex w-full max-w-3xl items-center justify-between border border-[#dfe5dc] bg-[#fdfefd] px-3 py-2.5 text-left text-sm hover:border-[#82984c]"
          aria-expanded={pickerOpen}
        >
          <span className="truncate">{selectedEvent?.title || '-- Pilih event --'}</span>
          <span className="ml-3 text-xs text-[#78827c]">{pickerOpen ? '▲' : '▼'}</span>
        </button>

        {pickerOpen && (
          <div className="absolute inset-x-4 top-[calc(100%-1rem)] z-30 mt-1 max-h-80 max-w-3xl overflow-y-auto border border-[#dfe5dc] bg-white p-1 shadow-xl">
            <button
              type="button"
              onClick={() => {
                setSelectedEventId('')
                setPickerOpen(false)
              }}
              className="w-full px-3 py-2 text-left text-xs text-[#78827c] hover:bg-[#f7f8f6]"
            >
              -- Pilih event --
            </button>
            {eventOptions.map((event) => (
              <button
                key={event.id}
                type="button"
                onClick={() => {
                  setSelectedEventId(event.id)
                  setPickerOpen(false)
                  setActionError(null)
                  setActionNotice(null)
                }}
                className={`flex w-full items-center justify-between gap-3 rounded px-3 py-2 text-left transition ${
                  event.missing > 0
                    ? 'bg-amber-50 text-amber-950 hover:bg-amber-100'
                    : 'text-[#263a30] hover:bg-[#f7f8f6]'
                }`}
              >
                <span className="min-w-0">
                  <span className="flex items-center gap-1.5 truncate text-xs font-semibold">
                    {event.missing > 0 && <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-600" />}
                    {event.title}
                  </span>
                  <span className="block pl-5 text-[10px] text-[#78827c]">
                    {event.total} eligible · {event.status === 'completed' ? 'Completed' : 'Waktu berakhir'}
                  </span>
                </span>
                <span className={`shrink-0 rounded-full px-2 py-0.5 font-mono text-[10px] font-bold ${event.missing > 0 ? 'bg-amber-200 text-amber-900' : 'bg-emerald-50 text-emerald-700'}`}>
                  {event.missing > 0 ? `${event.missing} belum terbit` : '✓ Lengkap'}
                </span>
              </button>
            ))}
          </div>
        )}

        {selectedEvent && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-4 border-t border-[#edf0eb] pt-4">
            <div>
              <h2 className="text-sm font-bold text-[#182321]">{selectedEvent.title}</h2>
              <p className="mt-1 text-[11px] text-[#78827c]">Eligible: {selectedEvent.total} · Belum terbit: {selectedEvent.missing}</p>
            </div>
            <button
              type="button"
              disabled={unissued.length === 0 || bulkProcessing}
              onClick={issueAllMissing}
              className="primary-button inline-flex items-center gap-2 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Sparkles className="h-3.5 w-3.5 text-[#d9f36a]" />
              {bulkProcessing ? t('ui.loading') : `${t('admin.certificates.issueAll')} (${unissued.length})`}
            </button>
          </div>
        )}
      </div>

      {!selectedEvent ? (
        <div className="mt-5 border border-dashed border-[#cbd3c6] bg-white p-10 text-center text-sm text-[#78827c]">
          {t('admin.certificates.chooseEvent')}
        </div>
      ) : (
        <div className="mt-7 overflow-x-auto border border-[#e6eae3] bg-white">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[#e6eae3] bg-[#f7f8f6] text-[10px] font-bold uppercase tracking-wider text-[#647068]">
                <th className="p-3.5">Peserta</th>
                <th className="p-3.5">Kategori</th>
                <th className="p-3.5">Nomor Sertifikat & Kode QR</th>
                <th className="p-3.5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#edf0eb]">
              {loading ? (
                <tr><td colSpan={4} className="p-8 text-center text-[#78827c]">{t('admin.certificates.loading')}</td></tr>
              ) : selectedAttendees.length === 0 ? (
                <tr><td colSpan={4} className="p-8 text-center text-[#78827c]">{t('admin.certificates.empty')}</td></tr>
              ) : selectedAttendees.map((reg) => (
                <tr key={reg.id} className="hover:bg-[#fafbf9]">
                  <td className="p-3.5">
                    <strong className="block text-[#182321]">{reg.profiles?.full_name}</strong>
                    <span className="text-[11px] text-[#78827c]">{reg.profiles?.institution || '-'}</span>
                  </td>
                  <td className="p-3.5">{reg.registration_category_name || 'Peserta Umum'}</td>
                  <td className="p-3.5">
                    {reg.certificates ? (
                      <div>
                        <span className="font-mono text-[11px] font-semibold text-[#263a30]">{reg.certificates.certificate_number}</span>
                        <span className="ml-2 bg-[#eff3e8] px-2 py-0.5 font-mono text-[10px] text-[#3c5128]">QR: {reg.certificates.verification_code}</span>
                      </div>
                    ) : <span className="text-[11px] text-amber-700">{t('admin.certificates.notIssued')}</span>}
                  </td>
                  <td className="p-3.5 text-right">
                    {reg.certificates ? (
                      <button type="button" onClick={() => setPreviewReg(reg)} className="inline-flex items-center gap-1.5 border border-[#263a30] bg-white px-3 py-1.5 text-[11px] font-medium text-[#263a30] hover:bg-[#eff3e8]">
                        <Eye className="h-3.5 w-3.5" /> {t('admin.certificates.preview')}
                      </button>
                    ) : (
                      <button type="button" onClick={() => issueCertificate(reg)} className="inline-flex items-center gap-1.5 bg-[#263a30] px-3 py-1.5 text-[11px] font-medium text-white">
                        <Award className="h-3.5 w-3.5 text-[#d9f36a]" /> Terbitkan Sertifikat
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <CertificatePreviewModal registration={previewReg} onClose={() => setPreviewReg(null)} />
    </section>
  )
}
