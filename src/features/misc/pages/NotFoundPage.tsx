import { Link } from 'react-router-dom'
import { useLanguage } from '../../../shared/i18n/language-context'

export function NotFoundPage() {
  const { t } = useLanguage()

  return (
    <section className="content-section">
      <p className="eyebrow">404</p>
      <h1>{t('notFound.title')}</h1>
      <Link className="text-link" to="/">{t('notFound.back')}</Link>
    </section>
  )
}
