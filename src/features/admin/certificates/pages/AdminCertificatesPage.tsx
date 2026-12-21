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
        registration_category_name,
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
        <div className="mt-4 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-300">
          {actionError}
        </div>
      )}
      {actionNotice && (
        <div className="mt-4 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-300">
          {actionNotice}
        </div>
      )}

      <div className="relative mt-7 rounded-2xl border border-slate-800 bg-slate-900/75 p-4 backdrop-blur">
        <span className="mb-2 block text-xs font-semibold text-slate-300">
          Pilih event untuk menerbitkan sertifikat
        </span>
        <button
          type="button"
          onClick={() => setPickerOpen((open) => !open)}
          className="flex w-full max-w-3xl items-center justify-between rounded-xl border border-slate-700 bg-slate-950/80 px-3.5 py-2.5 text-left text-sm text-slate-100 outline-none transition hover:border-sky-500/60"
          aria-expanded={pickerOpen}
        >
          <span className={`truncate ${selectedEvent ? 'text-white' : 'text-slate-400'}`}>
            {selectedEvent?.title || '-- Pilih event --'}
          </span>
          <span className="ml-3 text-xs text-slate-400">{pickerOpen ? '▲' : '▼'}</span>
        </button>

        {pickerOpen && (
          <div className="absolute inset-x-4 top-[calc(100%-1rem)] z-30 mt-1.5 max-h-80 max-w-3xl overflow-y-auto rounded-xl border border-slate-700 bg-slate-900 p-1.5 shadow-2xl shadow-black/60">
            <button
              type="button"
              onClick={() => {
                setSelectedEventId('')
                setPickerOpen(false)
              }}
              className="w-full rounded-lg px-3 py-2 text-left text-xs text-slate-400 hover:bg-slate-800"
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
                className={`flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left transition ${
                  event.missing > 0
                    ? 'bg-amber-500/15 text-amber-100 hover:bg-amber-500/25'
                    : 'text-slate-100 hover:bg-slate-800'
                }`}
              >
                <span className="min-w-0">
                  <span className="flex items-center gap-1.5 truncate text-xs font-semibold">
                    {event.missing > 0 && <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-400" />}
                    {event.title}
                  </span>
                  <span className="block pl-5 text-[10px] text-slate-400">
                    {event.total} eligible · {event.status === 'completed' ? 'Completed' : 'Waktu berakhir'}
                  </span>
                </span>
                <span
                  className={`shrink-0 rounded-full border px-2 py-0.5 font-mono text-[10px] font-bold ${
                    event.missing > 0
                      ? 'border-amber-500/40 bg-amber-500/20 text-amber-300'
                      : 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                  }`}
                >
                  {event.missing > 0 ? `${event.missing} belum terbit` : '✓ Lengkap'}
                </span>
              </button>
            ))}
          </div>
        )}

        {selectedEvent && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-4 border-t border-slate-800 pt-4">
            <div>
              <h2 className="text-sm font-bold text-white">{selectedEvent.title}</h2>
              <p className="mt-1 text-[11px] text-slate-400">
                Eligible: {selectedEvent.total} · Belum terbit: {selectedEvent.missing}
              </p>
            </div>
            <button
              type="button"
              disabled={unissued.length === 0 || bulkProcessing}
              onClick={issueAllMissing}
              className="primary-button inline-flex items-center gap-2 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Sparkles className="h-3.5 w-3.5" />
              {bulkProcessing ? 'Memproses...' : `Terbitkan Semua (${unissued.length})`}
            </button>
          </div>
        )}
      </div>

      {!selectedEvent ? (
        <div className="mt-5 rounded-2xl border border-dashed border-slate-700 bg-slate-900/50 p-10 text-center text-sm text-slate-400">
          Pilih event terlebih dahulu untuk melihat peserta eligible.
        </div>
      ) : (
        <div className="mt-7 overflow-x-auto rounded-2xl border border-slate-800 bg-slate-900/75 backdrop-blur">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 bg-slate-950/60 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                <th className="p-3.5">Peserta</th>
                <th className="p-3.5">Kategori</th>
                <th className="p-3.5">Nomor Sertifikat & Kode QR</th>
                <th className="p-3.5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {loading ? (
                <tr>
                  <td colSpan={4} className="p-8 text-center text-slate-400">
                    Memuat peserta eligible...
                  </td>
                </tr>
              ) : selectedAttendees.length === 0 ? (
                <tr>
                  <td colSpan={4} className="p-8 text-center text-slate-400">
                    Belum ada peserta eligible pada event ini.
                  </td>
                </tr>
              ) : (
                selectedAttendees.map((reg) => (
                  <tr key={reg.id} className="transition hover:bg-slate-800/40">
                    <td className="p-3.5">
                      <strong className="block text-white">{reg.profiles?.full_name}</strong>
                      <span className="text-[11px] text-slate-400">{reg.profiles?.institution || '-'}</span>
                    </td>
                    <td className="p-3.5 text-slate-300">{reg.registration_category_name || 'Peserta Umum'}</td>
                    <td className="p-3.5">
                      {reg.certificates ? (
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-[11px] font-semibold text-white">
                            {reg.certificates.certificate_number}
                          </span>
                          <span className="rounded-md border border-emerald-500/40 bg-emerald-500/15 px-2 py-0.5 font-mono text-[10px] text-emerald-300">
                            QR: {reg.certificates.verification_code}
                          </span>
                        </div>
                      ) : (
                        <span className="text-[11px] text-amber-300">Belum diterbitkan</span>
                      )}
                    </td>
                    <td className="p-3.5 text-right">
                      {reg.certificates ? (
                        <button
                          type="button"
                          onClick={() => setPreviewReg(reg)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/80 px-3 py-1.5 text-[11px] font-medium text-slate-200 transition hover:border-sky-500/50 hover:bg-slate-800"
                        >
                          <Eye className="h-3.5 w-3.5 text-sky-400" /> Pratinjau & Cetak PDF
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => issueCertificate(reg)}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-[11px] font-semibold text-white transition hover:bg-blue-500"
                        >
                          <Award className="h-3.5 w-3.5" /> Terbitkan Sertifikat
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      <CertificatePreviewModal registration={previewReg} onClose={() => setPreviewReg(null)} />
    </section>
  )
}
