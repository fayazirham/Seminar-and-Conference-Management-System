import { useEffect, useState, type FormEvent } from 'react'
import { Pencil, Trash2, UserPlus } from 'lucide-react'
import { supabase } from '../../../../lib/supabase/client'
import type { SpeakerRow } from '../../types'
import { AdminModal } from '../../../../shared/components/AdminModal'
import { useLanguage } from '../../../../shared/i18n/language-context'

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
          className="primary-button inline-flex cursor-pointer items-center gap-2"
        >
          <UserPlus className="h-3.5 w-3.5 text-[#d9f36a]" /> {t('admin.speakers.add')}
        </button>
      </div>

      <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {loading ? (
          <p className="text-xs text-[#78827c]">{t('admin.speakers.loading')}</p>
        ) : speakers.length === 0 ? (
          <div className="table-placeholder col-span-full">
             <strong>{t('admin.speakers.empty')}</strong>
             <span>{t('admin.speakers.add')}</span>
          </div>
        ) : (
          speakers.map((sp) => (
            <article key={sp.id} className="flex flex-col border border-[#e6eae3] bg-white p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="grid h-11 w-11 place-items-center overflow-hidden rounded-full bg-[#263a30] text-sm font-bold text-[#d9f36a]">
                    {sp.photo_path ? (
                      <img src={sp.photo_path} alt={sp.full_name} className="h-full w-full object-cover" />
                    ) : (
                      sp.full_name.slice(0, 2).toUpperCase()
                    )}
                  </div>
                  <div>
                    <strong className="block text-sm font-semibold text-[#182321]">{sp.full_name}</strong>
                    <span className="text-[11px] font-medium text-[#6f8b21]">{sp.position || 'Narasumber'}</span>
                  </div>
                </div>
                <div className="flex gap-1">
                  <button
                    type="button"
                    onClick={() => openEdit(sp)}
                    className="border border-[#dfe5dc] p-1.5 text-[#4b5850]"
                  >
                    <Pencil className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(sp.id)}
                    className="border border-[#efd4cf] p-1.5 text-[#9b453a]"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              </div>
              <p className="mt-3 text-[11px] font-semibold text-[#4b5850]">{sp.institution || '-'}</p>
              <p className="mt-1.5 line-clamp-3 text-xs leading-relaxed text-[#78827c]">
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
          <label className="grid gap-1 font-semibold text-[#4b5850]">
            Nama Lengkap & Gelar *
            <input
              required
              value={form.full_name}
              onChange={(e) => setForm({ ...form, full_name: e.target.value })}
              className="border border-[#dfe5dc] p-2"
            />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="grid gap-1 font-semibold text-[#4b5850]">
              Institusi / Afiliasi
              <input
                value={form.institution}
                onChange={(e) => setForm({ ...form, institution: e.target.value })}
                className="border border-[#dfe5dc] p-2"
              />
            </label>
            <label className="grid gap-1 font-semibold text-[#4b5850]">
              Jabatan / Kepakaran
              <input
                value={form.position}
                onChange={(e) => setForm({ ...form, position: e.target.value })}
                className="border border-[#dfe5dc] p-2"
              />
            </label>
          </div>
          <label className="grid gap-1 font-semibold text-[#4b5850]">
            URL Foto Narasumber (Opsional)
            <input
              placeholder="https://..."
              value={form.photo_path}
              onChange={(e) => setForm({ ...form, photo_path: e.target.value })}
              className="border border-[#dfe5dc] p-2"
            />
          </label>
          <label className="grid gap-1 font-semibold text-[#4b5850]">
            Profil Singkat (Bio)
            <textarea
              rows={3}
              value={form.bio}
              onChange={(e) => setForm({ ...form, bio: e.target.value })}
              className="border border-[#dfe5dc] p-2"
            />
          </label>
          <div className="mt-2 flex justify-end gap-2">
            <button type="button" onClick={() => setModalOpen(false)} className="border border-[#dfe5dc] px-4 py-2">
              Batal
            </button>
            <button type="submit" className="bg-[#263a30] px-5 py-2 font-medium text-white">
              Simpan Narasumber
            </button>
          </div>
        </form>
      </AdminModal>
    </section>
  )
}
