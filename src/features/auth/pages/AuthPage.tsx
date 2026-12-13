import { useState, type FormEvent } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/auth-context'
import { isSupabaseConfigured, supabase } from '../../../lib/supabase/client'
import { useLanguage } from '../../../shared/i18n/language-context'

type AuthMode = 'login' | 'signup'

interface SignupValues {
  fullName: string
  studentNumber: string
  email: string
  phone: string
  institution: string
  password: string
  confirmPassword: string
}

export function AuthPage({ mode }: { mode: AuthMode }) {
  const [values, setValues] = useState<SignupValues>({
    fullName: '', studentNumber: '', email: '', phone: '', institution: '', password: '', confirmPassword: '',
  })
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const { user, profile, loading } = useAuth()
  const { t } = useLanguage()
  const navigate = useNavigate()
  const location = useLocation()
  const isSignup = mode === 'signup'
  const configurationMissing = !isSupabaseConfigured

  if (!loading && !submitting && user && profile) {
    return <Navigate to={profile.role === 'admin' ? '/admin' : '/participant'} replace />
  }

  const updateValue = (field: keyof SignupValues, value: string) => {
    setValues((current) => ({ ...current, [field]: value }))
  }

  const resolveRoleDashboard = async (userId: string) => {
    if (!supabase) return null

    const { data, error: profileError } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', userId)
      .single()

    if (profileError) {
      setError(`${t('auth.errors.roleUnreadable')} ${profileError.message}`)
      return null
    }

    return data.role === 'admin' ? '/admin' : '/participant'
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError(null)
    setMessage(null)

    if (!supabase) {
      setError(t('auth.errors.notConfigured'))
      return
    }
    if (isSignup && values.password !== values.confirmPassword) {
      setError(t('auth.errors.passwordMismatch'))
      return
    }

    setSubmitting(true)

    if (isSignup) {
      const { data, error: signupError } = await supabase.auth.signUp({
        email: values.email,
        password: values.password,
        options: {
          data: {
            full_name: values.fullName,
            student_or_employee_number: values.studentNumber,
            phone: values.phone,
            institution: values.institution,
          },
        },
      })

      if (signupError) {
        setError(signupError.message)
      } else if (data.session && data.user) {
        const dashboard = await resolveRoleDashboard(data.user.id)
        if (dashboard) navigate(dashboard, { replace: true })
      } else {
        const { data: existingProfile, error: profileError } = await supabase
          .from('profiles')
          .select('id')
          .eq('id', data.user?.id ?? '')
          .maybeSingle()

        if (profileError || !existingProfile) {
          setError(profileError?.message ?? t('auth.errors.profileMissing'))
        } else {
          setMessage(t('auth.success.confirmEmail'))
        }
      }
    } else {
      const { data, error: loginError } = await supabase.auth.signInWithPassword({
        email: values.email,
        password: values.password,
      })

      if (loginError) {
        setError(loginError.message)
      } else {
        const dashboard = await resolveRoleDashboard(data.user.id)
        if (dashboard) {
          const requestedPath = location.state?.from as string | undefined
          const safeDestination = requestedPath?.startsWith(dashboard) ? requestedPath : dashboard
          navigate(safeDestination, { replace: true })
        }
      }
    }

    setSubmitting(false)
  }

  return (
    <main className="auth-page">
      <section className={`auth-card ${isSignup ? 'auth-card-signup' : ''}`}>
        <div className="auth-intro">
          <Link className="brand" to="/">
            <span className="brand-mark" aria-hidden="true">S</span>
            <span>Seminar<span className="brand-light">Hub</span></span>
          </Link>
          <p className="eyebrow">{isSignup ? t('auth.signupEyebrow') : t('auth.loginEyebrow')}</p>
          <h1>{isSignup ? <>{t('auth.signupTitleLine1')}<br /><span>{t('auth.signupTitleLine2')}</span></> : <>{t('auth.loginTitleLine1')}<br /><span>{t('auth.loginTitleLine2')}</span></>}</h1>
          <p className="auth-description">{isSignup ? t('auth.signupIntro') : t('auth.loginIntro')}</p>
          <div className="auth-side-note"><span>{t('auth.sideNote')}</span><i aria-hidden="true">✳</i></div>
        </div>

        <div className="auth-form-panel">
          <div className="auth-form-heading">
            <p className="eyebrow">{isSignup ? t('auth.signupFormEyebrow') : t('auth.loginFormEyebrow')}</p>
            <h2>{isSignup ? t('auth.signupFormTitle') : t('auth.loginFormTitle')}</h2>
            <p>{isSignup ? t('auth.signupFormDescription') : t('auth.loginFormDescription')}</p>
          </div>

          {configurationMissing && <div className="auth-alert auth-alert-error" role="alert">{t('auth.errors.notConfigured')}</div>}
          {error && <div className="auth-alert auth-alert-error" role="alert">{error}</div>}
          {message && <div className="auth-alert auth-alert-success" role="status">{message}</div>}

          <form className="auth-form" onSubmit={handleSubmit}>
            {isSignup && (
              <>
                <label>{t('auth.fullName')}<input autoComplete="name" maxLength={120} onChange={(event) => updateValue('fullName', event.target.value)} required value={values.fullName} /></label>
                <label>{t('auth.studentNumber')} <span className="optional-label">{t('auth.optional')}</span><input autoComplete="username" maxLength={80} onChange={(event) => updateValue('studentNumber', event.target.value)} value={values.studentNumber} /></label>
              </>
            )}
            <label>{t('auth.email')}<input autoComplete="email" onChange={(event) => updateValue('email', event.target.value)} required type="email" value={values.email} /></label>
            {isSignup && (
              <div className="auth-field-row">
                <label>{t('auth.phone')} <span className="optional-label">{t('auth.optional')}</span><input autoComplete="tel" maxLength={30} onChange={(event) => updateValue('phone', event.target.value)} value={values.phone} /></label>
                <label>{t('auth.institution')} <span className="optional-label">{t('auth.optional')}</span><input autoComplete="organization" maxLength={160} onChange={(event) => updateValue('institution', event.target.value)} value={values.institution} /></label>
              </div>
            )}
            <label>{t('auth.password')}<input autoComplete={isSignup ? 'new-password' : 'current-password'} minLength={8} onChange={(event) => updateValue('password', event.target.value)} required type="password" value={values.password} /></label>
            {isSignup && <label>{t('auth.confirmPassword')}<input autoComplete="new-password" minLength={8} onChange={(event) => updateValue('confirmPassword', event.target.value)} required type="password" value={values.confirmPassword} /></label>}
            <button className="auth-submit" disabled={submitting || configurationMissing} type="submit">
              {submitting ? t('auth.submitting') : isSignup ? t('auth.submitSignup') : t('auth.submitLogin')}
              <span aria-hidden="true">→</span>
            </button>
          </form>

          <p className="auth-switch">
            {isSignup ? t('auth.haveAccount') : t('auth.noAccount')}{' '}
            <Link to={isSignup ? '/login' : '/signup'}>{isSignup ? t('auth.switchToLogin') : t('auth.switchToSignup')}</Link>
          </p>
          <Link className="auth-back-link" to="/">{t('auth.backHome')}</Link>
        </div>
      </section>
    </main>
  )
}
