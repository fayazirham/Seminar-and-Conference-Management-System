import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Pencil, Plus, Trash2 } from 'lucide-react'
import { supabase } from '../../../lib/supabase/client'
import type { EventRegistrationCategoryRow, RegistrationRequirementRow } from '../../../shared/types/db'
import { AdminModal } from '../../../shared/components/AdminModal'

interface Props {
  eventId: string | null
  eventTitle?: string
  onClose: () => void
}

interface CategoryFormState {
  name: string
  description: string
  price: string
  capacity: string
  requires_student_number: boolean
  requires_student_card: boolean
}

interface RequirementFormState {
  label: string
  requirement_type: 'student_card' | 'paper' | 'custom'
  is_required: boolean
  is_active: boolean
  max_file_size: string
  mimePreset: 'pdf' | 'pdf_image'
}

const emptyCategory: CategoryFormState = {
  name: '',
  description: '',
  price: '0',
  capacity: '',
  requires_student_number: false,
  requires_student_card: false,
}

function toCategoryForm(category: EventRegistrationCategoryRow): CategoryFormState {
  return {
    name: category.name,
    description: category.description || '',
    price: String(category.price),
    capacity: category.capacity ? String(category.capacity) : '',
    requires_student_number: category.requires_student_number,
    requires_student_card: category.requires_student_card,
  }
}

function toRequirementForm(requirement: RegistrationRequirementRow): RequirementFormState {
  return {
    label: requirement.label,
    requirement_type: requirement.requirement_type,
    is_required: requirement.is_required,
    is_active: requirement.is_active,
    max_file_size: String(requirement.max_file_size),
    mimePreset: requirement.requirement_type === 'paper' ? 'pdf' : 'pdf_image',
  }
}

