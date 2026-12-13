import { useLanguage } from './language-context'
import type { Locale } from './types'

const LOCALES: Locale[] = ['id', 'en']

export function LanguageToggle() {
  const { locale, setLocale, t } = useLanguage()

  return (
    <div className="language-toggle" role="group" aria-label={t('language.label')}>
      {LOCALES.map((option) => (
        <button
          key={option}
          aria-pressed={option === locale}
          className={option === locale ? 'active' : undefined}
          onClick={() => setLocale(option)}
          type="button"
        >
          {t(`language.${option}`)}
        </button>
      ))}
    </div>
  )
}
