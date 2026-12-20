import { useState } from 'react'
import type { ParticipantEventRow } from '../types'

interface EventCatalogCardProps {
  event: ParticipantEventRow & {
    status?: string | null
    banner_url?: string | null
    image_url?: string | null
  }
  categoryCount: number
  priceLabel: string
  remainingQuota: number | null
  isFull: boolean
  isRegistered: boolean
  cooldownLabel?: string | null
  onOpenDetail: () => void
  onOpenRegister: () => void
}

const MONTHS_ID = [
  'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun',
  'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des',
]

function formatEventSchedule(startsAt: string, endsAt?: string | null) {
  const start = new Date(startsAt)
  const end = endsAt ? new Date(endsAt) : start

  const sDay = start.getDate()
  const sMonth = MONTHS_ID[start.getMonth()]
  const sYear = start.getFullYear()

  const eDay = end.getDate()
  const eMonth = MONTHS_ID[end.getMonth()]
  const eYear = end.getFullYear()

  const startZero = new Date(sYear, start.getMonth(), sDay)
  const endZero = new Date(eYear, end.getMonth(), eDay)
  const diffDays = Math.max(
    1,
    Math.round((endZero.getTime() - startZero.getTime()) / (1000 * 60 * 60 * 24)) + 1
  )

  const fmtTime = (d: Date) =>
    d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }).replace('.', ':')

  const timeRange = `${fmtTime(start)} - ${fmtTime(end)} WIB`

  if (diffDays === 1) {
    return {
      dateText: `${sDay} ${sMonth} ${sYear}`,
      timeText: timeRange,
    }
  }
  if (sMonth === eMonth && sYear === eYear) {
    return {
      dateText: `${sDay} – ${eDay} ${sMonth} ${sYear} (${diffDays} Hari)`,
      timeText: timeRange,
    }
  }
  if (sYear === eYear) {
    return {
      dateText: `${sDay} ${sMonth} – ${eDay} ${eMonth} ${sYear} (${diffDays} Hari)`,
      timeText: timeRange,
    }
  }
  return {
    dateText: `${sDay} ${sMonth} ${sYear} – ${eDay} ${eMonth} ${eYear} (${diffDays} Hari)`,
    timeText: timeRange,
  }
}

function getStatusStyle(startsAt: string, endsAt?: string | null, rawStatus?: string | null) {
  const st = (rawStatus || '').toLowerCase()
  if (st === 'cancelled' || st === 'dibatalkan') {
    return { label: 'Dibatalkan', bg: '#FF6B6B' }
  }
  const now = new Date()
  const start = new Date(startsAt)
  const end = endsAt ? new Date(endsAt) : new Date(start.getTime() + 3 * 60 * 60 * 1000)

  if (now < start) return { label: 'Mendatang', bg: '#A8DADC' }
  if (now >= start && now <= end) return { label: 'Berlangsung', bg: '#A3E635' }
  return { label: 'Selesai', bg: '#CBD5E1' }
}

const FALLBACK_DOMINANT_COLOR = '29, 59, 139'

function getDominantColor(image: HTMLImageElement) {
  const canvas = document.createElement('canvas')
  const context = canvas.getContext('2d', { willReadFrequently: true })
  if (!context) return FALLBACK_DOMINANT_COLOR

  canvas.width = 24
  canvas.height = 24
  context.drawImage(image, 0, 0, canvas.width, canvas.height)

  const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data
  const colorCounts = new Map<string, number>()

  for (let index = 0; index < pixels.length; index += 4) {
    if (pixels[index + 3] < 160) continue
    const red = Math.round(pixels[index] / 32) * 32
    const green = Math.round(pixels[index + 1] / 32) * 32
    const blue = Math.round(pixels[index + 2] / 32) * 32
    const key = `${red}, ${green}, ${blue}`
    colorCounts.set(key, (colorCounts.get(key) || 0) + 1)
  }

  return [...colorCounts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] || FALLBACK_DOMINANT_COLOR
}

