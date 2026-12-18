import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../../../lib/supabase/client'
import { OrbitingStarfield } from '../../auth/components/OrbitingStarfield'

interface PublicEventItem {
  id: string
  title: string
  theme: string | null
  description: string | null
  starts_at: string
  ends_at: string
  location: string
  delivery_mode: 'offline' | 'online' | 'hybrid'
  registration_fee: number
  capacity: number
  image_url: string | null
  categories?: { name: string } | null
  event_registration_categories?: Array<{
    price: number
    is_active: boolean
  }> | null
}

function getPriceLabel(event: PublicEventItem) {
  const prices = (event.event_registration_categories || [])
    .filter((category) => category.is_active)
    .map((category) => Number(category.price) || 0)
  if (prices.length === 0) {
    return Number(event.registration_fee) === 0
      ? 'Gratis'
      : `Rp ${Number(event.registration_fee).toLocaleString('id-ID')}`
  }
  const min = Math.min(...prices)
  const max = Math.max(...prices)
  if (max === 0) return 'Gratis'
  if (min === max) return `Rp ${min.toLocaleString('id-ID')}`
  return `Mulai Rp ${min.toLocaleString('id-ID')}`
}

export function EventsPage() {
  const [events, setEvents] = useState<PublicEventItem[]>([])
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function fetchEvents() {
      if (!supabase) {
        setLoading(false)
        return
      }
      const { data } = await supabase
        .from('events')
        .select('*, categories(name), event_registration_categories(price, is_active)')
        .order('starts_at', { ascending: true })

      setEvents((data as unknown as PublicEventItem[]) || [])
      setLoading(false)
    }
    fetchEvents()
  }, [])

  const filtered = events.filter((ev) => {
    const q = search.toLowerCase().trim()
    return (
      !q ||
      ev.title.toLowerCase().includes(q) ||
      (ev.theme || '').toLowerCase().includes(q) ||
      ev.location.toLowerCase().includes(q)
    )
  })

  return (
    <div className="relative min-h-[calc(100vh-65px)]">
      <OrbitingStarfield />

      <div className="relative z-10 mx-auto max-w-6xl space-y-8 px-4 py-10 sm:px-6">
        {/* Header & Search */}
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-sky-400/15 pb-6">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
              Katalog Kegiatan Akademik FST
            </h1>
            <p className="mt-1.5 text-xs text-slate-400 sm:text-sm">
              Seminar Nasional, Seminar Internasional, Workshop, Webinar, dan Konferensi Ilmiah.
            </p>
          </div>
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari judul atau lokasi kegiatan..."
            className="w-full rounded-xl border border-sky-400/25 bg-slate-900/90 px-4 py-2.5 text-xs text-white placeholder-slate-400 backdrop-blur-md transition focus:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-400/20 sm:w-72 sm:text-sm"
          />
        </div>

        {/* Content */}
        {loading ? (
          <div className="rounded-2xl border border-sky-400/15 bg-slate-900/60 py-14 text-center text-xs text-slate-300 backdrop-blur-md">
            Memuat daftar kegiatan...
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-sky-400/25 bg-slate-900/50 p-12 text-center text-xs text-slate-400 backdrop-blur-md">
            Belum ada kegiatan akademik yang tersedia.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            {filtered.map((ev) => (
              <div
                key={ev.id}
                className="group flex flex-col justify-between overflow-hidden rounded-2xl border border-sky-400/20 bg-slate-900/75 p-4 shadow-xl shadow-blue-950/40 backdrop-blur-xl transition duration-200 hover:-translate-y-0.5 hover:border-sky-400/45"
              >
                <div className="space-y-3">
                  {ev.image_url ? (
                    <img
                      src={ev.image_url}
                      alt={ev.title}
                      className="h-40 w-full rounded-xl border border-sky-400/15 object-cover"
                    />
                  ) : (
                    <div className="flex h-40 w-full items-center justify-center rounded-xl border border-sky-400/15 bg-gradient-to-br from-[#0e1f4d] via-[#132a63] to-[#0a1330]">
                      <span className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-sky-300/60">
                        {ev.categories?.name || 'Kegiatan FST'}
                      </span>
                    </div>
                  )}

                  <span className="inline-block rounded-full border border-sky-400/30 bg-sky-500/15 px-3 py-1 text-[11px] font-semibold text-sky-300">
                    {ev.categories?.name || 'Kegiatan FST'}
                  </span>

                  <h2 className="line-clamp-2 text-base font-bold text-white">
                    {ev.title}
                  </h2>

                  <p className="line-clamp-2 text-xs leading-relaxed text-slate-300/85">
                    {ev.description || ev.theme || '-'}
                  </p>

                  <div className="space-y-1 pt-1 font-mono text-[11px] text-slate-400">
                    <div>📅 {new Date(ev.starts_at).toLocaleDateString('id-ID')}</div>
                    <div>
                      {ev.delivery_mode === 'offline'
                        ? `📍 ${ev.location}`
                        : ev.delivery_mode === 'hybrid'
                          ? '📍 Hybrid'
                          : '🌐 Online'}
                    </div>
                  </div>
                </div>

                <div className="mt-5 flex items-center justify-between border-t border-sky-400/15 pt-3.5">
                  <span className="font-mono text-xs font-bold text-sky-300">
                    {getPriceLabel(ev)}
                  </span>
                  <Link
                    to="/login"
                    className="rounded-lg bg-gradient-to-r from-blue-600 to-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-md shadow-blue-600/25 ring-1 ring-sky-300/25 transition hover:from-blue-500 hover:to-indigo-500"
                  >
                    Masuk untuk Daftar
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}