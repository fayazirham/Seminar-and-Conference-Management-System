import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../../../../lib/supabase/client'
import { useAuth } from '../../../auth/context/auth-context'
import { ETicketModal } from '../../components/ETicketModal'
import type { ParticipantRegistrationRow } from '../../types'
import { useLanguage } from '../../../../shared/i18n/language-context'

export function ParticipantRegistrationsPage() {
  const { profile } = useAuth()
  const { t } = useLanguage()
  const [registrations, setRegistrations] = useState<ParticipantRegistrationRow[]>([])
  const [ticketTarget, setTicketTarget] = useState<ParticipantRegistrationRow | null>(null)
  const [meetingUrl, setMeetingUrl] = useState<string | null>(null)
  const [toastMsg, setToastMsg] = useState<string | null>(null)

  const loadMyRegistrations = useCallback(async () => {
    if (!supabase || !profile?.id) return
    const { data } = await supabase
      .from('registration')
      .select(
        '*, events:event_id(id, title, starts_at, ends_at, location, delivery_mode, registration_fee, categories(name)), registration_category:registration_category_id(id, name, registration_requirements(id, label, requirement_type, is_required, is_active)), papers(id, title, file_path, review_status), certificates(id, certificate_number, verification_code, issued_at), registration_documents(*)'
      )
      .eq('participant_id', profile.id)
      .order('registered_at', { ascending: false })

    setRegistrations((data as unknown as ParticipantRegistrationRow[]) || [])
  }, [profile?.id])

  async function openTicket(reg: ParticipantRegistrationRow) {
    setTicketTarget(reg)
    setMeetingUrl(null)
    if (!supabase || !reg.events || reg.events.delivery_mode === 'offline') return
    const { data } = await supabase.rpc('get_my_event_meeting_url', { p_event_id: reg.event_id })
    setMeetingUrl((data as string | null) || null)
  }

  useEffect(() => {
    loadMyRegistrations()
  }, [loadMyRegistrations])

  async function handleReuploadPayment(reg: ParticipantRegistrationRow, file: File) {
    if (!supabase || !profile?.id) return
    const ext = file.name.split('.').pop() || 'jpg'
    const path = `${profile.id}/${reg.event_id}-pay-${Date.now()}.${ext}`
    const { error } = await supabase.storage
      .from('payment-proofs')
      .upload(path, file, { upsert: true })
    if (error) {
      setToastMsg(`Gagal unggah bukti bayar: ${error.message}`)
      return
    }
    const { data } = supabase.storage.from('payment-proofs').getPublicUrl(path)
    await supabase
      .from('registration')
      .update({ payment_proof_url: data.publicUrl, payment_status: 'pending' })
      .eq('id', reg.id)

    setToastMsg('Bukti pembayaran baru berhasil diunggah!')
    loadMyRegistrations()
  }

  async function handleReuploadPaper(reg: ParticipantRegistrationRow, file: File) {
    if (!supabase || !profile?.id) return
    const path = `${profile.id}/${reg.event_id}-paper-${Date.now()}.pdf`
    const { error } = await supabase.storage
      .from('conference-papers')
      .upload(path, file, { upsert: true })
    if (error) {
      setToastMsg(`Gagal unggah revisi makalah: ${error.message}`)
      return
    }
    const { data } = supabase.storage.from('conference-papers').getPublicUrl(path)
    const { error: paperErr } = await supabase.from('papers').upsert(
      {
        registration_id: reg.id,
        title: reg.papers?.title || 'Makalah Konferensi',
        file_path: data.publicUrl,
      },
      { onConflict: 'registration_id' }
    )
    if (paperErr) {
      setToastMsg(`Gagal menyimpan revisi makalah: ${paperErr.message}`)
      return
    }

    setToastMsg('Revisi dokumen makalah PDF berhasil diunggah!')
    loadMyRegistrations()
  }

  async function handleCancelRegistration(reg: ParticipantRegistrationRow) {
    if (!supabase) return
    const confirmed = window.confirm(
      `Batalkan pendaftaran pada "${reg.events?.title || 'kegiatan ini'}"? Pendaftaran tidak dapat dikembalikan.`
    )
    if (!confirmed) return

    const { error } = await supabase.rpc('cancel_registration', {
      p_registration_id: reg.id,
    })
    if (error) {
      setToastMsg(`Gagal membatalkan pendaftaran: ${error.message}`)
      return
    }

    await supabase.from('notifications').insert({
      user_id: reg.participant_id,
      title: 'Pendaftaran Dibatalkan',
      message: `Pendaftaran Anda pada kegiatan "${reg.events?.title || ''}" telah dibatalkan. Anda dapat mendaftar ulang setelah 1 jam.`,
    })

    setToastMsg('Pendaftaran berhasil dibatalkan. Anda dapat mendaftar ulang setelah 1 jam.')
    loadMyRegistrations()
  }

  async function openDocumentFile(path: string) {
    if (!supabase) return
    const { data, error } = await supabase.storage
      .from('registration-documents')
      .createSignedUrl(path, 60)
    if (error || !data) {
      setToastMsg(`Gagal membuka dokumen: ${error?.message || 'URL tidak tersedia.'}`)
      return
    }
    window.open(data.signedUrl, '_blank', 'noopener')
  }

  async function handleReuploadDocument(
    reg: ParticipantRegistrationRow,
    requirementId: string,
    file: File
  ) {
    if (!supabase || !profile?.id) return
    const path = `${profile.id}/${reg.event_id}-${requirementId}-${Date.now()}-${file.name}`
    const { error } = await supabase.storage
      .from('registration-documents')
      .upload(path, file, { upsert: true, contentType: file.type })
    if (error) {
      setToastMsg(`Gagal mengunggah dokumen: ${error.message}`)
      return
    }
    const requirement = reg.registration_category?.registration_requirements?.find(
      (item) => item.id === requirementId
    )
    const { error: documentError } = await supabase
      .from('registration_documents')
      .upsert(
        {
          registration_id: reg.id,
          requirement_id: requirementId,
          label_snapshot: requirement?.label || 'Dokumen',
          file_path: path,
          original_name: file.name,
          mime_type: file.type,
          file_size: file.size,
          review_status: 'pending',
          reviewed_at: null,
          reviewer_notes: null,
        },
        { onConflict: 'registration_id,requirement_id' }
      )
    if (documentError) {
      setToastMsg(`Gagal menyimpan dokumen: ${documentError.message}`)
      return
    }

    setToastMsg('Dokumen berhasil diperbarui dan menunggu verifikasi ulang.')
    loadMyRegistrations()
  }

  return (
    <section className="space-y-6">
      {toastMsg && (
        <div className="flex items-center justify-between rounded-xl border border-emerald-400/30 bg-emerald-500/15 px-4 py-3 text-xs font-medium text-emerald-300">
          <span>{toastMsg}</span>
          <button type="button" onClick={() => setToastMsg(null)} className="font-bold">
            ✕
          </button>
        </div>
      )}

      <div className="space-y-4 rounded-2xl border border-sky-400/15 bg-slate-900/75 p-5 shadow-lg shadow-black/20 backdrop-blur">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-sky-400/15 pb-3">
          <div>
            <h2 className="text-base font-bold text-white">
              Status Pendaftaran, Pembayaran, Makalah & E-Ticket
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Pantau status verifikasi panitia, unggah ulang bukti transfer atau revisi makalah PDF,
              dan cetak kartu peserta.
            </p>
          </div>
          <Link
            to="/participant"
            className="rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-blue-500"
          >
            + Daftar Kegiatan Lain
          </Link>
        </div>

        {registrations.length === 0 ? (
          <div className="rounded-xl border border-dashed border-sky-400/20 bg-slate-950/60 p-8 text-center text-xs text-slate-400">
            Anda belum mendaftar pada kegiatan apa pun. Silakan jelajahi katalog kegiatan.
          </div>
        ) : (
          <div className="space-y-4">
            {registrations.map((reg) => {
              const isApproved = reg.status === 'accepted' || reg.status === 'attended'
              const isPaperRegistration = Boolean(
                reg.registration_category?.registration_requirements?.some(
                  (requirement) =>
                    requirement.requirement_type === 'paper' &&
                    requirement.is_required &&
                    requirement.is_active
                )
              )
              const documentRequirements = (
                reg.registration_category?.registration_requirements || []
              ).filter(
                (requirement) =>
                  requirement.is_active && requirement.requirement_type !== 'paper'
              )
              const documents = reg.registration_documents || []
              const missingDocuments = documentRequirements.filter(
                (requirement) =>
                  requirement.is_required &&
                  !documents.some((document) => document.requirement_id === requirement.id)
              )
              const canEditDocuments = reg.status === 'pending'
              const statusLabel =
                reg.status === 'cancelled'
                  ? 'Dibatalkan'
                  : isApproved
                    ? 'Diterima'
                    : reg.status === 'rejected'
                      ? 'Ditolak'
                      : 'Menunggu Verifikasi'
              const badgeCls =
                reg.status === 'cancelled'
                  ? 'border-slate-600 bg-slate-800 text-slate-300'
                  : isApproved
                    ? 'border-emerald-400/30 bg-emerald-500/15 text-emerald-300'
                    : reg.status === 'rejected'
                      ? 'border-rose-400/30 bg-rose-500/15 text-rose-300'
                      : 'border-amber-400/30 bg-amber-500/15 text-amber-300'

              return (
                <div
                  key={reg.id}
                  className="space-y-3 rounded-xl border border-slate-800 bg-[#0b1224] p-4 text-xs sm:p-5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="mb-1 flex flex-wrap items-center gap-2">
                        <span className="font-mono text-[11px] font-bold text-slate-400">
                          REG-{reg.id.slice(0, 6).toUpperCase()}
                        </span>
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${badgeCls}`}
                        >
                          {statusLabel === 'Dibatalkan'
                            ? t('ui.cancelled')
                            : statusLabel === 'Diterima'
                              ? t('ui.accepted')
                              : statusLabel === 'Ditolak'
                                ? t('ui.rejected')
                                : statusLabel === 'Menunggu Verifikasi'
                                  ? t('ui.pending')
                                  : statusLabel}
                        </span>
                        <span className="rounded bg-slate-800 px-2 py-0.5 font-mono text-[10px] text-sky-300">
                          {reg.registration_category_name || reg.events?.categories?.name || 'Acara'}
                        </span>
                      </div>
                      <h3 className="text-sm font-bold text-white">
                        {reg.events?.title || '-'}
                      </h3>
                      <div className="mt-0.5 font-mono text-[11px] text-slate-400">
                        {reg.events?.starts_at
                          ? new Date(reg.events.starts_at).toLocaleDateString('id-ID')
                          : '-'}{' '}
                        • {reg.events?.location || '-'}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {reg.status === 'cancelled' ? (
                        <span className="rounded-lg bg-slate-800 px-3 py-1.5 font-mono text-[11px] text-slate-400">
                          Pendaftaran dibatalkan
                        </span>
                      ) : (
                        <>
                          {isApproved ? (
                            <button
                              type="button"
                              onClick={() => openTicket(reg)}
                              className="rounded-lg bg-blue-600 px-3.5 py-2 font-semibold text-white shadow-sm transition hover:bg-blue-500"
                            >
                              Cetak Kartu Peserta / E-Ticket
                            </button>
                          ) : (
                            <span className="rounded-lg border border-amber-400/25 bg-amber-500/15 px-3 py-1.5 font-mono text-[11px] text-amber-300">
                              Menunggu Validasi Panitia
                            </span>
                          )}
                          {(reg.status === 'pending' || reg.status === 'accepted') && (
                            <button
                              type="button"
                              onClick={() => handleCancelRegistration(reg)}
                              className="rounded-lg border border-rose-500/30 bg-rose-500/15 px-3 py-2 text-[11px] font-semibold text-rose-300 transition hover:bg-rose-500/25"
                            >
                              {t('participant.registrations.cancel')}
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  </div>

                  {/* Payment & Paper Strip */}
                  <div className="grid grid-cols-1 gap-3 border-t border-slate-800 pt-3 sm:grid-cols-2">
                    <div className="flex items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-950/60 p-3">
                      <div>
                        <div className="text-[11px] text-slate-400">Status Pembayaran:</div>
                        <div className="font-semibold text-white">
                          {Number(reg.registration_price ?? reg.events?.registration_fee ?? 0) === 0
                            ? 'Gratis (Otomatis Terverifikasi)'
                            : reg.payment_status === 'verified'
                              ? 'Terverifikasi'
                              : reg.payment_status === 'rejected'
                                ? 'Ditolak'
                                : 'Menunggu Verifikasi'}
                        </div>
                        {reg.payment_proof_url && (
                          <a
                            href={reg.payment_proof_url}
                            target="_blank"
                            rel="noreferrer"
                            className="font-mono text-[10px] text-sky-400 hover:underline"
                          >
                            Lihat Bukti Bayar ↗
                          </a>
                        )}
                      </div>

                      {Number(reg.registration_price ?? reg.events?.registration_fee ?? 0) > 0 && !isApproved && reg.status !== 'cancelled' && (
                        <label className="cursor-pointer rounded-md border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-[11px] font-semibold text-slate-200 hover:bg-slate-700">
                          Ganti Bukti Bayar
                          <input
                            type="file"
                            accept=".jpg,.jpeg,.png,.pdf"
                            className="hidden"
                            onChange={(e) => {
                              const f = e.target.files?.[0]
                              if (f) handleReuploadPayment(reg, f)
                            }}
                          />
                        </label>
                      )}
                    </div>

                    <div className="flex items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-950/60 p-3">
                      <div>
                        <div className="text-[11px] text-slate-400">
                          Dokumen Makalah (Konferensi):
                        </div>
                        {reg.papers ? (
                          <a
                            href={reg.papers.file_path}
                            target="_blank"
                            rel="noreferrer"
                            className="font-semibold text-sky-300 hover:underline"
                          >
                            {reg.papers.title || 'Buka Berkas PDF'} ↗
                          </a>
                        ) : (
                          <div className="font-mono text-[11px] text-slate-500">
                            {isPaperRegistration ? 'Belum diunggah' : 'Tidak diwajibkan'}
                          </div>
                        )}
                      </div>

                      {isPaperRegistration && reg.status !== 'cancelled' && (
                        <label className="cursor-pointer rounded-md border border-indigo-400/30 bg-indigo-500/15 px-2.5 py-1.5 text-[11px] font-semibold text-indigo-300 hover:bg-indigo-500/25">
                          Revisi PDF
                          <input
                            type="file"
                            accept=".pdf"
                            className="hidden"
                            onChange={(e) => {
                              const f = e.target.files?.[0]
                              if (f) handleReuploadPaper(reg, f)
                            }}
                          />
                        </label>
                      )}
                    </div>
                  </div>

                  {(documentRequirements.length > 0 || missingDocuments.length > 0) && (
                    <div className="space-y-2 rounded-lg border border-slate-800 bg-slate-950/60 p-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="text-[11px] font-semibold text-slate-200">
                          Dokumen Pendaftaran
                        </div>
                        {missingDocuments.length > 0 && (
                          <span className="rounded border border-amber-400/30 bg-amber-500/15 px-2 py-0.5 font-mono text-[10px] text-amber-300">
                            Wajib belum lengkap: {missingDocuments.map((d) => d.label).join(', ')}
                          </span>
                        )}
                      </div>
                      <ul className="space-y-2">
                        {documentRequirements.map((requirement) => {
                          const document = documents.find(
                            (item) => item.requirement_id === requirement.id
                          )
                          const canReplace =
                            canEditDocuments && document?.review_status !== 'verified'
                          return (
                            <li
                              key={requirement.id}
                              className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 pb-2 last:border-b-0 last:pb-0"
                            >
                              <div>
                                <span className="font-semibold text-white">
                                  {requirement.label}
                                  {requirement.is_required ? ' *' : ' (opsional)'}
                                </span>
                                <p className="text-[10px] text-slate-400">
                                  {document
                                    ? `${document.original_name} · status ${document.review_status}${document.reviewer_notes ? ` — ${document.reviewer_notes}` : ''}`
                                    : 'Belum diunggah'}
                                </p>
                              </div>
                              <div className="flex flex-wrap items-center gap-1.5">
                                {document && (
                                  <button
                                    type="button"
                                    onClick={() => openDocumentFile(document.file_path)}
                                    className="rounded border border-slate-700 bg-slate-800 px-2 py-1 text-[10px] font-semibold text-slate-200 hover:bg-slate-700"
                                  >
                                    Lihat
                                  </button>
                                )}
                                {canReplace && (
                                  <label className="cursor-pointer rounded border border-slate-700 bg-slate-800 px-2 py-1 text-[10px] font-semibold text-slate-200 hover:bg-slate-700">
                                    {document ? 'Ganti' : 'Unggah'}
                                    <input
                                      type="file"
                                      accept=".pdf,.jpg,.jpeg,.png"
                                      className="hidden"
                                      onChange={(e) => {
                                        const file = e.target.files?.[0]
                                        if (file) {
                                          handleReuploadDocument(reg, requirement.id, file)
                                        }
                                      }}
                                    />
                                  </label>
                                )}
                              </div>
                            </li>
                          )
                        })}
                      </ul>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </div>

      {ticketTarget && (
        <ETicketModal
          open={Boolean(ticketTarget)}
          onClose={() => setTicketTarget(null)}
          participantName={profile?.full_name || 'Peserta FST'}
          participantNim={profile?.student_or_employee_number || '-'}
          registrationId={ticketTarget.id}
          eventTitle={ticketTarget.events?.title || '-'}
          eventDate={
            ticketTarget.events?.starts_at
              ? new Date(ticketTarget.events.starts_at).toLocaleDateString('id-ID')
              : '-'
          }
          eventLocation={ticketTarget.events?.location || '-'}
          registrationCategory={ticketTarget.registration_category_name}
          deliveryMode={ticketTarget.events?.delivery_mode || 'offline'}
          meetingUrl={meetingUrl}
        />
      )}
    </section>
  )
}