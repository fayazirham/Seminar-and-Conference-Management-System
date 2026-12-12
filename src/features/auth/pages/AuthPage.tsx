import { useState, type FormEvent } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/auth-context'
import { getAuthConfigurationMessage } from '../helpers'
import { supabase } from '../../../lib/supabase/client'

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
  const navigate = useNavigate()
  const location = useLocation()
  const isSignup = mode === 'signup'
  const configurationMessage = getAuthConfigurationMessage()

  if (!loading && !submitting && user && profile) {
    return <Navigate to={profile.role === 'admin' ? '/admin' : '/participant'} replace />
  }

  const updateValue = (field: keyof SignupValues, value: string) => {
    setValues((current) => ({ ...current, [field]: value }))
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError(null)
    setMessage(null)

    if (!supabase) {
      setError(configurationMessage)
      return
    }
    if (isSignup && values.password !== values.confirmPassword) {
      setError('Kata sandi dan konfirmasi kata sandi tidak sama.')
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
      } else if (data.session) {
        navigate('/', { replace: true })
      } else {
        const { data: existingProfile, error: profileError } = await supabase
          .from('profiles')
          .select('id')
          .eq('id', data.user?.id ?? '')
          .maybeSingle()

        if (profileError || !existingProfile) {
          setError(profileError?.message ?? 'Akun dibuat, tetapi profil belum tersedia. Pastikan migration 002 sudah dijalankan.')
        } else {
          setMessage('Akun berhasil dibuat. Periksa email untuk konfirmasi sebelum login.')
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
        const { data: signedInProfile, error: profileError } = await supabase
          .from('profiles')
          .select('role')
          .eq('id', data.user.id)
          .single()

        if (profileError) {
          setError(`Login berhasil, tetapi role akun tidak dapat dibaca: ${profileError.message}`)
        } else {
          const dashboard = signedInProfile.role === 'admin' ? '/admin' : '/participant'
          const requestedPath = location.state?.from as string | undefined
          const rolePath = signedInProfile.role === 'admin' ? '/admin' : '/participant'
          const safeDestination = requestedPath?.startsWith(rolePath) ? requestedPath : dashboard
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
          <p className="eyebrow">{isSignup ? 'MULAI BERPARTISIPASI' : 'SELAMAT DATANG KEMBALI'}</p>
          <h1>{isSignup ? <>Buat akun,<br /><span>mulai bertumbuh.</span></> : <>Ruang belajar<br /><span>menanti Anda.</span></>}</h1>
          <p className="auth-description">{isSignup ? 'Daftar untuk mengikuti seminar, workshop, dan konferensi akademik.' : 'Masuk untuk mengelola kegiatan dan melanjutkan perjalanan akademik Anda.'}</p>
          <div className="auth-side-note"><span>SEMINAR & CONFERENCE</span><i aria-hidden="true">✳</i></div>
        </div>

        <div className="auth-form-panel">
          <div className="auth-form-heading">
            <p className="eyebrow">{isSignup ? 'REGISTRASI AKUN' : 'AUTENTIKASI'}</p>
            <h2>{isSignup ? 'Daftar peserta' : 'Masuk ke akun'}</h2>
            <p>{isSignup ? 'Lengkapi data diri untuk membuat akun peserta.' : 'Masukkan email dan kata sandi akun Anda.'}</p>
          </div>

          {configurationMessage && <div className="auth-alert auth-alert-error" role="alert">{configurationMessage}</div>}
          {error && <div className="auth-alert auth-alert-error" role="alert">{error}</div>}
          {message && <div className="auth-alert auth-alert-success" role="status">{message}</div>}

          <form className="auth-form" onSubmit={handleSubmit}>
            {isSignup && (
              <>
                <label>Nama lengkap<input autoComplete="name" maxLength={120} onChange={(event) => updateValue('fullName', event.target.value)} required value={values.fullName} /></label>
                <label>NIM / NIP <span className="optional-label">Opsional</span><input autoComplete="username" maxLength={80} onChange={(event) => updateValue('studentNumber', event.target.value)} value={values.studentNumber} /></label>
              </>
            )}
            <label>Email<input autoComplete="email" onChange={(event) => updateValue('email', event.target.value)} required type="email" value={values.email} /></label>
            {isSignup && (
              <div className="auth-field-row">
                <label>Nomor telepon <span className="optional-label">Opsional</span><input autoComplete="tel" maxLength={30} onChange={(event) => updateValue('phone', event.target.value)} value={values.phone} /></label>
                <label>Institusi <span className="optional-label">Opsional</span><input autoComplete="organization" maxLength={160} onChange={(event) => updateValue('institution', event.target.value)} value={values.institution} /></label>
              </div>
            )}
            <label>Kata sandi<input autoComplete={isSignup ? 'new-password' : 'current-password'} minLength={8} onChange={(event) => updateValue('password', event.target.value)} required type="password" value={values.password} /></label>
            {isSignup && <label>Konfirmasi kata sandi<input autoComplete="new-password" minLength={8} onChange={(event) => updateValue('confirmPassword', event.target.value)} required type="password" value={values.confirmPassword} /></label>}
            <button className="auth-submit" disabled={submitting || Boolean(configurationMessage)} type="submit">
              {submitting ? 'Memproses...' : isSignup ? 'Buat akun peserta' : 'Masuk'}
              <span aria-hidden="true">→</span>
            </button>
          </form>

          <p className="auth-switch">
            {isSignup ? 'Sudah punya akun?' : 'Belum punya akun?'}{' '}
            <Link to={isSignup ? '/login' : '/signup'}>{isSignup ? 'Masuk' : 'Daftar sebagai peserta'}</Link>
          </p>
          <Link className="auth-back-link" to="/">← Kembali ke halaman utama</Link>
        </div>
      </section>
    </main>
  )
}
