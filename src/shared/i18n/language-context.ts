import { createContext, useContext } from 'react'
import type { Locale, TranslationKey } from './types'

export interface LanguageContextValue {
  locale: Locale
  setLocale: (locale: Locale) => void
  t: (key: TranslationKey, params?: Record<string, string | number>) => string
}

export const LanguageContext = createContext<LanguageContextValue | null>(null)

export function useLanguage() {
  const context = useContext(LanguageContext)
  if (!context) throw new Error('useLanguage harus digunakan di dalam LanguageProvider.')
  return context
}
