import { Link, NavLink, Outlet } from 'react-router-dom'
import { useAuth } from '../../features/auth/context/auth-context'
import { supabase } from '../../lib/supabase/client'

export function AppLayout() {
  const { profile } = useAuth()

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
        <nav className="main-nav" aria-label="Navigasi utama">
          <NavLink to="/" end>Beranda</NavLink>
          <NavLink to="/events">Kegiatan</NavLink>
        </nav>
        <div className="role-links" aria-label="Akun pengguna">
          {profile ? (
            <>
              <Link to={profile.role === 'admin' ? '/admin' : '/participant'}>{profile.full_name || 'Akun saya'}</Link>
              <button className="nav-signout" onClick={handleSignOut} type="button">Keluar</button>
            </>
          ) : (
            <>
              <Link to="/login">Masuk</Link>
              <Link className="nav-signup" to="/signup">Daftar</Link>
            </>
          )}
        </div>
        <span className="language-label">ID / EN</span>
      </header>
      <main className="page-content"><Outlet /></main>
    </div>
  )
}
