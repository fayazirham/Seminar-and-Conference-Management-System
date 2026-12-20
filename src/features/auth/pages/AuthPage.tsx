import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase } from '../../../lib/supabase/client'
import { useAuth } from '../context/auth-context'
import { useLanguage } from '../../../shared/i18n/language-context'
import { OrbitingStarfield } from '../components/OrbitingStarfield'
import { SpaceDoodleCrew, type CrewMood } from '../components/SpaceDoodleCrew'

interface AuthPageProps {
  mode: 'login' | 'signup'
}

export function AuthPage({ mode }: AuthPageProps) {
  const navigate = useNavigate()
  const { user, profile, loading: authLoading } = useAuth()
  const { locale: lang } = useLanguage()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [fullName, setFullName] = useState('')
  const [nimNip, setNimNip] = useState('')
  const [institution, setInstitution] = useState('')

  const [submitting, setSubmitting] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [infoMsg, setInfoMsg] = useState<string | null>(null)
  const [crewMood, setCrewMood] = useState<CrewMood>('watching')

  // Redirect otomatis jika sesi pengguna sudah aktif
  useEffect(() => {
    if (authLoading || !user || !profile) return
    if (profile.role === 'admin') {
      navigate('/admin', { replace: true })
    } else {
      navigate('/participant', { replace: true })
    }
  }, [authLoading, user, profile, navigate])

  const handleTogglePassword = () => {
    const next = !showPassword
    setShowPassword(next)
    setCrewMood(next ? 'peeking' : 'privacy')
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!supabase) {
      setErrorMsg('Konfigurasi Supabase belum tersedia di environment.')
      return
    }

    setSubmitting(true)
    setErrorMsg(null)
    setInfoMsg(null)

    try {
      if (mode === 'login') {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        })
        if (error) throw error

        if (data.user) {
          const { data: prof } = await supabase
            .from('profiles')
            .select('role')
            .eq('id', data.user.id)
            .maybeSingle()

          if (prof?.role === 'admin') {
            navigate('/admin', { replace: true })
          } else {
            navigate('/participant', { replace: true })
          }
        }
      } else {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: {
              full_name: fullName.trim(),
              student_or_employee_number: nimNip.trim(),
              institution: institution.trim(),
              role: 'participant',
            },
          },
        })
        if (error) throw error

        if (data.user) {
          await supabase.from('profiles').upsert({
            id: data.user.id,
            email: email.trim(),
            full_name: fullName.trim(),
            student_or_employee_number: nimNip.trim(),
            institution: institution.trim(),
            role: 'participant',
          })
        }

        if (data.session) {
          navigate('/participant', { replace: true })
        } else {
          setInfoMsg(
            lang === 'id'
              ? 'Pendaftaran berhasil! Silakan periksa email Anda untuk verifikasi atau langsung masuk.'
              : 'Registration successful! Please check your email to verify or sign in directly.'
          )
        }
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : lang === 'id'
            ? 'Terjadi kesalahan saat memproses autentikasi.'
            : 'Authentication error occurred.'
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="relative flex min-h-[calc(100vh-65px)] items-center justify-center px-4 py-8 sm:px-6">
      <OrbitingStarfield />

      <div className="relative z-10 grid w-full max-w-5xl grid-cols-1 overflow-hidden rounded-3xl border border-sky-400/25 bg-slate-900/80 shadow-2xl shadow-blue-950/90 backdrop-blur-2xl lg:grid-cols-12">
        {/* ==================== LEFT PANEL: DEEP SPACE + 4 DOODLE CREW ==================== */}
        <div className="relative flex flex-col justify-between overflow-hidden border-b border-sky-400/20 bg-gradient-to-b from-[#070f2b] via-[#0e1f4d] to-[#060c21] p-7 sm:p-9 lg:col-span-5 lg:border-b-0 lg:border-r">
          <div className="pointer-events-none absolute -left-16 top-16 h-64 w-64 rounded-full bg-indigo-600/25 blur-3xl" />
          <div className="pointer-events-none absolute -right-12 bottom-20 h-60 w-60 rounded-full bg-sky-500/20 blur-3xl" />

          {/* Decorative Space SVG Layer */}
          <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 400 620" fill="none">
            <circle
              cx="340"
              cy="70"
              r="110"
              stroke="rgba(56, 189, 248, 0.14)"
              strokeWidth="1"
              strokeDasharray="4 6"
              className="orbit-ring"
            />
            <circle cx="340" cy="70" r="70" stroke="rgba(129, 140, 248, 0.18)" strokeWidth="1" />
            <circle cx="332" cy="64" r="18" fill="url(#miniPlanetReact)" />
            <ellipse
              cx="332"
              cy="64"
              rx="30"
              ry="7"
              transform="rotate(-18 332 64)"
              stroke="#7dd3fc"
              strokeWidth="1.5"
              strokeOpacity="0.7"
            />
            <path
              d="M36 52 L38 58 L44 60 L38 62 L36 68 L34 62 L28 60 L34 58 Z"
              fill="#bae6fd"
              className="star-twinkle"
            />
            <path
              d="M342 230 L344 235 L349 237 L344 239 L342 244 L340 239 L335 237 L340 235 Z"
              fill="#fde047"
              className="star-twinkle"
              style={{ animationDelay: '1.1s' }}
            />
            <path
              d="M42 295 L43.5 299 L47.5 300.5 L43.5 302 L42 306 L40.5 302 L36.5 300.5 L40.5 299 Z"
              fill="#7dd3fc"
              className="star-twinkle"
              style={{ animationDelay: '0.6s' }}
            />
            <circle cx="195" cy="48" r="2" fill="#e0f2fe" opacity="0.65" />
            <circle cx="358" cy="185" r="2" fill="#93c5fd" opacity="0.6" />
            <line
              x1="275"
              y1="95"
              x2="235"
              y2="122"
              stroke="url(#shootingStarReact)"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
            <defs>
              <linearGradient id="miniPlanetReact" x1="314" y1="46" x2="350" y2="82" gradientUnits="userSpaceOnUse">
                <stop stopColor="#38bdf8" />
                <stop offset="1" stopColor="#1d4ed8" />
              </linearGradient>
              <linearGradient id="shootingStarReact" x1="275" y1="95" x2="235" y2="122" gradientUnits="userSpaceOnUse">
                <stop stopColor="#e0f2fe" stopOpacity="0.9" />
                <stop offset="1" stopColor="#38bdf8" stopOpacity="0" />
              </linearGradient>
            </defs>
          </svg>

          {/* Hero Text */}
          <div className="relative z-10 mt-6 space-y-3">
            <div className="inline-flex items-center gap-2 rounded-full border border-sky-400/30 bg-sky-500/10 px-3 py-1 font-mono text-[10px] font-semibold uppercase tracking-widest text-sky-300">
              <span className="h-1.5 w-1.5 animate-ping rounded-full bg-sky-400" />
              <span>{lang === 'id' ? 'PORTAL AKADEMIK' : 'ACADEMIC PORTAL'}</span>
            </div>

            {mode === 'login' ? (
              <h1 className="text-2xl font-extrabold leading-[1.18] tracking-tight text-white sm:text-3xl">
                {lang === 'id' ? (
                  <>
                    Ruang belajar{' '}
                    <span className="bg-gradient-to-r from-sky-300 via-cyan-200 to-indigo-300 bg-clip-text text-transparent">
                      menanti Anda.
                    </span>
                  </>
                ) : (
                  <>
                    Your learning space{' '}
                    <span className="bg-gradient-to-r from-sky-300 via-cyan-200 to-indigo-300 bg-clip-text text-transparent">
                      awaits you.
                    </span>
                  </>
                )}
              </h1>
            ) : (
              <h1 className="text-2xl font-extrabold leading-[1.18] tracking-tight text-white sm:text-3xl">
                {lang === 'id' ? (
                  <>
                    Mulai jejak{' '}
                    <span className="bg-gradient-to-r from-sky-300 via-cyan-200 to-indigo-300 bg-clip-text text-transparent">
                      akademik Anda.
                    </span>
                  </>
                ) : (
                  <>
                    Start your{' '}
                    <span className="bg-gradient-to-r from-sky-300 via-cyan-200 to-indigo-300 bg-clip-text text-transparent">
                      academic journey.
                    </span>
                  </>
                )}
              </h1>
            )}

            <p className="text-xs leading-relaxed text-slate-300/90">
              {lang === 'id'
                ? 'Jelajahi seminar, workshop, dan konferensi ilmiah. Kru kosmik Folio siap memandu perjalanan akademik Anda!'
                : 'Explore seminars, workshops, and scientific conferences. Folio’s cosmic crew is ready to guide your academic journey!'}
            </p>
          </div>

          {/* 4 Interactive Space Doodle Characters */}
          <SpaceDoodleCrew mood={crewMood} />

          {/* Footer Note */}
          <div className="relative z-10 border-t border-sky-400/15 pt-3.5 text-center font-mono text-[10px] tracking-wider text-sky-300/75">
            FAKULTAS SAINS DAN TEKNOLOGI • UIN JAKARTA
          </div>
        </div>

        {/* ==================== RIGHT PANEL: SUPABASE AUTH FORM ==================== */}
        <div className="flex flex-col justify-center bg-slate-950/70 p-8 sm:p-11 lg:col-span-7">
          <div className="mx-auto w-full max-w-md space-y-6">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[11px] font-bold uppercase tracking-[0.2em] text-sky-400">
                {lang === 'id' ? 'AUTENTIKASI' : 'AUTHENTICATION'}
              </span>
              <div className="inline-flex rounded-xl border border-slate-800 bg-slate-900/90 p-1 text-xs">
                <Link
                  to="/login"
                  className={`rounded-lg px-3.5 py-1 font-semibold transition ${
                    mode === 'login'
                      ? 'bg-blue-600 text-white shadow-sm'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {lang === 'id' ? 'Masuk' : 'Sign In'}
                </Link>
                <Link
                  to="/signup"
                  className={`rounded-lg px-3.5 py-1 font-semibold transition ${
                    mode === 'signup'
                      ? 'bg-blue-600 text-white shadow-sm'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {lang === 'id' ? 'Daftar Baru' : 'Sign Up'}
                </Link>
              </div>
            </div>

            <div>
              <h2 className="text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
                {mode === 'login'
                  ? lang === 'id'
                    ? 'Masuk ke akun'
                    : 'Sign in to account'
                  : lang === 'id'
                    ? 'Buat akun peserta'
                    : 'Create participant account'}
              </h2>
              <p className="mt-1.5 text-xs text-slate-400 sm:text-sm">
                {mode === 'login'
                  ? lang === 'id'
                    ? 'Masukkan email dan kata sandi akun Folio Anda.'
                    : 'Enter your Folio account email and password.'
                  : lang === 'id'
                    ? 'Lengkapi identitas akademik untuk mendaftar kegiatan & mengunduh sertifikat.'
                    : 'Complete your academic profile to join events & access certificates.'}
              </p>
            </div>

            {errorMsg && (
              <div className="rounded-xl border border-rose-400/30 bg-rose-950/60 px-4 py-3 text-xs text-rose-200">
                {errorMsg}
              </div>
            )}

            {infoMsg && (
              <div className="rounded-xl border border-sky-400/30 bg-blue-950/60 px-4 py-3 text-xs text-sky-200">
                {infoMsg}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === 'signup' && (
                <>
                  <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-300">
                        {lang === 'id' ? 'Nama Lengkap' : 'Full Name'}
                      </label>
                      <input
                        type="text"
                        required
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="Raka Pratama"
                        className="w-full rounded-xl border border-slate-700/80 bg-slate-900/90 px-3.5 py-2.5 text-xs text-white placeholder-slate-500 focus:border-sky-400 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-300">
                        NIM / NIP
                      </label>
                      <input
                        type="text"
                        required
                        value={nimNip}
                        onChange={(e) => setNimNip(e.target.value)}
                        placeholder="11220910000045"
                        className="w-full rounded-xl border border-slate-700/80 bg-slate-900/90 px-3.5 py-2.5 font-mono text-xs text-white placeholder-slate-500 focus:border-sky-400 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-300">
                      {lang === 'id' ? 'Program Studi / Institusi' : 'Study Program / Institution'}
                    </label>
                    <input
                      type="text"
                      required
                      value={institution}
                      onChange={(e) => setInstitution(e.target.value)}
                      placeholder="Teknik Informatika - FST"
                      className="w-full rounded-xl border border-slate-700/80 bg-slate-900/90 px-3.5 py-2.5 text-xs text-white placeholder-slate-500 focus:border-sky-400 focus:outline-none"
                    />
                  </div>
                </>
              )}

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-300">
                  {mode === 'login' ? 'Email' : lang === 'id' ? 'Email Akademik' : 'Academic Email'}
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nama@mhs.fst.ac.id"
                  className="w-full rounded-xl border border-slate-700/80 bg-slate-900/90 px-4 py-3 text-sm text-white placeholder-slate-500 transition focus:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-400/20"
                />
              </div>

              <div>
                <label className="mb-1.5 flex items-center justify-between text-xs font-semibold text-slate-300">
                  <span>{mode === 'login' ? 'Kata sandi' : 'Password'}</span>
                  {mode === 'login' && (
                    <Link to="/forgot-password" className="text-[11px] font-medium text-sky-400 hover:text-sky-300">
                      {lang === 'id' ? 'Lupa password?' : 'Forgot password?'}
                    </Link>
                  )}
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    onFocus={() => setCrewMood(showPassword ? 'peeking' : 'privacy')}
                    onBlur={() => setCrewMood('watching')}
                    placeholder="••••••••"
                    className="w-full rounded-xl border border-slate-700/80 bg-slate-900/90 px-4 py-3 pr-14 text-sm text-white placeholder-slate-500 transition focus:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-400/20"
                  />
                  <button
                    type="button"
                    onClick={handleTogglePassword}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 font-mono text-[11px] text-slate-400 hover:text-sky-300"
                  >
                    {showPassword ? (lang === 'id' ? 'Tutup' : 'Hide') : lang === 'id' ? 'Lihat' : 'Show'}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="mt-2 flex w-full items-center justify-between rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-5 py-3.5 text-sm font-bold text-white shadow-lg shadow-blue-600/30 ring-1 ring-sky-300/30 transition hover:from-blue-500 hover:to-indigo-500 disabled:opacity-50"
              >
                <span>
                  {submitting
                    ? lang === 'id'
                      ? 'Memproses...'
                      : 'Processing...'
                    : mode === 'login'
                      ? lang === 'id'
                        ? 'Masuk'
                        : 'Sign In'
                      : lang === 'id'
                        ? 'Daftar sebagai Peserta'
                        : 'Register as Participant'}
                </span>
                <span className="font-mono text-base">→</span>
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  )
}
