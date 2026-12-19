import { RouterProvider } from 'react-router-dom'
import { AuthProvider } from '../features/auth/context/AuthContext'
import { LanguageProvider } from '../shared/i18n/LanguageContext'
import { router } from './router'

export function App() {
  return (
    <LanguageProvider>
      <AuthProvider>
        <RouterProvider router={router} />
      </AuthProvider>
    </LanguageProvider>
  )

  
}

