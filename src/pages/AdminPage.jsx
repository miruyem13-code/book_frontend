import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { adminApi, errorKey } from '../lib/api'
import { EmptyState, ErrorState, LoadingState } from '../components/Books'

const sectionLabels = {
  analytics: 'adminAnalytics', books: 'adminBooks', authors: 'adminAuthors', categories: 'adminCategories',
  audio: 'adminAudio', vocabulary: 'adminVocabulary', users: 'adminUsers', subscriptions: 'adminSubscriptions', reviews: 'adminReviews',
}

// Columns shown per section. Only primitive fields are rendered; nested objects are summarised.
const columns = {
  books: [['title', 'Title'], ['status', 'Status'], ['language', 'Language'], ['isPremium', 'Premium']],
  authors: [['name', 'Name'], ['slug', 'Slug']],
  categories: [['name', 'Name'], ['slug', 'Slug']],
  audio: [['language', 'Language'], ['durationSec', 'Duration (s)'], ['status', 'Status']],
  vocabulary: [['word', 'Word'], ['language', 'Language'], ['partOfSpeech', 'Part of speech']],
  users: [['name', 'Name'], ['email', 'Email'], ['role', 'Role'], ['isActive', 'Active']],
  subscriptions: [['status', 'Status'], ['expiresAt', 'Expires']],
  reviews: [['rating', 'Rating'], ['isVisible', 'Visible'], ['createdAt', 'Created']],
}

function cell(value) {
  if (value == null) return '—'
  if (typeof value === 'boolean') return value ? '✓' : '—'
  if (typeof value === 'object') return value.name || value.code || value.title || '—'
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(value)) return new Date(value).toLocaleDateString()
  return String(value)
}

function Overview() {
  const { t } = useTranslation()
  const query = useQuery({ queryKey: ['admin', 'overview'], queryFn: adminApi.overview })
  if (query.isPending) return <LoadingState label={t('loading')} />
  if (query.isError) return <ErrorState label={t(errorKey(query.error))} onRetry={() => query.refetch()} />
  const stats = [
    ['users', 'statUsers'], ['books', 'statBooks'], ['publishedBooks', 'statPublished'],
    ['pendingAssetReviews', 'statPendingAssets'], ['activeSubscriptions', 'statActiveSubs'], ['pendingReviewModeration', 'statPendingReviews'],
  ]
  return <div className="stat-grid">
    {stats.map(([key, labelKey]) => <div className="stat-card" key={key}>
      <span className="stat-label">{t(labelKey)}</span>
      <strong className="stat-value">{query.data[key] ?? 0}</strong>
    </div>)}
  </div>
}

function DataTable({ section }) {
  const { t } = useTranslation()
  const [page, setPage] = useState(1)
  const query = useQuery({
    queryKey: ['admin', section, page],
    queryFn: () => adminApi.list(section, { page, limit: 25 }),
    placeholderData: (previous) => previous,
  })
  if (query.isPending) return <LoadingState label={t('loading')} />
  if (query.isError) return <ErrorState label={t(errorKey(query.error))} onRetry={() => query.refetch()} />

  const { items, meta } = query.data
  if (!items.length) return <EmptyState title={t(sectionLabels[section])} body={t('noResultsBody')} />
  const fields = columns[section] || Object.keys(items[0]).filter((key) => typeof items[0][key] !== 'object').slice(0, 4).map((key) => [key, key])

  return <>
    <div className="admin-table-wrap">
      <table className="admin-table">
        <thead><tr>{fields.map(([key, label]) => <th key={key} scope="col">{label}</th>)}</tr></thead>
        <tbody>
          {items.map((item, index) => <tr key={item.id ?? index}>
            {fields.map(([key]) => <td key={key}>{cell(item[key])}</td>)}
          </tr>)}
        </tbody>
      </table>
    </div>
    {meta.totalPages > 1 && <nav className="pagination" aria-label={t(sectionLabels[section])}>
      <button type="button" className="icon-button" disabled={page <= 1} onClick={() => setPage((value) => value - 1)} aria-label={t('backToBook')}><ChevronLeft size={18} /></button>
      <span>{page} / {meta.totalPages}</span>
      <button type="button" className="icon-button" disabled={page >= meta.totalPages} onClick={() => setPage((value) => value + 1)} aria-label={t('viewAll')}><ChevronRight size={18} /></button>
    </nav>}
  </>
}

export function AdminPage() {
  const { t } = useTranslation()
  const { section } = useParams()
  const current = sectionLabels[section] ? section : 'analytics'

  return <div className="content-page admin-page">
    <div className="page-intro">
      <p className="eyebrow">{t('adminTitle')}</p>
      <h1>{t(sectionLabels[current])}</h1>
    </div>
    <nav className="member-nav admin-nav" aria-label={t('adminTitle')}>
      {Object.keys(sectionLabels).map((key) => <Link key={key} className={current === key ? 'active' : ''} to={`/admin/${key}`} aria-current={current === key ? 'page' : undefined}>{t(sectionLabels[key])}</Link>)}
    </nav>
    {current === 'analytics' ? <Overview /> : <DataTable section={current} />}
  </div>
}
