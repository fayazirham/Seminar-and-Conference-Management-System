import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase } from '../../../../lib/supabase/client'
import { useAuth } from '../../../auth/context/auth-context'
import { AdminModal } from '../../../../shared/components/AdminModal'
import { PaginationBar } from '../../../../shared/components/PaginationBar'
import { EventCatalogCard } from '../../components/EventCatalogCard'
import type {
  EventRegistrationCategoryRow,
  ParticipantEventRow,
  ParticipantScheduleRow,
  ParticipantSpeakerRow,
  RegistrationRequirementRow,
} from '../../types'

interface EventRegistrationCount {
  event_id: string
  registration_category_id: string | null
  active_count: number
}

interface CategoryCount {
  used: number
  total: number
}

export function ParticipantEventsPage() {
  const { profile } = useAuth()
  const navigate = useNavigate()

  const [events, setEvents] = useState<ParticipantEventRow[]>([])
  const [categories, setCategories] = useState<Array<{ id: string; name: string }>>([])
  const [speakers, setSpeakers] = useState<ParticipantSpeakerRow[]>([])
  const [schedules, setSchedules] = useState<ParticipantScheduleRow[]>([])
  const [registrationCategoryMap, setRegistrationCategoryMap] = useState<
    Record<string, EventRegistrationCategoryRow[]>
  >({})
  const [registrationCountList, setRegistrationCountList] = useState<EventRegistrationCount[]>([])
  const [myRegMap, setMyRegMap] = useState<Record<string, { id: string; status: string }>>({})
  const [myCancelMap, setMyCancelMap] = useState<Record<string, string>>({})

  // Multi-filter [Bonus-B]
  const [searchTitle, setSearchTitle] = useState('')
  const [filterCat, setFilterCat] = useState('')
  const [filterDate, setFilterDate] = useState('')
  const [filterSpeaker, setFilterSpeaker] = useState('')
  const [page, setPage] = useState(1)
  const perPage = 4

  // Modals
  const [detailEvent, setDetailEvent] = useState<ParticipantEventRow | null>(null)
  const [registerEvent, setRegisterEvent] = useState<ParticipantEventRow | null>(null)
  const [registrationCategories, setRegistrationCategories] = useState<EventRegistrationCategoryRow[]>([])
  const [selectedRegistrationCategoryId, setSelectedRegistrationCategoryId] = useState('')
  const [registrationRequirements, setRegistrationRequirements] = useState<RegistrationRequirementRow[]>([])
  const [studentNumber, setStudentNumber] = useState('')
  const [documentFiles, setDocumentFiles] = useState<Record<string, File>>({})

  // Registration Form State
  const [paymentFile, setPaymentFile] = useState<File | null>(null)
  const [paperTitle, setPaperTitle] = useState('')
  const [paperFile, setPaperFile] = useState<File | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null)

  const loadCatalogData = useCallback(async () => {
    if (!supabase) return

    const [evRes, catRes, spRes, scRes, allRegRes, countRes] = await Promise.all([
      supabase
        .from('events')
        .select('*, categories(id, name, slug), event_registration_categories(*)')
        .order('starts_at', { ascending: true }),
      supabase.from('categories').select('id, name').order('name'),
      supabase.from('speaker').select('*').order('full_name'),
      supabase
        .from('schedule')
        .select('*, speaker:speaker_id(id, full_name)')
        .order('starts_at', { ascending: true }),
      supabase.from('registration').select('id, event_id, participant_id, status, cancelled_at'),
      supabase.rpc('event_registration_counts'),
    ])

    const eventRows = (evRes.data as unknown as Array<
      ParticipantEventRow & {
        event_registration_categories?: EventRegistrationCategoryRow[] | null
      }
    >) || []
    setEvents(eventRows)
    setCategories((catRes.data as Array<{ id: string; name: string }>) || [])
    setSpeakers((spRes.data as ParticipantSpeakerRow[]) || [])
    setSchedules((scRes.data as unknown as ParticipantScheduleRow[]) || [])

    const categoryMap: Record<string, EventRegistrationCategoryRow[]> = {}
    for (const ev of eventRows) {
      categoryMap[ev.id] = ev.event_registration_categories || []
    }
    setRegistrationCategoryMap(categoryMap)
    setRegistrationCountList((countRes.data as EventRegistrationCount[]) || [])

    const allRegs =
      (allRegRes.data as Array<{
        id: string
        event_id: string
        participant_id: string
        status: string
        cancelled_at: string | null
      }>) || []

    const mineMap: Record<string, { id: string; status: string }> = {}
    const cancelMap: Record<string, string> = {}
    for (const r of allRegs) {
      if (!profile?.id || r.participant_id !== profile.id) continue
      if (r.status === 'cancelled') {
        if (r.cancelled_at) {
          const current = cancelMap[r.event_id]
          if (!current || new Date(r.cancelled_at) > new Date(current)) {
            cancelMap[r.event_id] = r.cancelled_at
          }
        }
        continue
      }
      if (r.status === 'rejected') continue
      mineMap[r.event_id] = { id: r.id, status: r.status }
    }
    setMyRegMap(mineMap)
    setMyCancelMap(cancelMap)
  }, [profile?.id])

  const COOLDOWN_MS = 60 * 60 * 1000

  function getCooldownLabel(eventId: string) {
    const cancelledAt = myCancelMap[eventId]
    if (!cancelledAt) return null
    const remainingMs = new Date(cancelledAt).getTime() + COOLDOWN_MS - Date.now()
    if (remainingMs <= 0) return null
    return `Tersedia dalam ${Math.ceil(remainingMs / 60000)} mnt`
  }

  function getEventCategoryStats(eventId: string) {
    const eventCategories = registrationCategoryMap[eventId] || []
    const activeCategories = eventCategories.filter((category) => category.is_active)
    const usedByCategory = new Map<string, number>()
    let usedTotal = 0
    for (const row of registrationCountList) {
      if (row.event_id !== eventId) continue
      usedTotal += Number(row.active_count)
      if (row.registration_category_id) {
        usedByCategory.set(row.registration_category_id, Number(row.active_count))
      }
    }
    const priceList = activeCategories.map((category) => Number(category.price) || 0)
    const minPrice = priceList.length ? Math.min(...priceList) : null
    const maxPrice = priceList.length ? Math.max(...priceList) : null
    const allFree = priceList.length > 0 && priceList.every((price) => price === 0)
    const priceLabel =
      activeCategories.length === 0
        ? 'Kategori belum dibuka'
        : allFree
          ? 'Gratis'
          : minPrice === maxPrice
            ? `Rp ${(minPrice ?? 0).toLocaleString('id-ID')}`
            : `Mulai Rp ${(minPrice ?? 0).toLocaleString('id-ID')}`
    const capacity = null
    return { activeCategories, usedTotal, usedByCategory, priceLabel, capacity }
  }

  function getCategoryCounts(eventId: string): Record<string, CategoryCount> {
    const { activeCategories, usedByCategory } = getEventCategoryStats(eventId)
    const counts: Record<string, CategoryCount> = {}
    for (const category of activeCategories) {
      counts[category.id] = {
        used: usedByCategory.get(category.id) || 0,
        total: category.capacity ?? 0,
      }
    }
    return counts
  }

  useEffect(() => {
    loadCatalogData()
  }, [loadCatalogData])

  const filteredEvents = events.filter((ev) => {
    const q = searchTitle.toLowerCase().trim()
    const matchTitle =
      !q ||
      ev.title.toLowerCase().includes(q) ||
      (ev.theme || '').toLowerCase().includes(q) ||
      (ev.description || '').toLowerCase().includes(q)
    const matchCat = !filterCat || ev.category_id === filterCat
    const matchDate = !filterDate || ev.starts_at.slice(0, 10) === filterDate
    const evSchedules = schedules.filter((s) => s.event_id === ev.id)
    const matchSpeaker =
      !filterSpeaker || evSchedules.some((s) => s.speaker_id === filterSpeaker)
    return matchTitle && matchCat && matchDate && matchSpeaker
  })

  const totalPages = Math.max(1, Math.ceil(filteredEvents.length / perPage))
  const safePage = Math.min(page, totalPages)
  const paginatedEvents = filteredEvents.slice((safePage - 1) * perPage, safePage * perPage)

  const myRegList = Object.values(myRegMap)
  const acceptedCount = myRegList.filter(
    (r) => r.status === 'accepted' || r.status === 'attended'
  ).length

  async function openRegisterForm(ev: ParticipantEventRow) {
    setPaymentFile(null)
    setPaperTitle('')
    setPaperFile(null)
    setDocumentFiles({})
    setStudentNumber(profile?.student_or_employee_number || '')
    setRegisterEvent(ev)
    if (!supabase) return
    const { data } = await supabase
      .from('event_registration_categories')
      .select('*')
      .eq('event_id', ev.id)
      .eq('is_active', true)
      .order('sort_order')
    const available = (data as EventRegistrationCategoryRow[]) || []
    setRegistrationCategories(available)
    const first = available[0]
    setSelectedRegistrationCategoryId(first?.id || '')
    if (first) {
      const { data: requirements } = await supabase
        .from('registration_requirements')
        .select('*')
        .eq('registration_category_id', first.id)
        .order('sort_order')
      setRegistrationRequirements((requirements as RegistrationRequirementRow[]) || [])
    } else {
      setRegistrationRequirements([])
    }
  }

  async function selectRegistrationCategory(categoryId: string) {
    setSelectedRegistrationCategoryId(categoryId)
    setDocumentFiles({})
    if (!supabase || !categoryId) return
    const { data } = await supabase
      .from('registration_requirements')
      .select('*')
      .eq('registration_category_id', categoryId)
      .order('sort_order')
    setRegistrationRequirements((data as RegistrationRequirementRow[]) || [])
  }

  async function handleSubmitRegistration(e: FormEvent) {
    e.preventDefault()
    if (!supabase || !profile?.id || !registerEvent) return

    setSubmitting(true)
    try {
      const selectedCategory = registrationCategories.find((item) => item.id === selectedRegistrationCategoryId)
      if (!selectedCategory) throw new Error('Pilih kategori pendaftaran terlebih dahulu.')
      if (selectedCategory.requires_student_number && !studentNumber.trim()) {
        throw new Error('NIM/NIP wajib diisi untuk kategori ini.')
      }

      for (const requirement of registrationRequirements) {
        if (requirement.is_required && requirement.requirement_type !== 'paper' && !documentFiles[requirement.id]) {
          throw new Error(`Dokumen wajib belum dipilih: ${requirement.label}`)
        }
      }

      const paperRequirement = registrationRequirements.find((item) => item.requirement_type === 'paper')
      const isPaperRequired = Boolean(paperRequirement?.is_required)
      if (isPaperRequired && (!paperFile || !paperTitle.trim())) {
        throw new Error('Judul dan file makalah wajib diisi untuk kategori ini.')
      }

      let paymentProofUrl: string | null = null
      let paperUrl: string | null = null

      if (selectedCategory.price > 0 && paymentFile) {
        try {
          const ext = paymentFile.name.split('.').pop() || 'jpg'
          const path = `${profile.id}/${registerEvent.id}-pay-${Date.now()}.${ext}`
          const { error: upErr } = await supabase.storage
            .from('payment-proofs')
            .upload(path, paymentFile, { upsert: true })
          if (!upErr) {
            const { data: pubUrl } = supabase.storage.from('payment-proofs').getPublicUrl(path)
            paymentProofUrl = pubUrl.publicUrl
          } else {
            throw new Error(`Gagal mengunggah bukti pembayaran: ${upErr.message}`)
          }
        } catch {
          throw new Error('Gagal mengunggah bukti pembayaran.')
        }
      }

      if (isPaperRequired && paperFile) {
        try {
          const path = `${profile.id}/${registerEvent.id}-paper-${Date.now()}.pdf`
          const { error: paperErr } = await supabase.storage
            .from('conference-papers')
            .upload(path, paperFile, { upsert: true })
          if (!paperErr) {
            const { data: pubPaper } = supabase.storage.from('conference-papers').getPublicUrl(path)
            paperUrl = pubPaper.publicUrl
          } else {
            throw new Error(`Gagal mengunggah makalah: ${paperErr.message}`)
          }
        } catch {
          throw new Error('Gagal mengunggah makalah.')
        }
      }

      if (selectedCategory.price > 0 && !paymentProofUrl) {
        throw new Error('Bukti pembayaran wajib diunggah untuk kategori berbayar.')
      }

      const documents = registrationRequirements
        .filter((requirement) => requirement.requirement_type !== 'paper')
        .map((requirement) => {
          const file = documentFiles[requirement.id]
          if (!file) return null
          const path = `${profile.id}/${registerEvent.id}-${requirement.id}-${Date.now()}-${file.name}`
          return {
            requirement,
            file,
            path,
          }
        })
        .filter((item): item is { requirement: RegistrationRequirementRow; file: File; path: string } => Boolean(item))

      for (const { file, path } of documents) {
        const { error: uploadError } = await supabase.storage
          .from('registration-documents')
          .upload(path, file, { upsert: true, contentType: file.type })
        if (uploadError) throw new Error(`Gagal mengunggah dokumen: ${uploadError.message}`)
      }

      const { data: newRegId, error: insErr } = await supabase.rpc('register_for_category', {
        p_event_id: registerEvent.id,
        p_category_id: selectedCategory.id,
        p_participant_id: profile.id,
        p_payment_proof_url: paymentProofUrl,
        p_student_number: studentNumber.trim() || null,
        p_paper_title: isPaperRequired ? paperTitle.trim() : null,
        p_paper_file_path: isPaperRequired ? paperUrl : null,
        p_documents: documents.map(({ requirement, file, path }) => ({
          requirement_id: requirement.id,
          file_path: path,
          original_name: file.name,
          mime_type: file.type,
          file_size: file.size,
        })),
      })

      if (insErr) {
        throw new Error(insErr.message)
      }

      if (!newRegId) throw new Error('Pendaftaran tidak mengembalikan ID.')

      await supabase.from('notifications').insert({
        user_id: profile.id,
        title: 'Pendaftaran Berhasil Dikirim',
        message: `Pendaftaran Anda pada "${registerEvent.title}" telah masuk antrean verifikasi panitia.`,
      })

      setRegisterEvent(null)
      setFeedbackMsg(
        `Pendaftaran "${registerEvent.title}" berhasil dikirim dan menunggu verifikasi admin!`
      )
      await loadCatalogData()
      navigate('/participant/registrations')
    } catch (err) {
      setFeedbackMsg(
        err instanceof Error
          ? `Gagal mendaftar: ${err.message}`
          : 'Gagal memproses pendaftaran ke database.'
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <section className="space-y-6">
      {/* Hero Banner */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl bg-gradient-to-r from-slate-900 via-slate-800 to-blue-900 p-5 text-white shadow-sm sm:p-6 lg:flex-row lg:items-center">
        <div className="max-w-2xl space-y-1.5">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-2.5 py-0.5 font-mono text-[11px] text-sky-200">
            <span>🎓 Fakultas Sains dan Teknologi</span>
            <span>•</span>
            <span>Portal Akademik Terpadu</span>
          </div>
          <h2 className="text-lg font-bold tracking-tight sm:text-xl">
            Selamat datang, {profile?.full_name || 'Peserta'}!
          </h2>
          <p className="text-xs leading-relaxed text-slate-300">
            Pilih kegiatan seminar nasional/internasional, workshop praktis, webinar, atau konferensi
            ilmiah. Unggah makalah PDF untuk konferensi dan pantau status verifikasi secara
            real-time.
          </p>
        </div>

        <div className="grid shrink-0 grid-cols-3 gap-2.5 text-center font-mono">
          <div className="rounded-xl border border-white/15 bg-white/10 px-3.5 py-2.5">
            <div className="text-lg font-bold text-white">{myRegList.length}</div>
            <div className="text-[10px] text-sky-200">Terdaftar</div>
          </div>
          <div className="rounded-xl border border-white/15 bg-white/10 px-3.5 py-2.5">
            <div className="text-lg font-bold text-emerald-300">{acceptedCount}</div>
            <div className="text-[10px] text-sky-200">Diterima</div>
          </div>
          <div className="rounded-xl border border-white/15 bg-white/10 px-3.5 py-2.5">
            <div className="text-lg font-bold text-amber-300">{events.length}</div>
            <div className="text-[10px] text-sky-200">Katalog</div>
          </div>
        </div>
      </div>

      {feedbackMsg && (
        <div className="flex items-center justify-between rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-900">
          <span>{feedbackMsg}</span>
          <button type="button" onClick={() => setFeedbackMsg(null)} className="font-bold">
            ✕
          </button>
        </div>
      )}

      {/* Multi-Criteria Filter Bar [Bonus-B, Utama-G] */}
      <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wide text-slate-800">
              Pencarian & Filter Katalog
            </span>
            <span className="spec-badge spec-bonus">
              [Bonus-B: Judul, Kategori, Tanggal, Narasumber]
            </span>
            <span className="spec-badge spec-utama">[Utama-G: Kategori]</span>
          </div>
          <button
            type="button"
            onClick={() => {
              setSearchTitle('')
              setFilterCat('')
              setFilterDate('')
              setFilterSpeaker('')
              setPage(1)
            }}
            className="text-xs font-semibold text-blue-700 hover:underline"
          >
            Reset Filter
          </button>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="mb-1 block text-[11px] font-semibold text-slate-600">
              Cari Judul / Tema Kegiatan
            </label>
            <input
              type="text"
              value={searchTitle}
              onChange={(e) => {
                setSearchTitle(e.target.value)
                setPage(1)
              }}
              placeholder="Contoh: AI, Keamanan Web..."
              className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs focus:border-blue-600 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-semibold text-slate-600">
              Kategori Kegiatan
            </label>
            <select
              value={filterCat}
              onChange={(e) => {
                setFilterCat(e.target.value)
                setPage(1)
              }}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs focus:border-blue-600 focus:outline-none"
            >
              <option value="">Semua Kategori</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-semibold text-slate-600">
              Tanggal Pelaksanaan
            </label>
            <input
              type="date"
              value={filterDate}
              onChange={(e) => {
                setFilterDate(e.target.value)
                setPage(1)
              }}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs focus:border-blue-600 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-semibold text-slate-600">
              Narasumber
            </label>
            <select
              value={filterSpeaker}
              onChange={(e) => {
                setFilterSpeaker(e.target.value)
                setPage(1)
              }}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs focus:border-blue-600 focus:outline-none"
            >
              <option value="">Semua Narasumber</option>
              {speakers.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.full_name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Catalog Grid memakai EventCatalogCard (Desain Baru) */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
        {paginatedEvents.length === 0 ? (
          <div className="col-span-full rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center text-xs text-slate-500">
            Tidak ditemukan kegiatan akademik yang sesuai dengan kriteria pencarian Anda.
          </div>
        ) : (
          paginatedEvents.map((ev) => {
            const { activeCategories, usedTotal, priceLabel } = getEventCategoryStats(ev.id)
            const isFull = ev.capacity !== null && usedTotal >= ev.capacity
            const remaining =
              ev.capacity === null ? null : Math.max(0, ev.capacity - usedTotal)

            return (
              <EventCatalogCard
                key={ev.id}
                event={ev}
                categoryCount={activeCategories.length}
                priceLabel={priceLabel}
                remainingQuota={remaining}
                isFull={isFull}
                isRegistered={Boolean(myRegMap[ev.id])}
                cooldownLabel={getCooldownLabel(ev.id)}
                onOpenDetail={() => setDetailEvent(ev)}
                onOpenRegister={() => openRegisterForm(ev)}
              />
            )
          })
        )}
      </div>

      {/* Pagination Bar [Bonus-I] */}
      <div className="rounded-xl border border-slate-200 bg-white px-4 pb-3 pt-1">
        <div className="flex justify-end pt-2">
          <span className="spec-badge spec-bonus">[Bonus-I: Pagination]</span>
        </div>
        <PaginationBar
          page={safePage}
          pageSize={perPage}
          total={filteredEvents.length}
          onPageChange={setPage}
        />
      </div>

      {/* MODAL DETAIL KEGIATAN, NARASUMBER & RUNDOWN [Utama-B, C, H] */}
      <AdminModal
        open={Boolean(detailEvent)}
        title={detailEvent?.title || ''}
        subtitle={detailEvent?.theme || ''}
        onClose={() => setDetailEvent(null)}
        maxWidthClass="max-w-3xl"
      >
        {detailEvent && (
          <div className="space-y-5 text-xs">
            {detailEvent.image_url && (
              <img
                src={detailEvent.image_url}
                alt={detailEvent.title}
                className="block h-auto w-full rounded-xl border border-slate-200"
              />
            )}
            <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5 font-mono text-[11px] sm:grid-cols-3">
              <div>
                <span className="block text-slate-500">Tanggal Pelaksanaan:</span>
                <b>{new Date(detailEvent.starts_at).toLocaleDateString('id-ID')}</b>
              </div>
              <div>
                <span className="block text-slate-500">Moda & Lokasi:</span>
                <b>
                  {detailEvent.delivery_mode === 'offline'
                    ? detailEvent.location
                    : detailEvent.delivery_mode === 'hybrid'
                      ? `Hybrid · ${detailEvent.location}`
                      : 'Online'}
                </b>
                {detailEvent.delivery_mode !== 'offline' && (
                  <span className="mt-1 block text-[10px] font-normal text-slate-500">
                    Link pertemuan tersedia di e-ticket setelah pendaftaran diterima.
                  </span>
                )}
              </div>
              <div>
                <span className="block text-slate-500">Kategori Pendaftaran:</span>
                <b className="text-blue-700">
                  {getEventCategoryStats(detailEvent.id).activeCategories.length === 0
                    ? 'Belum dibuka'
                    : getEventCategoryStats(detailEvent.id).priceLabel}
                </b>
                {getEventCategoryStats(detailEvent.id).activeCategories.length > 1 && (
                  <span className="mt-1 block text-[10px] font-normal text-slate-500">
                    {getEventCategoryStats(detailEvent.id)
                      .activeCategories.map(
                        (category) =>
                          `${category.name}: ${Number(category.price) === 0 ? 'Gratis' : `Rp ${Number(category.price).toLocaleString('id-ID')}`}`
                      )
                      .join(' • ')}
                  </span>
                )}
              </div>
            </div>

            <div>
              <h4 className="mb-1 font-bold text-slate-800">Deskripsi Kegiatan</h4>
              <p className="leading-relaxed text-slate-600">{detailEvent.description || '-'}</p>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h4 className="font-bold text-slate-800">Jadwal & Susunan Acara (Rundown)</h4>
                <span className="spec-badge spec-utama">[Utama-H]</span>
              </div>
              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-[10px] font-semibold uppercase text-slate-600">
                      <th className="px-3 py-2.5">Waktu</th>
                      <th className="px-3 py-2.5">Sesi / Materi</th>
                      <th className="px-3 py-2.5">Narasumber</th>
                      <th className="px-3 py-2.5">Ruangan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {schedules.filter((s) => s.event_id === detailEvent.id).length === 0 ? (
                      <tr>
                        <td colSpan={4} className="px-3 py-4 text-center text-slate-400">
                          Jadwal sesi acara akan segera diperbarui oleh panitia.
                        </td>
                      </tr>
                    ) : (
                      schedules
                        .filter((s) => s.event_id === detailEvent.id)
                        .map((sc) => (
                          <tr key={sc.id}>
                            <td className="whitespace-nowrap px-3 py-2.5 font-mono font-semibold">
                              {new Date(sc.starts_at).toLocaleTimeString('id-ID', {
                                hour: '2-digit',
                                minute: '2-digit',
                              })}{' '}
                              -{' '}
                              {new Date(sc.ends_at).toLocaleTimeString('id-ID', {
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </td>
                            <td className="px-3 py-2.5 font-medium text-slate-900">{sc.title}</td>
                            <td className="px-3 py-2.5 text-slate-700">
                              {sc.speaker?.full_name || 'Panitia FST'}
                            </td>
                            <td className="px-3 py-2.5 text-slate-500">{sc.location || '-'}</td>
                          </tr>
                        ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
              <button
                type="button"
                onClick={() => setDetailEvent(null)}
                className="rounded-lg border border-slate-300 px-4 py-2 font-semibold text-slate-700"
              >
                Tutup
              </button>
              {!myRegMap[detailEvent.id] && (
                <button
                  type="button"
                  disabled={Boolean(getCooldownLabel(detailEvent.id))}
                  onClick={() => {
                    const target = detailEvent
                    setDetailEvent(null)
                    openRegisterForm(target)
                  }}
                  className="rounded-lg bg-blue-700 px-5 py-2 font-semibold text-white hover:bg-blue-800"
                >
                  {getCooldownLabel(detailEvent.id) || 'Lanjut Pendaftaran Online →'}
                </button>
              )}
            </div>
          </div>
        )}
      </AdminModal>

      {/* MODAL FORM PENDAFTARAN ONLINE [Utama-E, F & Bonus-C] */}
      <AdminModal
        open={Boolean(registerEvent)}
        title="Formulir Pendaftaran Kegiatan"
        subtitle="Pastikan biodata Anda sudah lengkap sebelum mengirim pendaftaran."
        onClose={() => setRegisterEvent(null)}
        maxWidthClass="max-w-xl"
      >
        {registerEvent && (
          <form onSubmit={handleSubmitRegistration} className="space-y-4 text-xs">
            <div className="space-y-1 rounded-xl border border-blue-200 bg-blue-50/70 p-3.5">
              <div className="font-bold text-slate-900">{registerEvent.title}</div>
              <div className="font-mono text-[11px] text-slate-700">
                📅 {new Date(registerEvent.starts_at).toLocaleDateString('id-ID')} • 💳 Biaya mengikuti
                kategori pendaftaran
              </div>
            </div>

            <div className="space-y-1.5 rounded-xl border border-slate-200 bg-slate-50 p-3.5">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-800">Data Peserta Terdaftar:</span>
                <Link
                  to="/participant/profile"
                  className="text-[11px] font-semibold text-blue-700 hover:underline"
                >
                  Ubah Biodata
                </Link>
              </div>
              <div className="grid grid-cols-1 gap-1 text-slate-600 sm:grid-cols-2">
                <div>
                  Nama: <b>{profile?.full_name || '-'}</b>
                </div>
                <div>
                  NIM/NIP: <b className="font-mono">{profile?.student_or_employee_number || '-'}</b>
                </div>
                <div>
                  Email: <b>{profile?.email || '-'}</b>
                </div>
                <div>
                  Institusi: <b>{profile?.institution || '-'}</b>
                </div>
              </div>
            </div>

            <div className="space-y-2 rounded-xl border border-blue-200 bg-blue-50/50 p-3.5">
              <label className="grid gap-1 font-bold text-slate-800">
                Kategori Pendaftaran *
                <select
                  required
                  value={selectedRegistrationCategoryId}
                  onChange={(e) => selectRegistrationCategory(e.target.value)}
                  className="border border-slate-300 bg-white p-2 font-normal"
                >
                  <option value="">-- Pilih kategori --</option>
                  {registrationCategories.map((category) => {
                    const counts = getCategoryCounts(registerEvent.id)
                    const categoryCount = counts[category.id]
                    const remainingText =
                      category.capacity === null
                        ? 'Tanpa batas'
                        : `${Math.max(0, category.capacity - (categoryCount?.used || 0))} sisa`
                    return (
                    <option key={category.id} value={category.id}>
                      {category.name} · {category.price === 0 ? 'Gratis' : `Rp ${Number(category.price).toLocaleString('id-ID')}`} · {remainingText}
                    </option>
                    )
                  })}
                </select>
              </label>
              {registrationCategories.length === 0 && (
                <p className="text-[11px] text-amber-700">Belum ada kategori pendaftaran aktif untuk event ini.</p>
              )}
            </div>

            {registrationCategories.find((item) => item.id === selectedRegistrationCategoryId)?.requires_student_number && (
              <label className="grid gap-1 rounded-xl border border-slate-200 bg-white p-3.5 font-bold text-slate-800">
                NIM/NIP *
                <input
                  required
                  value={studentNumber}
                  onChange={(e) => setStudentNumber(e.target.value)}
                  placeholder="Masukkan NIM/NIP"
                  className="border border-slate-300 p-2 font-normal"
                />
              </label>
            )}

            {(registrationCategories.find((item) => item.id === selectedRegistrationCategoryId)?.price || 0) > 0 && (
              <div className="space-y-2 rounded-xl border border-amber-200 bg-amber-50/40 p-3.5">
                <div className="flex items-center justify-between">
                  <label className="font-bold text-slate-800">
                    Unggah Bukti Pembayaran Transfer / QRIS
                  </label>
                  <span className="spec-badge spec-bonus">[Bonus-C: Upload Bukti Bayar]</span>
                </div>
                <p className="text-[11px] text-slate-600">
                  Rekening Panitia FST: <b>Bank Mandiri 127-00-0988123-4</b> a.n. Panitia Akademik
                  FST.
                </p>
                <input
                  type="file"
                  required
                  accept=".jpg,.jpeg,.png,.pdf"
                  onChange={(e) => setPaymentFile(e.target.files?.[0] || null)}
                  className="w-full text-xs file:mr-3 file:rounded-lg file:border-0 file:bg-blue-700 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white hover:file:bg-blue-800"
                />
              </div>
            )}

            {registrationRequirements.some((requirement) => requirement.requirement_type === 'paper' && requirement.is_required) && (
              <div className="space-y-2.5 rounded-xl border border-indigo-200 bg-indigo-50/50 p-3.5">
                <div className="flex items-center justify-between">
                  <label className="font-bold text-indigo-950">
                    Unggah Dokumen Makalah / Artikel Ilmiah (PDF)
                  </label>
                  <span className="spec-badge spec-utama">[Utama-F: Upload Makalah PDF]</span>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-700">
                    Judul Makalah / Artikel Ilmiah
                  </label>
                  <input
                    type="text"
                    required
                    value={paperTitle}
                    onChange={(e) => setPaperTitle(e.target.value)}
                    placeholder="Masukkan judul artikel ilmiah Anda..."
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-700">
                    Berkas Makalah (Format .PDF)
                  </label>
                  <input
                    type="file"
                    required
                    accept=".pdf"
                    onChange={(e) => setPaperFile(e.target.files?.[0] || null)}
                    className="w-full text-xs file:mr-3 file:rounded-lg file:border-0 file:bg-indigo-700 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white hover:file:bg-indigo-800"
                  />
                </div>
              </div>
            )}

            {registrationRequirements.filter((requirement) => requirement.requirement_type !== 'paper').map((requirement) => (
              <div key={requirement.id} className="space-y-2 rounded-xl border border-slate-200 bg-white p-3.5">
                <label className="font-bold text-slate-800">
                  {requirement.label} {requirement.is_required ? '*' : '(Opsional)'}
                </label>
                <input
                  type="file"
                  required={requirement.is_required}
                  accept={requirement.allowed_mime_types.join(',')}
                  onChange={(e) => {
                    const file = e.target.files?.[0]
                    if (file) setDocumentFiles((current) => ({ ...current, [requirement.id]: file }))
                  }}
                  className="w-full text-xs file:mr-3 file:rounded-lg file:border-0 file:bg-slate-800 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white"
                />
              </div>
            ))}

            <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
              <button
                type="button"
                onClick={() => setRegisterEvent(null)}
                className="rounded-lg border border-slate-300 px-4 py-2 font-semibold text-slate-700"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="rounded-lg bg-blue-700 px-5 py-2 font-semibold text-white shadow-sm hover:bg-blue-800 disabled:opacity-50"
              >
                {submitting ? 'Mengirim...' : 'Kirim Pendaftaran Sekarang'}
              </button>
            </div>
          </form>
        )}
      </AdminModal>
    </section>
  )
}
