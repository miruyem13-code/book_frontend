import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ArrowRight } from 'lucide-react'

export function NotFoundPage() {
  const { t } = useTranslation()
  return <div className="content-page not-found">
    <div className="not-found-number" aria-hidden="true">404</div>
    <h1>{t('notFound')}</h1>
    <Link to="/" className="button button-dark">{t('backHome')}<ArrowRight size={16} aria-hidden="true" /></Link>
  </div>
}
