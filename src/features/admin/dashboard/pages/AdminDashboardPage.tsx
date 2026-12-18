import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { supabase } from '../../../../lib/supabase/client'
import { getMissingRequiredDocuments } from '../../utils/registration-status'
import { useLanguage } from '../../../../shared/i18n/language-context'

interface EventChartItem {
  id: string
  title: string
  quota: number | null
  total: number
  accepted: number
  pending: number
}

interface PendingRegItem {
  id: string
  participant_id: string
  payment_status: string
  registration_category_id?: string | null
  registration_price?: number | null
  profiles?: { full_name: string } | null
  events?: { id: string; title: string; registration_fee: number } | null
}

interface ReviewItem {
  id: string
  rating: number
  comment: string
  profiles?: { full_name: string } | null
  events?: { title: string } | null
}

export function AdminDashboardPage() {
  const location = useLocation()
  const { t } = useLanguage()
  const [chartFilter, setChartFilter] = useState<'all' | 'accepted' | 'pending'>('all')
  const [kpis, setKpis] = useState({
    events: 0,
    categories: 0,
    participants: 0,
    accepted: 0,
    speakers: 0,
    verifiedRevenue: 0,
    pendingCount: 0,
  })
  const [chartRows, setChartRows] = useState<EventChartItem[]>([])
  const [pendingQueue, setPendingQueue] = useState<PendingRegItem[]>([])
  const [recentReviews, setRecentReviews] = useState<ReviewItem[]>([])

  async function loadDashboardData() {
    if (!supabase) return

    const [evRes, catRes, spRes, regRes, revRes] = await Promise.all([
      supabase.from('events').select('id, title, capacity, registration_fee').order('created_at', { ascending: false }),
      supabase.from('categories').select('id', { count: 'exact', head: true }),
      supabase.from('speaker').select('id', { count: 'exact', head: true }),
      supabase
        .from('registration')
        .select('id, event_id, participant_id, status, payment_status, registration_category_id, registration_price, profiles:participant_id(full_name), events:event_id(id, title, registration_fee)')
        .order('registered_at', { ascending: false }),
      supabase
        .from('event_reviews')
        .select('id, rating, comment, profiles:participant_id(full_name), events:event_id(title)')
        .order('created_at', { ascending: false })
        .limit(3),
    ])

    const events = evRes.data || []
    const regs = (regRes.data as unknown as Array<
      PendingRegItem & { event_id: string; status: string }
    >) || []

    const activeRegs = regs.filter((r) => r.status !== 'rejected' && r.status !== 'cancelled')
    const acceptedRegs = regs.filter((r) => r.status === 'accepted' || r.status === 'attended')
    const pendingRegs = regs.filter((r) => r.status === 'pending')
    const verifiedRevenue = regs
      .filter((r) => r.payment_status === 'verified' && r.status !== 'cancelled')
      .reduce(
        (sum, r) => sum + Number(r.registration_price ?? r.events?.registration_fee ?? 0),
        0
      )

    setKpis({
      events: events.length,
      categories: catRes.count || 0,
      participants: activeRegs.length,
      accepted: acceptedRegs.length,
      speakers: spRes.count || 0,
      verifiedRevenue,
      pendingCount: pendingRegs.length,
    })

    setChartRows(
      events.slice(0, 6).map((ev) => {
        const evRegs = regs.filter(
          (r) => r.event_id === ev.id && r.status !== 'rejected' && r.status !== 'cancelled'
        )
        return {
          id: ev.id,
          title: ev.title,
          quota: ev.capacity,
          total: evRegs.length,
          accepted: evRegs.filter((r) => r.status === 'accepted' || r.status === 'attended').length,
          pending: evRegs.filter((r) => r.status === 'pending').length,
        }
      })
    )

    setPendingQueue(pendingRegs.slice(0, 4))
    setRecentReviews((revRes.data as unknown as ReviewItem[]) || [])
  }

  useEffect(() => {
    loadDashboardData()
    const refresh = () => {
      if (document.visibilityState === 'visible') loadDashboardData()
    }
    window.addEventListener('focus', refresh)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      window.removeEventListener('focus', refresh)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [location.pathname])

  async function handleQuickAction(item: PendingRegItem, decision: 'accepted' | 'rejected') {
    if (!supabase) return

    if (decision === 'accepted') {
      const missing = await getMissingRequiredDocuments({
        id: item.id,
        registration_category_id: item.registration_category_id ?? null,
      })
      if (missing.length > 0) {
        window.alert(`Dokumen wajib belum lengkap: ${missing.join(', ')}.`)
        return
      }
    }

    await supabase
      .from('registration')
      .update({
        status: decision,
        payment_status: decision === 'accepted' ? 'verified' : 'rejected',
        payment_verified_at: decision === 'accepted' ? new Date().toISOString() : null,
        attended_at: null,
      })
      .eq('id', item.id)

    await supabase.from('notifications').insert({
      user_id: item.participant_id,
      title: decision === 'accepted' ? 'Pendaftaran & Pembayaran Diterima' : 'Pendaftaran Ditolak',
      message: `Status pendaftaran Anda untuk "${item.events?.title || ''}" telah diperbarui oleh panitia.`,
    })

    loadDashboardData()
  }

  const maxChartCount = Math.max(
    1,
    ...chartRows.map((d) =>
      chartFilter === 'accepted' ? d.accepted : chartFilter === 'pending' ? d.pending : d.total
    )
  )

  return (
    <section className="space-y-6">
      {/* 4 KPI Summary Cards [Bonus-A] */}
      <div>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-bold uppercase tracking-wide text-slate-800">
             {t('admin.dashboard.title')}
          </h2>
          <span className="spec-badge spec-bonus">
            [Bonus-A: Dashboard Statistik Kegiatan, Peserta, Narasumber]
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500">Total Kegiatan</span>
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-blue-700">
                📅
              </span>
            </div>
            <div className="mt-3 flex items-baseline justify-between">
              <span className="font-mono text-2xl font-bold text-slate-900">{kpis.events}</span>
              <span className="rounded-full bg-emerald-50 px-2 py-0.5 font-mono text-[11px] text-emerald-600">
                {kpis.categories} Kategori
              </span>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500">Total Peserta Terdaftar</span>
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 text-indigo-700">
                👥
              </span>
            </div>
            <div className="mt-3 flex items-baseline justify-between">
              <span className="font-mono text-2xl font-bold text-slate-900">
                {kpis.participants}
              </span>
              <span className="rounded-full bg-blue-50 px-2 py-0.5 font-mono text-[11px] text-blue-700">
                {kpis.accepted} Diterima
              </span>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500">Total Narasumber</span>
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-purple-50 text-purple-700">
                🎙️
              </span>
            </div>
            <div className="mt-3 flex items-baseline justify-between">
              <span className="font-mono text-2xl font-bold text-slate-900">{kpis.speakers}</span>
              <span className="rounded-full bg-slate-100 px-2 py-0.5 font-mono text-[11px] text-slate-600">
                Nasional & Int'l
              </span>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500">
                Dana Terverifikasi / Pending
              </span>
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-50 text-amber-700">
                💳
              </span>
            </div>
            <div className="mt-3 flex items-baseline justify-between gap-2">
              <span className="font-mono text-lg font-bold text-slate-900">
                Rp {kpis.verifiedRevenue.toLocaleString('id-ID')}
              </span>
              <span className="rounded-full bg-amber-100 px-2 py-0.5 font-mono text-[11px] font-semibold text-amber-800">
                {kpis.pendingCount} Menunggu
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Middle Row: Bar Chart + Quick Action Verification Queue */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-7">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-bold text-slate-900">
                    Grafik Jumlah Peserta per Kegiatan
                  </h3>
                  <span className="spec-badge spec-bonus">[Bonus-K]</span>
                </div>
                <p className="mt-0.5 text-xs text-slate-500">
                  Distribusi pendaftar berdasarkan status verifikasi
                </p>
              </div>

              <div className="inline-flex rounded-lg bg-slate-100 p-1 text-xs font-medium">
                {(['all', 'accepted', 'pending'] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setChartFilter(mode)}
                    className={`rounded-md px-2.5 py-1 ${
                      chartFilter === mode
                        ? 'bg-white font-semibold text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {mode === 'all' ? 'Semua' : mode === 'accepted' ? 'Diterima' : 'Menunggu'}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-5 space-y-4">
              {chartRows.length === 0 ? (
             <p className="text-xs text-slate-400">{t('ui.noData')}</p>
              ) : (
                chartRows.map((d) => {
                  const val =
                    chartFilter === 'accepted'
                      ? d.accepted
                      : chartFilter === 'pending'
                        ? d.pending
                        : d.total
                  const widthPct = Math.round((val / maxChartCount) * 100)
                  const barColor =
                    chartFilter === 'pending'
                      ? 'bg-amber-500'
                      : chartFilter === 'accepted'
                        ? 'bg-emerald-600'
                        : 'bg-blue-700'

                  return (
                    <div key={d.id} className="space-y-1.5 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate font-medium text-slate-800">{d.title}</span>
                        <span className="shrink-0 font-mono font-bold text-slate-900">
                          {val}{' '}
                          <span className="font-normal text-slate-400">
                            / {d.quota ?? '∞'}
                          </span>
                        </span>
                      </div>
                      <div className="h-3 w-full overflow-hidden rounded-full border border-slate-200/80 bg-slate-100">
                        <div
                          className={`${barColor} h-full rounded-full transition-all duration-300`}
                          style={{ width: `${Math.max(4, widthPct)}%` }}
                        />
                      </div>
                    </div>
                  )
                })
              )}
            </div>
          </div>

          <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-500">
            <span>Data diperbarui secara real-time dari Supabase</span>
            <Link to="/admin/reports" className="font-semibold text-blue-700 hover:underline">
              Lihat Laporan Lengkap →
            </Link>
          </div>
        </div>

        {/* Quick Action Verification Queue */}
        <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-5">
          <div>
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <div>
                <div className="flex items-center gap-1.5">
                  <h3 className="text-sm font-bold text-slate-900">Antrean Verifikasi Cepat</h3>
                  <span className="spec-badge spec-utama">[Utama-I]</span>
                  <span className="spec-badge spec-bonus">[Bonus-D]</span>
                </div>
                <p className="mt-0.5 text-xs text-slate-500">
                  Bukti bayar & makalah menunggu persetujuan
                </p>
              </div>
              <span className="rounded-full bg-amber-100 px-2.5 py-0.5 font-mono text-xs font-bold text-amber-800">
                {pendingQueue.length}
              </span>
            </div>

            <div className="mt-4 space-y-3">
              {pendingQueue.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-xs text-slate-500">
                  Semua pendaftaran dan bukti pembayaran telah diverifikasi.
                </div>
              ) : (
                pendingQueue.map((p) => (
                  <div
                    key={p.id}
                    className="space-y-2 rounded-xl border border-amber-200 bg-amber-50/50 p-3 text-xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-bold text-slate-900">
                          {p.profiles?.full_name || 'Peserta'}
                        </div>
                        <div className="max-w-[210px] truncate text-[11px] text-slate-600">
                          {p.events?.title || '-'}
                        </div>
                      </div>
                      <span className="font-mono text-[11px] font-bold text-amber-800">
                        Rp {Number(p.registration_price ?? p.events?.registration_fee ?? 0).toLocaleString('id-ID')}
                      </span>
                    </div>
                    <div className="flex items-center justify-between pt-1">
                      <Link
                        to="/admin/registrations"
                        className="font-semibold text-blue-700 hover:underline"
                      >
                        🧾 Cek Berkas
                      </Link>
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleQuickAction(p, 'accepted')}
                          className="rounded-md bg-emerald-600 px-2.5 py-1 font-semibold text-white hover:bg-emerald-700"
                        >
                          ✓ Terima
                        </button>
                        <button
                          type="button"
                          onClick={() => handleQuickAction(p, 'rejected')}
                          className="rounded-md bg-rose-600 px-2.5 py-1 font-semibold text-white hover:bg-rose-700"
                        >
                          ✕ Tolak
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="mt-4 border-t border-slate-100 pt-3 text-right">
            <Link
              to="/admin/registrations"
              className="text-xs font-semibold text-blue-700 hover:underline"
            >
              Kelola Semua Peserta & Berkas →
            </Link>
          </div>
        </div>
      </div>

      {/* Bottom Row: Recent Participant Ratings & Reviews */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-bold text-slate-900">
              Ringkasan Rating & Ulasan Peserta Terbaru
            </h3>
            <span className="spec-badge spec-bonus">[Bonus-H: Rating & Komentar Peserta]</span>
          </div>
          <Link to="/admin/reports" className="text-xs font-semibold text-blue-700 hover:underline">
            Semua Evaluasi →
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {recentReviews.length === 0 ? (
             <p className="text-xs text-slate-400">{t('ui.noData')}</p>
          ) : (
            recentReviews.map((r) => (
              <div
                key={r.id}
                className="space-y-1.5 rounded-xl border border-slate-200 bg-slate-50/60 p-3.5 text-xs"
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-800">
                    {r.profiles?.full_name || 'Peserta'}
                  </span>
                  <span className="font-mono text-amber-500">
                    {'★'.repeat(r.rating)}
                    {'☆'.repeat(5 - r.rating)}
                  </span>
                </div>
                <div className="truncate text-[11px] font-medium text-blue-700">
                  {r.events?.title}
                </div>
                <p className="leading-relaxed text-slate-600">"{r.comment}"</p>
              </div>
            ))
          )}
        </div>
      </div>
    </section>
  )
}
