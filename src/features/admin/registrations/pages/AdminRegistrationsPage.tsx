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

  // Ekspor data peserta ke format Excel (.xls HTML table agar terbaca rapi di MS Excel) [Bonus-M]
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
    link.download = `Data_Peserta_SeminarHub_${new Date().toISOString().slice(0, 10)}.xls`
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
          className="primary-button inline-flex cursor-pointer items-center gap-2"
        >
          <Download className="h-3.5 w-3.5 text-[#d9f36a]" /> {t('admin.registrations.export')}
        </button>
      </div>

      <div className="mt-7 border border-[#e6eae3] bg-white p-4">
        <div className="relative max-w-3xl">
          <span className="mb-2 block text-xs font-semibold text-[#4b5850]">
            {t('admin.registrations.chooseEvent')}
          </span>
          <button
            type="button"
            onClick={() => setEventPickerOpen((open) => !open)}
            className="flex w-full items-center justify-between border border-[#dfe5dc] bg-[#fdfefd] px-3 py-2.5 text-left text-sm outline-none hover:border-[#82984c]"
            aria-expanded={eventPickerOpen}
          >
            <span className="truncate">
              {selectedEvent ? selectedEvent.title : '-- Pilih event --'}
            </span>
            <span className="ml-3 text-xs text-[#78827c]">{eventPickerOpen ? '▲' : '▼'}</span>
          </button>

          {eventPickerOpen && (
            <div className="absolute inset-x-0 top-full z-30 mt-1 max-h-80 overflow-y-auto border border-[#dfe5dc] bg-white p-1 shadow-xl">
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
                className="w-full px-3 py-2 text-left text-xs text-[#78827c] hover:bg-[#f7f8f6]"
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
                      className={`flex w-full items-center justify-between gap-3 rounded px-3 py-2 text-left transition ${
                        needsAttention
                          ? 'bg-amber-50 text-amber-950 hover:bg-amber-100'
                          : 'text-[#263a30] hover:bg-[#f7f8f6]'
                      }`}
                    >
                      <span className="min-w-0">
                        <span className="flex items-center gap-1.5 truncate text-xs font-semibold">
                          {needsAttention && <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-600" />}
                          {event.title}
                        </span>
                        <span className="mt-0.5 block truncate pl-5 text-[10px] text-[#78827c]">
                          {event.categories?.name || 'Tanpa kategori'}
                        </span>
                      </span>
                      {needsAttention ? (
                        <span className="shrink-0 rounded-full bg-amber-200 px-2 py-0.5 font-mono text-[10px] font-bold text-amber-900">
                          {attention?.total} perlu tindakan
                        </span>
                      ) : (
                        <span className="shrink-0 rounded-full bg-emerald-50 px-2 py-0.5 font-mono text-[10px] text-emerald-700">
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
          <div className="mt-4 flex flex-wrap items-center justify-between gap-4 border-t border-[#edf0eb] pt-4">
            <div>
              <h2 className="text-sm font-bold text-[#182321]">{selectedEvent.title}</h2>
              <p className="mt-1 text-[11px] text-[#78827c]">
                {selectedEvent.categories?.name || 'Tanpa kategori'} · {new Date(selectedEvent.starts_at).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })}
                {eventPriceLabel ? ` · ${eventPriceLabel}` : ''}
              </p>
              {selectedAttention && selectedAttention.total > 0 && (
                <p className="mt-2 text-[11px] font-semibold text-amber-800">
                  {selectedAttention.pendingRegistrations > 0 && `${selectedAttention.pendingRegistrations} pendaftaran pending · `}
                  {selectedAttention.pendingPayments > 0 && `${selectedAttention.pendingPayments} pembayaran pending · `}
                  {selectedAttention.pendingDocuments > 0 && `${selectedAttention.pendingDocuments} dokumen perlu ditinjau · `}
                  {selectedAttention.rejectedDocuments > 0 && `${selectedAttention.rejectedDocuments} dokumen ditolak`}
                </p>
              )}
            </div>
            <div className="flex flex-wrap gap-2 text-[11px]">
              <span className="border border-[#dfe5dc] bg-[#f7f8f6] px-2.5 py-1.5">Aktif: {activeEventRows.length}</span>
              <span className="border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-amber-800">Pending: {pendingRows.length}</span>
              <span className="border border-slate-300 bg-slate-100 px-2.5 py-1.5 text-slate-600">Dibatalkan: {cancelledCount}</span>
              {selectedAttention && selectedAttention.total > 0 && (
                <span className="inline-flex items-center gap-1 border border-amber-300 bg-amber-50 px-2.5 py-1.5 font-semibold text-amber-900">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  Perlu tindakan: {selectedAttention.total}
                </span>
              )}
              {!hasPaidActiveCategory && (
                <button
                  type="button"
                  disabled={pendingRows.length === 0 || bulkProcessing || loading}
                  onClick={acceptAllPendingForFreeEvent}
                  className="bg-[#263a30] px-3 py-1.5 font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {bulkProcessing ? 'Memproses...' : `Terima Semua Peserta Pending (${pendingRows.length})`}
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {actionError && (
        <div className="mt-4 flex items-start justify-between gap-3 border border-[#efd4cf] bg-[#fff8f6] px-3 py-2 text-xs text-[#9b453a]">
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
        <div className="mt-4 flex items-start justify-between gap-3 border border-[#c5d695] bg-[#eff3e8] px-3 py-2 text-xs text-[#3c5128]">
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
        <div className="mt-5 border border-dashed border-[#cbd3c6] bg-white p-10 text-center text-sm text-[#78827c]">
          Pilih event terlebih dahulu untuk melihat data peserta dan melakukan verifikasi.
        </div>
      ) : (
      <>
      <div className="mt-5 grid grid-cols-1 gap-3 border border-[#e6eae3] bg-white p-4 sm:grid-cols-3">
        <div className="relative sm:col-span-2">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-[#89928c]" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value)
              setPage(1)
            }}
            placeholder="Cari nama peserta, NIM/NIP, atau email..."
            className="w-full border border-[#dfe5dc] bg-[#fdfefd] py-2 pl-8 pr-3 text-xs outline-none"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value)
            setPage(1)
          }}
          className="border border-[#dfe5dc] bg-[#fdfefd] px-3 py-2 text-xs outline-none"
        >
          <option value="all">Semua Status Pendaftaran</option>
          <option value="pending">Menunggu Verifikasi (Pending)</option>
          <option value="accepted">Diterima (Accepted)</option>
          <option value="attended">Hadir (Attended)</option>
          <option value="rejected">Ditolak (Rejected)</option>
          <option value="cancelled">Dibatalkan (Cancelled)</option>
        </select>
      </div>

      <div className="mt-5 overflow-x-auto border border-[#e6eae3] bg-white">
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-[#e6eae3] bg-[#f7f8f6] text-[10px] font-bold uppercase tracking-wider text-[#647068]">
              <th className="p-3.5">Peserta (NIM/NIP)</th>
              <th className="p-3.5">Kegiatan</th>
              <th className="p-3.5">Pembayaran & Makalah</th>
              <th className="p-3.5">Status Pendaftaran</th>
              <th className="p-3.5 text-right">Tindakan</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#edf0eb]">
            {loading ? (
              <tr>
                <td colSpan={5} className="p-8 text-center text-[#78827c]">
                  {t('admin.common.loading')}
                </td>
              </tr>
            ) : paginated.length === 0 ? (
              <tr>
                <td colSpan={5} className="p-8 text-center text-[#78827c]">
                  {t('admin.registrations.empty')}
                </td>
              </tr>
            ) : (
              paginated.map((reg) => {
                const draft = draftStatus[reg.id]
                const isDirty = draft !== undefined && draft !== reg.status
                const isSaving = savingId === reg.id

                return (
                  <tr key={reg.id} className="hover:bg-[#fafbf9]">
                    <td className="p-3.5">
                      <div className="flex items-center gap-2.5">
                        {reg.profiles?.avatar_url ? (
                          <img src={reg.profiles.avatar_url} alt="" className="h-8 w-8 rounded-full object-cover" />
                        ) : (
                          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#eff3e8] text-[10px] font-bold text-[#3c5128]">
                            {(reg.profiles?.full_name || '?').slice(0, 2).toUpperCase()}
                          </div>
                        )}
                        <strong className="block text-[#182321]">{reg.profiles?.full_name || '-'}</strong>
                      </div>
                      <span className="text-[11px] text-[#78827c]">
                        {reg.profiles?.student_or_employee_number || 'Umum'} • {reg.profiles?.institution || '-'}
                      </span>
                    </td>
                    <td className="p-3.5">
                      <span className="font-medium text-[#182321]">{reg.events?.title || '-'}</span>
                      <span className="block text-[10px] text-[#89928c]">
                        {reg.registration_category_name || 'Peserta Umum'} · Rp {Number(reg.registration_price ?? reg.events?.registration_fee ?? 0).toLocaleString('id-ID')}
                      </span>
                      <span className="block text-[10px] text-[#89928c]">{reg.profiles?.email}</span>
                    </td>
                    <td className="p-3.5">
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => openInspect(reg)}
                          className="inline-flex items-center gap-1 border border-[#dfe5dc] bg-[#f7f8f6] px-2 py-1 text-[10px] font-semibold text-[#263a30]"
                        >
                          <Receipt className="h-3 w-3" /> Bayar: {reg.payment_status}
                        </button>
                        {reg.papers && (
                          <button
                            type="button"
                            onClick={() => openInspect(reg)}
                            className="inline-flex items-center gap-1 border border-[#c5d695] bg-[#eff3e8] px-2 py-1 text-[10px] font-semibold text-[#3c5128]"
                          >
                            <FileText className="h-3 w-3" /> Makalah PDF
                          </button>
                        )}
                      </div>
                    </td>
                    <td className="p-3.5">
                      {reg.status === 'cancelled' ? (
                        <span className="border border-slate-300 bg-slate-100 px-2 py-1 text-[11px] font-semibold text-slate-600">
                          Dibatalkan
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
                            className={`border px-2 py-1 text-[11px] font-semibold ${
                              isDirty
                                ? 'border-amber-400 bg-amber-50 text-amber-900'
                                : 'border-[#dfe5dc] bg-white text-[#263a30]'
                            }`}
                          >
                            <option value="pending">Menunggu Verifikasi</option>
                            <option value="accepted">Diterima</option>
                            <option value="attended">Hadir (Selesai)</option>
                            <option value="rejected">Ditolak</option>
                          </select>
                          {isDirty && (
                            <span className="mt-1 block text-[10px] font-semibold text-amber-700">
                              Belum disimpan
                            </span>
                          )}
                        </>
                      )}
                    </td>
                    <td className="p-3.5 text-right">
                      {reg.status === 'cancelled' ? (
                        <span className="text-[10px] text-[#89928c]">Read-only</span>
                      ) : (
                        <button
                          type="button"
                          disabled={!isDirty || isSaving}
                          onClick={() => updateRegistrationStatus(reg, draft ?? reg.status)}
                          className="border border-[#263a30] bg-[#263a30] px-2.5 py-1.5 text-[10px] font-semibold text-white disabled:cursor-not-allowed disabled:border-[#dfe5dc] disabled:bg-[#f2f5ef] disabled:text-[#a3aba5]"
                        >
                          {isSaving ? 'Menyimpan...' : 'Terapkan'}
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
              <div className="border border-[#efd4cf] bg-[#fff8f6] p-3 text-[#9b453a]">
                <strong>Dokumen wajib belum lengkap:</strong> {inspectMissingDocs.join(', ')}
              </div>
            )}
            <div className="border border-[#e6eae3] bg-[#fafbf9] p-4">
              <strong className="block text-[#182321]">1. Status Pembayaran</strong>
              <p className="mt-1 text-[#647068]">
                Kategori: <strong>{inspectReg.registration_category_name || 'Peserta Umum'}</strong> • Biaya:{' '}
                Rp {Number(inspectReg.registration_price ?? inspectReg.events?.registration_fee ?? 0).toLocaleString('id-ID')} • Status:{' '}
                <strong className="uppercase">{inspectReg.payment_status}</strong>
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
                <p className="mt-1 text-[11px] text-[#89928c]">Tidak ada berkas bukti pembayaran yang diunggah.</p>
              )}
              <div className="mt-3 flex gap-2">
                <button
                  type="button"
                  onClick={() => verifyPayment(inspectReg, 'verified')}
                  className="bg-[#263a30] px-3 py-1.5 font-medium text-white"
                >
                  Verifikasi Valid
                </button>
                <button
                  type="button"
                  onClick={() => verifyPayment(inspectReg, 'rejected')}
                  className="border border-[#efd4cf] bg-[#fff8f6] px-3 py-1.5 font-medium text-[#9b453a]"
                >
                  Tolak Bukti Bayar
                </button>
              </div>
            </div>

            {inspectReg.papers && (
              <div className="border border-[#e6eae3] bg-[#fafbf9] p-4">
                <strong className="block text-[#182321]">2. Makalah Ilmiah Konferensi (PDF)</strong>
                <p className="mt-1 font-semibold text-[#263a30]">{inspectReg.papers.title}</p>
                {inspectReg.papers.abstract && (
                  <p className="mt-1 text-[11px] leading-relaxed text-[#647068]">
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
                <p className="mt-2 text-[11px] text-[#78827c]">
                  Status review: <strong className="uppercase">{inspectReg.papers.review_status}</strong>
                  {inspectReg.papers.reviewer_notes ? ` — ${inspectReg.papers.reviewer_notes}` : ''}
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => reviewPaper(inspectReg, 'under_review')}
                    className="border border-[#dfe5dc] bg-white px-3 py-1.5 font-medium text-[#263a30]"
                  >
                    Tandai Direview
                  </button>
                  <button
                    type="button"
                    onClick={() => reviewPaper(inspectReg, 'accepted')}
                    className="bg-[#263a30] px-3 py-1.5 font-medium text-white"
                  >
                    Terima Makalah
                  </button>
                  <button
                    type="button"
                    onClick={() => reviewPaper(inspectReg, 'rejected')}
                    className="border border-[#efd4cf] bg-[#fff8f6] px-3 py-1.5 font-medium text-[#9b453a]"
                  >
                    Tolak Makalah
                  </button>
                </div>
              </div>
            )}

            {inspectReg.registration_documents && inspectReg.registration_documents.length > 0 && (
              <div className="border border-[#e6eae3] bg-[#fafbf9] p-4">
                <strong className="block text-[#182321]">3. Dokumen Pendaftaran</strong>
                <ul className="mt-2 space-y-3">
                  {inspectReg.registration_documents.map((document) => (
                    <li key={document.id} className="border-b border-[#edf0eb] pb-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="font-semibold text-[#182321]">{document.label_snapshot}</span>
                          <span className="ml-2 text-[10px] uppercase text-[#78827c]">
                            {document.review_status}
                          </span>
                          <p className="text-[10px] text-[#78827c]">
                            {document.original_name} · {(document.file_size / 1024).toFixed(0)} KB
                            {document.reviewer_notes ? ` — ${document.reviewer_notes}` : ''}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => openDocumentFile(document.file_path)}
                          className="inline-flex items-center gap-1 border border-[#dfe5dc] bg-white px-2 py-1 text-[10px] font-semibold text-[#263a30]"
                        >
                          <ExternalLink className="h-3 w-3" /> Buka dokumen
                        </button>
                      </div>
                      <div className="mt-1.5 flex gap-2">
                        <button
                          type="button"
                          disabled={documentBusyId === document.id}
                          onClick={() => reviewDocument(document, 'verified')}
                          className="border border-[#c5d695] bg-[#eff3e8] px-2 py-1 text-[10px] font-semibold text-[#3c5128] disabled:opacity-50"
                        >
                          Verifikasi
                        </button>
                        <button
                          type="button"
                          disabled={documentBusyId === document.id}
                          onClick={() => reviewDocument(document, 'rejected')}
                          className="border border-[#efd4cf] bg-[#fff8f6] px-2 py-1 text-[10px] font-semibold text-[#9b453a] disabled:opacity-50"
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
