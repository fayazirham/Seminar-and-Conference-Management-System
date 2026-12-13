import { useEffect, useState, type FormEvent } from 'react'
import { supabase } from '../../../../lib/supabase/client'
import { useAuth } from '../../../auth/context/auth-context'

export function ParticipantProfilePage() {
  const { profile } = useAuth()
  const [fullName, setFullName] = useState('')
  const [nimNip, setNimNip] = useState('')
  const [phone, setPhone] = useState('')
  const [institution, setInstitution] = useState('')
  const [saving, setSaving] = useState(false)
  const [savedMsg, setSavedMsg] = useState<string | null>(null)

  useEffect(() => {
    if (!profile) return
    setFullName(profile.full_name || '')
    setNimNip(profile.student_or_employee_number || '')
    setPhone(profile.phone || '')
    setInstitution(profile.institution || '')
  }, [profile])

  async function handleSaveProfile(e: FormEvent) {
    e.preventDefault()
    if (!supabase || !profile?.id) return

    setSaving(true)
    const { error } = await supabase
      .from('profiles')
      .update({
        full_name: fullName.trim(),
        student_or_employee_number: nimNip.trim() || null,
        phone: phone.trim() || null,
        institution: institution.trim() || null,
      })
      .eq('id', profile.id)

    setSaving(false)
    if (error) {
      setSavedMsg(`Gagal menyimpan profil: ${error.message}`)
    } else {
      setSavedMsg('Biodata akademik peserta berhasil disimpan ke database!')
    }
  }

  return (
    <section className="space-y-6">
      <div className="max-w-3xl space-y-5 rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-bold text-slate-900">
                Biodata & Identitas Akademik Peserta
              </h2>
              <span className="spec-badge spec-utama">
                [Utama-D: Nama, NIM/NIP, Email, Telepon, Institusi]
              </span>
            </div>
            <p className="mt-0.5 text-xs text-slate-500">
              Data ini otomatis digunakan pada formulir pendaftaran kegiatan, E-Ticket, dan
              pencetakan nama pada sertifikat.
            </p>
          </div>
        </div>

        {savedMsg && (
          <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-900">
            {savedMsg}
          </div>
        )}

        <form onSubmit={handleSaveProfile} className="space-y-4 text-xs">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-semibold text-slate-700">
                Nama Lengkap & Gelar (Untuk Sertifikat)
              </label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 focus:border-blue-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-700">NIM / NIP / NIDN</label>
              <input
                type="text"
                required
                value={nimNip}
                onChange={(e) => setNimNip(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono focus:border-blue-600 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-semibold text-slate-700">
                Alamat Email Terdaftar
              </label>
              <input
                type="email"
                disabled
                value={profile?.email || ''}
                className="w-full cursor-not-allowed rounded-lg border border-slate-200 bg-slate-100 px-3 py-2 text-slate-500"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-700">
                Nomor Telepon / WhatsApp
              </label>
              <input
                type="text"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono focus:border-blue-600 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block font-semibold text-slate-700">
              Program Studi / Fakultas / Institusi
            </label>
            <input
              type="text"
              required
              value={institution}
              onChange={(e) => setInstitution(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 focus:border-blue-600 focus:outline-none"
            />
          </div>

          <div className="flex justify-end border-t border-slate-100 pt-3">
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-blue-700 px-5 py-2.5 font-semibold text-white shadow-sm transition hover:bg-blue-800 disabled:opacity-50"
            >
              {saving ? 'Menyimpan...' : 'Simpan Perubahan Profil'}
            </button>
          </div>
        </form>
      </div>
    </section>
  )
}