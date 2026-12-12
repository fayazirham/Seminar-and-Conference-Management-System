import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../context/auth-context'
import type { UserRole } from '../types'

export function RequireAuth({ role }: { role?: UserRole }) {
  const { user, profile, loading, error } = useAuth()
  const location = useLocation()

  if (loading) return <div className="auth-loading" role="status">Memeriksa sesi akun...</div>
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />
  if (error || !profile) {
    return (
      <main className="auth-message-page">
        <section className="auth-message-card">
          <p className="eyebrow">PROFIL AKUN</p>
          <h1>Profil belum dapat dimuat</h1>
          <p>{error ?? 'Data profil tidak ditemukan.'}</p>
          <button className="auth-secondary-button" onClick={() => window.location.reload()} type="button">Coba lagi</button>
        </section>
      </main>
    )
  }
  if (role && profile.role !== role) {
    return <Navigate to={profile.role === 'admin' ? '/admin' : '/participant'} replace />
  }

  return <Outlet />
}
