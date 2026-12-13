import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../context/auth-context'
import { useLanguage } from '../../../shared/i18n/language-context'
import type { UserRole } from '../types'

export function RequireAuth({ role }: { role?: UserRole }) {
  const { user, profile, loading, error } = useAuth()
  const { t } = useLanguage()
  const location = useLocation()

  if (loading) return <div className="auth-loading" role="status">{t('auth.loading')}</div>
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />
  if (error || !profile) {
    return (
      <main className="auth-message-page">
        <section className="auth-message-card">
          <p className="eyebrow">{t('auth.profileErrorEyebrow')}</p>
          <h1>{t('auth.profileErrorTitle')}</h1>
          <p>{error ?? t('auth.profileErrorDefault')}</p>
          <button className="auth-secondary-button" onClick={() => window.location.reload()} type="button">{t('auth.retry')}</button>
        </section>
      </main>
    )
  }
  if (role && profile.role !== role) {
    return <Navigate to={profile.role === 'admin' ? '/admin' : '/participant'} replace />
  }

  return <Outlet />
}
