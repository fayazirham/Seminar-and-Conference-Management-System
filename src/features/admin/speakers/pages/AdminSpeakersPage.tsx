import { useEffect, useState, type FormEvent } from 'react'
import { Pencil, Trash2, UserPlus } from 'lucide-react'
import { supabase } from '../../../../lib/supabase/client'
import type { SpeakerRow } from '../../types'
import { AdminModal } from '../../../../shared/components/AdminModal'
import { useLanguage } from '../../../../shared/i18n/language-context'

const inputCls =
  'rounded-lg border border-slate-700 bg-slate-950/80 p-2 text-slate-100 placeholder-slate-500 outline-none focus:border-sky-500'

export function AdminSpeakersPage() {
  const { t } = useLanguage()
  const [speakers, setSpeakers] = useState<SpeakerRow[]>([])
  const [loading, setLoading] = useState(true)
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<SpeakerRow | null>(null)
  const [form, setForm] = useState({
    full_name: '',
    institution: '',
    position: '',
    photo_path: '',
    bio: '',
  })

  async function loadSpeakers() {
    if (!supabase) return
    setLoading(true)
    const { data } = await supabase.from('speaker').select('*').order('full_name')
    setSpeakers((data as SpeakerRow[]) || [])
    setLoading(false)
  }

  useEffect(() => {
    loadSpeakers()
  }, [])

  function openNew() {
    setEditing(null)
    setForm({ full_name: '', institution: '', position: '', photo_path: '', bio: '' })
    setModalOpen(true)
  }

  function openEdit(sp: SpeakerRow) {
    setEditing(sp)
    setForm({
      full_name: sp.full_name,
      institution: sp.institution || '',
      position: sp.position || '',
      photo_path: sp.photo_path || '',
      bio: sp.bio || '',
    })
    setModalOpen(true)
  }

  async function handleSave(e: FormEvent) {
    e.preventDefault()
    if (!supabase) return
    const payload = {
      full_name: form.full_name.trim(),
      institution: form.institution.trim() || null,
      position: form.position.trim() || null,
      photo_path: form.photo_path.trim() || null,
      bio: form.bio.trim() || null,
    }
    if (editing) {
      await supabase.from('speaker').update(payload).eq('id', editing.id)
    } else {
      await supabase.from('speaker').insert(payload)
    }
    setModalOpen(false)
    loadSpeakers()
  }

  async function handleDelete(id: string) {
    if (!supabase || !confirm(t('admin.speakers.deleteConfirm'))) return
    await supabase.from('speaker').delete().eq('id', id)
    loadSpeakers()
  }

  return (
    <section className="workspace-page">
      <p className="eyebrow">{t('admin.speakers.eyebrow')}</p>
      <div className="page-heading-row">
        <div>
          <h1 className="workspace-title">{t('admin.speakers.title')}</h1>
          <p className="muted-copy">{t('admin.speakers.description')}</p>
        </div>
        <button
          type="button"
          onClick={openNew}
          className="primary-button inline-flex items-center gap-2"
        >
          <UserPlus className="h-3.5 w-3.5" /> Tambah narasumber
        </button>
      </div>

      <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {loading ? (
          <p className="text-xs text-slate-400">Memuat data narasumber...</p>
        ) : speakers.length === 0 ? (
          <div className="table-placeholder col-span-full">
            <strong>Belum ada data narasumber</strong>
            <span>Klik &quot;Tambah narasumber&quot; untuk menambahkan profil pembicara.</span>
          </div>
        ) : (
          speakers.map((sp) => (
            <article
              key={sp.id}
              className="flex flex-col overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/75 p-5 backdrop-blur transition hover:border-sky-500/40"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <div className="grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-full bg-gradient-to-br from-blue-600 to-sky-500 text-sm font-bold text-white shadow-lg shadow-blue-900/40">
                    {sp.photo_path ? (
                      <img src={sp.photo_path} alt={sp.full_name} className="h-full w-full object-cover" />
                    ) : (
                      sp.full_name.slice(0, 2).toUpperCase()
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <strong className="block truncate text-sm font-semibold text-white" title={sp.full_name}>
                      {sp.full_name}
                    </strong>
                    <span className="block truncate text-[11px] font-medium text-sky-400">
                      {sp.position || 'Narasumber'}
                    </span>
                  </div>
                </div>
                <div className="flex shrink-0 gap-1">
                  <button
                    type="button"
                    onClick={() => openEdit(sp)}
                    className="rounded-lg border border-slate-700 bg-slate-800/80 p-1.5 text-slate-300 transition hover:bg-slate-700 hover:text-white"
                  >
                    <Pencil className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(sp.id)}
                    className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-1.5 text-rose-400 transition hover:bg-rose-500/20"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              </div>
              <p className="mt-3 text-[11px] font-semibold text-slate-200">{sp.institution || '-'}</p>
              <p className="mt-1.5 line-clamp-3 text-xs leading-relaxed text-slate-400">
                {sp.bio || 'Belum ada profil singkat.'}
              </p>
            </article>
          ))
        )}
      </div>

      <AdminModal
        open={modalOpen}
        title={editing ? 'Edit Profil Narasumber' : 'Tambah Narasumber Baru'}
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSave} className="grid gap-3 text-xs">
          <label className="grid gap-1 font-semibold text-slate-300">
            Nama Lengkap & Gelar *
            <input
              required
              value={form.full_name}
              onChange={(e) => setForm({ ...form, full_name: e.target.value })}
              className={inputCls}
            />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="grid gap-1 font-semibold text-slate-300">
              Institusi / Afiliasi
              <input
                value={form.institution}
                onChange={(e) => setForm({ ...form, institution: e.target.value })}
                className={inputCls}
              />
            </label>
            <label className="grid gap-1 font-semibold text-slate-300">
              Jabatan / Kepakaran
              <input
                value={form.position}
                onChange={(e) => setForm({ ...form, position: e.target.value })}
                className={inputCls}
              />
            </label>
          </div>
          <label className="grid gap-1 font-semibold text-slate-300">
            URL Foto Narasumber (Opsional)
            <input
              placeholder="https://..."
              value={form.photo_path}
              onChange={(e) => setForm({ ...form, photo_path: e.target.value })}
              className={inputCls}
            />
          </label>
          <label className="grid gap-1 font-semibold text-slate-300">
            Profil Singkat (Bio)
            <textarea
              rows={3}
              value={form.bio}
              onChange={(e) => setForm({ ...form, bio: e.target.value })}
              className={inputCls}
            />
          </label>
          <div className="mt-2 flex justify-end gap-2">
            <button type="button" onClick={() => setModalOpen(false)} className="rounded-lg border border-slate-700 px-4 py-2 text-slate-300 hover:bg-slate-800">
              Batal
            </button>
            <button type="submit" className="rounded-lg bg-blue-600 px-5 py-2 font-semibold text-white hover:bg-blue-500">
              Simpan Narasumber
            </button>
          </div>
        </form>
      </AdminModal>
    </section>
  )
}