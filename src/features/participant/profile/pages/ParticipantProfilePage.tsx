import { useEffect, useState, type FormEvent } from 'react'
import { supabase } from '../../../../lib/supabase/client'
import { useAuth } from '../../../auth/context/auth-context'
import { useLanguage } from '../../../../shared/i18n/language-context'

export function ParticipantProfilePage() {
  const { profile, refreshProfile } = useAuth()
  const { t } = useLanguage()
  const [fullName, setFullName] = useState('')
  const [nimNip, setNimNip] = useState('')
  const [phone, setPhone] = useState('')
  const [institution, setInstitution] = useState('')
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null)
  const [avatarBusy, setAvatarBusy] = useState(false)
  const [saving, setSaving] = useState(false)
  const [savedMsg, setSavedMsg] = useState<string | null>(null)

  useEffect(() => {
    if (!profile) return
    setFullName(profile.full_name || '')
    setNimNip(profile.student_or_employee_number || '')
    setPhone(profile.phone || '')
    setInstitution(profile.institution || '')
    setAvatarUrl(profile.avatar_url || null)
  }, [profile])

  async function handleAvatarUpload(file: File) {
    if (!supabase || !profile?.id) return
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setSavedMsg('Foto harus berformat JPG, PNG, atau WebP.')
      return
    }
    if (file.size > 5 * 1024 * 1024) {
      setSavedMsg('Ukuran foto maksimal 5 MB.')
      return
    }

    setAvatarBusy(true)
    const extension = file.name.split('.').pop()?.toLowerCase() || 'jpg'
    const path = `${profile.id}/${crypto.randomUUID()}.${extension}`
    const { error: uploadError } = await supabase.storage
      .from('profile-avatars')
      .upload(path, file, { upsert: true, contentType: file.type })
    if (uploadError) {
      setSavedMsg(`Gagal mengunggah foto: ${uploadError.message}`)
      setAvatarBusy(false)
      return
    }

    const { data } = supabase.storage.from('profile-avatars').getPublicUrl(path)
    const { error: profileError } = await supabase
      .from('profiles')
      .update({ avatar_url: data.publicUrl })
      .eq('id', profile.id)
    setAvatarBusy(false)
    if (profileError) {
      setSavedMsg(`Foto terunggah, tetapi profil gagal diperbarui: ${profileError.message}`)
      return
    }
    setAvatarUrl(data.publicUrl)
    await refreshProfile()
    setSavedMsg(t('participant.profile.changePhoto'))
  }

  async function handleAvatarDelete() {
    if (!supabase || !profile?.id) return
    setAvatarBusy(true)
    const { error } = await supabase
      .from('profiles')
      .update({ avatar_url: null })
      .eq('id', profile.id)
    setAvatarBusy(false)
    if (error) {
      setSavedMsg(`Gagal menghapus foto profil: ${error.message}`)
      return
    }
    setAvatarUrl(null)
    await refreshProfile()
    setSavedMsg(t('participant.profile.deletePhoto'))
  }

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
      setSavedMsg(t('participant.profile.save'))
    }
  }

  return (
    <section className="space-y-6">
      <div className="max-w-3xl space-y-5 rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-bold text-slate-900">
                {t('participant.profile.title')}
              </h2>
              <span className="spec-badge spec-utama">
                [Utama-D: Nama, NIM/NIP, Email, Telepon, Institusi]
              </span>
            </div>
            <p className="mt-0.5 text-xs text-slate-500">
              {t('participant.profile.description')}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
          {avatarUrl ? (
            <img src={avatarUrl} alt={fullName || 'Foto profil'} className="h-20 w-20 rounded-full object-cover ring-2 ring-blue-200" />
          ) : (
            <div className="flex h-20 w-20 items-center justify-center rounded-full bg-blue-100 text-xl font-bold text-blue-800 ring-2 ring-blue-200">
              {(fullName || 'P').split(' ').slice(0, 2).map((word) => word[0]).join('').toUpperCase()}
            </div>
          )}
          <div className="space-y-2">
            <div>
              <h3 className="text-sm font-bold text-slate-900">{t('participant.profile.photo')}</h3>
              <p className="text-[11px] text-slate-500">JPG, PNG, atau WebP. Maksimal 5 MB.</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <label className="cursor-pointer rounded-lg bg-blue-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-800">
                {avatarUrl ? t('participant.profile.changePhoto') : t('participant.profile.choosePhoto')}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  disabled={avatarBusy}
                  onChange={(event) => {
                    const file = event.target.files?.[0]
                    if (file) handleAvatarUpload(file)
                  }}
                />
              </label>
              {avatarUrl && (
                <button
                  type="button"
                  disabled={avatarBusy}
                  onClick={handleAvatarDelete}
                  className="rounded-lg border border-rose-300 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-800 hover:bg-rose-100 disabled:opacity-50"
                >
                  {t('participant.profile.deletePhoto')}
                </button>
              )}
            </div>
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
                {t('auth.fullName')}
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
              <label className="mb-1 block font-semibold text-slate-700">{t('auth.studentNumber')}</label>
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
                {t('auth.email')}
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
                {t('auth.phone')}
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
              {t('auth.institution')}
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
              {saving ? t('ui.loading') : t('participant.profile.save')}
            </button>
          </div>
        </form>
      </div>
    </section>
  )
}
