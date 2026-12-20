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
      supabase
        .from('events')
        .select('id, title, capacity, registration_fee')
        .order('created_at', { ascending: false }),
      supabase.from('categories').select('id', { count: 'exact', head: true }),
      supabase.from('speaker').select('id', { count: 'exact', head: true }),
      supabase
        .from('registration')
        .select(
          'id, event_id, participant_id, status, payment_status, registration_category_id, registration_price, profiles:participant_id(full_name), events:event_id(id, title, registration_fee)'
        )
        .order('registered_at', { ascending: false }),
      supabase
        .from('event_reviews')
        .select('id, rating, comment, profiles:participant_id(full_name), events:event_id(title)')
        .order('created_at', { ascending: false })
        .limit(3),
    ])

    const events = evRes.data || []
    const regs =
      (regRes.data as unknown as Array<PendingRegItem & { event_id: string; status: string }>) || []

    const activeRegs = regs.filter((r) => r.status !== 'rejected' && r.status !== 'cancelled')
    const acceptedRegs = regs.filter((r) => r.status === 'accepted' || r.status === 'attended')
    const pendingRegs = regs.filter((r) => r.status === 'pending')
    const verifiedRevenue = regs
      .filter((r) => r.payment_status === 'verified' && r.status !== 'cancelled')
      .reduce((sum, r) => sum + Number(r.registration_price ?? r.events?.registration_fee ?? 0), 0)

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
      title:
        decision === 'accepted' ? 'Pendaftaran & Pembayaran Diterima' : 'Pendaftaran Ditolak',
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
      {/* 4 KPI Summary Cards (Fixed 4 Columns) */}
      <div>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-mono text-xs font-bold uppercase tracking-[0.18em] text-sky-400">
            {t('admin.dashboard.title')}
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4 sm:gap-4">
          <div className="min-w-0 rounded-2xl border border-sky-400/20 bg-[#0b1224]/85 p-4 shadow-xl shadow-black/40 backdrop-blur-md transition hover:border-sky-400/40 sm:p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-400">{t('admin.dashboard.totalEvents')}</span>
              <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-sky-400/25 bg-sky-500/15 text-sky-300">
                📅
              </span>
            </div>
            <div className="mt-4 flex items-baseline justify-between">
              <span className="font-mono text-3xl font-bold text-white">{kpis.events}</span>
              <span className="rounded-full border border-emerald-400/25 bg-emerald-500/15 px-2.5 py-0.5 font-mono text-[11px] font-medium text-emerald-300">
                {kpis.categories} Kategori
              </span>
            </div>
          </div>

          <div className="min-w-0 rounded-2xl border border-sky-400/20 bg-[#0b1224]/85 p-4 shadow-xl shadow-black/40 backdrop-blur-md transition hover:border-sky-400/40 sm:p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-400">{t('admin.dashboard.totalParticipants')}</span>
              <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-indigo-400/25 bg-indigo-500/15 text-indigo-300">
                👥
              </span>
            </div>
            <div className="mt-4 flex items-baseline justify-between">
              <span className="font-mono text-3xl font-bold text-white">{kpis.participants}</span>
              <span className="rounded-full border border-sky-400/25 bg-sky-500/15 px-2.5 py-0.5 font-mono text-[11px] font-medium text-sky-300">
                {kpis.accepted} Diterima
              </span>
            </div>
          </div>

          <div className="min-w-0 rounded-2xl border border-sky-400/20 bg-[#0b1224]/85 p-4 shadow-xl shadow-black/40 backdrop-blur-md transition hover:border-sky-400/40 sm:p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-400">{t('admin.dashboard.totalSpeakers')}</span>
              <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-violet-400/25 bg-violet-500/15 text-violet-300">
                🎙️
              </span>
            </div>
            <div className="mt-4 flex items-baseline justify-between">
              <span className="font-mono text-3xl font-bold text-white">{kpis.speakers}</span>
              <span className="rounded-full border border-slate-700 bg-slate-800 px-2.5 py-0.5 font-mono text-[11px] text-slate-300">
                Nasional & Int'l
              </span>
            </div>
          </div>

          <div className="min-w-0 rounded-2xl border border-sky-400/20 bg-[#0b1224]/85 p-4 shadow-xl shadow-black/40 backdrop-blur-md transition hover:border-sky-400/40 sm:p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-400">
                {t('admin.dashboard.revenue')}
              </span>
              <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-amber-400/25 bg-amber-500/15 text-amber-300">
                💳
              </span>
            </div>
            <div className="mt-4 flex items-baseline justify-between gap-2">
              <span className="font-mono text-xl font-bold text-white">
                Rp {kpis.verifiedRevenue.toLocaleString('id-ID')}
              </span>
              <span className="rounded-full border border-amber-400/30 bg-amber-500/15 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-amber-300">
                {kpis.pendingCount} Menunggu
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Middle Row: Bar Chart + Quick Action Verification Queue (Fixed 7/5 Columns) */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12 xl:gap-6">
        <div className="flex min-w-0 flex-col justify-between rounded-2xl border border-sky-400/20 bg-[#0b1224]/85 p-4 shadow-xl shadow-black/40 backdrop-blur-md sm:p-6 xl:col-span-7">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-sky-400/15 pb-4">
              <div>
                <h3 className="text-sm font-bold text-white">
                  {t('admin.dashboard.chartTitle')}
                </h3>
                <p className="mt-0.5 text-xs text-slate-400">
                  {t('admin.dashboard.chartSubtitle')}
                </p>
              </div>

              <div className="inline-flex rounded-xl border border-sky-400/15 bg-[#060b18]/90 p-1 text-xs font-medium">
                {(['all', 'accepted', 'pending'] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setChartFilter(mode)}
                    className={`rounded-lg px-3 py-1 transition ${
                      chartFilter === mode
                        ? 'bg-gradient-to-r from-blue-600 to-indigo-600 font-semibold text-white shadow-sm'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {mode === 'all' ? t('admin.dashboard.filterAll') : mode === 'accepted' ? t('admin.dashboard.filterAccepted') : t('admin.dashboard.filterPending')}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-5 space-y-4">
              {chartRows.length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-400">{t('common.noData')}</p>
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
                      ? 'bg-gradient-to-r from-amber-500 to-yellow-400'
                      : chartFilter === 'accepted'
                        ? 'bg-gradient-to-r from-emerald-500 to-teal-400'
                        : 'bg-gradient-to-r from-blue-600 to-sky-400'

                  return (
                    <div key={d.id} className="space-y-1.5 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate font-medium text-slate-200">{d.title}</span>
                        <span className="shrink-0 font-mono font-bold text-white">
                          {val}{' '}
                          <span className="font-normal text-slate-500">/ {d.quota ?? '∞'}</span>
                        </span>
                      </div>
                      <div className="h-2.5 w-full overflow-hidden rounded-full border border-sky-400/15 bg-[#060b18]/90">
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

          <div className="mt-6 flex items-center justify-between border-t border-sky-400/15 pt-3.5 text-xs text-slate-400">
            <span>Data diperbarui secara real-time dari Supabase</span>
            <Link
              to="/admin/reports"
              className="font-semibold text-sky-400 hover:text-sky-300 hover:underline"
            >
              Lihat Laporan Lengkap →
            </Link>
          </div>
        </div>

        {/* Quick Action Verification Queue */}
        <div className="flex min-w-0 flex-col justify-between rounded-2xl border border-sky-400/20 bg-[#0b1224]/85 p-4 shadow-xl shadow-black/40 backdrop-blur-md sm:p-6 xl:col-span-5">
          <div>
            <div className="flex items-center justify-between border-b border-sky-400/15 pb-4">
              <div>
                <h3 className="text-sm font-bold text-white">{t('admin.dashboard.queueTitle')}</h3>
                <p className="mt-0.5 text-xs text-slate-400">
                  Bukti bayar & makalah menunggu persetujuan
                </p>
              </div>
              <span className="rounded-full border border-amber-400/30 bg-amber-500/15 px-2.5 py-0.5 font-mono text-xs font-bold text-amber-300">
                {pendingQueue.length}
              </span>
            </div>

            <div className="mt-4 space-y-3">
              {pendingQueue.length === 0 ? (
                <div className="rounded-xl border border-dashed border-sky-400/20 bg-[#060b18]/80 p-8 text-center text-xs text-slate-400">
                  Semua pendaftaran dan bukti pembayaran telah diverifikasi.
                </div>
              ) : (
                pendingQueue.map((p) => (
                  <div
                    key={p.id}
                    className="space-y-2.5 rounded-xl border border-amber-400/25 bg-amber-500/10 p-3.5 text-xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-bold text-white">
                          {p.profiles?.full_name || 'Peserta'}
                        </div>
                        <div className="max-w-[210px] truncate text-[11px] text-slate-300">
                          {p.events?.title || '-'}
                        </div>
                      </div>
                      <span className="font-mono text-[11px] font-bold text-amber-300">
                        Rp{' '}
                        {Number(p.registration_price ?? p.events?.registration_fee ?? 0).toLocaleString(
                          'id-ID'
                        )}
                      </span>
                    </div>
                    <div className="flex items-center justify-between pt-1">
                      <Link
                        to="/admin/registrations"
                        className="font-semibold text-sky-400 hover:underline"
                      >
                        🧾 Cek Berkas
                      </Link>
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleQuickAction(p, 'accepted')}
                          className="rounded-lg bg-emerald-600 px-2.5 py-1 font-semibold text-white transition hover:bg-emerald-500"
                        >
                          ✓ Terima
                        </button>
                        <button
                          type="button"
                          onClick={() => handleQuickAction(p, 'rejected')}
                          className="rounded-lg bg-rose-600 px-2.5 py-1 font-semibold text-white transition hover:bg-rose-500"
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

          <div className="mt-5 border-t border-sky-400/15 pt-3.5 text-right">
            <Link
              to="/admin/registrations"
              className="text-xs font-semibold text-sky-400 hover:text-sky-300 hover:underline"
            >
              Kelola Semua Peserta & Berkas →
            </Link>
          </div>
        </div>
      </div>

      {/* Bottom Row: Recent Participant Ratings & Reviews (Fixed 3 Columns) */}
      <div className="rounded-2xl border border-sky-400/20 bg-[#0b1224]/85 p-6 shadow-xl shadow-black/40 backdrop-blur-md">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-sky-400/15 pb-3.5">
          <h3 className="text-sm font-bold text-white">
            {t('admin.dashboard.reviewsTitle')}
          </h3>
          <Link
            to="/admin/reports"
            className="text-xs font-semibold text-sky-400 hover:text-sky-300 hover:underline"
          >
            Semua Evaluasi →
          </Link>
        </div>

        <div className="grid grid-cols-3 gap-4">
          {recentReviews.length === 0 ? (
             <p className="text-xs text-slate-400">{t('ui.noData')}</p>
          ) : (
            recentReviews.map((r) => (
              <div
                key={r.id}
                className="space-y-1.5 rounded-xl border border-sky-400/15 bg-[#060b18]/85 p-4 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-white">
                    {r.profiles?.full_name || 'Peserta'}
                  </span>
                  <span className="font-mono text-amber-400">
                    {'★'.repeat(r.rating)}
                    {'☆'.repeat(5 - r.rating)}
                  </span>
                </div>
                <div className="truncate text-[11px] font-medium text-sky-400">
                  {r.events?.title}
                </div>
                <p className="leading-relaxed text-slate-300">"{r.comment}"</p>
              </div>
            ))
          )}
        </div>
      </div>
    </section>
  )
}
