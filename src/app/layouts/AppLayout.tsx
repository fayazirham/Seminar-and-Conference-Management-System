import { Link, NavLink, Outlet } from 'react-router-dom'
import { useLanguage } from '../../shared/i18n/language-context'
import { LanguageToggle } from '../../shared/i18n/LanguageToggle'

export function AppLayout() {
  const { locale: lang } = useLanguage()

  return (
    <div className="space-canvas starfield min-h-screen flex flex-col text-slate-100 antialiased selection:bg-blue-600 selection:text-white">
      <header className="sticky top-0 z-30 border-b border-sky-400/15 bg-slate-950/75 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
          {/* Brand Logo: Folio */}
          <a href="/landing.html" className="group flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-indigo-700 font-mono text-sm font-extrabold text-white shadow-lg shadow-blue-600/30 ring-1 ring-sky-300/30 transition group-hover:scale-105">
              F
            </div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-lg font-extrabold tracking-tight text-white">Folio</span>
              <span className="hidden font-mono text-[11px] font-medium text-sky-400 sm:inline">
                • FST EventHub
              </span>
            </div>
          </a>

          {/* Navigation Links */}
          <nav className="hidden items-center gap-7 text-xs font-medium text-slate-300 md:flex">
            <a href="/landing.html" className="transition hover:text-sky-300">
              {lang === 'id' ? 'Beranda' : 'Home'}
            </a>
            <NavLink
              to="/events"
              className={({ isActive }) =>
                `transition hover:text-sky-300 ${isActive ? 'font-semibold text-sky-300' : ''}`
              }
            >
              {lang === 'id' ? 'Kegiatan' : 'Events'}
            </NavLink>
          </nav>

          {/* Right Actions */}
          <div className="flex items-center gap-2.5 sm:gap-3">
            <Link
              to="/login"
              className="rounded-lg px-3 py-1.5 text-xs font-semibold text-white transition hover:text-sky-300"
            >
              {lang === 'id' ? 'Masuk' : 'Sign In'}
            </Link>

            <Link
              to="/signup"
              className="rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-md shadow-blue-600/25 ring-1 ring-sky-400/30 transition hover:bg-blue-500"
            >
              {lang === 'id' ? 'Daftar' : 'Sign Up'}
            </Link>

            <LanguageToggle />
          </div>
        </div>
      </header>

      <main className="flex-1">
        <Outlet />
      </main>
    </div>
  )
}