import { useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import {
  Award,
  Bell,
  Clock,
  LogOut,
  Menu,
  Search,
  Ticket,
  UserCheck,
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

export function ParticipantLayout() {
  const { profile } = useAuth()
  const location = useLocation()
  const { t } = useLanguage()
  const [mobileOpen, setMobileOpen] = useState(false)
  const [notifOpen, setNotifOpen] = useState(false)
  const [notifications, setNotifications] = useState<NotifItem[]>([])
  const [counts, setCounts] = useState({ events: 0, myRegs: 0, myCerts: 0 })

  useEffect(() => {
    document.body.classList.add('hide-specs')
    return () => {
      document.body.classList.remove('hide-specs')
    }
  }, [])

  useEffect(() => {
    async function loadMeta() {
      if (!supabase || !profile?.id) return
      const [evRes, regRes, notifRes] = await Promise.all([
        supabase.from('events').select('id', { count: 'exact', head: true }),
        supabase
          .from('registration')
          .select('id, certificates(id)')
          .eq('participant_id', profile.id),
        supabase
          .from('notifications')
          .select('id, title, message, created_at, is_read')
          .eq('user_id', profile.id)
          .order('created_at', { ascending: false })
          .limit(6),
      ])

      const regs = (regRes.data as Array<{ id: string; certificates?: Array<{ id: string }> }>) || []
      const certCount = regs.filter((r) => (r.certificates?.length || 0) > 0).length

      setCounts({
        events: evRes.count || 0,
        myRegs: regs.length,
        myCerts: certCount,
      })
      setNotifications((notifRes.data as NotifItem[]) || [])
    }

    loadMeta()
  }, [location.pathname, profile?.id])

  const handleSignOut = async () => {
    await supabase?.auth.signOut()
  }

  const getPageTitle = () => {
    const p = location.pathname
    if (p.includes('/registrations')) return t('participant.shell.navRegistrations')
    if (p.includes('/certificates')) return t('participant.shell.navCertificates')
    if (p.includes('/history')) return t('participant.shell.navHistory')
    if (p.includes('/profile')) return t('participant.shell.navProfile')
    return t('participant.shell.navExplore')
  }

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    isActive
      ? 'w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 text-white font-semibold shadow-lg shadow-blue-950/60 ring-1 ring-sky-300/30 transition'
      : 'w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-slate-300 hover:bg-sky-500/10 hover:text-white transition'

  const initials = (profile?.full_name || 'PS')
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

      {/* Left Sidebar Navigation */}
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
                Portal Peserta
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
          <span className="font-mono text-[11px] text-slate-400">{t('participant.shell.roleLabel')}</span>
          <span className="rounded-full border border-sky-400/30 bg-sky-500/15 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-sky-300">
            Peserta / Mahasiswa
          </span>
        </div>

        {/* 5 Participant Menu Items */}
        <nav className="flex-1 space-y-1 overflow-y-auto p-3.5 text-xs font-medium">
          <div className="px-3 pb-2 pt-1 font-mono text-[10px] uppercase tracking-wider text-slate-500">
            {t('participant.shell.menuGroupExplore')}
          </div>

          <NavLink
            to="/participant"
            end
            className={navLinkClass}
            onClick={() => setMobileOpen(false)}
          >
            <span className="flex items-center gap-2.5">
              <Search className="h-4 w-4 shrink-0" />
              <span>{t('participant.shell.navExplore')}</span>
            </span>
            <span className="rounded-md bg-white/15 px-1.5 py-0.5 font-mono text-[10px] text-white">
              {counts.events}
            </span>
          </NavLink>

          <NavLink
            to="/participant/registrations"
            className={navLinkClass}
            onClick={() => setMobileOpen(false)}
          >
            <span className="flex items-center gap-2.5">
              <Ticket className="h-4 w-4 shrink-0" />
              <span>{t('participant.shell.navRegistrations')}</span>
            </span>
            <span className="rounded-full bg-amber-400 px-2 py-0.5 font-mono text-[10px] font-bold text-slate-950">
              {counts.myRegs}
            </span>
          </NavLink>

          <div className="px-3 pb-2 pt-5 font-mono text-[10px] uppercase tracking-wider text-slate-500">
            {t('participant.shell.menuGroupArchive')}
          </div>

          <NavLink
            to="/participant/certificates"
            className={navLinkClass}
            onClick={() => setMobileOpen(false)}
          >
            <span className="flex items-center gap-2.5">
              <Award className="h-4 w-4 shrink-0" />
              <span>{t('participant.shell.navCertificates')}</span>
            </span>
            <span className="rounded-md bg-emerald-500/20 px-1.5 py-0.5 font-mono text-[10px] text-emerald-300">
              {counts.myCerts}
            </span>
          </NavLink>

          <NavLink
            to="/participant/history"
            className={navLinkClass}
            onClick={() => setMobileOpen(false)}
          >
            <span className="flex items-center gap-2.5">
              <Clock className="h-4 w-4 shrink-0" />
              <span>{t('participant.shell.navHistory')}</span>
            </span>
          </NavLink>

          <NavLink
            to="/participant/profile"
            className={navLinkClass}
            onClick={() => setMobileOpen(false)}
          >
            <span className="flex items-center gap-2.5">
              <UserCheck className="h-4 w-4 shrink-0" />
              <span>{t('participant.shell.navProfile')}</span>
            </span>
          </NavLink>
        </nav>

        {/* Footer Info */}
        <div className="border-t border-sky-400/10 px-5 py-4 text-center font-mono text-[10px] tracking-wider text-slate-500">
          FST • UIN JAKARTA
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="relative z-10 flex h-screen min-w-0 flex-1 flex-col overflow-auto bg-[#020510]">
        <AdminStarfield />

        {/* Topbar Header */}
        <header className="sticky top-0 z-20 shrink-0 border-b border-sky-400/15 bg-[#050a18]/85 px-6 py-3.5 backdrop-blur-xl">
          <div className="flex w-full max-w-[1200px] items-center justify-between gap-3">
            {/* Left: Hamburger & Page Title */}
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                className="rounded-xl border border-sky-400/20 bg-[#0b1224] p-2 text-slate-200 hover:bg-slate-800 lg:hidden"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-lg font-bold tracking-tight text-white">
                    {getPageTitle()}
                  </h1>
                  <span className="hidden font-mono text-xs text-sky-400/70 sm:inline-block">
                    / Fakultas Sains dan Teknologi
                  </span>
                </div>
                <p className="hidden text-xs text-slate-400 sm:block">
                  {t('participant.shell.topbarSub')}
                </p>
              </div>
            </div>

            {/* Right: Theme Switcher, Language Switcher, Notifications, Profile */}
            <div className="flex items-center gap-3">
              <ThemeToggle />
              <LanguageToggle />

              {/* Notification Bell */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setNotifOpen((prev) => !prev)}
                  className="relative rounded-xl border border-sky-400/20 bg-[#0b1224] p-2 text-slate-200 transition hover:border-sky-400/40 hover:bg-[#111c36]"
                  title="Notifikasi & Pengingat Jadwal"
                >
                  <Bell className="h-4 w-4" />
                  {notifications.length > 0 && (
                    <span className="absolute -right-1.5 -top-1.5 flex h-4 w-4 items-center justify-center rounded-full border border-[#050a18] bg-amber-400 font-mono text-[10px] font-bold text-slate-950">
                      {notifications.length}
                    </span>
                  )}
                </button>

                {notifOpen && (
                  <div className="absolute right-0 top-12 z-50 w-80 rounded-2xl border border-sky-400/25 bg-[#070d1f] p-4 shadow-2xl shadow-black/80 sm:w-96">
                    <div className="mb-3 flex items-center justify-between border-b border-sky-400/15 pb-2.5">
                      <span className="text-xs font-bold text-white">
                        {t('participant.notifications.title')}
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
                          Belum ada notifikasi baru.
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

              {/* Participant Profile & Logout */}
              <div className="flex items-center gap-2.5 border-l border-sky-400/15 pl-3">
                {profile?.avatar_url ? (
                  <img
                    src={profile.avatar_url}
                    alt={profile.full_name || 'Foto profil'}
                    className="h-8 w-8 rounded-full border border-sky-300/35 object-cover"
                  />
                ) : (
                  <div className="flex h-8 w-8 items-center justify-center rounded-full border border-sky-300/35 bg-sky-500/20 text-xs font-bold text-sky-200">
                    {initials}
                  </div>
                )}
                <div className="hidden text-left leading-tight md:block">
                  <div className="text-xs font-semibold text-white">
                    {profile?.full_name || t('participant.userFallback')}
                  </div>
                  <div className="font-mono text-[10px] text-slate-400">
                    {profile?.student_or_employee_number || profile?.email}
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

        {/* Dynamic Workspace Container */}
        <main className="relative z-10 w-full max-w-[1200px] shrink-0 space-y-6 p-6">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