export function EventCatalogCard({
  event,
  categoryCount,
  priceLabel,
  remainingQuota,
  isFull,
  isRegistered,
  cooldownLabel,
  onOpenDetail,
  onOpenRegister,
}: EventCatalogCardProps) {
  const status = getStatusStyle(event.starts_at, event.ends_at, event.status)
  const { dateText, timeText } = formatEventSchedule(event.starts_at, event.ends_at)
  const previewImg = event.banner_url || event.image_url || null
  const [dominantColor, setDominantColor] = useState(FALLBACK_DOMINANT_COLOR)
  const categoryName = event.categories?.name || 'Workshop'
  const quotaLabel =
    isFull
      ? 'Kuota Penuh'
      : remainingQuota === null
        ? 'Pendaftaran Dibuka'
        : `Tersisa ${remainingQuota} Kuota`
  const isClosed = isFull || status.label === 'Selesai' || status.label === 'Dibatalkan'

  return (
    <article
      onClick={onOpenDetail}
      className="group flex cursor-pointer flex-col overflow-hidden rounded-2xl border border-sky-400/15 bg-slate-900/75 shadow-lg shadow-black/20 backdrop-blur transition duration-200 hover:-translate-y-1 hover:border-sky-400/40"
    >
      <div className="relative h-44 w-full overflow-hidden bg-gradient-to-br from-[#1d3b8b] via-[#1e3a8a] to-[#0f172a]">
        {previewImg ? (
          <img
            src={previewImg}
            alt={event.title}
            crossOrigin="anonymous"
            onError={() => setDominantColor(FALLBACK_DOMINANT_COLOR)}
            onLoad={(imageEvent) => {
              try {
                setDominantColor(getDominantColor(imageEvent.currentTarget))
              } catch {
                setDominantColor(FALLBACK_DOMINANT_COLOR)
              }
            }}
            className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center px-6 pt-6 text-center">
            <div className="flex items-center gap-2 font-mono text-2xl font-extrabold tracking-tight text-slate-100/95">
              <span className="text-sky-400">{'{'}</span>
              <span className="line-clamp-1">{event.theme || event.title}</span>
              <span className="text-sky-400">{'}'}</span>
            </div>
            <span className="mt-2 rounded-full bg-blue-600/90 px-4 py-0.5 text-[11px] font-semibold text-white shadow">
              {event.location}
            </span>
          </div>
        )}

        <div
          className="pointer-events-none absolute inset-x-0 top-0 h-1/2"
          style={{
            background: `linear-gradient(to bottom, rgba(${dominantColor}, 0.6) 0%, rgba(${dominantColor}, 0) 100%)`,
          }}
        />

        <div className="absolute inset-x-4 top-3 flex justify-center">
          <span
            className="w-44 rounded-full py-1 text-center text-xs font-bold tracking-wide shadow-sm"
            style={{ backgroundColor: status.bg, color: '#0f172a' }}
          >
            {status.label}
          </span>
        </div>
      </div>

      <div className="relative z-10 -mt-3 flex flex-1 flex-col justify-between rounded-t-[20px] bg-[#070d1f] px-5 pb-5 pt-4 text-center">
        <div>
          <h3
            title={event.title}
            className="line-clamp-2 min-h-[2.75rem] text-base font-extrabold leading-snug tracking-tight text-white"
          >
            {event.title}
          </h3>

          <div className="mt-2.5 space-y-0.5 text-xs font-medium leading-snug text-slate-300">
            <div>{dateText}</div>
            <div className="font-mono text-[11px] text-slate-400">{timeText}</div>
            <div className="line-clamp-1 text-sky-300">
              {event.delivery_mode === 'offline'
                ? event.location
                : event.delivery_mode === 'hybrid'
                  ? `Hybrid · ${event.location}`
                  : 'Online'}
            </div>
          </div>
        </div>

        <div className="mt-3.5 space-y-2.5">
          <div
            className={`text-xs font-bold ${
              isFull ? 'text-rose-300' : 'text-emerald-300'
            }`}
          >
            {quotaLabel}
          </div>

          <div className="w-full rounded-full border border-sky-400/20 bg-sky-500/15 py-1.5 text-xs font-semibold text-sky-200">
            {categoryName}
          </div>

          <div className="text-[11px] font-bold text-slate-200">
            {priceLabel}
            {categoryCount > 1 && (
              <span className="ml-1 font-normal text-slate-400">
                ({categoryCount} kategori)
              </span>
            )}
          </div>

          <div
            onClick={(e) => e.stopPropagation()}
            className="flex items-center gap-2 pt-1"
          >
            <button
              type="button"
              onClick={onOpenDetail}
              className="flex-1 rounded-full border border-slate-700 bg-slate-800/80 py-1.5 text-[11px] font-semibold text-slate-200 transition hover:bg-slate-700 hover:text-white"
            >
              Detail & Rundown
            </button>
            {isRegistered ? (
              <span className="flex-1 rounded-full border border-emerald-400/30 bg-emerald-500/15 py-1.5 text-[11px] font-bold text-emerald-300">
                ✓ Terdaftar
              </span>
            ) : cooldownLabel ? (
              <span className="flex-1 rounded-full border border-slate-700 bg-slate-800 py-1.5 text-[11px] font-semibold text-slate-400">
                {cooldownLabel}
              </span>
            ) : (
              <button
                type="button"
                disabled={isClosed}
                onClick={onOpenRegister}
                className="flex-1 rounded-full bg-blue-600 py-1.5 text-[11px] font-semibold text-white transition hover:bg-blue-500 disabled:cursor-not-allowed disabled:bg-slate-800 disabled:text-slate-500"
              >
                {isFull ? 'Penuh' : 'Daftar Sekarang'}
              </button>
            )}
          </div>
        </div>
      </div>
    </article>
  )
}