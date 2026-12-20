import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase } from '../../../lib/supabase/client'
import { useLanguage } from '../../../shared/i18n/language-context'

export function ResetPasswordPage() {
  const navigate = useNavigate()
  const { locale: lang, t } = useLanguage()
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [checkingSession, setCheckingSession] = useState(true)
  const [sessionValid, setSessionValid] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [successMsg, setSuccessMsg] = useState<string | null>(null)

  useEffect(() => {
    const timer = setTimeout(() => {
      if (!supabase) {
        setCheckingSession(false)
        return
      }
      supabase.auth.getSession().then(({ data }) => {
        setSessionValid(Boolean(data.session))
        setCheckingSession(false)
      })
    }, 1500)
    return () => clearTimeout(timer)
  }, [])

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (!supabase) return

    if (password.length < 6) {
      setErrorMsg(
        lang === 'id'
          ? 'Kata sandi minimal 6 karakter.'
          : 'Password must be at least 6 characters.',
      )
      return
    }
    if (password !== confirmPassword) {
      setErrorMsg(
        t('auth.errors.resetMismatch'),
      )
      return
    }

    setSubmitting(true)
    setErrorMsg(null)

    const { error } = await supabase.auth.updateUser({ password })

    if (error) {
      setErrorMsg(error.message)
    } else {
      setSuccessMsg(
        t('auth.resetSuccess'),
      )
      setTimeout(() => navigate('/login', { replace: true }), 2500)
    }
    setSubmitting(false)
  }

  return (
    <div className="relative flex min-h-[calc(100vh-65px)] items-center justify-center px-4 py-8">
      <div className="w-full max-w-md space-y-6 rounded-3xl border border-sky-400/25 bg-slate-900/80 p-8 shadow-2xl shadow-blue-950/90 backdrop-blur-2xl">
        <div>
          <h2 className="text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
            {t('auth.resetTitle')}
          </h2>
          <p className="mt-1.5 text-xs text-slate-400 sm:text-sm">
            {t('auth.resetDescription')}
          </p>
        </div>

        {checkingSession ? (
          <p className="text-center text-xs text-slate-400">
            {t('auth.resetChecking')}
          </p>
        ) : successMsg ? (
          <div className="rounded-xl border border-emerald-400/30 bg-emerald-950/60 px-4 py-3 text-xs text-emerald-200">
            {successMsg}
          </div>
        ) : !sessionValid ? (
          <div className="space-y-4">
            <div className="rounded-xl border border-rose-400/30 bg-rose-950/60 px-4 py-3 text-xs text-rose-200">
              {t('auth.errors.resetInvalid')}
            </div>
            <Link
              to="/forgot-password"
              className="block rounded-xl bg-blue-600 px-5 py-3 text-center text-sm font-bold text-white transition hover:bg-blue-500"
            >
              {t('auth.resetResend')}
            </Link>
          </div>
        ) : (
          <>
            {errorMsg && (
              <div className="rounded-xl border border-rose-400/30 bg-rose-950/60 px-4 py-3 text-xs text-rose-200">
                {errorMsg}
              </div>
            )}
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-300">
                  {t('auth.resetNew')}
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-xl border border-slate-700/80 bg-slate-900/90 px-4 py-3 text-sm text-white placeholder-slate-500 transition focus:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-400/20"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-300">
                  {t('auth.resetConfirm')}
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-xl border border-slate-700/80 bg-slate-900/90 px-4 py-3 text-sm text-white placeholder-slate-500 transition focus:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-400/20"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-5 py-3.5 text-sm font-bold text-white shadow-lg shadow-blue-600/30 ring-1 ring-sky-300/30 transition hover:from-blue-500 hover:to-indigo-500 disabled:opacity-50"
              >
                {submitting
                  ? lang === 'id'
                    ? 'Menyimpan...'
                    : 'Saving...'
                  : t('auth.resetSubmit')}
              </button>
            </form>
          </>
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
