import { useLanguage } from './language-context'

export function LanguageToggle() {
  const { locale, setLocale } = useLanguage()

  return (
    <div
      className="inline-flex items-center rounded-full border border-sky-400/25 bg-slate-900/90 p-1"
      role="group"
      aria-label="Language Switcher"
    >
      <button
        type="button"
        onClick={() => setLocale('id')}
        className={`cursor-pointer rounded-full px-2.5 py-0.5 text-[11px] font-extrabold transition ${
          locale === 'id'
            ? 'bg-sky-500 text-slate-950'
            : 'text-slate-300 hover:text-white'
        }`}
      >
        ID
      </button>
      <button
        type="button"
        onClick={() => setLocale('en')}
        className={`cursor-pointer rounded-full px-2.5 py-0.5 text-[11px] font-extrabold transition ${
          locale === 'en'
            ? 'bg-sky-500 text-slate-950'
            : 'text-slate-300 hover:text-white'
        }`}
      >
        EN
      </button>
    </div>
  )
}