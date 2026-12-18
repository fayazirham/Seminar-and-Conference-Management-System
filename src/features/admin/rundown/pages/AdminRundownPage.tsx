import { useEffect, useState, type FormEvent } from 'react'
import { supabase } from '../../../../lib/supabase/client'
import { useLanguage } from '../../../../shared/i18n/language-context'
import type { EventRow, ScheduleRow, SpeakerRow } from '../../types'

export function AdminRundownPage() {
  const { t } = useLanguage()
  const [events, setEvents] = useState<EventRow[]>([])
  const [speakers, setSpeakers] = useState<SpeakerRow[]>([])
  const [selectedEventId, setSelectedEventId] = useState('')
  const [schedules, setSchedules] = useState<ScheduleRow[]>([])
  const [editingId, setEditingId] = useState<string | null>(null)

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
    <section className="space-y-6">
      <div className="space-y-5 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-bold text-slate-900">
          {t('admin.rundown.title')}
              </h2>
              <span className="spec-badge spec-utama">[Utama-H: Waktu, Sesi, Narasumber, Moderator]</span>
            </div>
            <p className="mt-0.5 text-xs text-slate-500">
          {t('admin.rundown.description')}
            </p>
          </div>

          <div className="w-full sm:w-96">
            <label className="mb-1 block text-[11px] font-semibold text-slate-600">
            {t('admin.rundown.chooseEvent')}:
            </label>
            <select
              value={selectedEventId}
              onChange={(e) => setSelectedEventId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-semibold focus:border-blue-600 focus:outline-none"
            >
              {events.map((ev) => (
                <option key={ev.id} value={ev.id}>
                  {ev.title} ({ev.categories?.name || 'Acara'})
                </option>
              ))}
            </select>
          </div>
        </div>

        {activeEvent && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-blue-200 bg-blue-50/70 p-4 text-xs">
            <div>
              <span className="rounded bg-blue-700 px-2 py-0.5 font-mono text-[10px] font-bold text-white">
                {activeEvent.categories?.name || 'Akademik'}
              </span>
              <span className="ml-2 font-bold text-slate-900">{activeEvent.title}</span>
            </div>
            <div className="font-mono text-[11px] text-slate-700">
              📅 {new Date(activeEvent.starts_at).toLocaleDateString('id-ID')} • 📍 {activeEvent.location}
            </div>
          </div>
        )}

        {/* Inline Add / Edit Rundown Form */}
        <form
          onSubmit={handleSaveRundown}
          className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-800">
                  {editingId ? 'Edit Sesi Rundown' : `+ ${t('ui.add')} ${t('admin.rundown.title')}`}
            </span>
            {editingId && (
              <button
                type="button"
                onClick={() => {
                  setEditingId(null)
                  setForm({ starts_at: '', ends_at: '', title: '', speaker_id: '', location: '' })
                }}
                className="text-xs font-semibold text-rose-600 hover:underline"
              >
                Batal Edit
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2 lg:grid-cols-12">
            <div className="lg:col-span-2">
              <label className="mb-1 block text-[11px] font-semibold text-slate-600">Waktu Mulai</label>
              <input
                type="datetime-local"
                required
                value={form.starts_at}
                onChange={(e) => setForm({ ...form, starts_at: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2"
              />
            </div>
            <div className="lg:col-span-2">
              <label className="mb-1 block text-[11px] font-semibold text-slate-600">Waktu Selesai</label>
              <input
                type="datetime-local"
                required
                value={form.ends_at}
                onChange={(e) => setForm({ ...form, ends_at: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2"
              />
            </div>
            <div className="lg:col-span-4">
              <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                Judul Sesi / Materi
              </label>
              <input
                type="text"
                required
                placeholder="Keynote Speech: AI in Science"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
              />
            </div>
            <div className="lg:col-span-3">
              <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                Narasumber / Pemateri
              </label>
              <select
                value={form.speaker_id}
                onChange={(e) => setForm({ ...form, speaker_id: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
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
                className="w-full rounded-lg bg-blue-700 px-3 py-2 font-semibold text-white transition hover:bg-blue-800"
              >
                  {editingId ? t('ui.save') : t('ui.save')}
              </button>
            </div>
          </div>
        </form>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-y border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase text-slate-600">
                <th className="w-40 px-3 py-3">Waktu</th>
                <th className="px-3 py-3">Judul Sesi / Susunan Acara</th>
                <th className="px-3 py-3">Narasumber</th>
                <th className="px-3 py-3">Ruang / Keterangan</th>
                <th className="px-3 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {schedules.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-6 text-center text-slate-500">
                  {t('admin.rundown.empty')}
                  </td>
                </tr>
              ) : (
                schedules.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50">
                    <td className="whitespace-nowrap px-3 py-3 font-mono font-semibold text-slate-800">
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
                    <td className="px-3 py-3 font-medium text-slate-900">{item.title}</td>
                    <td className="px-3 py-3 text-slate-700">
                      {item.speaker?.full_name || 'Panitia / Moderator'}
                    </td>
                    <td className="px-3 py-3 text-slate-600">{item.location || '-'}</td>
                    <td className="space-x-1 whitespace-nowrap px-3 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => handleEdit(item)}
                        className="rounded-md border border-slate-300 bg-white px-2.5 py-1 font-semibold hover:bg-slate-50"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(item.id)}
                        className="rounded-md bg-rose-50 px-2.5 py-1 font-semibold text-rose-700 hover:bg-rose-100"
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
