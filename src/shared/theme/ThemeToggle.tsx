import { Moon, Sun } from 'lucide-react'
import { useTheme } from './theme-context'

export function ThemeToggle() {
  const { isDark, toggleTheme } = useTheme()

  return (
    <button
      type="button"
      onClick={toggleTheme}
      title={isDark ? 'Ganti ke Light Mode' : 'Ganti ke Dark Mode'}
      aria-label={isDark ? 'Aktifkan Light Mode' : 'Aktifkan Dark Mode'}
      className={`inline-flex h-[30px] w-[30px] cursor-pointer items-center justify-center rounded-full border transition ${
        isDark
          ? 'border-sky-400/25 bg-slate-900/90 text-sky-400 hover:border-sky-400/60 hover:text-sky-300'
          : 'border-blue-700/20 bg-white/90 text-blue-700 hover:border-blue-600/50 hover:bg-blue-50'
      }`}
    >
      {isDark ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
    </button>
  )
}
