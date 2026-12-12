import { createBrowserRouter } from 'react-router-dom'
import { AppLayout } from './layouts/AppLayout'
import { AdminLayout } from './layouts/AdminLayout'
import { ParticipantLayout } from './layouts/ParticipantLayout'
import { DashboardPage } from '../features/dashboard/pages/DashboardPage'
import { EventsPage } from '../features/events/pages/EventsPage'
import { AdminDashboardPage } from '../features/admin/dashboard/pages/AdminDashboardPage'
import { AdminEventsPage } from '../features/admin/events/pages/AdminEventsPage'
import { AdminRegistrationsPage } from '../features/admin/registrations/pages/AdminRegistrationsPage'
import { ParticipantDashboardPage } from '../features/participant/dashboard/pages/ParticipantDashboardPage'
import { ParticipantEventsPage } from '../features/participant/events/pages/ParticipantEventsPage'
import { ParticipantCertificatesPage } from '../features/participant/certificates/pages/ParticipantCertificatesPage'
import { AuthPage } from '../features/auth/pages/AuthPage'
import { RequireAuth } from '../features/auth/components/RequireAuth'
import { NotFoundPage } from '../features/misc/pages/NotFoundPage'

export const router = createBrowserRouter([
  {
    path: '/',
    element: <AppLayout />,
    children: [
      { index: true, element: <DashboardPage /> },
      { path: 'events', element: <EventsPage /> },
      { path: 'login', element: <AuthPage key="login" mode="login" /> },
      { path: 'signup', element: <AuthPage key="signup" mode="signup" /> },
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
          { path: 'registrations', element: <AdminRegistrationsPage /> },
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
          { index: true, element: <ParticipantDashboardPage /> },
          { path: 'events', element: <ParticipantEventsPage /> },
          { path: 'certificates', element: <ParticipantCertificatesPage /> },
          { path: '*', element: <NotFoundPage /> },
        ],
      },
    ],
  },
])
