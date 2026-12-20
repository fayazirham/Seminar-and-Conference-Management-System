import { useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import {
  Award,
  Bell,
  Calendar,
  Clock,
  FileBarChart2,
  Home,
  LogOut,
  Menu,
  Mic,
  Palette,
  Users,
  X,
} from 'lucide-react'
import { useAuth } from '../../features/auth/context/auth-context'
import { supabase } from '../../lib/supabase/client'
import { useLanguage } from '../../shared/i18n/language-context'
import { LanguageToggle } from '../../shared/i18n/LanguageToggle'
import { ThemeToggle } from '../../shared/theme/ThemeToggle'
import { AdminStarfield } from '../../features/admin/components/AdminStarfield'

interface NotifItem {
  id: string
  title: string
  message: string
  created_at: string
  is_read: boolean
}

export function AdminLayout() {
  const { profile } = useAuth()
  const location = useLocation()
  const { t } = useLanguage()
  const [mobileOpen, setMobileOpen] = useState(false)
  const [notifOpen, setNotifOpen] = useState(false)
  const [notifications, setNotifications] = useState<NotifItem[]>([])
  const [counts, setCounts] = useState({ events: 0, speakers: 0, pending: 0 })

  // Sembunyikan otomatis badge anotasi spesifikasi di seluruh halaman admin
  useEffect(() => {
    document.body.classList.add('hide-specs')
    return () => {
      document.body.classList.remove('hide-specs')
    }
  }, [])

  useEffect(() => {
    async function loadSidebarMeta() {
      if (!supabase || !profile?.id) return
      const [evRes, spRes, penRes, notifRes] = await Promise.all([
        supabase.from('events').select('id', { count: 'exact', head: true }),
        supabase.from('speaker').select('id', { count: 'exact', head: true }),
        supabase
          .from('registration')
          .select('id', { count: 'exact', head: true })
          .eq('status', 'pending'),
        supabase
          .from('notifications')
          .select('id, title, message, created_at, is_read')
          .eq('user_id', profile.id)
          .order('created_at', { ascending: false })
          .limit(6),
      ])

      setCounts({
        events: evRes.count || 0,
        speakers: spRes.count || 0,
        pending: penRes.count || 0,
      })
      setNotifications((notifRes.data as NotifItem[]) || [])
    }

    loadSidebarMeta()
  }, [location.pathname, profile?.id])

  const handleSignOut = async () => {
    await supabase?.auth.signOut()
  }

  const getPageTitle = () => {
    const p = location.pathname
    if (p.includes('/events')) return t('admin.shell.navEvents')
    if (p.includes('/rundown')) return t('admin.shell.navRundown')
    if (p.includes('/speakers')) return t('admin.shell.navSpeakers')
    if (p.includes('/registrations')) return t('admin.shell.navRegistrations')
    if (p.includes('/certificates')) return t('admin.shell.navCertificates')
    if (p.includes('/certificate-templates')) return t('admin.shell.navTemplates')
    if (p.includes('/reports')) return t('admin.shell.navReports')
    return t('admin.shell.navDashboard')
  }

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    isActive
      ? 'w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 text-white font-semibold shadow-lg shadow-blue-950/60 ring-1 ring-sky-300/30 transition'
      : 'w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-slate-300 hover:bg-sky-500/10 hover:text-white transition'

  const initials = (profile?.full_name || 'AP')
    .split(' ')
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase()

  return (
    <div className="relative flex h-screen overflow-hidden bg-[#020510] text-slate-100 antialiased">
      {/* Subtle Ambient Space Glow */}
      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#020510]">
        <div className="absolute -left-24 top-0 h-[420px] w-[420px] rounded-full bg-indigo-700/15 blur-[140px]" />
        <div className="absolute right-0 top-1/4 h-[380px] w-[380px] rounded-full bg-sky-600/10 blur-[150px]" />
      </div>

      {/* Mobile Sidebar Backdrop */}
      {mobileOpen && (
        <div
          onClick={() => setMobileOpen(false)}
          className="fixed inset-0 z-30 bg-black/75 backdrop-blur-sm lg:hidden"
        />
      )}

      {/* Left Sidebar Navigation (Fixed Full Height) */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex h-screen w-72 shrink-0 flex-col border-r border-sky-400/15 bg-[#050a18] transition-transform duration-200 lg:static lg:translate-x-0 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Branding Header */}
        <div className="flex items-center justify-between border-b border-sky-400/15 p-5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-full bg-white p-0.5 shadow-md ring-1 ring-sky-300/40">
              <img
                src="/logo-fst.png"
                alt="Logo FST UIN Jakarta"
                className="h-full w-full rounded-full object-contain"
              />
            </div>
            <div className="leading-tight">
              <div className="text-base font-extrabold tracking-tight text-white">Folio</div>
              <div className="font-mono text-[10px] font-semibold uppercase tracking-widest text-sky-400">
                Admin Panel
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white lg:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Role Indicator Badge */}
        <div className="flex items-center justify-between border-b border-sky-400/10 bg-[#070d1f] px-5 py-3 text-xs">
          <span className="font-mono text-[11px] text-slate-400">{t('admin.shell.roleLabel')}</span>
          <span className="rounded-full border border-emerald-400/30 bg-emerald-500/15 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-emerald-300">
            Admin / Panitia
          </span>
        </div>

        {/* Navigation Menu Items */}
        <nav className="flex-1 space-y-1 overflow-y-auto p-3.5 text-xs font-medium">
          <div className="px-3 pb-2 pt-1 font-mono text-[10px] uppercase tracking-wider text-slate-500">
            {t('admin.shell.menuGroupMain')}
          </div>

          <NavLink to="/admin" end className={navLinkClass} onClick={() => setMobileOpen(false)}>
            <span className="flex items-center gap-2.5">
              <Home className="h-4 w-4 shrink-0" />
              <span>{t('admin.shell.navDashboard')}</span>
            </span>
            <span className="rounded-md bg-white/15 px-1.5 py-0.5 font-mono text-[10px] text-white">
              KPI
            </span>
          </NavLink>

          <NavLink to="/admin/events" className={navLinkClass} onClick={() => setMobileOpen(false)}>
            <span className="flex items-center gap-2.5">
              <Calendar className="h-4 w-4 shrink-0" />
              <span>{t('admin.shell.navEvents')}</span>
            </span>
            <span className="rounded-md bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-slate-300">
              {counts.events}
            </span>
          </NavLink>

          <NavLink to="/admin/rundown" className={navLinkClass} onClick={() => setMobileOpen(false)}>
            <span className="flex items-center gap-2.5">
              <Clock className="h-4 w-4 shrink-0" />
              <span>{t('admin.shell.navRundown')}</span>
            </span>
          </NavLink>

          <NavLink to="/admin/speakers" className={navLinkClass} onClick={() => setMobileOpen(false)}>
            <span className="flex items-center gap-2.5">
              <Mic className="h-4 w-4 shrink-0" />
              <span>{t('admin.shell.navSpeakers')}</span>
            </span>
            <span className="rounded-md bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-slate-300">
              {counts.speakers}
            </span>
          </NavLink>

          <NavLink
            to="/admin/registrations"
            className={navLinkClass}
            onClick={() => setMobileOpen(false)}
          >
            <span className="flex items-center gap-2.5">
              <Users className="h-4 w-4 shrink-0" />
              <span>{t('admin.shell.navRegistrations')}</span>
            </span>
            <span className="rounded-full bg-amber-400 px-2 py-0.5 font-mono text-[10px] font-bold text-slate-950">
              {counts.pending}
            </span>
          </NavLink>

          <div className="px-3 pb-2 pt-5 font-mono text-[10px] uppercase tracking-wider text-slate-500">
            {t('admin.shell.menuGroupOutput')}
          </div>

          <NavLink
            to="/admin/certificates"
            className={navLinkClass}
            onClick={() => setMobileOpen(false)}
          >
            <span className="flex items-center gap-2.5">
              <Award className="h-4 w-4 shrink-0" />
              <span>{t('admin.shell.navCertificates')}</span>
            </span>
          </NavLink>

          <NavLink to="/admin/reports" className={navLinkClass} onClick={() => setMobileOpen(false)}>
            <span className="flex items-center gap-2.5">
              <FileBarChart2 className="h-4 w-4 shrink-0" />
              <span>{t('admin.shell.navReports')}</span>
            </span>
          </NavLink>

          <NavLink
            to="/admin/certificate-templates"
            className={navLinkClass}
            onClick={() => setMobileOpen(false)}
          >
            <span className="flex items-center gap-2.5">
              <Palette className="h-4 w-4 shrink-0" />
              <span>{t('admin.shell.navTemplates')}</span>
            </span>
          </NavLink>
        </nav>

        {/* Footer Info */}
        <div className="border-t border-sky-400/10 px-5 py-4 text-center font-mono text-[10px] tracking-wider text-slate-500">
          FST • UIN JAKARTA
        </div>
      </aside>

      {/* Main Content Area (Fixed Width Box, Left-Aligned, Scrollable) */}
      <div className="relative z-10 flex h-screen min-w-0 flex-1 flex-col overflow-x-hidden overflow-y-auto bg-[#020510]">
        <AdminStarfield />

        {/* Topbar Header */}
        <header className="sticky top-0 z-20 w-full shrink-0 border-b border-sky-400/15 bg-[#050a18]/85 px-3 py-3 backdrop-blur-xl sm:px-5 lg:px-6">
          <div className="flex w-full min-w-0 items-center justify-between gap-2 sm:gap-3">
            {/* Left: Hamburger & Page Title */}
            <div className="flex min-w-0 items-center gap-2 sm:gap-3">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                className="rounded-xl border border-sky-400/20 bg-[#0b1224] p-2 text-slate-200 hover:bg-slate-800 lg:hidden"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="truncate text-sm font-bold tracking-tight text-white sm:text-lg">
                    {getPageTitle()}
                  </h1>
                  <span className="hidden font-mono text-xs text-sky-400/70 xl:inline">
                    / Fakultas Sains dan Teknologi
                  </span>
                </div>
                <p className="hidden text-xs text-slate-400 lg:block">{t('admin.shell.topbarSub')}</p>
              </div>
            </div>

            {/* Right: Theme Switcher, Language Switcher, Notifications, Admin Profile */}
            <div className="flex shrink-0 items-center gap-1.5 sm:gap-2 lg:gap-3">
              <ThemeToggle />
              <LanguageToggle />

              {/* Notification Bell */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setNotifOpen((prev) => !prev)}
                  className="relative rounded-xl border border-sky-400/20 bg-[#0b1224] p-2 text-slate-200 transition hover:border-sky-400/40 hover:bg-[#111c36]"
                  title="Notifikasi & Log Aktivitas"
                >
                  <Bell className="h-4 w-4" />
                  {notifications.length > 0 && (
                    <span className="absolute -right-1.5 -top-1.5 flex h-4 w-4 items-center justify-center rounded-full border border-[#050a18] bg-amber-400 font-mono text-[10px] font-bold text-slate-950">
                      {notifications.length}
                    </span>
                  )}
                </button>

                {notifOpen && (
                  <div className="absolute right-0 top-12 z-50 w-96 rounded-2xl border border-sky-400/25 bg-[#070d1f] p-4 shadow-2xl shadow-black/80">
                    <div className="mb-3 flex items-center justify-between border-b border-sky-400/15 pb-2.5">
                      <span className="text-xs font-bold text-white">
                        {t('admin.notifications.title')}
                      </span>
                      <button
                        type="button"
                        onClick={() => setNotifOpen(false)}
                        className="text-[11px] font-semibold text-sky-400 hover:underline"
                      >
                        Tutup
                      </button>
                    </div>
                    <div className="max-h-64 space-y-2 overflow-y-auto text-xs">
                      {notifications.length === 0 ? (
                        <p className="py-5 text-center text-slate-400">
                          Belum ada log aktivitas notifikasi.
                        </p>
                      ) : (
                        notifications.map((item) => (
                          <div
                            key={item.id}
                            className="rounded-xl border border-sky-400/15 bg-[#0b1224] p-3"
                          >
                            <div className="font-semibold text-sky-200">{item.title}</div>
                            <p className="mt-1 text-slate-400">{item.message}</p>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Admin Profile & Logout */}
              <div className="flex items-center gap-1.5 border-l border-sky-400/15 pl-1.5 sm:gap-2.5 sm:pl-3">
                <div className="flex h-8 w-8 items-center justify-center rounded-full border border-sky-300/35 bg-sky-500/20 text-xs font-bold text-sky-200">
                  {initials}
                </div>
                <div className="hidden min-w-0 max-w-36 text-left leading-tight lg:block">
                  <div className="text-xs font-semibold text-white">
                    <span className="block truncate">{profile?.full_name || 'Admin FST'}</span>
                  </div>
                  <div className="font-mono text-[10px] text-slate-400">
                    {profile?.email || 'admin.fst@ac.id'}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-500/15 hover:text-rose-300"
                  title={t('nav.signOut')}
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        </header>

        {/* Dynamic Workspace Container (Fixed Width Box, Left-Aligned) */}
        <main className="relative z-10 mx-auto w-full min-w-0 max-w-[1440px] space-y-5 px-3 py-4 sm:space-y-6 sm:px-5 sm:py-5 lg:px-8 lg:py-6">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
