import { useEffect, useState } from 'react'
import { Star } from 'lucide-react'
import { supabase } from '../../../../lib/supabase/client'
import type { ReviewRow } from '../../types'
import { useLanguage } from '../../../../shared/i18n/language-context'

interface EventReportRow {
  id: string
  title: string
  categoryName: string
  total: number
  pending: number
  accepted: number
  attended: number
  rejected: number
  avgRating: number
  reviewCount: number
}

interface RawEventReport {
  id: string
  title: string
  categories?: { name: string } | { name: string }[] | null
}

interface RawRegReport {
  event_id: string
  status: string
}

export function AdminReportsPage() {
  const { t } = useLanguage()
  const [reportRows, setReportRows] = useState<EventReportRow[]>([])
  const [reviews, setReviews] = useState<ReviewRow[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function loadReports() {
      if (!supabase) return
      setLoading(true)

      const [evRes, regRes, revRes] = await Promise.all([
        supabase.from('events').select('id, title, categories(name)').order('starts_at', { ascending: false }),
        supabase.from('registration').select('event_id, status'),
        supabase
          .from('event_reviews')
          .select('*, profiles:participant_id(full_name, institution), events:event_id(title)')
          .order('created_at', { ascending: false }),
      ])

      const events = (evRes.data as unknown as RawEventReport[]) || []
      const regs = (regRes.data as unknown as RawRegReport[]) || []
      const revs = (revRes.data as unknown as ReviewRow[]) || []

      const computed: EventReportRow[] = events.map((ev) => {
        const evRegs = regs.filter((r) => r.event_id === ev.id)
        const evRevs = revs.filter((rv) => rv.event_id === ev.id)
        const avg =
          evRevs.length > 0
            ? Number((evRevs.reduce((sum, item) => sum + item.rating, 0) / evRevs.length).toFixed(1))
            : 0
        const catObj = Array.isArray(ev.categories) ? ev.categories[0] : ev.categories

        return {
          id: ev.id,
          title: ev.title,
          categoryName: catObj?.name || '-',
          total: evRegs.length,
          pending: evRegs.filter((r) => r.status === 'pending').length,
          accepted: evRegs.filter((r) => r.status === 'accepted').length,
          attended: evRegs.filter((r) => r.status === 'attended').length,
          rejected: evRegs.filter((r) => r.status === 'rejected').length,
          avgRating: avg,
          reviewCount: evRevs.length,
        }
      })

      setReportRows(computed)
      setReviews(revs)
      setLoading(false)
    }

    loadReports()
  }, [])

  return (
    <section className="workspace-page">
      <p className="eyebrow">{t('admin.reports.eyebrow')}</p>
      <h1 className="workspace-title">{t('admin.reports.title')}</h1>
      <p className="muted-copy">
          {t('admin.reports.description')}
      </p>

      {/* Tabel Laporan Jumlah Peserta Berdasarkan Kegiatan */}
      <div className="mt-8 overflow-x-auto rounded-2xl border border-slate-800 bg-slate-900/75 backdrop-blur">
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-slate-800 bg-slate-950/60 text-[10px] font-bold uppercase tracking-wider text-slate-400">
              <th className="p-3.5">Nama Kegiatan</th>
              <th className="p-3.5">Kategori</th>
              <th className="p-3.5 text-center">Total Daftar</th>
              <th className="p-3.5 text-center">Menunggu</th>
              <th className="p-3.5 text-center">Diterima</th>
              <th className="p-3.5 text-center">Hadir</th>
              <th className="p-3.5 text-center">Ditolak</th>
              <th className="p-3.5 text-right">Rating Rata-rata</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/80">
            {loading ? (
              <tr>
                <td colSpan={8} className="p-8 text-center text-slate-400">
                  Menghitung rekapitulasi laporan...
                </td>
              </tr>
            ) : reportRows.length === 0 ? (
              <tr>
                <td colSpan={8} className="p-8 text-center text-slate-400">
                  Belum ada data kegiatan untuk dilaporkan.
                </td>
              </tr>
            ) : (
              reportRows.map((row) => (
                <tr key={row.id} className="transition hover:bg-slate-800/40">
                  <td className="p-3.5 font-semibold text-white">{row.title}</td>
                  <td className="p-3.5 text-slate-300">{row.categoryName}</td>
                  <td className="p-3.5 text-center font-bold text-white">{row.total}</td>
                  <td className="p-3.5 text-center text-amber-300">{row.pending}</td>
                  <td className="p-3.5 text-center text-emerald-300">{row.accepted}</td>
                  <td className="p-3.5 text-center font-semibold text-sky-300">{row.attended}</td>
                  <td className="p-3.5 text-center text-rose-300">{row.rejected}</td>
                  <td className="p-3.5 text-right">
                    {row.reviewCount > 0 ? (
                      <span className="inline-flex items-center gap-1 font-semibold text-white">
                        <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                        {row.avgRating} ({row.reviewCount})
                      </span>
                    ) : (
                      <span className="text-slate-500">Belum ada ulasan</span>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Daftar Komentar & Rating Peserta */}
      <div className="mt-10">
        <p className="eyebrow">UMPAN BALIK PESERTA</p>
        <h2 className="text-xl font-bold tracking-tight text-white">Rating & komentar terbaru</h2>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-3.5 md:grid-cols-2">
        {reviews.length === 0 ? (
          <p className="text-xs text-slate-400">Belum ada komentar atau penilaian dari peserta.</p>
        ) : (
          reviews.map((rev) => (
            <article
              key={rev.id}
              className="rounded-2xl border border-slate-800 bg-slate-900/75 p-4 text-xs backdrop-blur"
            >
              <div className="flex items-center justify-between">
                <strong className="text-white">{rev.profiles?.full_name || 'Peserta'}</strong>
                <span className="inline-flex items-center gap-1 font-semibold text-amber-400">
                  {'★'.repeat(rev.rating)}
                  {'☆'.repeat(5 - rev.rating)}
                </span>
              </div>
              <p className="mt-0.5 text-[11px] font-medium text-sky-400">{rev.events?.title}</p>
              <p className="mt-2 leading-relaxed text-slate-300">&quot;{rev.comment}&quot;</p>
            </article>
          ))
        )}
      </div>
    </section>
  )
}
