import { useEffect, useMemo, useState } from 'react'
import { Download, FileText, Receipt, Search } from 'lucide-react'
import { supabase } from '../../../../lib/supabase/client'
import type { RegistrationRow } from '../../types'
import { PaginationBar } from '../../../../shared/components/PaginationBar'
import { AdminModal } from '../../../../shared/components/AdminModal'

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
  const [rows, setRows] = useState<RegistrationRow[]>([])
  const [events, setEvents] = useState<RegistrationEventOption[]>([])
  const [eventCategories, setEventCategories] = useState<RegistrationCategoryOption[]>([])
  const [selectedEventId, setSelectedEventId] = useState('')
  const [loading, setLoading] = useState(true)
  const [bulkProcessing, setBulkProcessing] = useState(false)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [page, setPage] = useState(1)
  const pageSize = 8

  const [inspectReg, setInspectReg] = useState<RegistrationRow | null>(null)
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
          profiles:participant_id(id, full_name, student_or_employee_number, email, phone, institution),
          events:event_id(id, title, starts_at, location, registration_fee, categories(name, slug)),
          papers(*),
          certificates(*)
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

  async function acceptAllPendingForFreeEvent() {
    if (!supabase || !selectedEvent || hasPaidActiveCategory || pendingRows.length === 0) return

    const confirmed = window.confirm(
      `Terima ${pendingRows.length} peserta yang masih pending untuk "${selectedEvent.title}" (semua kategori aktif gratis)?`
    )
    if (!confirmed) return

    setBulkProcessing(true)
    setActionError(null)
    setActionNotice(null)

    const participantByRegistrationId = new Map(
      pendingRows.map((row) => [row.id, row.participant_id])
    )
    const registrationIds = [...participantByRegistrationId.keys()]
    const verifiedAt = new Date().toISOString()
    const { data: updatedRows, error } = await supabase
      .from('registration')
      .update({
        status: 'accepted',
        payment_status: 'verified',
        payment_verified_at: verifiedAt,
        attended_at: null,
      })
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
      `${updatedIds.length} peserta diterima.${pendingRows.length - updatedIds.length > 0 ? ` ${pendingRows.length - updatedIds.length} pendaftaran tidak lagi pending dan dilewati.` : ''}${notificationError ? ' Status berhasil diubah, tetapi notifikasi gagal dikirim.' : ''}`
    )
    await loadRegistrations()
    setBulkProcessing(false)
  }

  async function updateRegistrationStatus(reg: RegistrationRow, nextStatus: RegistrationRow['status']) {
    if (!supabase) return
    setActionError(null)
    setActionNotice(null)
    setSavingId(reg.id)

    const attended_at = nextStatus === 'attended' ? new Date().toISOString() : null

    const { error } = await supabase
      .from('registration')
      .update({ status: nextStatus, attended_at })
      .eq('id', reg.id)

    if (error) {
      setActionError(`Gagal memperbarui status: ${error.message}`)
      setSavingId(null)
      return
    }

    // Kirim notifikasi otomatis ke peserta (Bonus-G)
    const labelMap: Record<RegistrationRow['status'], string> = {
      pending: 'Menunggu Verifikasi',
      accepted: 'Diterima (E-Ticket Aktif)',
      rejected: 'Ditolak',
      attended: 'Hadir (Sertifikat Siap Diproses)',
    }
    await supabase.from('notifications').insert({
      user_id: reg.participant_id,
      title: `Status Pendaftaran: ${labelMap[nextStatus]}`,
      message: `Pendaftaran Anda pada kegiatan "${reg.events?.title || ''}" kini berstatus ${labelMap[nextStatus]}.`,
    })

    setDraftStatus((prev) => {
      const next = { ...prev }
      delete next[reg.id]
      return next
    })
    setActionNotice(
      `Status ${reg.profiles?.full_name || 'peserta'} diubah menjadi ${labelMap[nextStatus]}.`
    )
    await loadRegistrations()
    setSavingId(null)
  }

  async function verifyPayment(reg: RegistrationRow, nextPayStatus: 'verified' | 'rejected') {
    if (!supabase) return
    const { error } = await supabase
      .from('registration')
      .update({
        payment_status: nextPayStatus,
        payment_verified_at: nextPayStatus === 'verified' ? new Date().toISOString() : null,
        status: nextPayStatus === 'verified' && reg.status === 'pending' ? 'accepted' : reg.status,
      })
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
      <p className="eyebrow">ADMIN / PENDAFTARAN & VERIFIKASI</p>
      <div className="page-heading-row">
        <div>
          <h1 className="workspace-title">Data peserta & verifikasi</h1>
          <p className="muted-copy">
            Verifikasi pendaftaran, validasi bukti pembayaran, periksa makalah PDF konferensi, dan ekspor Excel.
          </p>
        </div>
        <button
          type="button"
          onClick={handleExportExcel}
          disabled={!selectedEvent}
          className="primary-button inline-flex cursor-pointer items-center gap-2"
        >
          <Download className="h-3.5 w-3.5 text-[#d9f36a]" /> Ekspor ke Excel (.xls)
        </button>
      </div>

      <div className="mt-7 border border-[#e6eae3] bg-white p-4">
        <label className="grid max-w-2xl gap-2 text-xs font-semibold text-[#4b5850]">
          Pilih event untuk melihat peserta
          <select
            value={selectedEventId}
            onChange={(event) => {
              setSelectedEventId(event.target.value)
              setPage(1)
              setSearch('')
              setStatusFilter('all')
              setDraftStatus({})
              setActionError(null)
              setActionNotice(null)
            }}
            className="border border-[#dfe5dc] bg-[#fdfefd] px-3 py-2.5 text-sm outline-none"
          >
            <option value="">-- Pilih event --</option>
            {events.map((event) => (
              <option key={event.id} value={event.id}>
                {event.title} · {event.categories?.name || 'Tanpa kategori'}
              </option>
            ))}
          </select>
        </label>

        {selectedEvent && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-4 border-t border-[#edf0eb] pt-4">
            <div>
              <h2 className="text-sm font-bold text-[#182321]">{selectedEvent.title}</h2>
              <p className="mt-1 text-[11px] text-[#78827c]">
                {selectedEvent.categories?.name || 'Tanpa kategori'} · {new Date(selectedEvent.starts_at).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })}
                {eventPriceLabel ? ` · ${eventPriceLabel}` : ''}
              </p>
            </div>
            <div className="flex flex-wrap gap-2 text-[11px]">
              <span className="border border-[#dfe5dc] bg-[#f7f8f6] px-2.5 py-1.5">Total: {eventRows.length}</span>
              <span className="border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-amber-800">Pending: {pendingRows.length}</span>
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
                  Memuat data pendaftaran...
                </td>
              </tr>
            ) : paginated.length === 0 ? (
              <tr>
                <td colSpan={5} className="p-8 text-center text-[#78827c]">
                  Belum ada data pendaftaran peserta.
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
                      <strong className="block text-[#182321]">{reg.profiles?.full_name || '-'}</strong>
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
                          onClick={() => setInspectReg(reg)}
                          className="inline-flex items-center gap-1 border border-[#dfe5dc] bg-[#f7f8f6] px-2 py-1 text-[10px] font-semibold text-[#263a30]"
                        >
                          <Receipt className="h-3 w-3" /> Bayar: {reg.payment_status}
                        </button>
                        {reg.papers && (
                          <button
                            type="button"
                            onClick={() => setInspectReg(reg)}
                            className="inline-flex items-center gap-1 border border-[#c5d695] bg-[#eff3e8] px-2 py-1 text-[10px] font-semibold text-[#3c5128]"
                          >
                            <FileText className="h-3 w-3" /> Makalah PDF
                          </button>
                        )}
                      </div>
                    </td>
                    <td className="p-3.5">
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
                    </td>
                    <td className="p-3.5 text-right">
                      <button
                        type="button"
                        disabled={!isDirty || isSaving}
                        onClick={() => updateRegistrationStatus(reg, draft ?? reg.status)}
                        className="border border-[#263a30] bg-[#263a30] px-2.5 py-1.5 text-[10px] font-semibold text-white disabled:cursor-not-allowed disabled:border-[#dfe5dc] disabled:bg-[#f2f5ef] disabled:text-[#a3aba5]"
                      >
                        {isSaving ? 'Menyimpan...' : 'Terapkan'}
                      </button>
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
              </div>
            )}
          </div>
        )}
      </AdminModal>
    </section>
  )
}
