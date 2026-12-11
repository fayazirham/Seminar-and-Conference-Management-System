import { NavLink, Outlet } from 'react-router-dom'

export function AppLayout() {
  return (
    <div className="app-shell">
      <header className="topbar">
        <NavLink className="brand" to="/" end>
          <span className="brand-mark" aria-hidden="true">S</span>
          <span>Seminar<span className="brand-light">Hub</span></span>
        </NavLink>
        <nav className="main-nav" aria-label="Navigasi utama">
          <NavLink to="/" end>Ringkasan</NavLink>
          <NavLink to="/events">Kegiatan</NavLink>
        </nav>
        <span className="language-label">ID / EN</span>
      </header>
      <main className="page-content"><Outlet /></main>
    </div>
  )
}
