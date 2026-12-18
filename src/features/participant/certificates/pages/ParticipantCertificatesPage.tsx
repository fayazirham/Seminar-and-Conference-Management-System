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
          '*, profiles:participant_id(id, full_name, email, institution), events:event_id(id, title, starts_at, categories(name)), certificates!inner(*)'
        )
        .eq('participant_id', profile.id)
        .order('registered_at', { ascending: false })

      setCertRegistrations((data as unknown as RegistrationRow[]) || [])
    }
    loadCerts()
  }, [profile?.id])

  return (
    <section className="space-y-6">
      <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <div>
            <div className="flex flex-wrap items-center gap-1.5">
              <h2 className="text-base font-bold text-slate-900">
                 {t('participant.certificates.title')}
              </h2>
              <span className="spec-badge spec-utama">[Utama-J: Sertifikat Digital]</span>
              <span className="spec-badge spec-bonus">[Bonus-E: QR Code]</span>
              <span className="spec-badge spec-bonus">[Bonus-J: Download PDF]</span>
            </div>
            <p className="mt-0.5 text-xs text-slate-500">
              {t('participant.certificates.description')}
            </p>
          </div>
        </div>

        {certRegistrations.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-xs text-slate-500">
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

              return (
                <div
                  key={reg.id}
                  className="flex flex-col justify-between space-y-4 rounded-xl border border-slate-200 bg-gradient-to-br from-white to-blue-50/40 p-5 text-xs shadow-sm"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
                        ✓ Sertifikat Resmi
                      </span>
                      <span className="font-mono font-bold text-blue-700">
                        {cert.certificate_number}
                      </span>
                    </div>
                    <h3 className="text-sm font-bold text-slate-900">
                      {reg.events?.title || '-'}
                    </h3>
                    <div className="font-mono text-[11px] text-slate-500">
                      Tanggal:{' '}
                      {reg.events?.starts_at
                        ? new Date(reg.events.starts_at).toLocaleDateString('id-ID')
                        : '-'}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 border-t border-slate-200/80 pt-3">
                    <span className="font-mono text-[10px] text-slate-500">
                      Kode QR: {cert.verification_code}
                    </span>
                    <button
                      type="button"
                      onClick={() => setPreviewReg(normalizedReg)}
                      className="rounded-lg bg-blue-700 px-3.5 py-2 font-semibold text-white shadow-sm transition hover:bg-blue-800"
                    >
                       🎓 {t('participant.certificates.view')}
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
