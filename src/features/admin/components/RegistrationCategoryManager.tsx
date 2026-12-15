import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { supabase } from '../../../lib/supabase/client'
import type { EventRegistrationCategoryRow, RegistrationRequirementRow } from '../../../shared/types/db'
import { AdminModal } from '../../../shared/components/AdminModal'

interface Props {
  eventId: string | null
  eventTitle?: string
  onClose: () => void
}

const emptyCategory = {
  name: '',
  description: '',
  price: '0',
  capacity: '',
  requires_student_number: false,
  requires_student_card: false,
}

export function RegistrationCategoryManager({ eventId, eventTitle, onClose }: Props) {
  const [categories, setCategories] = useState<EventRegistrationCategoryRow[]>([])
  const [requirements, setRequirements] = useState<RegistrationRequirementRow[]>([])
  const [form, setForm] = useState(emptyCategory)
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null)
  const [requirementLabel, setRequirementLabel] = useState('')
  const [requirementType, setRequirementType] = useState<'student_card' | 'paper' | 'custom'>('custom')
  const [loading, setLoading] = useState(false)

  const loadCategories = useCallback(async () => {
    if (!supabase || !eventId) return
    setLoading(true)
    const { data } = await supabase
      .from('event_registration_categories')
      .select('*')
      .eq('event_id', eventId)
      .order('sort_order')
    setCategories((data as EventRegistrationCategoryRow[]) || [])
    setLoading(false)
  }, [eventId])

  async function loadRequirements(categoryId: string) {
    if (!supabase) return
    const { data } = await supabase
      .from('registration_requirements')
      .select('*')
      .eq('registration_category_id', categoryId)
      .order('sort_order')
    setRequirements((data as RegistrationRequirementRow[]) || [])
  }

  useEffect(() => {
    void loadCategories()
    setSelectedCategoryId(null)
    setRequirements([])
  }, [loadCategories])

  async function handleAddCategory(event: FormEvent) {
    event.preventDefault()
    if (!supabase || !eventId || !form.name.trim()) return
    const slug = form.name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')
    const { data: category, error } = await supabase.from('event_registration_categories').insert({
      event_id: eventId,
      name: form.name.trim(),
      slug,
      description: form.description.trim() || null,
      price: Number(form.price) || 0,
      capacity: form.capacity ? Number(form.capacity) : null,
      requires_student_number: form.requires_student_number,
      requires_student_card: form.requires_student_card,
      sort_order: categories.length,
    }).select('id').single()
    if (error || !category) window.alert(`Gagal menambah kategori: ${error?.message || 'Kategori tidak tersedia.'}`)
    else {
      const createdCategoryId = category.id
      if (createdCategoryId && form.requires_student_card) {
        await supabase.from('registration_requirements').insert({
          registration_category_id: createdCategoryId,
          label: 'Kartu Mahasiswa',
          requirement_type: 'student_card',
          is_required: true,
          allowed_mime_types: ['application/pdf', 'image/jpeg', 'image/png'],
          max_file_size: 5242880,
          sort_order: 0,
        })
      }
      setForm(emptyCategory)
      await loadCategories()
    }
  }

  async function toggleCategory(category: EventRegistrationCategoryRow) {
    if (!supabase) return
    await supabase
      .from('event_registration_categories')
      .update({ is_active: !category.is_active })
      .eq('id', category.id)
    loadCategories()
  }

  async function deleteCategory(category: EventRegistrationCategoryRow) {
    if (!supabase || !window.confirm(`Hapus kategori "${category.name}"?`)) return
    const { error } = await supabase.from('event_registration_categories').delete().eq('id', category.id)
    if (error) window.alert(`Kategori tidak dapat dihapus: ${error.message}`)
    else {
      if (selectedCategoryId === category.id) {
        setSelectedCategoryId(null)
        setRequirements([])
      }
      loadCategories()
    }
  }

  async function addRequirement(event: FormEvent) {
    event.preventDefault()
    if (!supabase || !selectedCategoryId || !requirementLabel.trim()) return
    const { error } = await supabase.from('registration_requirements').insert({
      registration_category_id: selectedCategoryId,
      label: requirementLabel.trim(),
      requirement_type: requirementType,
      is_required: true,
      allowed_mime_types: requirementType === 'paper'
        ? ['application/pdf']
        : ['application/pdf', 'image/jpeg', 'image/png'],
      max_file_size: requirementType === 'paper' ? 10485760 : 5242880,
      sort_order: requirements.length,
    })
    if (error) window.alert(`Gagal menambah dokumen: ${error.message}`)
    else {
      setRequirementLabel('')
      loadRequirements(selectedCategoryId)
    }
  }

  async function deleteRequirement(id: string) {
    if (!supabase || !selectedCategoryId) return
    await supabase.from('registration_requirements').delete().eq('id', id)
    loadRequirements(selectedCategoryId)
  }

  return (
    <AdminModal
      open={Boolean(eventId)}
      title={`Kategori Pendaftaran: ${eventTitle || ''}`}
      subtitle="Nama, harga, kuota, dan dokumen wajib dapat diatur bebas oleh admin."
      onClose={onClose}
      maxWidthClass="max-w-4xl"
    >
      <div className="grid gap-5 lg:grid-cols-[1.1fr_0.9fr]">
        <div className="space-y-3">
          <form onSubmit={handleAddCategory} className="grid gap-2 rounded border border-[#dfe5dc] bg-[#f7f8f6] p-3 text-xs">
            <strong>Tambah kategori</strong>
            <input required placeholder="Nama kategori, contoh: Mahasiswa" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="border border-[#dfe5dc] p-2" />
            <input placeholder="Deskripsi (opsional)" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="border border-[#dfe5dc] p-2" />
            <div className="grid grid-cols-2 gap-2">
              <input required type="number" min="0" step="1000" placeholder="Harga" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} className="border border-[#dfe5dc] p-2" />
              <input type="number" min="1" placeholder="Kuota kategori" value={form.capacity} onChange={(e) => setForm({ ...form, capacity: e.target.value })} className="border border-[#dfe5dc] p-2" />
            </div>
            <label><input type="checkbox" checked={form.requires_student_number} onChange={(e) => setForm({ ...form, requires_student_number: e.target.checked })} /> <span className="ml-1">NIM/NIP wajib</span></label>
            <label><input type="checkbox" checked={form.requires_student_card} onChange={(e) => setForm({ ...form, requires_student_card: e.target.checked })} /> <span className="ml-1">Kartu mahasiswa wajib</span></label>
            <button className="inline-flex items-center justify-center gap-1 bg-[#263a30] px-3 py-2 font-semibold text-white"><Plus className="h-3.5 w-3.5" /> Tambah kategori</button>
          </form>

          {loading ? <p className="text-xs text-[#78827c]">Memuat kategori...</p> : categories.map((category) => {
            const isSelected = selectedCategoryId === category.id
            return (
            <div
              key={category.id}
              className={`flex items-start justify-between gap-3 border p-3 text-xs transition ${
                isSelected
                  ? 'border-[#82984c] bg-[#eff3e8] ring-1 ring-[#82984c]'
                  : 'border-[#dfe5dc] bg-white hover:border-[#82984c]/60'
              }`}
            >
              <button type="button" aria-pressed={isSelected} className="text-left" onClick={() => { setSelectedCategoryId(category.id); loadRequirements(category.id) }}>
                <strong className="block text-[#182321]">{category.name}</strong>
                <span className="text-[#78827c]">{category.price === 0 ? 'Gratis' : `Rp ${Number(category.price).toLocaleString('id-ID')}`} · Kuota {category.capacity ?? 'tanpa batas'}</span>
                <span className="mt-1 flex flex-wrap items-center gap-1 text-[10px] text-[#78827c]">
                  {isSelected && (
                    <span className="rounded bg-[#263a30] px-1.5 py-0.5 font-semibold text-[#d9f36a]">Sedang diedit</span>
                  )}
                  <span>Klik untuk mengatur dokumen · {category.is_active ? 'Aktif' : 'Nonaktif'}</span>
                </span>
              </button>
              <div className="flex shrink-0 gap-1">
                <button type="button" onClick={() => toggleCategory(category)} className="border border-[#dfe5dc] bg-white px-2 py-1 text-[10px]">{category.is_active ? 'Nonaktifkan' : 'Aktifkan'}</button>
                <button type="button" onClick={() => deleteCategory(category)} className="bg-white p-1 text-[#9b453a]"><Trash2 className="h-3.5 w-3.5" /></button>
              </div>
            </div>
            )
          })}
        </div>

        <div className="rounded border border-[#dfe5dc] bg-[#fafbf9] p-4 text-xs">
          <strong className="block text-[#182321]">
            Persyaratan dokumen{selectedCategoryId && categories.find((category) => category.id === selectedCategoryId)
              ? ` — ${categories.find((category) => category.id === selectedCategoryId)?.name}`
              : ''}
          </strong>
          {!selectedCategoryId ? (
            <p className="mt-3 text-[#78827c]">Pilih kategori di sebelah kiri.</p>
          ) : (
            <>
              <form onSubmit={addRequirement} className="mt-3 grid gap-2 border-b border-[#e6eae3] pb-4">
                <input required placeholder="Label dokumen, contoh: Surat Tugas" value={requirementLabel} onChange={(e) => setRequirementLabel(e.target.value)} className="border border-[#dfe5dc] p-2" />
                <select value={requirementType} onChange={(e) => setRequirementType(e.target.value as typeof requirementType)} className="border border-[#dfe5dc] p-2">
                  <option value="custom">Dokumen custom</option>
                  <option value="student_card">Kartu mahasiswa</option>
                  <option value="paper">Makalah PDF</option>
                </select>
                <button className="bg-[#263a30] px-3 py-2 font-semibold text-white">+ Tambah persyaratan</button>
              </form>
              <ul className="mt-3 space-y-2">
                {requirements.map((requirement) => (
                  <li key={requirement.id} className="flex items-center justify-between gap-2 border-b border-[#edf0eb] pb-2">
                    <span>{requirement.label} <small className="text-[#78827c]">({requirement.requirement_type})</small></span>
                    <button type="button" onClick={() => deleteRequirement(requirement.id)} className="text-[#9b453a]">Hapus</button>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      </div>
    </AdminModal>
  )
}
