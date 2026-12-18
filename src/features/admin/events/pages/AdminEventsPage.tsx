import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { CalendarPlus, FolderPlus, ImagePlus, ListOrdered, Pencil, Search, Trash2 } from 'lucide-react'
import { supabase } from '../../../../lib/supabase/client'
import { useAuth } from '../../../auth/context/auth-context'
import type {
  CategoryRow,
  EventDeliveryMode,
  EventRow,
  ScheduleRow,
  SpeakerRow,
} from '../../types'
import { AdminModal } from '../../../../shared/components/AdminModal'
import { PaginationBar } from '../../../../shared/components/PaginationBar'
import { RegistrationCategoryManager } from '../../components/RegistrationCategoryManager'
import { useLanguage } from '../../../../shared/i18n/language-context'

export function AdminEventsPage() {
  const { user } = useAuth()
  const { t } = useLanguage()
  const [events, setEvents] = useState<EventRow[]>([])
  const [registrationPriceMap, setRegistrationPriceMap] = useState<Record<string, number>>({})
  const [categories, setCategories] = useState<CategoryRow[]>([])
  const [speakers, setSpeakers] = useState<SpeakerRow[]>([])
  const [loading, setLoading] = useState(true)

  // Filter & Pagination (Bonus-B & Bonus-I)
  const [search, setSearch] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('all')
  const [dateFilter, setDateFilter] = useState('')
  const [page, setPage] = useState(1)
  const pageSize = 6

  // Modal Form Kegiatan
  const [eventModalOpen, setEventModalOpen] = useState(false)
  const [editingEvent, setEditingEvent] = useState<EventRow | null>(null)
  const [eventImageFile, setEventImageFile] = useState<File | null>(null)
  const [imagePreview, setImagePreview] = useState<string | null>(null)
  const [eventForm, setEventForm] = useState({
    title: '',
    theme: '',
    category_id: '',
    description: '',
    starts_at: '',
    ends_at: '',
    location: '',
    delivery_mode: 'offline' as EventDeliveryMode,
    meeting_url: '',
    registration_fee: '0',
    capacity: '',
    status: 'draft' as EventRow['status'],
  })

  // Modal Kategori (Utama-G)
  const [catModalOpen, setCatModalOpen] = useState(false)
  const [catForm, setCatForm] = useState({ name: '', slug: '', description: '' })

  // Modal Rundown (Utama-H)
  const [rundownEvent, setRundownEvent] = useState<EventRow | null>(null)
  const [categoryEvent, setCategoryEvent] = useState<EventRow | null>(null)
  const [schedules, setSchedules] = useState<ScheduleRow[]>([])
  const [scheduleForm, setScheduleForm] = useState({
    title: '',
    speaker_id: '',
    starts_at: '',
    ends_at: '',
    location: '',
    description: '',
  })

  async function fetchAll() {
    if (!supabase) return
    setLoading(true)
    const [evRes, catRes, spkRes, registrationCategoryRes] = await Promise.all([
      supabase
        .from('events')
        .select('*, categories(id, name, slug)')
        .order('starts_at', { ascending: false }),
      supabase.from('categories').select('*').order('name'),
      supabase.from('speaker').select('*').order('full_name'),
      supabase.from('event_registration_categories').select('event_id, price, is_active'),
    ])
    const eventRows = (evRes.data as EventRow[]) || []
    const priceMap: Record<string, number> = {}
    const categoriesByEvent = new Map<string, number[]>()
    for (const category of (registrationCategoryRes.data as Array<{ event_id: string; price: number; is_active: boolean }> || [])) {
      if (!category.is_active) continue
      const prices = categoriesByEvent.get(category.event_id) || []
      prices.push(Number(category.price))
      categoriesByEvent.set(category.event_id, prices)
    }
    for (const event of eventRows) {
      const prices = categoriesByEvent.get(event.id) || []
      priceMap[event.id] = prices.length ? Math.min(...prices) : Number(event.registration_fee)
    }
    setEvents(eventRows)
    setRegistrationPriceMap(priceMap)
    setCategories((catRes.data as CategoryRow[]) || [])
    setSpeakers((spkRes.data as SpeakerRow[]) || [])
    setLoading(false)
  }

  useEffect(() => {
    fetchAll()
  }, [])

  // Pencarian multi-kriteria (judul, kategori, tanggal)
  const filteredEvents = useMemo(() => {
    return events.filter((ev) => {
      const matchSearch =
        ev.title.toLowerCase().includes(search.toLowerCase()) ||
        (ev.theme || '').toLowerCase().includes(search.toLowerCase()) ||
        ev.location.toLowerCase().includes(search.toLowerCase())
      const matchCat = categoryFilter === 'all' || ev.category_id === categoryFilter
      const matchDate = !dateFilter || ev.starts_at.slice(0, 10) === dateFilter
      return matchSearch && matchCat && matchDate
    })
  }, [events, search, categoryFilter, dateFilter])

  const paginatedEvents = filteredEvents.slice((page - 1) * pageSize, page * pageSize)

  function openCreateEvent() {
    setEditingEvent(null)
    setEventImageFile(null)
    setImagePreview(null)
    setEventForm({
      title: '',
      theme: '',
      category_id: categories[0]?.id || '',
      description: '',
      starts_at: '',
      ends_at: '',
      location: '',
      delivery_mode: 'offline',
      meeting_url: '',
      registration_fee: '0',
      capacity: '',
      status: 'draft',
    })
    setEventModalOpen(true)
  }

  async function openEditEvent(ev: EventRow) {
    setEditingEvent(ev)
    setEventImageFile(null)
    setImagePreview(ev.image_url)
    const { data: meeting } = supabase
      ? await supabase.from('event_meeting_links').select('meeting_url').eq('event_id', ev.id).maybeSingle()
      : { data: null }
    setEventForm({
      title: ev.title,
      theme: ev.theme || '',
      category_id: ev.category_id,
      description: ev.description,
      starts_at: ev.starts_at.slice(0, 16),
      ends_at: ev.ends_at.slice(0, 16),
      location: ev.location,
      delivery_mode: ev.delivery_mode,
      meeting_url: meeting?.meeting_url || '',
       registration_fee: String(registrationPriceMap[ev.id] ?? ev.registration_fee),
      capacity: ev.capacity ? String(ev.capacity) : '',
      status: ev.status,
    })
    setEventModalOpen(true)
  }

  async function handleSaveEvent(e: FormEvent) {
    e.preventDefault()
    if (!supabase || !user) return

    if (eventImageFile) {
      const allowedTypes = ['image/jpeg', 'image/png', 'image/webp']
      if (!allowedTypes.includes(eventImageFile.type)) {
        window.alert('Format gambar harus JPG, PNG, atau WebP.')
        return
      }
      if (eventImageFile.size > 5 * 1024 * 1024) {
        window.alert('Ukuran gambar maksimal 5 MB.')
        return
      }
    }

    const mode = eventForm.delivery_mode
    if ((mode === 'offline' || mode === 'hybrid') && !eventForm.location.trim()) {
      window.alert('Lokasi wajib diisi untuk moda Offline atau Hybrid.')
      return
    }
    if ((mode === 'online' || mode === 'hybrid') && !/^https?:\/\//i.test(eventForm.meeting_url.trim())) {
      window.alert('Link pertemuan wajib berupa URL http/https untuk moda Online atau Hybrid.')
      return
    }

    if (!editingEvent && eventForm.status !== 'draft') {
      window.alert('Event baru wajib dibuat sebagai Draft terlebih dahulu.')
      return
    }

    if (editingEvent && eventForm.status !== 'draft' && editingEvent.status === 'draft') {
      const { count, error: categoryError } = await supabase
        .from('event_registration_categories')
        .select('id', { count: 'exact', head: true })
        .eq('event_id', editingEvent.id)
        .eq('is_active', true)
      if (categoryError) {
        window.alert(`Gagal memeriksa kategori pendaftaran: ${categoryError.message}`)
        return
      }
      if (!count) {
        window.alert('Tambahkan minimal satu kategori pendaftaran aktif sebelum mengubah status event.')
        setCategoryEvent(editingEvent)
        return
      }
    }
    if (editingEvent && editingEvent.status !== eventForm.status) {
      const transitionMessages: Record<EventRow['status'], string> = {
        draft: 'Event akan kembali menjadi Draft dan tidak tampil kepada peserta.',
        published: 'Event akan dipublikasikan dan dapat menerima pendaftaran peserta.',
        completed: 'Event akan ditandai Selesai. Pastikan kehadiran peserta sudah dicatat.',
        cancelled: 'Event akan dibatalkan dan tidak menerima pendaftaran baru.',
      }
      if (!window.confirm(transitionMessages[eventForm.status])) return
    }

    const payload = {
      title: eventForm.title.trim(),
      theme: eventForm.theme.trim() || null,
      category_id: eventForm.category_id,
      description: eventForm.description.trim(),
      starts_at: new Date(eventForm.starts_at).toISOString(),
      ends_at: new Date(eventForm.ends_at).toISOString(),
      location: eventForm.location.trim(),
      delivery_mode: mode,
      registration_fee: editingEvent
        ? Number(registrationPriceMap[editingEvent.id] ?? eventForm.registration_fee) || 0
        : 0,
      capacity: eventForm.capacity ? Number(eventForm.capacity) : null,
      status: eventForm.status,
    }

    let eventId = editingEvent?.id
    if (editingEvent) {
      const { error } = await supabase.from('events').update(payload).eq('id', editingEvent.id)
      if (error) {
        window.alert(`Gagal menyimpan kegiatan: ${error.message}`)
        return
      }
    } else {
      const { data, error } = await supabase
        .from('events')
        .insert({ ...payload, created_by: user.id })
        .select('id')
        .single()
      if (error || !data) {
        window.alert(`Gagal membuat kegiatan: ${error?.message || 'ID kegiatan tidak tersedia.'}`)
        return
      }
      eventId = data.id
    }

    if (eventImageFile && eventId) {
      const extension = eventImageFile.name.split('.').pop()?.toLowerCase() || 'jpg'
      const path = `${eventId}/${crypto.randomUUID()}.${extension}`
      const { error: uploadError } = await supabase.storage
        .from('event-images')
        .upload(path, eventImageFile, { upsert: true, contentType: eventImageFile.type })
      if (uploadError) {
        window.alert(`Kegiatan tersimpan, tetapi gambar gagal diunggah: ${uploadError.message}`)
      } else {
        const { data: publicUrl } = supabase.storage.from('event-images').getPublicUrl(path)
        const { error: imageUpdateError } = await supabase
          .from('events')
          .update({ image_url: publicUrl.publicUrl })
          .eq('id', eventId)
        if (imageUpdateError) {
          window.alert(`Gambar berhasil diunggah, tetapi metadata gagal disimpan: ${imageUpdateError.message}`)
        }
      }
    }

    if (eventId) {
      if (mode === 'online' || mode === 'hybrid') {
        const { error: meetingError } = await supabase
          .from('event_meeting_links')
          .upsert(
            {
              event_id: eventId,
              meeting_url: eventForm.meeting_url.trim(),
              updated_at: new Date().toISOString(),
            },
            { onConflict: 'event_id' }
          )
        if (meetingError) {
          window.alert(`Event tersimpan, tetapi link meeting gagal disimpan: ${meetingError.message}`)
        }
      } else {
        await supabase.from('event_meeting_links').delete().eq('event_id', eventId)
      }
    }

    const shouldOpenRegistrationCategories = !editingEvent && Boolean(eventId)
    setEventModalOpen(false)
    await fetchAll()

    if (shouldOpenRegistrationCategories && eventId) {
      const { data: createdEvent } = await supabase
        .from('events')
        .select('*, categories(id, name, slug)')
        .eq('id', eventId)
        .single()
      if (createdEvent) setCategoryEvent(createdEvent as EventRow)
    }
  }

  async function handleDeleteEvent(id: string) {
    if (!supabase) return
    const { count } = await supabase
      .from('registration')
      .select('id', { count: 'exact', head: true })
      .eq('event_id', id)

    const message = count
      ? `Event ini memiliki ${count} pendaftaran. Menghapus event akan ikut menghapus seluruh pendaftaran, pembayaran, makalah, dokumen, dan sertifikat terkait. Lanjutkan?`
      : 'Hapus kegiatan ini secara permanen?'
    if (!confirm(message)) return

    const { data, error } = await supabase.from('events').delete().eq('id', id).select('id')
    if (error) {
      window.alert(`Gagal menghapus kegiatan: ${error.message}`)
      return
    }
    if (!data || data.length === 0) {
      window.alert('Kegiatan tidak terhapus. Pastikan akun Anda admin dan tidak ada data terkait.')
      return
    }
    fetchAll()
  }

  async function handleCreateCategory(e: FormEvent) {
    e.preventDefault()
    if (!supabase) return
    const generatedSlug =
      catForm.slug.trim() ||
      catForm.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '')

    await supabase.from('categories').insert({
      name: catForm.name.trim(),
      slug: generatedSlug,
      description: catForm.description.trim() || null,
    })
    setCatForm({ name: '', slug: '', description: '' })
    fetchAll()
  }

  async function handleDeleteCategory(id: string) {
    if (!supabase || !confirm('Hapus kategori ini?')) return
    await supabase.from('categories').delete().eq('id', id)
    fetchAll()
  }

  async function openRundownModal(ev: EventRow) {
    setRundownEvent(ev)
    if (!supabase) return
    const { data } = await supabase
      .from('schedule')
      .select('*, speaker:speaker_id(id, full_name), moderator:moderator_id(id, full_name)')
      .eq('event_id', ev.id)
      .order('starts_at', { ascending: true })
    setSchedules((data as ScheduleRow[]) || [])
  }

  async function handleAddSchedule(e: FormEvent) {
    e.preventDefault()
    if (!supabase || !rundownEvent) return
    await supabase.from('schedule').insert({
      event_id: rundownEvent.id,
      title: scheduleForm.title.trim(),
      speaker_id: scheduleForm.speaker_id || null,
      starts_at: new Date(scheduleForm.starts_at).toISOString(),
      ends_at: new Date(scheduleForm.ends_at).toISOString(),
      location: scheduleForm.location.trim() || null,
      description: scheduleForm.description.trim() || null,
      sort_order: schedules.length + 1,
    })
    setScheduleForm({ title: '', speaker_id: '', starts_at: '', ends_at: '', location: '', description: '' })
    openRundownModal(rundownEvent)
  }

  async function handleDeleteSchedule(scheduleId: string) {
    if (!supabase || !rundownEvent) return
    await supabase.from('schedule').delete().eq('id', scheduleId)
    openRundownModal(rundownEvent)
  }

  return (
    <section className="workspace-page">
      <p className="eyebrow">{t('admin.shell.navEvents')}</p>
      <div className="page-heading-row">
        <div>
          <h1 className="workspace-title">{t('admin.events.title')}</h1>
          <p className="muted-copy">
             {t('admin.events.description')}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setCatModalOpen(true)}
            className="inline-flex items-center gap-2 rounded border border-[#263a30] bg-white px-3.5 py-2.5 text-xs font-medium text-[#263a30] hover:bg-[#eff3e8]"
          >
            <FolderPlus className="h-3.5 w-3.5" /> {t('admin.events.categories')} ({categories.length})
          </button>
          <button
            type="button"
            onClick={openCreateEvent}
            className="primary-button inline-flex cursor-pointer items-center gap-2"
          >
            <CalendarPlus className="h-3.5 w-3.5 text-[#d9f36a]" /> {t('admin.events.create')}
          </button>
        </div>
      </div>

      {/* Filter & Pencarian (Bonus-B) */}
      <div className="mt-7 grid grid-cols-1 gap-3 border border-[#e6eae3] bg-white p-4 sm:grid-cols-4">
        <div className="relative sm:col-span-2">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-[#89928c]" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value)
              setPage(1)
            }}
             placeholder={t('admin.events.search')}
            className="w-full border border-[#dfe5dc] bg-[#fdfefd] py-2 pl-8 pr-3 text-xs outline-none focus:border-[#82984c]"
          />
        </div>
        <select
          value={categoryFilter}
          onChange={(e) => {
            setCategoryFilter(e.target.value)
            setPage(1)
          }}
          className="border border-[#dfe5dc] bg-[#fdfefd] px-3 py-2 text-xs outline-none focus:border-[#82984c]"
        >
           <option value="all">{t('admin.events.allCategories')}</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <input
          type="date"
          value={dateFilter}
          onChange={(e) => {
            setDateFilter(e.target.value)
            setPage(1)
          }}
          className="border border-[#dfe5dc] bg-[#fdfefd] px-3 py-2 text-xs outline-none focus:border-[#82984c]"
        />
      </div>

      {/* Tabel Kegiatan */}
      <div className="mt-5 overflow-x-auto border border-[#e6eae3] bg-white">
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-[#e6eae3] bg-[#f7f8f6] text-[10px] font-bold uppercase tracking-wider text-[#647068]">
              <th className="p-3.5">Kegiatan & Tema</th>
              <th className="p-3.5">Kategori</th>
              <th className="p-3.5">Waktu & Lokasi</th>
              <th className="p-3.5">Biaya</th>
              <th className="p-3.5">Status</th>
              <th className="p-3.5 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#edf0eb]">
            {loading ? (
              <tr>
                <td colSpan={6} className="p-8 text-center text-[#78827c]">
                  Memuat daftar kegiatan...
                </td>
              </tr>
            ) : paginatedEvents.length === 0 ? (
              <tr>
                <td colSpan={6} className="p-8 text-center text-[#78827c]">
                   {t('admin.events.noData')}
                </td>
              </tr>
            ) : (
              paginatedEvents.map((ev) => (
                <tr key={ev.id} className="hover:bg-[#fafbf9]">
                    <td className="p-3.5">
                      <div className="flex items-center gap-3">
                        {ev.image_url ? (
                          <img src={ev.image_url} alt="" className="h-12 w-16 rounded object-cover" />
                        ) : (
                          <div className="flex h-12 w-16 items-center justify-center rounded bg-[#eff3e8] text-[#6f8b21]">
                            <ImagePlus className="h-4 w-4" />
                          </div>
                        )}
                        <strong className="block text-sm font-semibold text-[#182321]">{ev.title}</strong>
                      </div>
                    {ev.theme && <span className="text-[11px] text-[#78827c]">{ev.theme}</span>}
                  </td>
                  <td className="p-3.5">
                    <span className="inline-block bg-[#eff3e8] px-2 py-0.5 text-[10px] font-semibold text-[#3c5128]">
                      {ev.categories?.name || '-'}
                    </span>
                  </td>
                  <td className="p-3.5 text-[11px] text-[#4b5850]">
                    <div>{new Date(ev.starts_at).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })}</div>
                    <div className="text-[#89928c]">{ev.location}</div>
                  </td>
                  <td className="p-3.5 font-medium">
                    {Number(registrationPriceMap[ev.id] ?? ev.registration_fee) === 0
                      ? 'Gratis (default)'
                      : `Rp ${Number(registrationPriceMap[ev.id] ?? ev.registration_fee).toLocaleString('id-ID')} (termurah)`}
                  </td>
                  <td className="p-3.5">
                    <span className="border border-[#dfe5dc] px-2 py-0.5 text-[10px] font-semibold uppercase">
                      {ev.status}
                    </span>
                  </td>
                  <td className="p-3.5 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openRundownModal(ev)}
                        title="Kelola Rundown"
                        className="inline-flex items-center gap-1 border border-[#dfe5dc] px-2 py-1 text-[11px] text-[#263a30] hover:bg-[#eff3e8]"
                      >
                        <ListOrdered className="h-3 w-3" /> Rundown
                      </button>
                      <button
                        type="button"
                        onClick={() => setCategoryEvent(ev)}
                        title="Kategori Pendaftaran"
                        className="whitespace-nowrap border border-[#dfe5dc] px-2 py-1 text-[11px] text-[#263a30] hover:bg-[#eff3e8]"
                      >
                        Kategori Pendaftaran
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditEvent(ev)}
                        title="Edit Kegiatan"
                        className="border border-[#dfe5dc] p-1.5 text-[#4b5850] hover:bg-[#f2f5ef]"
                      >
                        <Pencil className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteEvent(ev.id)}
                        title="Hapus Kegiatan"
                        className="border border-[#efd4cf] p-1.5 text-[#9b453a] hover:bg-[#fff8f6]"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <PaginationBar page={page} pageSize={pageSize} total={filteredEvents.length} onPageChange={setPage} />

      {/* Modal Tambah/Edit Kegiatan */}
      <AdminModal
        open={eventModalOpen}
        title={editingEvent ? t('admin.events.editTitle') : t('admin.events.createTitle')}
        subtitle="Biaya di bawah menjadi harga kategori default (Peserta Umum). Kategori lain diatur lewat tombol Kategori Pendaftaran."
        onClose={() => setEventModalOpen(false)}
        maxWidthClass="max-w-2xl"
      >
        <form onSubmit={handleSaveEvent} className="grid gap-3.5 text-xs">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="grid gap-1 font-semibold text-[#4b5850]">
              Judul Kegiatan *
              <input
                required
                value={eventForm.title}
                onChange={(e) => setEventForm({ ...eventForm, title: e.target.value })}
                className="border border-[#dfe5dc] p-2"
              />
            </label>
            <label className="grid gap-1 font-semibold text-[#4b5850]">
              Kategori *
              <select
                required
                value={eventForm.category_id}
                onChange={(e) => setEventForm({ ...eventForm, category_id: e.target.value })}
                className="border border-[#dfe5dc] p-2"
              >
                <option value="">-- Pilih Kategori --</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.slug})
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label className="grid gap-1 font-semibold text-[#4b5850]">
            Tema Kegiatan
            <input
              value={eventForm.theme}
              onChange={(e) => setEventForm({ ...eventForm, theme: e.target.value })}
              className="border border-[#dfe5dc] p-2"
            />
          </label>

          <div className="grid gap-2 rounded border border-dashed border-[#c5d695] bg-[#f7fbf0] p-3 font-semibold text-[#4b5850]">
            <span>Gambar Kegiatan</span>
            {imagePreview && (
              <img src={imagePreview} alt="Pratinjau gambar kegiatan" className="h-40 w-full rounded object-cover" />
            )}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(event) => {
                const file = event.target.files?.[0] || null
                setEventImageFile(file)
                setImagePreview(file ? URL.createObjectURL(file) : editingEvent?.image_url || null)
              }}
              className="w-full text-xs file:mr-3 file:rounded file:border-0 file:bg-[#263a30] file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white"
            />
            <span className="text-[10px] font-normal text-[#78827c]">JPG, PNG, atau WebP. Maksimal 5 MB.</span>
          </div>

          <label className="grid gap-1 font-semibold text-[#4b5850]">
            Deskripsi Lengkap *
            <textarea
              required
              rows={3}
              value={eventForm.description}
              onChange={(e) => setEventForm({ ...eventForm, description: e.target.value })}
              className="border border-[#dfe5dc] p-2"
            />
          </label>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="grid gap-1 font-semibold text-[#4b5850]">
              Waktu Mulai *
              <input
                required
                type="datetime-local"
                value={eventForm.starts_at}
                onChange={(e) => setEventForm({ ...eventForm, starts_at: e.target.value })}
                className="border border-[#dfe5dc] p-2"
              />
            </label>
            <label className="grid gap-1 font-semibold text-[#4b5850]">
              Waktu Selesai *
              <input
                required
                type="datetime-local"
                value={eventForm.ends_at}
                onChange={(e) => setEventForm({ ...eventForm, ends_at: e.target.value })}
                className="border border-[#dfe5dc] p-2"
              />
            </label>
          </div>

          <div className={`grid grid-cols-1 gap-3 ${editingEvent ? 'sm:grid-cols-2' : 'sm:grid-cols-1'}`}>
            <label className="grid gap-1 font-semibold text-[#4b5850]">
              Moda Acara *
              <select
                required
                value={eventForm.delivery_mode}
                onChange={(e) =>
                  setEventForm({ ...eventForm, delivery_mode: e.target.value as EventDeliveryMode })
                }
                className="border border-[#dfe5dc] p-2"
              >
                <option value="offline">Offline</option>
                <option value="online">Online</option>
                <option value="hybrid">Hybrid</option>
              </select>
            </label>
            {editingEvent ? (
              <label className="grid gap-1 font-semibold text-[#4b5850]">
                Status Publikasi
                <select
                  value={eventForm.status}
                  onChange={(e) =>
                    setEventForm({ ...eventForm, status: e.target.value as EventRow['status'] })
                  }
                  className="border border-[#dfe5dc] p-2"
                >
                  <option value="draft">Draft</option>
                  <option value="published">Published</option>
                  <option value="completed">Completed</option>
                  <option value="cancelled">Cancelled</option>
                </select>
              </label>
            ) : (
              <div className="grid gap-1 rounded border border-[#dfe5dc] bg-[#f7f8f6] p-2 text-xs font-semibold text-[#4b5850]">
                <span>Status Publikasi</span>
                <span className="font-mono text-[#6f8b21]">Draft (wajib)</span>
              </div>
            )}
          </div>

          {!editingEvent && (
            <div className="rounded border border-[#c5d695] bg-[#f7fbf0] p-3 text-[11px] text-[#4b5850]">
              Harga dan kuota tidak diatur di form ini. Setelah event tersimpan sebagai draft,
              manager <strong>Kategori Pendaftaran</strong> akan terbuka untuk membuat kategori,
              menentukan harga, kuota, dan dokumen wajib.
            </div>
          )}

          {(eventForm.delivery_mode === 'offline' || eventForm.delivery_mode === 'hybrid') && (
            <label className="grid gap-1 font-semibold text-[#4b5850]">
              Lokasi Acara {eventForm.delivery_mode === 'hybrid' ? '*' : '(wajib untuk offline)'}
              <input
                required
                value={eventForm.location}
                onChange={(e) => setEventForm({ ...eventForm, location: e.target.value })}
                placeholder="Contoh: Auditorium FST"
                className="border border-[#dfe5dc] p-2"
              />
            </label>
          )}

          {(eventForm.delivery_mode === 'online' || eventForm.delivery_mode === 'hybrid') && (
            <label className="grid gap-1 font-semibold text-[#4b5850]">
              Link Pertemuan Online {eventForm.delivery_mode === 'hybrid' ? '*' : '(wajib untuk online)'}
              <input
                required
                type="url"
                value={eventForm.meeting_url}
                onChange={(e) => setEventForm({ ...eventForm, meeting_url: e.target.value })}
                placeholder="https://..."
                className="border border-[#dfe5dc] p-2"
              />
              <span className="text-[10px] font-normal text-[#78827c]">
                Link hanya ditampilkan di e-ticket peserta yang sudah diterima.
              </span>
            </label>
          )}

          <div className="mt-2 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setEventModalOpen(false)}
              className="border border-[#dfe5dc] px-4 py-2 text-[#647068]"
            >
              Batal
            </button>
            <button type="submit" className="bg-[#263a30] px-5 py-2 font-medium text-white">
              {editingEvent ? t('admin.events.save') : `${t('admin.events.save')} & ${t('admin.events.registrationCategories')}`}
            </button>
          </div>
        </form>
      </AdminModal>

      <RegistrationCategoryManager
        eventId={categoryEvent?.id || null}
        eventTitle={categoryEvent?.title}
        onClose={() => setCategoryEvent(null)}
      />

      {/* Modal Kelola Kategori (Utama-G) */}
      <AdminModal
        open={catModalOpen}
        title="Manajemen Kategori Kegiatan"
        subtitle="Contoh: Seminar Nasional, Seminar Internasional, Workshop, Webinar, Konferensi Ilmiah."
        onClose={() => setCatModalOpen(false)}
      >
        <form onSubmit={handleCreateCategory} className="grid gap-2.5 border-b border-[#edf0eb] pb-4 text-xs">
          <div className="grid grid-cols-2 gap-2">
            <input
              required
              placeholder="Nama kategori (mis. Konferensi Ilmiah)"
              value={catForm.name}
              onChange={(e) => setCatForm({ ...catForm, name: e.target.value })}
              className="border border-[#dfe5dc] p-2"
            />
            <input
              placeholder="Slug (mis. konferensi-ilmiah)"
              value={catForm.slug}
              onChange={(e) => setCatForm({ ...catForm, slug: e.target.value })}
              className="border border-[#dfe5dc] p-2"
            />
          </div>
          <button type="submit" className="bg-[#263a30] py-2 font-medium text-white">
            + Tambah Kategori
          </button>
        </form>

        <ul className="mt-3 divide-y divide-[#edf0eb] text-xs">
          {categories.map((cat) => (
            <li key={cat.id} className="flex items-center justify-between py-2.5">
              <div>
                <strong className="text-[#182321]">{cat.name}</strong>
                <span className="ml-2 font-mono text-[10px] text-[#78827c]">/{cat.slug}</span>
              </div>
              <button
                type="button"
                onClick={() => handleDeleteCategory(cat.id)}
                className="text-[#9b453a] hover:underline"
              >
                Hapus
              </button>
            </li>
          ))}
        </ul>
      </AdminModal>

      {/* Modal Kelola Jadwal & Rundown (Utama-H) */}
      <AdminModal
        open={Boolean(rundownEvent)}
        title={`Susunan Acara (Rundown): ${rundownEvent?.title || ''}`}
        subtitle="Atur waktu, judul sesi, narasumber, dan lokasi ruangan."
        onClose={() => setRundownEvent(null)}
        maxWidthClass="max-w-2xl"
      >
        <form onSubmit={handleAddSchedule} className="grid gap-2.5 border-b border-[#edf0eb] pb-4 text-xs">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <input
              required
              placeholder="Judul Sesi / Materi"
              value={scheduleForm.title}
              onChange={(e) => setScheduleForm({ ...scheduleForm, title: e.target.value })}
              className="border border-[#dfe5dc] p-2"
            />
            <select
              value={scheduleForm.speaker_id}
              onChange={(e) => setScheduleForm({ ...scheduleForm, speaker_id: e.target.value })}
              className="border border-[#dfe5dc] p-2"
            >
              <option value="">-- Pilih Narasumber (Opsional) --</option>
              {speakers.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.full_name}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <input
              required
              type="datetime-local"
              value={scheduleForm.starts_at}
              onChange={(e) => setScheduleForm({ ...scheduleForm, starts_at: e.target.value })}
              className="border border-[#dfe5dc] p-2"
            />
            <input
              required
              type="datetime-local"
              value={scheduleForm.ends_at}
              onChange={(e) => setScheduleForm({ ...scheduleForm, ends_at: e.target.value })}
              className="border border-[#dfe5dc] p-2"
            />
            <input
              placeholder="Ruang / Sub-sesi"
              value={scheduleForm.location}
              onChange={(e) => setScheduleForm({ ...scheduleForm, location: e.target.value })}
              className="border border-[#dfe5dc] p-2"
            />
          </div>
          <button type="submit" className="bg-[#263a30] py-2 font-medium text-white">
            + Tambah Sesi ke Rundown
          </button>
        </form>

        <div className="mt-4 space-y-2 text-xs">
          {schedules.length === 0 ? (
            <p className="text-[#78827c]">Belum ada sesi rundown untuk kegiatan ini.</p>
          ) : (
            schedules.map((sc) => (
              <div
                key={sc.id}
                className="flex items-center justify-between border border-[#edf0eb] bg-[#fafbf9] p-3"
              >
                <div>
                  <span className="font-mono text-[10px] font-semibold text-[#6f8b21]">
                    {new Date(sc.starts_at).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })} –{' '}
                    {new Date(sc.ends_at).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}
                  </span>
                  <strong className="mt-0.5 block text-[#182321]">{sc.title}</strong>
                  <span className="text-[11px] text-[#647068]">
                    Narasumber: {sc.speaker?.full_name || 'Panitia / Moderator'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => handleDeleteSchedule(sc.id)}
                  className="text-[#9b453a] hover:underline"
                >
                  Hapus
                </button>
              </div>
            ))
          )}
        </div>
      </AdminModal>
    </section>
  )
}
