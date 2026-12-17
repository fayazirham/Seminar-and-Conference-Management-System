import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../../../lib/supabase/client'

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
    return Number(event.registration_fee) === 0 ? 'Gratis' : `Rp ${Number(event.registration_fee).toLocaleString('id-ID')}`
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
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Katalog Kegiatan Akademik FST</h1>
          <p className="mt-1 text-xs text-slate-600">
            Seminar Nasional, Seminar Internasional, Workshop, Webinar, dan Konferensi Ilmiah.
          </p>
        </div>
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Cari judul atau lokasi kegiatan..."
          className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-xs sm:w-72"
        />
      </div>

      {loading ? (
        <div className="py-12 text-center text-xs text-slate-500">Memuat daftar kegiatan...</div>
      ) : filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 p-10 text-center text-xs text-slate-500">
          Belum ada kegiatan akademik yang tersedia.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((ev) => (
            <div
              key={ev.id}
              className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <div className="space-y-2">
                {ev.image_url && (
                  <img
                    src={ev.image_url}
                    alt={ev.title}
                    className="mb-3 h-40 w-full rounded-lg object-cover"
                  />
                )}
                <span className="inline-block rounded-full bg-blue-50 px-3 py-1 text-[11px] font-semibold text-blue-700">
                  {ev.categories?.name || 'Kegiatan FST'}
                </span>
                <h2 className="line-clamp-2 text-base font-bold text-slate-900">{ev.title}</h2>
                <p className="line-clamp-2 text-xs text-slate-600">
                  {ev.description || ev.theme || '-'}
                </p>
                <div className="pt-2 font-mono text-[11px] text-slate-500">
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

              <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
                <span className="font-mono text-xs font-bold text-slate-800">
                  {getPriceLabel(ev)}
                </span>
                <Link
                  to="/login"
                  className="rounded-lg bg-blue-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-800"
                >
                  Masuk untuk Daftar
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
