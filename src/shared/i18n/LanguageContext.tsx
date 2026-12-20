import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { id } from './dictionaries/id'
import { en } from './dictionaries/en'
import type { Dictionary, Locale, TranslationKey } from './types'
import { LanguageContext, type LanguageContextValue } from './language-context'

const STORAGE_KEY = 'seminarhub.language'

const dictionaries: Record<Locale, Dictionary> = { id, en }

function readStoredLocale(): Locale {
  try {
    return window.localStorage.getItem(STORAGE_KEY) === 'en' ? 'en' : 'id'
  } catch {
    return 'id'
  }
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(readStoredLocale)

  useEffect(() => {
    document.documentElement.lang = locale
  }, [locale])

  const setLocale = useCallback((nextLocale: Locale) => {
    setLocaleState(nextLocale)
    try {
      window.localStorage.setItem(STORAGE_KEY, nextLocale)
    } catch {
      return
    }
  }, [])

  const t = useCallback(
    (key: TranslationKey, params?: Record<string, string | number>) => {
      const text = dictionaries[locale][key] ?? id[key]
      if (!params) return text
      return Object.entries(params).reduce(
        (result, [name, value]) => result.replaceAll(`{{${name}}}`, String(value)),
        text,
      )
    },
    [locale],
  )

  const value = useMemo<LanguageContextValue>(
    () => ({ locale, setLocale, t }),
    [locale, setLocale, t],
  )

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>
}
