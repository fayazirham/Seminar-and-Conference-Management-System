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
  Users,
  X,
} from 'lucide-react'
import { useAuth } from '../../features/auth/context/auth-context'
import { supabase } from '../../lib/supabase/client'
import type { AdminLang } from '../../features/admin/types'
import { adminDict, getStoredAdminLang } from '../../features/admin/i18n'
import { SpecChecklistModal } from '../../features/admin/components/SpecChecklistModal'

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
  const [lang, setLang] = useState<AdminLang>(getStoredAdminLang)
  const [showSpecs, setShowSpecs] = useState(true)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [notifOpen, setNotifOpen] = useState(false)
  const [checklistOpen, setChecklistOpen] = useState(false)
  const [notifications, setNotifications] = useState<NotifItem[]>([])
  const [counts, setCounts] = useState({ events: 0, speakers: 0, pending: 0 })

  const t = adminDict[lang]

  useEffect(() => {
    document.body.classList.toggle('hide-specs', !showSpecs)
  }, [showSpecs])

  useEffect(() => {
    async function loadSidebarMeta() {
      if (!supabase) return
      const [evRes, spRes, penRes, notifRes] = await Promise.all([
        supabase.from('events').select('id', { count: 'exact', head: true }),
        supabase.from('speaker').select('id', { count: 'exact', head: true }),
        supabase.from('registration').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
        supabase
          .from('notifications')
          .select('id, title, message, created_at, is_read')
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
  }, [location.pathname])

  const handleSignOut = async () => {
    await supabase?.auth.signOut()
  }

  const toggleLanguage = (next: AdminLang) => {
    setLang(next)
    localStorage.setItem('seminarhub_admin_lang', next)
  }

  const getPageTitle = () => {
    const p = location.pathname
    if (p.includes('/events')) return t.navEvents
    if (p.includes('/rundown')) return t.navRundown
    if (p.includes('/speakers')) return t.navSpeakers
    if (p.includes('/registrations')) return t.navRegistrations
    if (p.includes('/certificates')) return t.navCertificates
    if (p.includes('/reports')) return t.navReports
    return t.navDashboard
  }

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    isActive
      ? 'w-full flex items-center justify-between px-3 py-2.5 rounded-lg bg-blue-700 text-white font-semibold shadow-sm'
      : 'w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-slate-300 hover:bg-slate-800 hover:text-white transition'

  const initials = (profile?.full_name || 'AP')
    .split(' ')
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase()

  return (
    <div className="admin-shell-exact flex min-h-screen bg-[#f8fafc] text-slate-900 antialiased">
      {/* Mobile Sidebar Backdrop */}
      {mobileOpen && (
        <div
          onClick={() => setMobileOpen(false)}
          className="fixed inset-0 z-30 bg-slate-900/50 lg:hidden"
        />
      )}

      {/* Left Sidebar Navigation (w-72 slate-900) */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-72 shrink-0 flex-col border-r border-slate-800 bg-slate-900 text-slate-200 transition-transform duration-200 lg:static lg:translate-x-0 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Branding Header */}
        <div className="flex items-center justify-between border-b border-slate-800 p-5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 flex-col items-center justify-center rounded-xl border border-blue-500/40 bg-blue-700 font-mono font-bold text-white shadow-inner">
              <span className="text-xs leading-none">FST</span>
              <span className="mt-0.5 text-[9px] text-blue-200">HUB</span>
            </div>
            <div>
              <div className="text-sm font-bold tracking-tight text-white">FST EventHub</div>
              <div className="font-mono text-[11px] text-blue-300">Admin & Panitia Panel</div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="p-1 text-slate-400 hover:text-white lg:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Role Indicator Badge [Utama-K] */}
        <div className="flex items-center justify-between border-b border-slate-800/80 bg-slate-950/60 px-4 py-3 text-xs">
          <span className="font-mono text-[11px] text-slate-400">{t.roleLabel}</span>
          <div className="flex items-center gap-1.5">
            <span className="rounded-full border border-emerald-500/30 bg-emerald-500/20 px-2 py-0.5 font-mono text-[10px] font-semibold text-emerald-300">
              Admin / Panitia
            </span>
            <span className="spec-badge spec-utama">[Utama-K]</span>
          </div>
        </div>

        {/* 7 Navigation Menu Items */}
        <nav className="flex-1 space-y-1 overflow-y-auto p-3.5 text-xs font-medium">
          <div className="px-3 pb-2 pt-1 font-mono text-[10px] uppercase tracking-wider text-slate-500">
            {t.menuGroupMain}
          </div>

          <NavLink to="/admin" end className={navLinkClass} onClick={() => setMobileOpen(false)}>
            <span className="flex items-center gap-2.5">
              <Home className="h-4 w-4 shrink-0" />
              <span>{t.navDashboard}</span>
            </span>
            <span className="rounded bg-blue-900/80 px-1.5 py-0.5 font-mono text-[10px] text-blue-200">
              KPI
            </span>
          </NavLink>

          <NavLink to="/admin/events" className={navLinkClass} onClick={() => setMobileOpen(false)}>
            <span className="flex items-center gap-2.5">
              <Calendar className="h-4 w-4 shrink-0" />
              <span>{t.navEvents}</span>
            </span>
            <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-slate-300">
              {counts.events}
            </span>
          </NavLink>

          <NavLink to="/admin/rundown" className={navLinkClass} onClick={() => setMobileOpen(false)}>
            <span className="flex items-center gap-2.5">
              <Clock className="h-4 w-4 shrink-0" />
              <span>{t.navRundown}</span>
            </span>
          </NavLink>

          <NavLink to="/admin/speakers" className={navLinkClass} onClick={() => setMobileOpen(false)}>
            <span className="flex items-center gap-2.5">
              <Mic className="h-4 w-4 shrink-0" />
              <span>{t.navSpeakers}</span>
            </span>
            <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-slate-300">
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
              <span>{t.navRegistrations}</span>
            </span>
            <span className="rounded-full bg-amber-500 px-1.5 py-0.5 font-mono text-[10px] font-bold text-slate-950">
              {counts.pending}
            </span>
          </NavLink>

          <div className="px-3 pb-2 pt-4 font-mono text-[10px] uppercase tracking-wider text-slate-500">
            {t.menuGroupOutput}
          </div>

          <NavLink
            to="/admin/certificates"
            className={navLinkClass}
            onClick={() => setMobileOpen(false)}
          >
            <span className="flex items-center gap-2.5">
              <Award className="h-4 w-4 shrink-0" />
              <span>{t.navCertificates}</span>
            </span>
          </NavLink>

          <NavLink to="/admin/reports" className={navLinkClass} onClick={() => setMobileOpen(false)}>
            <span className="flex items-center gap-2.5">
              <FileBarChart2 className="h-4 w-4 shrink-0" />
              <span>{t.navReports}</span>
            </span>
          </NavLink>
        </nav>

        {/* Bottom Spec Checklist Shortcut */}
        <div className="border-t border-slate-800 p-4">
          <button
            type="button"
            onClick={() => setChecklistOpen(true)}
            className="flex w-full items-center justify-between rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 font-mono text-xs text-blue-300 transition hover:bg-slate-700"
          >
            <span>📋 Peta Fitur UAS (25/25)</span>
            <span>→</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Topbar Header */}
        <header className="sticky top-0 z-20 border-b border-slate-200 bg-white px-4 py-3 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            {/* Left: Hamburger & Page Breadcrumb */}
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                className="rounded-lg border border-slate-200 p-2 text-slate-700 hover:bg-slate-100 lg:hidden"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-base font-bold text-slate-900 sm:text-lg">{getPageTitle()}</h1>
                  <span className="hidden font-mono text-xs text-slate-400 sm:inline-block">
                    / Fakultas Sains dan Teknologi
                  </span>
                </div>
                <p className="hidden text-xs text-slate-500 sm:block">{t.topbarSub}</p>
              </div>
            </div>

            {/* Right: Spec Toggle, Language Switcher, Notifications, Admin Profile */}
            <div className="flex items-center gap-2 sm:gap-3">
              {/* Mode Anotasi Spesifikasi */}
              <label className="flex cursor-pointer select-none items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs hover:bg-slate-100">
                <input
                  type="checkbox"
                  checked={showSpecs}
                  onChange={(e) => setShowSpecs(e.target.checked)}
                  className="rounded accent-blue-700"
                />
                <span className="hidden font-mono text-[11px] font-semibold text-slate-700 md:inline">
                  {t.specMode}
                </span>
                <span className="font-mono text-[11px] font-semibold text-slate-700 md:hidden">
                  Spec
                </span>
              </label>

              {/* Language Switcher [Utama-L] */}
              <div className="flex items-center gap-1">
                <div className="inline-flex overflow-hidden rounded-lg border border-slate-300 bg-slate-100 p-0.5 font-mono text-xs">
                  <button
                    type="button"
                    onClick={() => toggleLanguage('id')}
                    className={`rounded-md px-2 py-1 font-bold transition ${
                      lang === 'id' ? 'bg-blue-700 text-white' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    ID
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleLanguage('en')}
                    className={`rounded-md px-2 py-1 font-bold transition ${
                      lang === 'en' ? 'bg-blue-700 text-white' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    EN
                  </button>
                </div>
                <span className="spec-badge spec-utama hidden sm:inline-flex">[Utama-L]</span>
              </div>

              {/* Notification Bell [Bonus-G] */}
              <div className="relative flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setNotifOpen((prev) => !prev)}
                  className="relative rounded-lg border border-slate-200 bg-white p-2 text-slate-700 transition hover:bg-slate-50"
                  title="Notifikasi & Log Aktivitas"
                >
                  <Bell className="h-4 w-4" />
                  {notifications.length > 0 && (
                    <span className="absolute -right-1.5 -top-1.5 flex h-4 w-4 items-center justify-center rounded-full border border-white bg-amber-500 font-mono text-[10px] font-bold text-slate-950">
                      {notifications.length}
                    </span>
                  )}
                </button>
                <span className="spec-badge spec-bonus hidden xl:inline-flex">[Bonus-G]</span>

                {notifOpen && (
                  <div className="absolute right-0 top-11 z-50 w-80 rounded-xl border border-slate-200 bg-white p-3.5 shadow-xl sm:w-96">
                    <div className="mb-2.5 flex items-center justify-between border-b border-slate-100 pb-2.5">
                      <span className="text-xs font-bold text-slate-800">{t.notifHeader}</span>
                      <button
                        type="button"
                        onClick={() => setNotifOpen(false)}
                        className="text-[11px] font-medium text-blue-700 hover:underline"
                      >
                        Tutup
                      </button>
                    </div>
                    <div className="max-h-64 space-y-2 overflow-y-auto text-xs">
                      {notifications.length === 0 ? (
                        <p className="py-4 text-center text-slate-400">
                          Belum ada log aktivitas notifikasi.
                        </p>
                      ) : (
                        notifications.map((item) => (
                          <div
                            key={item.id}
                            className="rounded-lg border border-blue-200 bg-blue-50/70 p-2.5"
                          >
                            <div className="font-semibold text-slate-800">{item.title}</div>
                            <p className="mt-0.5 text-slate-600">{item.message}</p>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Admin Profile & Logout [Utama-A] */}
              <div className="flex items-center gap-2 border-l border-slate-200 pl-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-full border border-blue-200 bg-blue-100 text-xs font-bold text-blue-800">
                  {initials}
                </div>
                <div className="hidden text-left leading-tight md:block">
                  <div className="text-xs font-semibold text-slate-800">
                    {profile?.full_name || 'Admin FST'}
                  </div>
                  <div className="font-mono text-[10px] text-slate-500">
                    {profile?.email || 'admin.fst@ac.id'}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="rounded-lg p-1.5 text-slate-500 transition hover:bg-rose-50 hover:text-rose-600"
                  title={t.signOut}
                >
                  <LogOut className="h-4 w-4" />
                </button>
                <span className="spec-badge spec-utama hidden xl:inline-flex">[Utama-A]</span>
              </div>
            </div>
          </div>
        </header>

        {/* Dynamic Workspace Container */}
        <main className="mx-auto w-full max-w-7xl flex-1 space-y-6 p-4 sm:p-6">
          <Outlet context={{ lang }} />
        </main>
      </div>

      <SpecChecklistModal open={checklistOpen} onClose={() => setChecklistOpen(false)} />
    </div>
  )
}