import { useEffect, useState, type FormEvent } from 'react'
import { Calendar, MapPin } from 'lucide-react'
import { supabase } from '../../../../lib/supabase/client'
import { useLanguage } from '../../../../shared/i18n/language-context'
import type { EventRow, ScheduleRow, SpeakerRow } from '../../types'

const inputCls =
  'w-full rounded-lg border border-slate-700 bg-slate-950/80 px-3 py-2 text-xs text-slate-100 placeholder-slate-500 outline-none focus:border-sky-500'

export function AdminRundownPage() {
  const { t } = useLanguage()
  const [events, setEvents] = useState<EventRow[]>([])
  const [speakers, setSpeakers] = useState<SpeakerRow[]>([])
  const [selectedEventId, setSelectedEventId] = useState('')
  const [schedules, setSchedules] = useState<ScheduleRow[]>([])
  const [editingId, setEditingId] = useState<string | null>(null)
  const [formError, setFormError] = useState<string | null>(null)

  const [form, setForm] = useState({
    starts_at: '',
    ends_at: '',
    title: '',
    speaker_id: '',
    location: '',
  })

  useEffect(() => {
    async function init() {
      if (!supabase) return
      const [evRes, spRes] = await Promise.all([
        supabase.from('events').select('*, categories(id, name, slug)').order('starts_at', { ascending: false }),
        supabase.from('speaker').select('*').order('full_name'),
      ])
      const evList = (evRes.data as unknown as EventRow[]) || []
      setEvents(evList)
      setSpeakers((spRes.data as SpeakerRow[]) || [])
      if (evList.length > 0) setSelectedEventId(evList[0].id)
    }
    init()
  }, [])

  useEffect(() => {
    async function loadSchedules() {
      if (!supabase || !selectedEventId) return
      const { data } = await supabase
        .from('schedule')
        .select('*, speaker:speaker_id(id, full_name)')
        .eq('event_id', selectedEventId)
        .order('starts_at', { ascending: true })
      setSchedules((data as unknown as ScheduleRow[]) || [])
    }
    loadSchedules()
  }, [selectedEventId])

  const activeEvent = events.find((e) => e.id === selectedEventId)

  async function handleSaveRundown(e: FormEvent) {
    e.preventDefault()
    if (!supabase || !selectedEventId) return

    if (!activeEvent || !form.starts_at || !form.ends_at) {
      setFormError(t('admin.rundown.invalidTime'))
      return
    }

    const eventStart = new Date(activeEvent.starts_at).getTime()
    const eventEnd = new Date(activeEvent.ends_at).getTime()
    const sessionStart = new Date(form.starts_at).getTime()
    const sessionEnd = new Date(form.ends_at).getTime()
    if (
      Number.isNaN(sessionStart) ||
      Number.isNaN(sessionEnd) ||
      sessionEnd <= sessionStart
    ) {
      setFormError(t('admin.rundown.invalidTime'))
      return
    }
    if (sessionStart < eventStart || sessionEnd > eventEnd) {
      setFormError(
        t('admin.rundown.outOfRange', {
          start: new Date(activeEvent.starts_at).toLocaleString(),
          end: new Date(activeEvent.ends_at).toLocaleString(),
        })
      )
      return
    }

    setFormError(null)

    const payload = {
      event_id: selectedEventId,
      title: form.title.trim(),
      speaker_id: form.speaker_id || null,
      starts_at: new Date(form.starts_at).toISOString(),
      ends_at: new Date(form.ends_at).toISOString(),
      location: form.location.trim() || null,
      sort_order: schedules.length + 1,
    }

    if (editingId) {
      await supabase.from('schedule').update(payload).eq('id', editingId)
    } else {
      await supabase.from('schedule').insert(payload)
    }

    setEditingId(null)
    setForm({ starts_at: '', ends_at: '', title: '', speaker_id: '', location: '' })

    const { data } = await supabase
      .from('schedule')
      .select('*, speaker:speaker_id(id, full_name)')
      .eq('event_id', selectedEventId)
      .order('starts_at', { ascending: true })
    setSchedules((data as unknown as ScheduleRow[]) || [])
  }

  function handleEdit(sc: ScheduleRow) {
    setEditingId(sc.id)
    setForm({
      starts_at: sc.starts_at.slice(0, 16),
      ends_at: sc.ends_at.slice(0, 16),
      title: sc.title,
      speaker_id: sc.speaker_id || '',
      location: sc.location || '',
    })
  }

  async function handleDelete(id: string) {
    if (!supabase) return
    await supabase.from('schedule').delete().eq('id', id)
    setSchedules((prev) => prev.filter((item) => item.id !== id))
  }

  return (
    <section className="workspace-page space-y-6">
      <div>
        <p className="eyebrow">ADMIN / JADWAL & RUNDOWN</p>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="workspace-title">Jadwal & susunan acara</h1>
              <span className="spec-badge spec-utama">[Utama-H: Waktu, Sesi, Narasumber, Moderator]</span>
            </div>
            <p className="muted-copy">
              Pilih kegiatan untuk menyusun, mengubah, atau menghapus sesi acara.
            </p>
          </div>

          <div className="w-full sm:w-80">
            <label className="mb-1.5 block text-[11px] font-semibold text-slate-300">
              Pilih Kegiatan Akademik:
            </label>
            <select
              value={selectedEventId}
              onChange={(e) => setSelectedEventId(e.target.value)}
              className={inputCls}
            >
              {events.map((ev) => (
                <option key={ev.id} value={ev.id}>
                  {ev.title} ({ev.categories?.name || 'Acara'})
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      <div className="space-y-5 rounded-2xl border border-slate-800 bg-slate-900/75 p-5 backdrop-blur">
        {activeEvent && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-blue-500/30 bg-blue-950/35 p-4 text-xs">
            <div className="flex items-center gap-2.5">
              <span className="rounded-md bg-blue-600 px-2 py-0.5 font-mono text-[10px] font-bold text-white">
                {activeEvent.categories?.name || 'Akademik'}
              </span>
              <span className="font-bold text-white">{activeEvent.title}</span>
            </div>
            <div className="flex flex-wrap items-center gap-3 font-mono text-[11px] text-slate-300">
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="h-3.5 w-3.5 text-sky-400" />
                {new Date(activeEvent.starts_at).toLocaleDateString('id-ID')}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5 text-sky-400" />
                {activeEvent.location || 'Online'}
              </span>
            </div>
          </div>
        )}

        {/* Inline Add / Edit Rundown Form */}
          <form
            onSubmit={handleSaveRundown}
            className="space-y-3 rounded-xl border border-slate-800 bg-slate-950/50 p-4"
          >
          {formError && (
            <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs font-medium text-amber-300">
              {formError}
            </div>
          )}
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-white">
              {editingId ? 'Edit Sesi Rundown' : '+ Tambah Sesi Rundown Baru'}
            </span>
            {editingId && (
              <button
                type="button"
                onClick={() => {
                  setEditingId(null)
                  setForm({ starts_at: '', ends_at: '', title: '', speaker_id: '', location: '' })
                }}
                className="text-xs font-semibold text-rose-400 hover:underline"
              >
                Batal Edit
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2 lg:grid-cols-12">
            <div className="lg:col-span-2">
              <label className="mb-1 block text-[11px] font-semibold text-slate-300">Waktu Mulai</label>
              <input
                type="datetime-local"
                required
                value={form.starts_at}
                onChange={(e) => setForm({ ...form, starts_at: e.target.value })}
                className={inputCls}
              />
            </div>
            <div className="lg:col-span-2">
              <label className="mb-1 block text-[11px] font-semibold text-slate-300">Waktu Selesai</label>
              <input
                type="datetime-local"
                required
                value={form.ends_at}
                onChange={(e) => setForm({ ...form, ends_at: e.target.value })}
                className={inputCls}
              />
            </div>
            <div className="lg:col-span-4">
              <label className="mb-1 block text-[11px] font-semibold text-slate-300">
                Judul Sesi / Materi
              </label>
              <input
                type="text"
                required
                placeholder="Keynote Speech: AI in Science"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                className={inputCls}
              />
            </div>
            <div className="lg:col-span-3">
              <label className="mb-1 block text-[11px] font-semibold text-slate-300">
                Narasumber / Pemateri
              </label>
              <select
                value={form.speaker_id}
                onChange={(e) => setForm({ ...form, speaker_id: e.target.value })}
                className={inputCls}
              >
                <option value="">Panitia / Moderator</option>
                {speakers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.full_name}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex items-end lg:col-span-1">
              <button
                type="submit"
                className="w-full rounded-lg bg-blue-600 px-3 py-2 font-semibold text-white transition hover:bg-blue-500"
              >
                  {editingId ? t('ui.save') : t('ui.save')}
              </button>
            </div>
          </div>
        </form>

        <div className="overflow-x-auto rounded-xl border border-slate-800">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 bg-slate-950/60 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                <th className="w-40 px-3.5 py-3">Waktu</th>
                <th className="px-3.5 py-3">Judul Sesi / Susunan Acara</th>
                <th className="px-3.5 py-3">Narasumber</th>
                <th className="px-3.5 py-3">Ruang / Keterangan</th>
                <th className="px-3.5 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {schedules.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-400">
                    Belum ada sesi rundown untuk kegiatan ini.
                  </td>
                </tr>
              ) : (
                schedules.map((item) => (
                  <tr key={item.id} className="transition hover:bg-slate-800/40">
                    <td className="whitespace-nowrap px-3.5 py-3 font-mono font-semibold text-sky-400">
                      {new Date(item.starts_at).toLocaleTimeString('id-ID', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}{' '}
                      -{' '}
                      {new Date(item.ends_at).toLocaleTimeString('id-ID', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </td>
                    <td className="px-3.5 py-3 font-medium text-white">{item.title}</td>
                    <td className="px-3.5 py-3 text-slate-300">
                      {item.speaker?.full_name || 'Panitia / Moderator'}
                    </td>
                    <td className="px-3.5 py-3 text-slate-400">{item.location || '-'}</td>
                    <td className="space-x-1.5 whitespace-nowrap px-3.5 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => handleEdit(item)}
                        className="rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-1 font-semibold text-slate-200 hover:bg-slate-700"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(item.id)}
                        className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-1 font-semibold text-rose-400 hover:bg-rose-500/20"
                      >
                        Hapus
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  )
}
