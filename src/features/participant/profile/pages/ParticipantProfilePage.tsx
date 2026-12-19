import { useEffect, useState, type FormEvent } from 'react'
import { supabase } from '../../../../lib/supabase/client'
import { useAuth } from '../../../auth/context/auth-context'

const inputCls =
  'w-full rounded-lg border border-slate-700 bg-slate-950/80 px-3 py-2 text-slate-100 placeholder-slate-500 outline-none focus:border-sky-500'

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
      <div className="max-w-3xl space-y-5 rounded-2xl border border-sky-400/15 bg-slate-900/75 p-5 shadow-lg shadow-black/20 backdrop-blur sm:p-6">
        <div className="flex items-center justify-between border-b border-sky-400/15 pb-3">
          <div>
            <h2 className="text-base font-bold text-white">
              Biodata & Identitas Akademik Peserta
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Data ini otomatis digunakan pada formulir pendaftaran kegiatan, E-Ticket, dan
              pencetakan nama pada sertifikat.
            </p>
          </div>
        </div>

        {savedMsg && (
          <div className="rounded-xl border border-emerald-400/30 bg-emerald-500/15 px-3.5 py-2.5 text-xs font-medium text-emerald-300">
            {savedMsg}
          </div>
        )}

        <form onSubmit={handleSaveProfile} className="space-y-4 text-xs">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-semibold text-slate-300">
                Nama Lengkap & Gelar (Untuk Sertifikat)
              </label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className={inputCls}
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-300">NIM / NIP / NIDN</label>
              <input
                type="text"
                required
                value={nimNip}
                onChange={(e) => setNimNip(e.target.value)}
                className={`${inputCls} font-mono`}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-semibold text-slate-300">
                Alamat Email Terdaftar
              </label>
              <input
                type="email"
                disabled
                value={profile?.email || ''}
                className="w-full cursor-not-allowed rounded-lg border border-slate-800 bg-slate-900 px-3 py-2 text-slate-500"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-300">
                Nomor Telepon / WhatsApp
              </label>
              <input
                type="text"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className={`${inputCls} font-mono`}
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block font-semibold text-slate-300">
              Program Studi / Fakultas / Institusi
            </label>
            <input
              type="text"
              required
              value={institution}
              onChange={(e) => setInstitution(e.target.value)}
              className={inputCls}
            />
          </div>

          <div className="flex justify-end border-t border-slate-800 pt-3">
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-blue-600 px-5 py-2.5 font-semibold text-white shadow-sm transition hover:bg-blue-500 disabled:opacity-50"
            >
              {saving ? 'Menyimpan...' : 'Simpan Perubahan Profil'}
            </button>
          </div>
        </form>
      </div>
    </section>
  )
}