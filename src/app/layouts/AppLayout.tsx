import { Link, NavLink, Outlet } from 'react-router-dom'
import { useAuth } from '../../features/auth/context/auth-context'
import { supabase } from '../../lib/supabase/client'
import { useLanguage } from '../../shared/i18n/language-context'
import { LanguageToggle } from '../../shared/i18n/LanguageToggle'

export function AppLayout() {
  const { profile } = useAuth()
  const { t } = useLanguage()

  const handleSignOut = async () => {
    await supabase?.auth.signOut()
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <NavLink className="brand" to="/" end>
          <span className="brand-mark" aria-hidden="true">S</span>
          <span>Seminar<span className="brand-light">Hub</span></span>
        </NavLink>
        <nav className="main-nav" aria-label={t('nav.mainLabel')}>
          <NavLink to="/" end>{t('nav.home')}</NavLink>
          <NavLink to="/events">{t('nav.events')}</NavLink>
        </nav>
        <div className="role-links" aria-label={t('nav.userAccountLabel')}>
          {profile ? (
            <>
              <Link to={profile.role === 'admin' ? '/admin' : '/participant'}>{profile.full_name || t('nav.account')}</Link>
              <button className="nav-signout" onClick={handleSignOut} type="button">{t('nav.signOut')}</button>
            </>
          ) : (
            <>
              <Link to="/login">{t('nav.signIn')}</Link>
              <Link className="nav-signup" to="/signup">{t('nav.signUp')}</Link>
            </>
          )}
        </div>
        <LanguageToggle />
      </header>
      <main className="page-content"><Outlet /></main>
    </div>
  )
}
