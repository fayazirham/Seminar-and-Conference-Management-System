import { NavLink, Outlet } from 'react-router-dom'
import { useAuth } from '../../features/auth/context/auth-context'
import { supabase } from '../../lib/supabase/client'

export function AdminLayout() {
  const { profile } = useAuth()

  const handleSignOut = async () => {
    await supabase?.auth.signOut()
  }

  return (
    <div className="workspace-shell admin-workspace">
      <aside className="workspace-sidebar">
        <NavLink className="brand" to="/admin" end>
          <span className="brand-mark" aria-hidden="true">S</span>
          <span>Seminar<span className="brand-light">Hub</span></span>
        </NavLink>
        <p className="sidebar-label">ADMINISTRASI</p>
        <nav className="workspace-nav" aria-label="Navigasi admin">
          <NavLink to="/admin" end><span aria-hidden="true">▦</span> Ringkasan</NavLink>
          <NavLink to="/admin/events"><span aria-hidden="true">◷</span> Kegiatan</NavLink>
          <NavLink to="/admin/registrations"><span aria-hidden="true">◎</span> Pendaftaran</NavLink>
        </nav>
        <div className="sidebar-bottom">
          <span className="user-avatar" aria-hidden="true">A</span>
          <span className="sidebar-user-copy"><strong>{profile?.full_name || 'Administrator'}</strong><small>Admin sistem</small></span>
          <button aria-label="Keluar dari akun" className="sidebar-signout" onClick={handleSignOut} type="button">Keluar</button>
        </div>
      </aside>
      <div className="workspace-main">
        <header className="workspace-topbar">
          <span className="workspace-context">SeminarHub <span>/</span> Admin</span>
          <div className="role-links" aria-label="Pratinjau tampilan peran">
            <NavLink to="/">Publik</NavLink>
            <NavLink to="/participant">Peserta</NavLink>
          </div>
        </header>
        <main className="workspace-content"><Outlet /></main>
      </div>
    </div>
  )
}
