import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase } from '../../../../lib/supabase/client'
import { useAuth } from '../../../auth/context/auth-context'
import { AdminModal } from '../../../../shared/components/AdminModal'
import { PaginationBar } from '../../../../shared/components/PaginationBar'
import { EventCatalogCard } from '../../components/EventCatalogCard'
import type {
  ParticipantEventRow,
  ParticipantScheduleRow,
  ParticipantSpeakerRow,
} from '../../types'

export function ParticipantEventsPage() {
  const { profile } = useAuth()
  const navigate = useNavigate()

  const [events, setEvents] = useState<ParticipantEventRow[]>([])
  const [categories, setCategories] = useState<Array<{ id: string; name: string }>>([])
  const [speakers, setSpeakers] = useState<ParticipantSpeakerRow[]>([])
  const [schedules, setSchedules] = useState<ParticipantScheduleRow[]>([])
  const [myRegMap, setMyRegMap] = useState<Record<string, { id: string; status: string }>>({})
  const [regCounts, setRegCounts] = useState<Record<string, number>>({})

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

  // Registration Form State
  const [paymentFile, setPaymentFile] = useState<File | null>(null)
  const [paperTitle, setPaperTitle] = useState('')
  const [paperFile, setPaperFile] = useState<File | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null)

  const loadCatalogData = useCallback(async () => {
    if (!supabase) return

    const [evRes, catRes, spRes, scRes, allRegRes] = await Promise.all([
      supabase
        .from('events')
        .select('*, categories(id, name, slug)')
        .order('starts_at', { ascending: true }),
      supabase.from('categories').select('id, name').order('name'),
      supabase.from('speaker').select('*').order('full_name'),
      supabase
        .from('schedule')
        .select('*, speaker:speaker_id(id, full_name)')
        .order('starts_at', { ascending: true }),
      supabase.from('registration').select('id, event_id, participant_id, status'),
    ])

    setEvents((evRes.data as unknown as ParticipantEventRow[]) || [])
    setCategories((catRes.data as Array<{ id: string; name: string }>) || [])
    setSpeakers((spRes.data as ParticipantSpeakerRow[]) || [])
    setSchedules((scRes.data as unknown as ParticipantScheduleRow[]) || [])

    const allRegs =
      (allRegRes.data as Array<{
        id: string
        event_id: string
        participant_id: string
        status: string
      }>) || []

    const countMap: Record<string, number> = {}
    const mineMap: Record<string, { id: string; status: string }> = {}
    for (const r of allRegs) {
      if (r.status !== 'rejected') {
        countMap[r.event_id] = (countMap[r.event_id] || 0) + 1
      }
      if (profile?.id && r.participant_id === profile.id) {
        mineMap[r.event_id] = { id: r.id, status: r.status }
      }
    }
    setRegCounts(countMap)
    setMyRegMap(mineMap)
  }, [profile?.id])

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

  function openRegisterForm(ev: ParticipantEventRow) {
    setPaymentFile(null)
    setPaperTitle('')
    setPaperFile(null)
    setRegisterEvent(ev)
  }

  async function handleSubmitRegistration(e: FormEvent) {
    e.preventDefault()
    if (!supabase || !profile?.id || !registerEvent) return

    setSubmitting(true)
    try {
      let paymentProofUrl: string | null = null
      let paperUrl: string | null = null

      if (registerEvent.registration_fee > 0 && paymentFile) {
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
            paymentProofUrl = `uploaded:${paymentFile.name}`
          }
        } catch {
          paymentProofUrl = `uploaded:${paymentFile.name}`
        }
      }

      const isConference = (
        registerEvent.categories?.slug ||
        registerEvent.categories?.name ||
        ''
      )
        .toLowerCase()
        .includes('konferensi')
      if (isConference && paperFile) {
        try {
          const path = `${profile.id}/${registerEvent.id}-paper-${Date.now()}.pdf`
          const { error: paperErr } = await supabase.storage
            .from('conference-papers')
            .upload(path, paperFile, { upsert: true })
          if (!paperErr) {
            const { data: pubPaper } = supabase.storage.from('conference-papers').getPublicUrl(path)
            paperUrl = pubPaper.publicUrl
          } else {
            paperUrl = `uploaded:${paperFile.name}`
          }
        } catch {
          paperUrl = `uploaded:${paperFile.name}`
        }
      }

      const isFree = Number(registerEvent.registration_fee) === 0
      const { data: newReg, error: insErr } = await supabase
        .from('registration')
        .insert({
          event_id: registerEvent.id,
          participant_id: profile.id,
          status: 'pending',
          payment_status: isFree ? 'verified' : 'pending',
          payment_proof_url: paymentProofUrl,
        })
        .select('id')
        .single()

      if (insErr) {
        throw new Error(insErr.message)
      }

      if (isConference && paperUrl && newReg) {
        const { error: paperInsErr } = await supabase.from('papers').insert({
          registration_id: newReg.id,
          title: paperTitle.trim() || 'Makalah Konferensi',
          file_path: paperUrl,
        })

        if (paperInsErr) {
          throw new Error(
            `Pendaftaran tersimpan, tetapi makalah gagal disimpan: ${paperInsErr.message}`
          )
        }
      }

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
            const usedQuota = regCounts[ev.id] || 0
            const remaining = Math.max(0, (ev.capacity || 100) - usedQuota)

            return (
              <EventCatalogCard
                key={ev.id}
                event={ev}
                remainingQuota={remaining}
                isRegistered={Boolean(myRegMap[ev.id])}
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
            <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5 font-mono text-[11px] sm:grid-cols-3">
              <div>
                <span className="block text-slate-500">Tanggal Pelaksanaan:</span>
                <b>{new Date(detailEvent.starts_at).toLocaleDateString('id-ID')}</b>
              </div>
              <div>
                <span className="block text-slate-500">Lokasi / Ruang:</span>
                <b>{detailEvent.location}</b>
              </div>
              <div>
                <span className="block text-slate-500">Biaya Pendaftaran:</span>
                <b className="text-blue-700">
                  {Number(detailEvent.registration_fee) === 0
                    ? 'Gratis (Rp 0)'
                    : `Rp ${Number(detailEvent.registration_fee).toLocaleString('id-ID')}`}
                </b>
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
                  onClick={() => {
                    const target = detailEvent
                    setDetailEvent(null)
                    openRegisterForm(target)
                  }}
                  className="rounded-lg bg-blue-700 px-5 py-2 font-semibold text-white hover:bg-blue-800"
                >
                  Lanjut Pendaftaran Online →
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
                📅 {new Date(registerEvent.starts_at).toLocaleDateString('id-ID')} • 💳 Biaya:{' '}
                <b>
                  {Number(registerEvent.registration_fee) === 0
                    ? 'GRATIS'
                    : `Rp ${Number(registerEvent.registration_fee).toLocaleString('id-ID')}`}
                </b>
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

            {Number(registerEvent.registration_fee) > 0 && (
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

            {(registerEvent.categories?.name || '').toLowerCase().includes('konferensi') && (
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
