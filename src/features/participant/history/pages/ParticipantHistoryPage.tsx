import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { supabase } from '../../../../lib/supabase/client'
import { useAuth } from '../../../auth/context/auth-context'
import { AdminModal } from '../../../../shared/components/AdminModal'
import { useLanguage } from '../../../../shared/i18n/language-context'

interface HistoryItem {
  id: string
  event_id: string
  status: 'accepted' | 'attended'
  events?: {
    id: string
    title: string
    starts_at: string
    categories?: { name: string } | null
  } | null
}

interface ReviewMapItem {
  id: string
  rating: number
  comment: string
}

export function ParticipantHistoryPage() {
  const { profile } = useAuth()
  const { t } = useLanguage()
  const [historyList, setHistoryList] = useState<HistoryItem[]>([])
  const [reviewsMap, setReviewsMap] = useState<Record<string, ReviewMapItem>>({})

  const [reviewTarget, setReviewTarget] = useState<HistoryItem | null>(null)
  const [ratingVal, setRatingVal] = useState(5)
  const [commentVal, setCommentVal] = useState('')
  const [saving, setSaving] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)

  const loadHistoryAndReviews = useCallback(async () => {
    if (!supabase || !profile?.id) return

    const [regRes, revRes] = await Promise.all([
      supabase
        .from('registration')
        .select('id, event_id, status, events:event_id(id, title, starts_at, categories(name))')
        .eq('participant_id', profile.id)
        .in('status', ['accepted', 'attended'])
        .order('registered_at', { ascending: false }),
      supabase
        .from('event_reviews')
        .select('id, event_id, rating, comment')
        .eq('participant_id', profile.id),
    ])

    setHistoryList((regRes.data as unknown as HistoryItem[]) || [])
    const map: Record<string, ReviewMapItem> = {}
    for (const r of (revRes.data as Array<ReviewMapItem & { event_id: string }>) || []) {
      map[r.event_id] = { id: r.id, rating: r.rating, comment: r.comment }
    }
    setReviewsMap(map)
  }, [profile?.id])

  useEffect(() => {
    loadHistoryAndReviews()
  }, [loadHistoryAndReviews])

  function openReviewModal(item: HistoryItem) {
    const existing = reviewsMap[item.event_id]
    setRatingVal(existing?.rating || 5)
    setCommentVal(existing?.comment || '')
    setReviewTarget(item)
  }

  async function handleSaveReview(e: FormEvent) {
    e.preventDefault()
    if (!supabase || !profile?.id || !reviewTarget) return

    setSaving(true)
    setActionError(null)
    const { error } = await supabase.from('event_reviews').upsert(
      {
        event_id: reviewTarget.event_id,
        participant_id: profile.id,
        rating: ratingVal,
        comment: commentVal.trim(),
      },
      { onConflict: 'event_id,participant_id' }
    )
    setSaving(false)
    if (error) {
      setActionError(`Gagal menyimpan rating: ${error.message}`)
      return
    }
    setReviewTarget(null)
    loadHistoryAndReviews()
  }

  return (
    <section className="space-y-6">
      <div className="space-y-4 rounded-2xl border border-sky-400/15 bg-slate-900/75 p-5 shadow-lg shadow-black/20 backdrop-blur">
        {actionError && (
          <div className="rounded-xl border border-rose-500/30 bg-rose-500/15 px-3 py-2 text-xs text-rose-300">
            {actionError}
          </div>
        )}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-sky-400/15 pb-3">
          <div>
            <h2 className="text-base font-bold text-white">
              Riwayat Kegiatan yang Pernah Diikuti & Penilaian
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Arsip partisipasi akademik Anda beserta ulasan dan rating yang diberikan untuk
              peningkatan kualitas acara FST.
            </p>
          </div>
        </div>

        {historyList.length === 0 ? (
          <div className="rounded-xl border border-dashed border-sky-400/20 bg-slate-950/60 p-8 text-center text-xs text-slate-400">
            Belum ada riwayat keikutsertaan kegiatan yang terverifikasi.
          </div>
        ) : (
          <div className="space-y-4">
            {historyList.map((item) => {
              const rev = reviewsMap[item.event_id]
              return (
                <div
                  key={item.id}
                  className="space-y-3 rounded-xl border border-slate-800 bg-[#0b1224] p-4 text-xs sm:p-5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="mb-1 flex items-center gap-2">
                        <span className="rounded-full border border-sky-400/25 bg-sky-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-sky-300">
                          {item.events?.categories?.name || 'Kegiatan Akademik'}
                        </span>
                        <span className="font-mono text-[11px] text-slate-400">
                          {item.events?.starts_at
                            ? new Date(item.events.starts_at).toLocaleDateString('id-ID')
                            : '-'}
                        </span>
                      </div>
                      <h3 className="text-sm font-bold text-white">
                        {item.events?.title || '-'}
                      </h3>
                    </div>

                    {item.status === 'attended' ? (
                      <button
                        type="button"
                        onClick={() => openReviewModal(item)}
                        className="rounded-lg bg-blue-600 px-3.5 py-1.5 font-semibold text-white hover:bg-blue-500"
                      >
                        {rev ? 'Ubah Rating & Ulasan' : 'Beri Rating & Ulasan'}
                      </button>
                    ) : (
                      <span className="rounded-lg border border-slate-700 bg-slate-800 px-3.5 py-1.5 text-[11px] font-medium text-slate-400">
                        Rating tersedia setelah hadir
                      </span>
                    )}
                  </div>

                  {rev ? (
                    <div className="space-y-1 rounded-lg border border-amber-400/25 bg-slate-950/60 p-3">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-slate-200">Ulasan Anda:</span>
                        <span className="font-mono font-bold text-amber-300">
                          {'★'.repeat(rev.rating)}
                          {'☆'.repeat(5 - rev.rating)} ({rev.rating}/5)
                        </span>
                      </div>
                      <p className="text-slate-300">"{rev.comment}"</p>
                    </div>
                  ) : (
                    <div className="text-[11px] italic text-slate-500">
                      Anda belum memberikan penilaian untuk kegiatan ini.
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* Modal Rating & Komentar */}
      <AdminModal
        open={Boolean(reviewTarget)}
         title={t('participant.history.modalTitle')}
        subtitle={reviewTarget?.events?.title || ''}
        onClose={() => setReviewTarget(null)}
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleSaveReview} className="space-y-4 text-xs">
          <div>
            <label className="mb-1.5 block font-semibold text-slate-300">
              Skor Penilaian (1 – 5 Bintang)
            </label>
            <div className="flex gap-2">
              {[1, 2, 3, 4, 5].map((num) => (
                <button
                  key={num}
                  type="button"
                  onClick={() => setRatingVal(num)}
                  className={`rounded-lg border px-3 py-1.5 font-mono font-bold transition ${
                    ratingVal === num
                      ? 'border-amber-400/50 bg-amber-500/20 text-amber-300'
                      : 'border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  {num} ★
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-1 block font-semibold text-slate-300">
              Komentar & Masukan untuk Panitia
            </label>
            <textarea
              rows={3}
              required
              value={commentVal}
              onChange={(e) => setCommentVal(e.target.value)}
              placeholder="Tuliskan pengalaman Anda mengikuti materi, narasumber, dan pelayanan acara..."
              className="w-full rounded-lg border border-slate-700 bg-slate-950/80 px-3 py-2 text-slate-100 placeholder-slate-500 outline-none focus:border-sky-500"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setReviewTarget(null)}
              className="rounded-lg border border-slate-700 px-4 py-2 font-semibold text-slate-300 hover:bg-slate-800"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-blue-600 px-4 py-2 font-semibold text-white hover:bg-blue-500 disabled:opacity-50"
            >
              {saving ? t('ui.loading') : t('participant.history.submit')}
            </button>
          </div>
        </form>
      </AdminModal>
    </section>
  )
}