import { createBrowserRouter } from 'react-router-dom'
import { LandingRedirect } from './LandingRedirect'
import { AppLayout } from './layouts/AppLayout'
import { AdminLayout } from './layouts/AdminLayout'
import { ParticipantLayout } from './layouts/ParticipantLayout'
import { EventsPage } from '../features/events/pages/EventsPage'
import { AdminDashboardPage } from '../features/admin/dashboard/pages/AdminDashboardPage'
import { AdminEventsPage } from '../features/admin/events/pages/AdminEventsPage'
import { AdminSpeakersPage } from '../features/admin/speakers/pages/AdminSpeakersPage'
import { AdminRegistrationsPage } from '../features/admin/registrations/pages/AdminRegistrationsPage'
import { AdminCertificatesPage } from '../features/admin/certificates/pages/AdminCertificatesPage'
import { AdminReportsPage } from '../features/admin/reports/pages/AdminReportsPage'
import { AdminCertificateTemplatesPage } from '../features/admin/certificate-templates/pages/AdminCertificateTemplatesPage'
import { ParticipantRegistrationsPage } from '../features/participant/registrations/pages/ParticipantRegistrationsPage'
import { ParticipantEventsPage } from '../features/participant/events/pages/ParticipantEventsPage'
import { ParticipantCertificatesPage } from '../features/participant/certificates/pages/ParticipantCertificatesPage'
import { AuthPage } from '../features/auth/pages/AuthPage'
import { RequireAuth } from '../features/auth/components/RequireAuth'
import { NotFoundPage } from '../features/misc/pages/NotFoundPage'
import { AdminRundownPage } from '../features/admin/rundown/pages/AdminRundownPage'
import { ParticipantHistoryPage } from '../features/participant/history/pages/ParticipantHistoryPage'
import { ParticipantProfilePage } from '../features/participant/profile/pages/ParticipantProfilePage'
import { VerifyCertificatePage } from '../features/certificates/pages/VerifyCertificatePage'
import { ForgotPasswordPage } from '../features/auth/pages/ForgotPasswordPage'
import { ResetPasswordPage } from '../features/auth/pages/ResetPasswordPage'

export const router = createBrowserRouter([
  {
    path: '/',
    element: <LandingRedirect />,
  },
  {
    element: <AppLayout />,
    children: [
      { path: 'events', element: <EventsPage /> },
      { path: 'login', element: <AuthPage key="login" mode="login" /> },
      { path: 'signup', element: <AuthPage key="signup" mode="signup" /> },
      { path: 'forgot-password', element: <ForgotPasswordPage /> },
      { path: 'reset-password', element: <ResetPasswordPage /> },
      { path: 'verify/:code', element: <VerifyCertificatePage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
  {
    path: '/admin',
    element: <RequireAuth role="admin" />,
    children: [
      {
        element: <AdminLayout />,
        children: [
          { index: true, element: <AdminDashboardPage /> },
          { path: 'events', element: <AdminEventsPage /> },
          { path: 'rundown', element: <AdminRundownPage /> },
          { path: 'speakers', element: <AdminSpeakersPage /> },
          { path: 'registrations', element: <AdminRegistrationsPage /> },
          { path: 'certificates', element: <AdminCertificatesPage /> },
          { path: 'reports', element: <AdminReportsPage /> },
          { path: 'certificate-templates', element: <AdminCertificateTemplatesPage /> },
          { path: '*', element: <NotFoundPage /> },
        ],
      },
    ],
  },
  {
    path: '/participant',
    element: <RequireAuth role="participant" />,
    children: [
      {
        element: <ParticipantLayout />,
        children: [
          { index: true, element: <ParticipantEventsPage /> },
          { path: 'registrations', element: <ParticipantRegistrationsPage /> },
          { path: 'certificates', element: <ParticipantCertificatesPage /> },
          { path: 'history', element: <ParticipantHistoryPage /> },
          { path: 'profile', element: <ParticipantProfilePage /> },
          { path: '*', element: <NotFoundPage /> },
        ],
      },
    ],
  },
])
