import { NavLink, Outlet } from 'react-router-dom'
import { useAuth } from '../../features/auth/context/auth-context'
import { supabase } from '../../lib/supabase/client'

export function ParticipantLayout() {
  const { profile } = useAuth()

  const handleSignOut = async () => {
    await supabase?.auth.signOut()
  }

  return (
    <div className="workspace-shell participant-workspace">
      <aside className="workspace-sidebar">
        <NavLink className="brand" to="/participant" end>
          <span className="brand-mark" aria-hidden="true">S</span>
          <span>Seminar<span className="brand-light">Hub</span></span>
        </NavLink>
        <p className="sidebar-label">AREA PESERTA</p>
        <nav className="workspace-nav" aria-label="Navigasi peserta">
          <NavLink to="/participant" end><span aria-hidden="true">▦</span> Ringkasan</NavLink>
          <NavLink to="/participant/events"><span aria-hidden="true">◷</span> Cari kegiatan</NavLink>
          <NavLink to="/participant/certificates"><span aria-hidden="true">◇</span> Sertifikat</NavLink>
        </nav>
        <div className="sidebar-bottom">
          <span className="user-avatar participant-avatar" aria-hidden="true">P</span>
          <span className="sidebar-user-copy"><strong>{profile?.full_name || 'Peserta'}</strong><small>Akun peserta</small></span>
          <button aria-label="Keluar dari akun" className="sidebar-signout" onClick={handleSignOut} type="button">Keluar</button>
        </div>
      </aside>
      <div className="workspace-main">
        <header className="workspace-topbar">
          <span className="workspace-context">SeminarHub <span>/</span> Peserta</span>
          <div className="role-links" aria-label="Pratinjau tampilan peran">
            <NavLink to="/">Publik</NavLink>
            <NavLink to="/admin">Admin</NavLink>
          </div>
        </header>
        <main className="workspace-content"><Outlet /></main>
      </div>
    </div>
  )
}
