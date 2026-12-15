import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { BadgeCheck, ShieldAlert } from 'lucide-react'
import { supabase } from '../../../lib/supabase/client'
import { useLanguage } from '../../../shared/i18n/language-context'

interface VerificationResult {
  certificate_number: string
  issued_at: string
  participant_name: string
  event_title: string
  category_name: string | null
}

type VerificationState = 'loading' | 'valid' | 'invalid' | 'error'

export function VerifyCertificatePage() {
  const { code } = useParams<{ code: string }>()
  const { locale, t } = useLanguage()
  const [state, setState] = useState<VerificationState>('loading')
  const [certificate, setCertificate] = useState<VerificationResult | null>(null)

  useEffect(() => {
    let active = true

    async function verify() {
      setState('loading')
      setCertificate(null)

      if (!supabase || !code) {
        if (active) setState('error')
        return
      }

      const { data, error } = await supabase.rpc('verify_certificate', { cert_code: code })
      if (!active) return

      if (error) {
        setState('error')
        return
      }

      const result = (data as VerificationResult[] | null)?.[0]
      if (!result) {
        setState('invalid')
        return
      }

      setCertificate(result)
      setState('valid')
    }

    void verify()
    return () => {
      active = false
    }
  }, [code])

  const issuedAt = certificate
    ? new Date(certificate.issued_at).toLocaleDateString(locale === 'id' ? 'id-ID' : 'en-US', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      })
    : null

  return (
    <main className="mx-auto flex min-h-[70vh] max-w-3xl items-center px-4 py-12">
      <section className="w-full rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-10">
        {state === 'loading' ? (
          <div className="py-8 text-center">
            <p className="text-sm font-semibold text-slate-800">{t('certificate.verify.loading')}</p>
          </div>
        ) : state === 'valid' && certificate ? (
          <>
            <div className="flex flex-col items-center text-center">
              <BadgeCheck className="h-14 w-14 text-emerald-600" aria-hidden="true" />
              <p className="mt-4 text-xs font-bold uppercase tracking-[0.2em] text-emerald-700">
                {t('certificate.verify.validBadge')}
              </p>
              <h1 className="mt-2 text-2xl font-bold text-slate-900 sm:text-3xl">
                {t('certificate.verify.validTitle')}
              </h1>
              <p className="mt-2 max-w-xl text-sm leading-relaxed text-slate-600">
                {t('certificate.verify.validDescription')}
              </p>
            </div>

            <dl className="mt-8 grid gap-4 rounded-xl bg-slate-50 p-5 text-sm sm:grid-cols-2 sm:p-6">
              <div>
                <dt className="text-xs font-medium text-slate-500">{t('certificate.verify.number')}</dt>
                <dd className="mt-1 break-all font-mono font-semibold text-slate-900">
                  {certificate.certificate_number}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-slate-500">{t('certificate.verify.issuedAt')}</dt>
                <dd className="mt-1 font-semibold text-slate-900">{issuedAt}</dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-slate-500">{t('certificate.verify.participant')}</dt>
                <dd className="mt-1 font-semibold text-slate-900">{certificate.participant_name}</dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-slate-500">{t('certificate.verify.event')}</dt>
                <dd className="mt-1 font-semibold text-slate-900">{certificate.event_title}</dd>
              </div>
              {certificate.category_name && (
                <div>
                  <dt className="text-xs font-medium text-slate-500">{t('certificate.verify.category')}</dt>
                  <dd className="mt-1 font-semibold text-slate-900">{certificate.category_name}</dd>
                </div>
              )}
            </dl>
          </>
        ) : (
          <div className="flex flex-col items-center py-4 text-center">
            <ShieldAlert
              className={`h-14 w-14 ${state === 'invalid' ? 'text-amber-600' : 'text-rose-600'}`}
              aria-hidden="true"
            />
            <h1 className="mt-4 text-2xl font-bold text-slate-900">
              {state === 'invalid'
                ? t('certificate.verify.invalidTitle')
                : t('certificate.verify.errorTitle')}
            </h1>
            <p className="mt-2 max-w-xl text-sm leading-relaxed text-slate-600">
              {state === 'invalid'
                ? t('certificate.verify.invalidDescription')
                : t('certificate.verify.errorDescription')}
            </p>
            {code && (
              <p className="mt-5 rounded-lg bg-slate-100 px-4 py-2 font-mono text-xs text-slate-700">
                {t('certificate.verify.code')}: {code}
              </p>
            )}
          </div>
        )}

        <div className="mt-8 flex justify-center border-t border-slate-100 pt-5">
          <Link
            to="/events"
            className="rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-700"
          >
            {t('certificate.verify.backToEvents')}
          </Link>
        </div>
      </section>
    </main>
  )
}
