import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react'
import { Save } from 'lucide-react'
import { supabase } from '../../../../lib/supabase/client'
import type { CertificateBorderStyle, CertificateTemplateRow } from '../../../../shared/types/db'
import { useLanguage } from '../../../../shared/i18n/language-context'

interface TemplateForm {
  name: string
  description: string
  background_color: string
  primary_color: string
  secondary_color: string
  text_color: string
  border_style: CertificateBorderStyle
  institution_name: string
  title_text: string
  subtitle_text: string
  issuer_name: string
  logo_url: string
  signature_url: string
}

const defaultTemplate: TemplateForm = {
  name: 'Sertifikat Hijau FST',
  description: 'Template default SeminarHub.',
  background_color: '#FCFDFB',
  primary_color: '#263A30',
  secondary_color: '#6F8B21',
  text_color: '#182321',
  border_style: 'double',
  institution_name: 'FAKULTAS SAINS DAN TEKNOLOGI • SEMINARHUB',
  title_text: 'SERTIFIKAT PENGHARGAAN',
  subtitle_text: 'Diberikan kepada:',
  issuer_name: 'Dekanat Fakultas Sains & Teknologi',
  logo_url: '',
  signature_url: '',
}

const inputCls =
  'rounded-lg border border-slate-700 bg-slate-950/80 p-2 text-slate-100 placeholder-slate-500 outline-none focus:border-sky-500'

function toForm(template: CertificateTemplateRow): TemplateForm {
  return {
    name: template.name,
    description: template.description || '',
    background_color: template.background_color,
    primary_color: template.primary_color,
    secondary_color: template.secondary_color,
    text_color: template.text_color,
    border_style: template.border_style,
    institution_name: template.institution_name || defaultTemplate.institution_name,
    title_text: template.title_text,
    subtitle_text: template.subtitle_text,
    issuer_name: template.issuer_name,
    logo_url: template.logo_url || '',
    signature_url: template.signature_url || '',
  }
}

