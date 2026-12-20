import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { useLanguage } from '../../shared/i18n/language-context'
import { LanguageToggle } from '../../shared/i18n/LanguageToggle'

export function AppLayout() {
  const { locale: lang } = useLanguage()
  const { pathname } = useLocation()
  const isAuthPage = ['/login', '/signup', '/forgot-password', '/reset-password'].includes(pathname)

  return (
    <div className="space-canvas starfield min-h-screen flex flex-col text-slate-100 antialiased selection:bg-blue-600 selection:text-white">
      <header className="sticky top-0 z-30 border-b border-sky-400/15 bg-slate-950/75 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          {/* Brand Logo: Folio */}
          <a href="/landing.html" className="group flex shrink-0 items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-full bg-white p-0.5 shadow-md ring-1 ring-sky-300/40 transition group-hover:scale-105">
              <img
                src="/logo-fst.png"
                alt="Logo Fakultas Sains dan Teknologi UIN Syarif Hidayatullah Jakarta"
                className="h-full w-full rounded-full object-contain"
              />
            </div>
            <div className="leading-tight">
              <span className="block text-base font-extrabold tracking-tight text-white">Folio</span>
              <span className="hidden font-mono text-[9px] font-bold uppercase tracking-widest text-sky-400 sm:block">
                Forum Literature and Observation
              </span>
            </div>
          </a>

          {/* Right Group: Navigation Links + Divider + Actions + Language Toggle */}
          <div className="flex items-center gap-4 sm:gap-5">
            <nav className="hidden items-center gap-6 text-xs font-semibold text-slate-300 md:flex">
              <a href="/landing.html" className="transition hover:text-sky-300">
                {lang === 'id' ? 'Beranda' : 'Home'}
              </a>
              <NavLink
                to="/events"
                className={({ isActive }) =>
                  `transition hover:text-sky-300 ${isActive ? 'font-bold text-white' : ''}`
                }
              >
                {lang === 'id' ? 'Kegiatan' : 'Events'}
              </NavLink>
            </nav>

            <span className="hidden h-5 w-px bg-sky-400/20 md:block" aria-hidden="true" />

            <div className="flex items-center gap-2.5">
              {!isAuthPage && (
                <>
                  <Link
                    to="/login"
                    className="rounded-full px-3 py-1.5 text-xs font-bold text-slate-200 transition hover:bg-white/10 hover:text-white"
                  >
                    {lang === 'id' ? 'Masuk' : 'Sign In'}
                  </Link>

                  <Link
                    to="/signup"
                    className="rounded-full bg-gradient-to-r from-blue-600 to-indigo-600 px-4 py-1.5 text-xs font-bold text-white shadow-md shadow-blue-600/30 transition hover:from-blue-500 hover:to-indigo-500"
                  >
                    {lang === 'id' ? 'Daftar' : 'Sign Up'}
                  </Link>
                </>
              )}

              <LanguageToggle />
            </div>
          </div>
        </div>
      </header>

      <main className="flex-1">
        <Outlet />
      </main>
    </div>
  )
}