export function RegistrationCategoryManager({ eventId, eventTitle, onClose }: Props) {
  const [categories, setCategories] = useState<EventRegistrationCategoryRow[]>([])
  const [requirements, setRequirements] = useState<RegistrationRequirementRow[]>([])
  const [form, setForm] = useState<CategoryFormState>(emptyCategory)
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null)
  const [editingCategoryId, setEditingCategoryId] = useState<string | null>(null)
  const [categoryEdit, setCategoryEdit] = useState<CategoryFormState>(emptyCategory)
  const [requirementLabel, setRequirementLabel] = useState('')
  const [requirementType, setRequirementType] = useState<'student_card' | 'paper' | 'custom'>('custom')
  const [editingRequirementId, setEditingRequirementId] = useState<string | null>(null)
  const [requirementEdit, setRequirementEdit] = useState<RequirementFormState | null>(null)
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

  const loadRequirements = useCallback(async (categoryId: string) => {
    if (!supabase) return
    const { data } = await supabase
      .from('registration_requirements')
      .select('*')
      .eq('registration_category_id', categoryId)
      .order('sort_order')
    setRequirements((data as RegistrationRequirementRow[]) || [])
  }, [])

  useEffect(() => {
    void loadCategories()
    setSelectedCategoryId(null)
    setRequirements([])
    setEditingCategoryId(null)
    setEditingRequirementId(null)
  }, [loadCategories])

  async function handleAddCategory(event: FormEvent) {
    event.preventDefault()
    if (!supabase || !eventId || !form.name.trim()) return
    const slug = form.name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')
    const { error } = await supabase.from('event_registration_categories').insert({
      event_id: eventId,
      name: form.name.trim(),
      slug,
      description: form.description.trim() || null,
      price: Number(form.price) || 0,
      capacity: form.capacity ? Number(form.capacity) : null,
      requires_student_number: form.requires_student_number,
      requires_student_card: form.requires_student_card,
      sort_order: categories.length,
    })
    if (error) window.alert(`Gagal menambah kategori: ${error.message}`)
    else {
      setForm(emptyCategory)
      await loadCategories()
    }
  }

  function startEditCategory(category: EventRegistrationCategoryRow) {
    setEditingCategoryId(category.id)
    setCategoryEdit(toCategoryForm(category))
  }

  async function saveCategory() {
    if (!supabase || !editingCategoryId || !categoryEdit.name.trim()) return
    const { error } = await supabase
      .from('event_registration_categories')
      .update({
        name: categoryEdit.name.trim(),
        description: categoryEdit.description.trim() || null,
        price: Number(categoryEdit.price) || 0,
        capacity: categoryEdit.capacity ? Number(categoryEdit.capacity) : null,
        requires_student_number: categoryEdit.requires_student_number,
        requires_student_card: categoryEdit.requires_student_card,
      })
      .eq('id', editingCategoryId)
    if (error) {
      window.alert(`Gagal menyimpan kategori: ${error.message}`)
      return
    }
    setEditingCategoryId(null)
    await loadCategories()
    if (selectedCategoryId === editingCategoryId) {
      await loadRequirements(selectedCategoryId)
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
      is_active: true,
      allowed_mime_types:
        requirementType === 'paper'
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

  function startEditRequirement(requirement: RegistrationRequirementRow) {
    setEditingRequirementId(requirement.id)
    setRequirementEdit(toRequirementForm(requirement))
  }

  async function saveRequirement() {
    if (!supabase || !editingRequirementId || !requirementEdit || !requirementEdit.label.trim()) return
    const { error } = await supabase
      .from('registration_requirements')
      .update({
        label: requirementEdit.label.trim(),
        requirement_type: requirementEdit.requirement_type,
        is_required: requirementEdit.is_required,
        is_active: requirementEdit.is_active,
        allowed_mime_types:
          requirementEdit.mimePreset === 'pdf'
            ? ['application/pdf']
            : ['application/pdf', 'image/jpeg', 'image/png'],
        max_file_size: Number(requirementEdit.max_file_size) || 5242880,
      })
      .eq('id', editingRequirementId)
    if (error) {
      window.alert(`Gagal menyimpan persyaratan: ${error.message}`)
      return
    }
    setEditingRequirementId(null)
    setRequirementEdit(null)
    if (selectedCategoryId) loadRequirements(selectedCategoryId)
  }

  async function toggleRequirement(requirement: RegistrationRequirementRow) {
    if (!supabase) return
    await supabase
      .from('registration_requirements')
      .update({ is_active: !requirement.is_active })
      .eq('id', requirement.id)
    if (selectedCategoryId) loadRequirements(selectedCategoryId)
  }

  async function deleteRequirement(requirement: RegistrationRequirementRow) {
    if (!supabase || !selectedCategoryId) return
    const { count } = await supabase
      .from('registration_documents')
      .select('id', { count: 'exact', head: true })
      .eq('requirement_id', requirement.id)
    if (count && count > 0) {
      window.alert('Persyaratan ini sudah dipakai dokumen peserta. Nonaktifkan saja agar histori tetap aman.')
      return
    }
    await supabase.from('registration_requirements').delete().eq('id', requirement.id)
    loadRequirements(selectedCategoryId)
  }

  const usedRequirementTypes = new Set(requirements.map((requirement) => requirement.requirement_type))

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
            const isEditing = editingCategoryId === category.id
            return (
              <div
                key={category.id}
                className={`border p-3 text-xs transition ${
                  isSelected
                    ? 'border-[#82984c] bg-[#eff3e8] ring-1 ring-[#82984c]'
                    : 'border-[#dfe5dc] bg-white hover:border-[#82984c]/60'
                }`}
              >
                {isEditing ? (
                  <div className="grid gap-2">
                    <input value={categoryEdit.name} onChange={(e) => setCategoryEdit({ ...categoryEdit, name: e.target.value })} className="border border-[#dfe5dc] p-2" placeholder="Nama kategori" />
                    <input value={categoryEdit.description} onChange={(e) => setCategoryEdit({ ...categoryEdit, description: e.target.value })} className="border border-[#dfe5dc] p-2" placeholder="Deskripsi" />
                    <div className="grid grid-cols-2 gap-2">
                      <input type="number" min="0" step="1000" value={categoryEdit.price} onChange={(e) => setCategoryEdit({ ...categoryEdit, price: e.target.value })} className="border border-[#dfe5dc] p-2" placeholder="Harga" />
                      <input type="number" min="1" value={categoryEdit.capacity} onChange={(e) => setCategoryEdit({ ...categoryEdit, capacity: e.target.value })} className="border border-[#dfe5dc] p-2" placeholder="Kuota" />
                    </div>
                    <label><input type="checkbox" checked={categoryEdit.requires_student_number} onChange={(e) => setCategoryEdit({ ...categoryEdit, requires_student_number: e.target.checked })} /> <span className="ml-1">NIM/NIP wajib</span></label>
                    <label><input type="checkbox" checked={categoryEdit.requires_student_card} onChange={(e) => setCategoryEdit({ ...categoryEdit, requires_student_card: e.target.checked })} /> <span className="ml-1">Kartu mahasiswa wajib</span></label>
                    <div className="flex gap-2">
                      <button type="button" onClick={saveCategory} className="bg-[#263a30] px-3 py-1.5 font-semibold text-white">Simpan</button>
                      <button type="button" onClick={() => setEditingCategoryId(null)} className="border border-[#dfe5dc] px-3 py-1.5">Batal</button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-start justify-between gap-3">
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
                      <button type="button" onClick={() => startEditCategory(category)} className="border border-[#dfe5dc] bg-white p-1 text-[#4b5850]" title="Edit kategori"><Pencil className="h-3.5 w-3.5" /></button>
                      <button type="button" onClick={() => toggleCategory(category)} className="border border-[#dfe5dc] bg-white px-2 py-1 text-[10px]">{category.is_active ? 'Nonaktifkan' : 'Aktifkan'}</button>
                      <button type="button" onClick={() => deleteCategory(category)} className="bg-white p-1 text-[#9b453a]"><Trash2 className="h-3.5 w-3.5" /></button>
                    </div>
                  </div>
                )}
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
                  <option value="student_card" disabled={usedRequirementTypes.has('student_card')}>Kartu mahasiswa</option>
                  <option value="paper" disabled={usedRequirementTypes.has('paper')}>Makalah PDF</option>
                </select>
                <button className="bg-[#263a30] px-3 py-2 font-semibold text-white">+ Tambah persyaratan</button>
                <p className="text-[10px] text-[#78827c]">Kategori dapat memiliki banyak dokumen custom, tetapi hanya satu kartu mahasiswa dan satu makalah.</p>
              </form>
              <ul className="mt-3 space-y-2">
                {requirements.map((requirement) => (
                  <li key={requirement.id} className="border-b border-[#edf0eb] pb-2">
                    {editingRequirementId === requirement.id && requirementEdit ? (
                      <div className="grid gap-2">
                        <input value={requirementEdit.label} onChange={(e) => setRequirementEdit({ ...requirementEdit, label: e.target.value })} className="border border-[#dfe5dc] p-2" placeholder="Label" />
                        <select value={requirementEdit.requirement_type} onChange={(e) => setRequirementEdit({ ...requirementEdit, requirement_type: e.target.value as RequirementFormState['requirement_type'] })} className="border border-[#dfe5dc] p-2">
                          <option value="custom">Dokumen custom</option>
                          <option value="student_card">Kartu mahasiswa</option>
                          <option value="paper">Makalah PDF</option>
                        </select>
                        <select value={requirementEdit.mimePreset} onChange={(e) => setRequirementEdit({ ...requirementEdit, mimePreset: e.target.value as RequirementFormState['mimePreset'] })} className="border border-[#dfe5dc] p-2">
                          <option value="pdf">PDF saja</option>
                          <option value="pdf_image">PDF / JPG / PNG</option>
                        </select>
                        <input type="number" min="1" value={requirementEdit.max_file_size} onChange={(e) => setRequirementEdit({ ...requirementEdit, max_file_size: e.target.value })} className="border border-[#dfe5dc] p-2" placeholder="Ukuran maksimal (byte)" />
                        <label><input type="checkbox" checked={requirementEdit.is_required} onChange={(e) => setRequirementEdit({ ...requirementEdit, is_required: e.target.checked })} /> <span className="ml-1">Wajib</span></label>
                        <label><input type="checkbox" checked={requirementEdit.is_active} onChange={(e) => setRequirementEdit({ ...requirementEdit, is_active: e.target.checked })} /> <span className="ml-1">Aktif</span></label>
                        <div className="flex gap-2">
                          <button type="button" onClick={saveRequirement} className="bg-[#263a30] px-3 py-1.5 font-semibold text-white">Simpan</button>
                          <button type="button" onClick={() => { setEditingRequirementId(null); setRequirementEdit(null) }} className="border border-[#dfe5dc] px-3 py-1.5">Batal</button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-center justify-between gap-2">
                        <span>
                          {requirement.label}{' '}
                          <small className="text-[#78827c]">({requirement.requirement_type}
                          {requirement.is_required ? ', wajib' : ', opsional'}
                          {requirement.is_active ? '' : ', nonaktif'})</small>
                        </span>
                        <div className="flex shrink-0 gap-1">
                          <button type="button" onClick={() => startEditRequirement(requirement)} className="border border-[#dfe5dc] bg-white p-1 text-[#4b5850]" title="Edit persyaratan"><Pencil className="h-3 w-3" /></button>
                          <button type="button" onClick={() => toggleRequirement(requirement)} className="border border-[#dfe5dc] bg-white px-1.5 py-0.5 text-[10px]">{requirement.is_active ? 'Nonaktifkan' : 'Aktifkan'}</button>
                          <button type="button" onClick={() => deleteRequirement(requirement)} className="text-[#9b453a]">Hapus</button>
                        </div>
                      </div>
                    )}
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