export function AdminCertificateTemplatesPage() {
  const { t } = useLanguage()
  const [form, setForm] = useState<TemplateForm>(defaultTemplate)
  const [templateId, setTemplateId] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState<string | null>(null)

  useEffect(() => {
    async function loadTemplate() {
      if (!supabase) return
      const { data, error } = await supabase
        .from('certificate_templates')
        .select('*')
        .eq('is_default', true)
        .maybeSingle()
      if (error) setMessage(`Gagal memuat template: ${error.message}`)
      if (data) {
        setTemplateId(data.id)
        setForm(toForm(data as CertificateTemplateRow))
      }
      setLoading(false)
    }
    void loadTemplate()
  }, [])

  async function uploadAsset(event: ChangeEvent<HTMLInputElement>, field: 'logo_url' | 'signature_url') {
    const file = event.target.files?.[0]
    if (!supabase || !file) return
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setMessage('Asset harus berupa JPG, PNG, atau WebP.')
      return
    }
    if (file.size > 5 * 1024 * 1024) {
      setMessage('Ukuran asset maksimal 5 MB.')
      return
    }
    const extension = file.name.split('.').pop()?.toLowerCase() || 'png'
    const path = `templates/${crypto.randomUUID()}.${extension}`
    const { error } = await supabase.storage
      .from('certificate-assets')
      .upload(path, file, { upsert: true, contentType: file.type })
    if (error) {
      setMessage(`Gagal mengunggah asset: ${error.message}`)
      return
    }
    const { data } = supabase.storage.from('certificate-assets').getPublicUrl(path)
    setForm((current) => ({ ...current, [field]: data.publicUrl }))
  }

  async function saveTemplate(event: FormEvent) {
    event.preventDefault()
    if (!supabase) return
    setSaving(true)
    setMessage(null)
    const payload = {
      ...form,
      description: form.description.trim() || null,
      logo_url: form.logo_url || null,
      signature_url: form.signature_url || null,
      is_default: true,
      is_active: true,
      updated_at: new Date().toISOString(),
    }
    const result = templateId
      ? await supabase.from('certificate_templates').update(payload).eq('id', templateId)
      : await supabase.from('certificate_templates').insert(payload).select('id').single()
    if (result.error) {
      setMessage(`Gagal menyimpan template: ${result.error.message}`)
    } else {
      if (!templateId && result.data) setTemplateId(result.data.id)
      setMessage('Template default berhasil disimpan.')
    }
    setSaving(false)
  }

  const borderStyle = form.border_style === 'double' ? 'double' : form.border_style === 'simple' ? 'solid' : 'none'

  const isErrorMessage =
    message !== null &&
    (message.startsWith('Gagal') || message.startsWith('Asset harus') || message.startsWith('Ukuran'))

  return (
    <section className="workspace-page">
      <p className="eyebrow">{t('admin.shell.navTemplates')}</p>
      <div className="page-heading-row">
        <div>
          <h1 className="workspace-title">{t('admin.templates.title')}</h1>
          <p className="muted-copy">{t('admin.templates.description')}</p>
        </div>
      </div>

      {message && (
        <div
          className={`mt-4 rounded-xl border px-3.5 py-2.5 text-xs ${
            isErrorMessage
              ? 'border-rose-500/40 bg-rose-500/10 text-rose-300'
              : 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
          }`}
        >
          {message}
        </div>
      )}

      {loading ? (
        <div className="mt-7 p-8 text-center text-xs text-slate-400">Memuat template...</div>
      ) : (
        <div className="mt-7 grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(380px,0.9fr)]">
          <form
            onSubmit={saveTemplate}
            className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900/75 p-5 text-xs backdrop-blur"
          >
            <label className="grid gap-1 font-semibold text-slate-300">
              Nama template
              <input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className={inputCls}
              />
            </label>
            <label className="grid gap-1 font-semibold text-slate-300">
              Deskripsi
              <textarea
                rows={2}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                className={inputCls}
              />
            </label>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {(['background_color', 'primary_color', 'secondary_color', 'text_color'] as const).map((field) => (
                <label key={field} className="grid gap-1 font-semibold capitalize text-slate-300">
                  {field.replace('_color', '').replace('_', ' ')}
                  <input
                    type="color"
                    value={form[field]}
                    onChange={(e) => setForm({ ...form, [field]: e.target.value })}
                    className="h-10 w-full cursor-pointer rounded-lg border border-slate-700 bg-slate-950 p-1"
                  />
                </label>
              ))}
            </div>

            <label className="grid gap-1 font-semibold text-slate-300">
              Gaya border
              <select
                value={form.border_style}
                onChange={(e) => setForm({ ...form, border_style: e.target.value as CertificateBorderStyle })}
                className={inputCls}
              >
                <option value="none">Tanpa border</option>
                <option value="simple">Simple</option>
                <option value="double">Double</option>
              </select>
            </label>

            <label className="grid gap-1 font-semibold text-slate-300">
              Nama lembaga
              <input
                required
                value={form.institution_name}
                onChange={(e) => setForm({ ...form, institution_name: e.target.value })}
                className={inputCls}
              />
            </label>
            <label className="grid gap-1 font-semibold text-slate-300">
              Judul sertifikat
              <input
                required
                value={form.title_text}
                onChange={(e) => setForm({ ...form, title_text: e.target.value })}
                className={inputCls}
              />
            </label>
            <label className="grid gap-1 font-semibold text-slate-300">
              Subjudul
              <input
                required
                value={form.subtitle_text}
                onChange={(e) => setForm({ ...form, subtitle_text: e.target.value })}
                className={inputCls}
              />
            </label>
            <label className="grid gap-1 font-semibold text-slate-300">
              Nama penerbit / penandatangan
              <input
                required
                value={form.issuer_name}
                onChange={(e) => setForm({ ...form, issuer_name: e.target.value })}
                className={inputCls}
              />
            </label>

            <div className="grid gap-3 sm:grid-cols-2">
              {(['logo_url', 'signature_url'] as const).map((field) => (
                <label key={field} className="grid gap-1.5 font-semibold text-slate-300">
                  {field === 'logo_url' ? 'Logo' : 'Tanda tangan'}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(e) => uploadAsset(e, field)}
                    className="w-full text-xs text-slate-300 file:mr-2.5 file:rounded-lg file:border-0 file:bg-blue-600 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white hover:file:bg-blue-500"
                  />
                  {form[field] && (
                    <img
                      src={form[field]}
                      alt="Preview asset"
                      className="h-16 max-w-full rounded-lg border border-slate-700 bg-slate-950/60 object-contain object-left p-1"
                    />
                  )}
                </label>
              ))}
            </div>

            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 font-semibold text-white transition hover:bg-blue-500 disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5" /> {saving ? 'Menyimpan...' : 'Simpan Template Default'}
            </button>
          </form>

          <div className="rounded-2xl border border-slate-800 bg-slate-900/75 p-5 backdrop-blur">
            <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-400">Preview</p>
            <div
              className="rounded-lg border-4 p-8 text-center shadow-lg"
              style={{ backgroundColor: form.background_color, borderColor: form.primary_color, borderStyle }}
            >
              {form.logo_url && (
                <img src={form.logo_url} alt="Logo" className="mx-auto mb-4 h-16 max-w-[180px] object-contain" />
              )}
              <p
                className="text-[10px] font-bold uppercase tracking-[0.25em]"
                style={{ color: form.secondary_color }}
              >
                {form.institution_name}
              </p>
              <h2 className="mt-3 text-2xl font-bold" style={{ color: form.text_color }}>
                {form.title_text}
              </h2>
              <p className="mt-6 text-xs" style={{ color: form.text_color }}>
                {form.subtitle_text}
              </p>
              <p
                className="mt-2 border-b pb-2 text-xl font-bold"
                style={{ color: form.primary_color, borderColor: form.primary_color }}
              >
                Nama Peserta
              </p>
              <p className="mt-4 text-xs" style={{ color: form.text_color }}>
                Atas partisipasi aktif dalam kegiatan akademik &quot;Nama Kegiatan&quot;.
              </p>
              <div
                className="mt-8 flex items-end justify-between gap-3 border-t pt-4 text-xs"
                style={{ borderColor: `${form.primary_color}40`, color: form.text_color }}
              >
                <div className="h-16 w-16 border p-1" style={{ borderColor: form.primary_color }}>
                  QR
                </div>
                <div className="text-center">
                  {form.signature_url && (
                    <img
                      src={form.signature_url}
                      alt="Tanda tangan"
                      className="mx-auto h-12 max-w-[120px] object-contain"
                    />
                  )}
                  <div className="mt-3 border-t px-4 pt-1 font-semibold" style={{ borderColor: form.primary_color }}>
                    {form.issuer_name}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  )
}