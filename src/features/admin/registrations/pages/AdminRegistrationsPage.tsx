import { useEffect, useMemo, useState } from 'react'
import { AlertTriangle, Download, ExternalLink, FileText, Receipt, Search } from 'lucide-react'
import { supabase } from '../../../../lib/supabase/client'
import type { RegistrationDocumentRow, RegistrationRow } from '../../types'
import { PaginationBar } from '../../../../shared/components/PaginationBar'
import { AdminModal } from '../../../../shared/components/AdminModal'
import { useLanguage } from '../../../../shared/i18n/language-context'
import {
  buildFreeAcceptUpdate,
  buildPaymentVerificationUpdate,
  buildStatusUpdate,
  getMissingRequiredDocuments,
  getMissingRequiredDocumentsMap,
  getRegistrationStatusLabel,
} from '../../utils/registration-status'

interface RegistrationEventOption {
  id: string
  title: string
  starts_at: string
  registration_fee: number
  categories?: { name: string } | null
}

interface RegistrationCategoryOption {
  id: string
  name: string
  price: number
  is_active: boolean
}

export function AdminRegistrationsPage() {
  const { t } = useLanguage()
  const [rows, setRows] = useState<RegistrationRow[]>([])
  const [events, setEvents] = useState<RegistrationEventOption[]>([])
  const [eventCategories, setEventCategories] = useState<RegistrationCategoryOption[]>([])
  const [selectedEventId, setSelectedEventId] = useState('')
  const [eventPickerOpen, setEventPickerOpen] = useState(false)
  const [loading, setLoading] = useState(true)
  const [bulkProcessing, setBulkProcessing] = useState(false)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [page, setPage] = useState(1)
  const pageSize = 8

  const [inspectReg, setInspectReg] = useState<RegistrationRow | null>(null)
  const [inspectMissingDocs, setInspectMissingDocs] = useState<string[]>([])
  const [documentBusyId, setDocumentBusyId] = useState<string | null>(null)
  const [draftStatus, setDraftStatus] = useState<Record<string, RegistrationRow['status']>>({})
  const [savingId, setSavingId] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [actionNotice, setActionNotice] = useState<string | null>(null)

  async function loadRegistrations() {
    if (!supabase) return
    setLoading(true)
    const [registrationResult, eventResult] = await Promise.all([
      supabase
        .from('registration')
        .select(`
          *,
          profiles:participant_id(id, full_name, student_or_employee_number, email, avatar_url, phone, institution),
          events:event_id(id, title, starts_at, location, registration_fee, categories(name, slug)),
          papers(*),
          certificates(*),
          registration_documents(*)
        `)
        .order('registered_at', { ascending: false }),
      supabase
        .from('events')
        .select('id, title, starts_at, registration_fee, categories(name)')
        .order('starts_at', { ascending: false }),
    ])

    if (registrationResult.error || eventResult.error) {
      setActionError(`Gagal memuat data: ${registrationResult.error?.message || eventResult.error?.message}`)
    } else {
      setRows((registrationResult.data as RegistrationRow[]) || [])
      setEvents((eventResult.data as unknown as RegistrationEventOption[]) || [])
    }
    setLoading(false)
  }

  useEffect(() => {
    loadRegistrations()
  }, [])

  useEffect(() => {
    async function loadEventCategories() {
      if (!supabase || !selectedEventId) {
        setEventCategories([])
        return
      }
      const { data } = await supabase
        .from('event_registration_categories')
        .select('id, name, price, is_active')
        .eq('event_id', selectedEventId)
        .order('sort_order')
      setEventCategories((data as RegistrationCategoryOption[]) || [])
    }
    void loadEventCategories()
  }, [selectedEventId])

  const selectedEvent = events.find((event) => event.id === selectedEventId) || null
  const eventRows = useMemo(() => rows.filter((row) => row.event_id === selectedEventId), [rows, selectedEventId])
  const eventAttention = useMemo(() => {
    const attention = new Map<string, {
      pendingRegistrations: number
      pendingPayments: number
      pendingDocuments: number
      rejectedDocuments: number
      total: number
    }>()

    for (const row of rows) {
      const current = attention.get(row.event_id) || {
        pendingRegistrations: 0,
        pendingPayments: 0,
        pendingDocuments: 0,
        rejectedDocuments: 0,
        total: 0,
      }
      if (row.status === 'pending') current.pendingRegistrations += 1
      if (row.payment_status === 'pending' && Number(row.registration_price ?? row.events?.registration_fee ?? 0) > 0) {
        current.pendingPayments += 1
      }
      for (const document of row.registration_documents || []) {
        if (document.review_status === 'pending') current.pendingDocuments += 1
        if (document.review_status === 'rejected') current.rejectedDocuments += 1
      }
      current.total =
        current.pendingRegistrations +
        current.pendingPayments +
        current.pendingDocuments +
        current.rejectedDocuments
      attention.set(row.event_id, current)
    }
    return attention
  }, [rows])
  const selectedAttention = selectedEventId ? eventAttention.get(selectedEventId) : undefined
  const activeCategories = eventCategories.filter((category) => category.is_active)
  const hasPaidActiveCategory = activeCategories.some((category) => Number(category.price) > 0)
  const minActivePrice = activeCategories.length
    ? Math.min(...activeCategories.map((category) => Number(category.price)))
    : null
  const eventPriceLabel =
    activeCategories.length === 0
      ? null
      : !hasPaidActiveCategory
        ? 'Gratis'
        : `Berbayar (mulai Rp ${minActivePrice?.toLocaleString('id-ID')})`

  const filtered = useMemo(() => {
    return eventRows.filter((r) => {
      const name = r.profiles?.full_name || ''
      const nim = r.profiles?.student_or_employee_number || ''
      const evTitle = r.events?.title || ''
      const matchQuery =
        name.toLowerCase().includes(search.toLowerCase()) ||
        nim.toLowerCase().includes(search.toLowerCase()) ||
        evTitle.toLowerCase().includes(search.toLowerCase())
      const matchStatus = statusFilter === 'all' || r.status === statusFilter
      return matchQuery && matchStatus
    })
  }, [eventRows, search, statusFilter])

  const paginated = filtered.slice((page - 1) * pageSize, page * pageSize)
  const pendingRows = eventRows.filter((row) => row.status === 'pending')
  const cancelledCount = eventRows.filter((row) => row.status === 'cancelled').length
  const activeEventRows = eventRows.filter(
    (row) => row.status !== 'cancelled' && row.status !== 'rejected'
  )

  async function acceptAllPendingForFreeEvent() {
    if (!supabase || !selectedEvent || hasPaidActiveCategory || pendingRows.length === 0) return

    const confirmed = window.confirm(
      `Terima ${pendingRows.length} peserta yang masih pending untuk "${selectedEvent.title}" (semua kategori aktif gratis)?`
    )
    if (!confirmed) return

    setBulkProcessing(true)
    setActionError(null)
    setActionNotice(null)

    const missingMap = await getMissingRequiredDocumentsMap(pendingRows)
    const eligibleRows = pendingRows.filter((row) => !missingMap.has(row.id))
    const skippedForDocuments = pendingRows.length - eligibleRows.length
    if (eligibleRows.length === 0) {
      setActionError('Semua peserta pending masih memiliki dokumen wajib yang belum diunggah.')
      setBulkProcessing(false)
      return
    }

    const participantByRegistrationId = new Map(
      eligibleRows.map((row) => [row.id, row.participant_id])
    )
    const registrationIds = [...participantByRegistrationId.keys()]
    const { data: updatedRows, error } = await supabase
      .from('registration')
      .update(buildFreeAcceptUpdate())
      .in('id', registrationIds)
      .eq('status', 'pending')
      .select('id')

    if (error) {
      setActionError(`Gagal menerima peserta: ${error.message}`)
      setBulkProcessing(false)
      return
    }

    const updatedIds = (updatedRows || []).map((row) => row.id)
    const notifications = updatedIds.map((id) => ({
      user_id: participantByRegistrationId.get(id)!,
      title: 'Pendaftaran Diterima (Event Gratis)',
      message: `Pendaftaran Anda pada kegiatan "${selectedEvent.title}" telah diterima.`,
    }))
    const { error: notificationError } = notifications.length
      ? await supabase.from('notifications').insert(notifications)
      : { error: null }

    setDraftStatus({})
    setActionNotice(
      [
        `${updatedIds.length} peserta diterima.`,
        skippedForDocuments > 0
          ? `${skippedForDocuments} peserta dilewati karena dokumen wajib belum lengkap.`
          : '',
        updatedIds.length < eligibleRows.length
          ? `${eligibleRows.length - updatedIds.length} pendaftaran tidak lagi pending dan dilewati.`
          : '',
        notificationError ? 'Status berhasil diubah, tetapi notifikasi gagal dikirim.' : '',
      ]
        .filter(Boolean)
        .join(' ')
    )
    await loadRegistrations()
    setBulkProcessing(false)
  }

  async function updateRegistrationStatus(reg: RegistrationRow, nextStatus: RegistrationRow['status']) {
    if (!supabase) return
    setActionError(null)
    setActionNotice(null)

    if (nextStatus === 'accepted') {
      const missing = await getMissingRequiredDocuments(reg)
      if (missing.length > 0) {
        setActionError(`Dokumen wajib belum lengkap: ${missing.join(', ')}.`)
        return
      }
    }

    setSavingId(reg.id)

    const { error } = await supabase
      .from('registration')
      .update(buildStatusUpdate(nextStatus))
      .eq('id', reg.id)

    if (error) {
      setActionError(`Gagal memperbarui status: ${error.message}`)
      setSavingId(null)
      return
    }

    const statusLabel = getRegistrationStatusLabel(nextStatus)
    await supabase.from('notifications').insert({
      user_id: reg.participant_id,
      title: `Status Pendaftaran: ${statusLabel}`,
      message: `Pendaftaran Anda pada kegiatan "${reg.events?.title || ''}" kini berstatus ${statusLabel}.`,
    })

    setDraftStatus((prev) => {
      const next = { ...prev }
      delete next[reg.id]
      return next
    })
    setActionNotice(
      `Status ${reg.profiles?.full_name || 'peserta'} diubah menjadi ${statusLabel}.`
    )
    await loadRegistrations()
    setSavingId(null)
  }

  async function verifyPayment(reg: RegistrationRow, nextPayStatus: 'verified' | 'rejected') {
    if (!supabase) return
    if (reg.status === 'cancelled') {
      setActionError('Pendaftaran sudah dibatalkan; status tidak dapat diubah.')
      return
    }

    if (nextPayStatus === 'verified' && reg.status === 'pending') {
      const missing = await getMissingRequiredDocuments(reg)
      if (missing.length > 0) {
        setActionError(`Dokumen wajib belum lengkap: ${missing.join(', ')}.`)
        return
      }
    }

    const { error } = await supabase
      .from('registration')
      .update(buildPaymentVerificationUpdate(nextPayStatus, reg.status))
      .eq('id', reg.id)

    if (error) {
      setActionError(`Gagal memverifikasi pembayaran: ${error.message}`)
      return
    }

    await supabase.from('notifications').insert({
      user_id: reg.participant_id,
      title: nextPayStatus === 'verified' ? 'Pembayaran Terverifikasi' : 'Bukti Pembayaran Ditolak',
      message:
        nextPayStatus === 'verified'
          ? `Bukti pembayaran untuk "${reg.events?.title}" telah disetujui panitia.`
          : `Bukti pembayaran untuk "${reg.events?.title}" ditolak. Silakan unggah ulang bukti yang valid.`,
    })

    setInspectReg(null)
    loadRegistrations()
  }

  async function openInspect(reg: RegistrationRow) {
    setInspectReg(reg)
    setInspectMissingDocs(await getMissingRequiredDocuments(reg))
  }

  async function openDocumentFile(path: string) {
    if (!supabase) return
    const { data, error } = await supabase.storage
      .from('registration-documents')
      .createSignedUrl(path, 60)
    if (error || !data) {
      setActionError(`Gagal membuka dokumen: ${error?.message || 'URL tidak tersedia.'}`)
      return
    }
    window.open(data.signedUrl, '_blank', 'noopener')
  }

  function patchInspectDocument(
    documentId: string,
    patch: Partial<RegistrationDocumentRow>
  ) {
    setInspectReg((prev) =>
      prev
        ? {
            ...prev,
            registration_documents: (prev.registration_documents || []).map((document) =>
              document.id === documentId ? { ...document, ...patch } : document
            ),
          }
        : prev
    )
  }

  async function reviewDocument(
    document: RegistrationDocumentRow,
    decision: RegistrationDocumentRow['review_status']
  ) {
    if (!supabase) return
    const notes = window.prompt('Catatan reviewer (opsional):') || ''
    setDocumentBusyId(document.id)
    const { error } = await supabase
      .from('registration_documents')
      .update({
        review_status: decision,
        reviewer_notes: notes.trim() || null,
        reviewed_at: new Date().toISOString(),
      })
      .eq('id', document.id)
    setDocumentBusyId(null)
    if (error) {
      setActionError(`Gagal memperbarui dokumen: ${error.message}`)
      return
    }
    patchInspectDocument(document.id, {
      review_status: decision,
      reviewer_notes: notes.trim() || null,
      reviewed_at: new Date().toISOString(),
    })
  }

  async function reviewPaper(
    reg: RegistrationRow,
    decision: 'under_review' | 'accepted' | 'rejected'
  ) {
    if (!supabase || !reg.papers) return
    const notes = window.prompt('Catatan reviewer makalah (opsional):') || ''
    const { error } = await supabase
      .from('papers')
      .update({ review_status: decision, reviewer_notes: notes.trim() || null })
      .eq('id', reg.papers.id)
    if (error) {
      setActionError(`Gagal memperbarui makalah: ${error.message}`)
      return
    }
    setInspectReg((prev) =>
      prev && prev.papers
        ? {
            ...prev,
            papers: {
              ...prev.papers,
              review_status: decision,
              reviewer_notes: notes.trim() || null,
            },
          }
        : prev
    )
  }

  function handleExportExcel() {
    const header = [
      'No',
      'Nama Lengkap',
      'NIM / NIP',
      'Email',
      'No. Telepon',
      'Institusi',
      'Kegiatan',
      'Status Pendaftaran',
      'Status Pembayaran',
      'Judul Makalah',
    ]
    const bodyRows = filtered.map((r, idx) => [
      idx + 1,
      r.profiles?.full_name || '-',
      r.profiles?.student_or_employee_number || '-',
      r.profiles?.email || '-',
      r.profiles?.phone || '-',
      r.profiles?.institution || '-',
      r.events?.title || '-',
      r.status.toUpperCase(),
      r.payment_status.toUpperCase(),
      r.papers?.title || '-',
    ])

    const tableHtml = `
      <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel">
      <head><meta charset="UTF-8" /></head>
      <body>
        <table border="1">
          <thead><tr>${header.map((h) => `<th>${h}</th>`).join('')}</tr></thead>
          <tbody>
            ${bodyRows.map((row) => `<tr>${row.map((cell) => `<td>${cell}</td>`).join('')}</tr>`).join('')}
          </tbody>
        </table>
      </body>
      </html>
    `
    const blob = new Blob([tableHtml], { type: 'application/vnd.ms-excel;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `Data_Peserta_Folio_${new Date().toISOString().slice(0, 10)}.xls`
    link.click()
    URL.revokeObjectURL(url)
  }

  return (
    <section className="workspace-page">
      <p className="eyebrow">{t('admin.shell.navRegistrations')}</p>
      <div className="page-heading-row">
        <div>
          <h1 className="workspace-title">{t('admin.registrations.title')}</h1>
          <p className="muted-copy">{t('admin.registrations.description')}</p>
        </div>
        <button
          type="button"
          onClick={handleExportExcel}
          disabled={!selectedEvent}
          className="primary-button inline-flex items-center gap-2"
        >
          <Download className="h-3.5 w-3.5" /> {t('admin.registrations.export')}
        </button>
      </div>

      <div className="mt-7 rounded-2xl border border-slate-800 bg-slate-900/75 p-4 backdrop-blur">
        <div className="relative max-w-3xl">
          <span className="mb-2 block text-xs font-semibold text-slate-300">
            {t('admin.registrations.chooseEvent')}
          </span>
          <button
            type="button"
            onClick={() => setEventPickerOpen((open) => !open)}
            className="flex w-full items-center justify-between rounded-xl border border-slate-700 bg-slate-950/80 px-3.5 py-2.5 text-left text-sm text-slate-100 outline-none transition hover:border-sky-500/60"
            aria-expanded={eventPickerOpen}
          >
            <span className={`truncate ${selectedEvent ? 'text-white' : 'text-slate-400'}`}>
              {selectedEvent ? selectedEvent.title : '-- Pilih event --'}
            </span>
            <span className="ml-3 text-xs text-slate-400">{eventPickerOpen ? '▲' : '▼'}</span>
          </button>

          {eventPickerOpen && (
            <div className="absolute inset-x-0 top-full z-30 mt-1.5 max-h-80 overflow-y-auto rounded-xl border border-slate-700 bg-slate-900 p-1.5 shadow-2xl shadow-black/60">
              <button
                type="button"
                onClick={() => {
                  setSelectedEventId('')
                  setEventPickerOpen(false)
                  setPage(1)
                  setSearch('')
                  setStatusFilter('all')
                  setDraftStatus({})
                }}
                className="w-full rounded-lg px-3 py-2 text-left text-xs text-slate-400 hover:bg-slate-800"
              >
                -- Pilih event --
              </button>
              {[...events]
                .sort((a, b) => (eventAttention.get(b.id)?.total || 0) - (eventAttention.get(a.id)?.total || 0))
                .map((event) => {
                  const attention = eventAttention.get(event.id)
                  const needsAttention = Boolean(attention?.total)
                  return (
                    <button
                      key={event.id}
                      type="button"
                      onClick={() => {
                        setSelectedEventId(event.id)
                        setEventPickerOpen(false)
                        setPage(1)
                        setSearch('')
                        setStatusFilter('all')
                        setDraftStatus({})
                        setActionError(null)
                        setActionNotice(null)
                      }}
                      className={`flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left transition ${
                        needsAttention
                          ? 'bg-amber-500/15 text-amber-100 hover:bg-amber-500/25'
                          : 'text-slate-100 hover:bg-slate-800'
                      }`}
                    >
                      <span className="min-w-0">
                        <span className="flex items-center gap-1.5 truncate text-xs font-semibold">
                          {needsAttention && <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-400" />}
                          {event.title}
                        </span>
                        <span className="mt-0.5 block truncate pl-5 text-[10px] text-slate-400">
                          {event.categories?.name || 'Tanpa kategori'}
                        </span>
                      </span>
                      {needsAttention ? (
                        <span className="shrink-0 rounded-full border border-amber-500/40 bg-amber-500/20 px-2 py-0.5 font-mono text-[10px] font-bold text-amber-300">
                          {attention?.total} perlu tindakan
                        </span>
                      ) : (
                        <span className="shrink-0 rounded-full border border-emerald-500/40 bg-emerald-500/15 px-2 py-0.5 font-mono text-[10px] text-emerald-300">
                          ✓ Aman
                        </span>
                      )}
                    </button>
                  )
                })}
            </div>
          )}
        </div>

        {selectedEvent && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-4 border-t border-slate-800 pt-4">
            <div>
              <h2 className="text-sm font-bold text-white">{selectedEvent.title}</h2>
              <p className="mt-1 text-[11px] text-slate-400">
                {selectedEvent.categories?.name || 'Tanpa kategori'} · {new Date(selectedEvent.starts_at).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })}
                {eventPriceLabel ? ` · ${eventPriceLabel}` : ''}
              </p>
              {selectedAttention && selectedAttention.total > 0 && (
                <p className="mt-2 text-[11px] font-semibold text-amber-300">
                  {selectedAttention.pendingRegistrations > 0 && `${selectedAttention.pendingRegistrations} pendaftaran pending · `}
                  {selectedAttention.pendingPayments > 0 && `${selectedAttention.pendingPayments} pembayaran pending · `}
                  {selectedAttention.pendingDocuments > 0 && `${selectedAttention.pendingDocuments} dokumen perlu ditinjau · `}
                  {selectedAttention.rejectedDocuments > 0 && `${selectedAttention.rejectedDocuments} dokumen ditolak`}
                </p>
              )}
            </div>
            <div className="flex flex-wrap gap-2 text-[11px]">
              <span className="rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-slate-200">Aktif: {activeEventRows.length}</span>
              <span className="rounded-lg border border-amber-500/40 bg-amber-500/15 px-2.5 py-1.5 text-amber-300">Pending: {pendingRows.length}</span>
              <span className="rounded-lg border border-slate-600 bg-slate-800/70 px-2.5 py-1.5 text-slate-400">{t('ui.cancelled')}: {cancelledCount}</span>
              {selectedAttention && selectedAttention.total > 0 && (
                <span className="inline-flex items-center gap-1 rounded-lg border border-amber-500/50 bg-amber-500/20 px-2.5 py-1.5 font-semibold text-amber-200">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  Perlu tindakan: {selectedAttention.total}
                </span>
              )}
              {!hasPaidActiveCategory && (
                <button
                  type="button"
                  disabled={pendingRows.length === 0 || bulkProcessing || loading}
                  onClick={acceptAllPendingForFreeEvent}
                  className="rounded-lg bg-blue-600 px-3 py-1.5 font-semibold text-white hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {bulkProcessing ? 'Memproses...' : `Terima Semua Peserta Pending (${pendingRows.length})`}
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {actionError && (
        <div className="mt-4 flex items-start justify-between gap-3 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-300">
          <span>{actionError}</span>
          <button
            type="button"
            onClick={() => setActionError(null)}
            aria-label="Tutup pesan kesalahan"
            className="font-bold"
          >
            ✕
          </button>
        </div>
      )}

      {actionNotice && (
        <div className="mt-4 flex items-start justify-between gap-3 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-300">
          <span>{actionNotice}</span>
          <button
            type="button"
            onClick={() => setActionNotice(null)}
            aria-label="Tutup pesan"
            className="font-bold"
          >
            ✕
          </button>
        </div>
      )}

      {!selectedEvent ? (
        <div className="mt-5 rounded-2xl border border-dashed border-slate-700 bg-slate-900/50 p-10 text-center text-sm text-slate-400">
          Pilih event terlebih dahulu untuk melihat data peserta dan melakukan verifikasi.
        </div>
      ) : (
        <>
          <div className="mt-5 grid grid-cols-1 gap-3 rounded-2xl border border-slate-800 bg-slate-900/75 p-4 sm:grid-cols-3">
            <div className="relative sm:col-span-2">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value)
                  setPage(1)
                }}
                placeholder="Cari nama peserta, NIM/NIP, atau email..."
                className="w-full rounded-lg border border-slate-700 bg-slate-950/80 py-2 pl-8 pr-3 text-xs text-slate-100 placeholder-slate-500 outline-none focus:border-sky-500"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value)
                setPage(1)
              }}
              className="rounded-lg border border-slate-700 bg-slate-950/80 px-3 py-2 text-xs text-slate-100 outline-none focus:border-sky-500"
            >
              <option value="all">Semua Status Pendaftaran</option>
              <option value="pending">Menunggu Verifikasi (Pending)</option>
              <option value="accepted">Diterima (Accepted)</option>
              <option value="attended">Hadir (Attended)</option>
              <option value="rejected">Ditolak (Rejected)</option>
              <option value="cancelled">{t('ui.cancelled')} (Cancelled)</option>
            </select>
          </div>

          <div className="mt-5 overflow-x-auto rounded-2xl border border-slate-800 bg-slate-900/75 backdrop-blur">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 bg-slate-950/60 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  <th className="p-3.5">Peserta (NIM/NIP)</th>
                  <th className="p-3.5">Kegiatan</th>
                  <th className="p-3.5">Pembayaran & Makalah</th>
                  <th className="p-3.5">Status Pendaftaran</th>
                  <th className="p-3.5 text-right">Tindakan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {loading ? (
                  <tr>
                    <td colSpan={5} className="p-8 text-center text-slate-400">
                      {t('admin.common.loading')}
                    </td>
                  </tr>
                ) : paginated.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="p-8 text-center text-slate-400">
                      {t('admin.registrations.empty')}
                    </td>
                  </tr>
                ) : (
                  paginated.map((reg) => {
                    const draft = draftStatus[reg.id]
                    const isDirty = draft !== undefined && draft !== reg.status
                    const isSaving = savingId === reg.id

                    return (
                      <tr key={reg.id} className="transition hover:bg-slate-800/40">
                        <td className="p-3.5">
                          <strong className="block text-white">{reg.profiles?.full_name || '-'}</strong>
                          <span className="text-[11px] text-slate-400">
                            {reg.profiles?.student_or_employee_number || 'Umum'} • {reg.profiles?.institution || '-'}
                          </span>
                        </td>
                        <td className="p-3.5">
                          <span className="font-medium text-slate-100">{reg.events?.title || '-'}</span>
                          <span className="block text-[10px] text-slate-400">
                            {reg.registration_category_name || 'Peserta Umum'} · Rp {Number(reg.registration_price ?? reg.events?.registration_fee ?? 0).toLocaleString('id-ID')}
                          </span>
                          <span className="block text-[10px] text-slate-500">{reg.profiles?.email}</span>
                        </td>
                        <td className="p-3.5">
                          <div className="flex flex-wrap gap-1.5">
                            <button
                              type="button"
                              onClick={() => openInspect(reg)}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 text-[10px] font-semibold text-slate-200 hover:border-sky-500/50"
                            >
                              <Receipt className="h-3 w-3 text-sky-400" /> Bayar: {reg.payment_status}
                            </button>
                            {reg.papers && (
                              <button
                                type="button"
                                onClick={() => openInspect(reg)}
                                className="inline-flex items-center gap-1 rounded-lg border border-blue-500/40 bg-blue-500/15 px-2.5 py-1 text-[10px] font-semibold text-sky-300 hover:bg-blue-500/25"
                              >
                                <FileText className="h-3 w-3" /> Makalah PDF
                              </button>
                            )}
                          </div>
                        </td>
                        <td className="p-3.5">
                          {reg.status === 'cancelled' ? (
                            <span className="rounded-md border border-slate-600 bg-slate-800 px-2 py-1 text-[11px] font-semibold text-slate-400">
                              {t('ui.cancelled')}
                            </span>
                          ) : (
                            <>
                              <select
                                value={draft ?? reg.status}
                                onChange={(e) =>
                                  setDraftStatus((prev) => ({
                                    ...prev,
                                    [reg.id]: e.target.value as RegistrationRow['status'],
                                  }))
                                }
                                className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold outline-none ${
                                  isDirty
                                    ? 'border-amber-500/60 bg-amber-500/15 text-amber-200'
                                    : 'border-slate-700 bg-slate-950/80 text-slate-100'
                                }`}
                              >
                                <option value="pending">Menunggu Verifikasi</option>
                                <option value="accepted">Diterima</option>
                                <option value="attended">Hadir (Selesai)</option>
                                <option value="rejected">Ditolak</option>
                              </select>
                              {isDirty && (
                                <span className="mt-1 block text-[10px] font-semibold text-amber-300">
                                  {t('common.notSaved')}
                                </span>
                              )}
                            </>
                          )}
                        </td>
                        <td className="p-3.5 text-right">
                          {reg.status === 'cancelled' ? (
                            <span className="text-[10px] text-slate-500">Read-only</span>
                          ) : (
                            <button
                              type="button"
                              disabled={!isDirty || isSaving}
                              onClick={() => updateRegistrationStatus(reg, draft ?? reg.status)}
                              className="rounded-lg bg-blue-600 px-3 py-1.5 text-[10px] font-semibold text-white hover:bg-blue-500 disabled:cursor-not-allowed disabled:bg-slate-800 disabled:text-slate-500"
                            >
                              {isSaving ? t('common.saving') : t('admin.registrations.apply')}
                            </button>
                          )}
                        </td>
                      </tr>
                    )
                  })
                )}
              </tbody>
            </table>
          </div>

          <PaginationBar page={page} pageSize={pageSize} total={filtered.length} onPageChange={setPage} />
        </>
      )}

      {/* Modal Pemeriksaan Bukti Pembayaran & Makalah Konferensi */}
      <AdminModal
        open={Boolean(inspectReg)}
        title="Verifikasi Bukti Pembayaran & Dokumen Makalah"
        subtitle={inspectReg?.profiles?.full_name}
        onClose={() => setInspectReg(null)}
      >
        {inspectReg && (
          <div className="space-y-4 text-xs">
            {inspectMissingDocs.length > 0 && (
              <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-rose-300">
                <strong>Dokumen wajib belum lengkap:</strong> {inspectMissingDocs.join(', ')}
              </div>
            )}
            <div className="rounded-xl border border-slate-700/80 bg-slate-800/50 p-4">
              <strong className="block text-white">1. Status Pembayaran</strong>
              <p className="mt-1 text-slate-300">
                Kategori: <strong className="text-white">{inspectReg.registration_category_name || 'Peserta Umum'}</strong> • Biaya:{' '}
                Rp {Number(inspectReg.registration_price ?? inspectReg.events?.registration_fee ?? 0).toLocaleString('id-ID')} • Status:{' '}
                <strong className="uppercase text-sky-400">{inspectReg.payment_status}</strong>
              </p>
              {inspectReg.payment_proof_url ? (
                <a
                  href={inspectReg.payment_proof_url}
                  target="_blank"
                  rel="noreferrer"
                  className="text-link mt-2 inline-block"
                >
                  Buka file bukti pembayaran →
                </a>
              ) : (
                <p className="mt-1 text-[11px] text-slate-400">Tidak ada berkas bukti pembayaran yang diunggah.</p>
              )}
              <div className="mt-3 flex gap-2">
                <button
                  type="button"
                  onClick={() => verifyPayment(inspectReg, 'verified')}
                  className="rounded-lg bg-blue-600 px-3 py-1.5 font-semibold text-white hover:bg-blue-500"
                >
                  Verifikasi Valid
                </button>
                <button
                  type="button"
                  onClick={() => verifyPayment(inspectReg, 'rejected')}
                  className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-1.5 font-semibold text-rose-300 hover:bg-rose-500/20"
                >
                  Tolak Bukti Bayar
                </button>
              </div>
            </div>

            {inspectReg.papers && (
              <div className="rounded-xl border border-slate-700/80 bg-slate-800/50 p-4">
                <strong className="block text-white">2. Makalah Ilmiah Konferensi (PDF)</strong>
                <p className="mt-1 font-semibold text-sky-300">{inspectReg.papers.title}</p>
                {inspectReg.papers.abstract && (
                  <p className="mt-1 text-[11px] leading-relaxed text-slate-300">
                    {inspectReg.papers.abstract}
                  </p>
                )}
                <a
                  href={inspectReg.papers.file_path}
                  target="_blank"
                  rel="noreferrer"
                  className="text-link mt-2 inline-block"
                >
                  Unduh / Baca PDF Makalah →
                </a>
                <p className="mt-2 text-[11px] text-slate-400">
                  Status review: <strong className="uppercase text-white">{inspectReg.papers.review_status}</strong>
                  {inspectReg.papers.reviewer_notes ? ` — ${inspectReg.papers.reviewer_notes}` : ''}
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => reviewPaper(inspectReg, 'under_review')}
                    className="rounded-lg border border-slate-600 bg-slate-800 px-3 py-1.5 font-medium text-slate-200 hover:bg-slate-700"
                  >
                    Tandai Direview
                  </button>
                  <button
                    type="button"
                    onClick={() => reviewPaper(inspectReg, 'accepted')}
                    className="rounded-lg bg-blue-600 px-3 py-1.5 font-semibold text-white hover:bg-blue-500"
                  >
                    Terima Makalah
                  </button>
                  <button
                    type="button"
                    onClick={() => reviewPaper(inspectReg, 'rejected')}
                    className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-1.5 font-semibold text-rose-300 hover:bg-rose-500/20"
                  >
                    Tolak Makalah
                  </button>
                </div>
              </div>
            )}

            {inspectReg.registration_documents && inspectReg.registration_documents.length > 0 && (
              <div className="rounded-xl border border-slate-700/80 bg-slate-800/50 p-4">
                <strong className="block text-white">3. Dokumen Pendaftaran</strong>
                <ul className="mt-2 space-y-3">
                  {inspectReg.registration_documents.map((document) => (
                    <li key={document.id} className="border-b border-slate-700/70 pb-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="font-semibold text-white">{document.label_snapshot}</span>
                          <span className="ml-2 text-[10px] uppercase text-sky-400">
                            {document.review_status}
                          </span>
                          <p className="text-[10px] text-slate-400">
                            {document.original_name} · {(document.file_size / 1024).toFixed(0)} KB
                            {document.reviewer_notes ? ` — ${document.reviewer_notes}` : ''}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => openDocumentFile(document.file_path)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-600 bg-slate-900 px-2.5 py-1 text-[10px] font-semibold text-slate-200 hover:bg-slate-800"
                        >
                          <ExternalLink className="h-3 w-3 text-sky-400" /> Buka dokumen
                        </button>
                      </div>
                      <div className="mt-1.5 flex gap-2">
                        <button
                          type="button"
                          disabled={documentBusyId === document.id}
                          onClick={() => reviewDocument(document, 'verified')}
                          className="rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1 text-[10px] font-semibold text-emerald-300 disabled:opacity-50"
                        >
                          Verifikasi
                        </button>
                        <button
                          type="button"
                          disabled={documentBusyId === document.id}
                          onClick={() => reviewDocument(document, 'rejected')}
                          className="rounded-lg border border-rose-500/40 bg-rose-500/15 px-2.5 py-1 text-[10px] font-semibold text-rose-300 disabled:opacity-50"
                        >
                          Tolak
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </AdminModal>
    </section>
  )
}