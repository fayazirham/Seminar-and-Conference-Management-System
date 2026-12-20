import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../../../lib/supabase/client'
import { useLanguage } from '../../../shared/i18n/language-context'

export function ForgotPasswordPage() {
  const { t } = useLanguage()
  const [email, setEmail] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [sent, setSent] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (!supabase) return

    setSubmitting(true)
    setErrorMsg(null)

    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/reset-password`,
    })

    if (error) {
      setErrorMsg(error.message)
    } else {
      setSent(true)
    }
    setSubmitting(false)
  }

  return (
    <div className="relative flex min-h-[calc(100vh-65px)] items-center justify-center px-4 py-8">
      <div className="w-full max-w-md space-y-6 rounded-3xl border border-sky-400/25 bg-slate-900/80 p-8 shadow-2xl shadow-blue-950/90 backdrop-blur-2xl">
        <div>
          <h2 className="text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
            {t('auth.forgotTitle')}
          </h2>
          <p className="mt-1.5 text-xs text-slate-400 sm:text-sm">
            {t('auth.forgotDescription')}
          </p>
        </div>

        {errorMsg && (
          <div className="rounded-xl border border-rose-400/30 bg-rose-950/60 px-4 py-3 text-xs text-rose-200">
            {errorMsg}
          </div>
        )}

        {sent ? (
          <div className="space-y-4">
            <div className="rounded-xl border border-sky-400/30 bg-blue-950/60 px-4 py-3 text-xs text-sky-200">
              {t('auth.forgotSent')}
            </div>
            <Link
              to="/login"
              className="block rounded-xl bg-blue-600 px-5 py-3 text-center text-sm font-bold text-white transition hover:bg-blue-500"
            >
              {t('auth.forgotBack')}
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-300">
                {t('auth.email')}
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="nama@mhs.fst.ac.id"
                className="w-full rounded-xl border border-slate-700/80 bg-slate-900/90 px-4 py-3 text-sm text-white placeholder-slate-500 transition focus:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-400/20"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-5 py-3.5 text-sm font-bold text-white shadow-lg shadow-blue-600/30 ring-1 ring-sky-300/30 transition hover:from-blue-500 hover:to-indigo-500 disabled:opacity-50"
            >
              {submitting
                ? t('auth.forgotSending')
                : t('auth.forgotSubmit')}
            </button>
          </form>
        )}

        <Link
          to="/login"
          className="block text-center text-xs font-semibold text-sky-400 transition hover:text-sky-300"
        >
          {t('auth.forgotBack')}
        </Link>
      </div>
    </div>
  )
}
