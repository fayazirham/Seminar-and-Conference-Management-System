import { useEffect, useState } from 'react'
import { supabase } from '../../../../lib/supabase/client'
import { useAuth } from '../../../auth/context/auth-context'
import { CertificatePreviewModal } from '../../../../shared/components/CertificatePreviewModal'
import type { RegistrationRow } from '../../../admin/types'
import { useLanguage } from '../../../../shared/i18n/language-context'

export function ParticipantCertificatesPage() {
  const { profile } = useAuth()
  const { t } = useLanguage()
  const [certRegistrations, setCertRegistrations] = useState<RegistrationRow[]>([])
  const [previewReg, setPreviewReg] = useState<RegistrationRow | null>(null)

  useEffect(() => {
    async function loadCerts() {
      if (!supabase || !profile?.id) return
      const { data } = await supabase
        .from('registration')
        .select(
          '*, profiles:participant_id(id, full_name, email, institution), events:event_id(id, title, starts_at, categories(name)), registration_category:registration_category_id(name), certificates!inner(*)'
        )
        .eq('participant_id', profile.id)
        .order('registered_at', { ascending: false })

      const registrations = (data as unknown as (RegistrationRow & {
        registration_category?: { name: string } | null
      })[]) || []
      setCertRegistrations(
        registrations.map((registration) => ({
          ...registration,
          registration_category_name:
            registration.registration_category_name || registration.registration_category?.name || 'Peserta Umum',
        }))
      )
    }
    loadCerts()
  }, [profile?.id])

  return (
    <section className="space-y-6">
      <div className="space-y-4 rounded-2xl border border-sky-400/15 bg-slate-900/75 p-5 shadow-lg shadow-black/20 backdrop-blur">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-sky-400/15 pb-3">
          <div>
            <h2 className="text-base font-bold text-white">
              {t('participant.certificates.title')}
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              {t('participant.certificates.description')}
            </p>
          </div>
        </div>

        {certRegistrations.length === 0 ? (
          <div className="rounded-xl border border-dashed border-sky-400/20 bg-slate-950/60 p-8 text-center text-xs text-slate-400">
            {t('participant.certificates.empty')}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {certRegistrations.map((reg) => {
              const cert = Array.isArray(reg.certificates)
                ? reg.certificates[0]
                : reg.certificates
              if (!cert) return null

              const normalizedReg: RegistrationRow = {
                ...reg,
                certificates: cert,
              }
              const eventTitle = normalizedReg.events?.title || '-'
              const eventDate = normalizedReg.events?.starts_at
                ? new Date(normalizedReg.events.starts_at).toLocaleDateString('id-ID', {
                    day: 'numeric',
                    month: 'long',
                    year: 'numeric',
                  })
                : '-'

              return (
                <div
                  key={reg.id}
                  className="flex flex-col justify-between space-y-4 rounded-xl border border-slate-800 bg-[#0b1224] p-5 text-xs transition hover:border-sky-400/35"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="rounded-full border border-emerald-400/30 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300">
                        ✓ Sertifikat Resmi
                      </span>
                      <span className="font-mono font-bold text-sky-400">
                        {cert.certificate_number}
                      </span>
                    </div>
                    <h3 className="text-sm font-bold text-white">
                      {eventTitle}
                    </h3>
                    <div className="font-mono text-[11px] text-slate-400">
                      Tanggal kegiatan: {eventDate}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      Kategori pendaftaran: {normalizedReg.registration_category_name}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 border-t border-slate-800 pt-3">
                    <span className="font-mono text-[10px] text-slate-400">
                      Kode QR: {cert.verification_code}
                    </span>
                    <button
                      type="button"
                      onClick={() => setPreviewReg(normalizedReg)}
                      className="rounded-lg bg-blue-600 px-3.5 py-2 font-semibold text-white shadow-sm transition hover:bg-blue-500"
                    >
                      {t('participant.certificates.view')}
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>

      <CertificatePreviewModal
        registration={previewReg}
        onClose={() => setPreviewReg(null)}
      />
    </section>
  )
}
