import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { memberApi, errorKey } from '../lib/api'
import { usePreferences } from '../store/preferences'
import { useSession } from '../store/session'
import { BookCard, BookGridSkeleton, EmptyState, ErrorState } from '../components/Books'
import { languageLabels } from '../lib/catalog'

const sections = ['library', 'favorites', 'history', 'vocabulary', 'statistics', 'profile', 'subscription', 'settings']
const bookSections = ['library', 'favorites', 'history']

const titleKeys = {
  library: 'library', favorites: 'favorites', history: 'history', vocabulary: 'vocabulary',
  statistics: 'statistics', profile: 'profile', subscription: 'subscription', settings: 'settings',
}

function LibraryGrid({ section }) {
  const { t } = useTranslation()
  const query = useQuery({
    queryKey: ['member', section],
    queryFn: () => memberApi[section]({ limit: 24 }),
  })
  if (query.isPending) return <BookGridSkeleton count={8} />
  if (query.isError) return <ErrorState label={t(errorKey(query.error))} onRetry={() => query.refetch()} />

  // Library and history wrap each book with progress; favorites are already flat book records.
  const books = query.data.items.map((item) => (item.book ? { ...item.book, id: item.book.id ?? item.bookId } : item))
  if (!books.length) {
    return <EmptyState
      title={t(section === 'favorites' ? 'favoritesEmpty' : section === 'history' ? 'historyEmpty' : 'emptyLibrary')}
      body={t(section === 'library' ? 'emptyLibraryBody' : 'privateBody')}
      action={t('discoverBooks')}
    />
  }
  return <div className="book-grid">{books.map((book) => <BookCard key={book.id} book={book} />)}</div>
}

function VocabularyList() {
  const { t } = useTranslation()
  const query = useQuery({ queryKey: ['member', 'vocabulary'], queryFn: () => memberApi.vocabulary({ limit: 50 }) })
  if (query.isPending) return <BookGridSkeleton count={3} />
  if (query.isError) return <ErrorState label={t(errorKey(query.error))} onRetry={() => query.refetch()} />
  if (!query.data.items.length) return <EmptyState title={t('vocabulary')} body={t('privateBody')} />
  return <ul className="vocab-list">
    {query.data.items.map((entry) => <li key={entry.id} className="vocab-item">
      <div className="vocab-head">
        <strong>{entry.word}</strong>
        {entry.partOfSpeech && <span className="vocab-pos">{entry.partOfSpeech}</span>}
      </div>
      {entry.translation && <p className="vocab-translation">{entry.translation}</p>}
      {entry.definition && <p className="vocab-definition">{entry.definition}</p>}
    </li>)}
  </ul>
}

function StatisticsPanel() {
  const { t } = useTranslation()
  const query = useQuery({ queryKey: ['member', 'statistics'], queryFn: memberApi.statistics })
  if (query.isPending) return <BookGridSkeleton count={3} />
  if (query.isError) return <ErrorState label={t(errorKey(query.error))} onRetry={() => query.refetch()} />
  const numbers = Object.entries(query.data || {}).filter(([, value]) => typeof value === 'number')
  if (!numbers.length) return <EmptyState title={t('statistics')} body={t('privateBody')} />
  return <div className="stat-grid">
    {numbers.map(([key, value]) => <div className="stat-card" key={key}>
      <span className="stat-label">{key.replace(/([A-Z])/g, ' $1').replace(/^./, (c) => c.toUpperCase())}</span>
      <strong className="stat-value">{value}</strong>
    </div>)}
  </div>
}

const profileSchema = z.object({
  name: z.string().trim().min(1, 'Required').max(120),
  preferredLanguage: z.enum(['uz', 'en', 'ru']),
})

function ProfilePanel() {
  const { t } = useTranslation()
  const client = useQueryClient()
  const [saved, setSaved] = useState(false)
  const query = useQuery({ queryKey: ['member', 'profile'], queryFn: memberApi.profile })
  const { register, handleSubmit, reset, formState: { errors, isDirty } } = useForm({
    resolver: zodResolver(profileSchema),
    defaultValues: { name: '', preferredLanguage: 'uz' },
  })
  // Re-sync only when the server data actually changes, so in-progress typing is never overwritten.
  useEffect(() => {
    if (query.data) reset({ name: query.data.name, preferredLanguage: query.data.preferredLanguage })
  }, [query.data, reset])
  const mutation = useMutation({
    mutationFn: memberApi.updateProfile,
    onSuccess: (updated) => {
      setSaved(true)
      useSession.getState().setUser({ ...useSession.getState().user, name: updated.name, preferredLanguage: updated.preferredLanguage })
      reset({ name: updated.name, preferredLanguage: updated.preferredLanguage })
      client.invalidateQueries({ queryKey: ['member', 'profile'] })
    },
  })

  if (query.isPending) return <BookGridSkeleton count={2} />
  if (query.isError) return <ErrorState label={t(errorKey(query.error))} onRetry={() => query.refetch()} />

  return <div className="profile-panel">
    <dl className="profile-facts">
      <div><dt>{t('email')}</dt><dd>{query.data.email}</dd></div>
    </dl>
    <form className="auth-form profile-form" noValidate onSubmit={handleSubmit((values) => { setSaved(false); mutation.mutate(values) })}>
      <label className="form-field"><span>{t('fullName')}</span>
        <input aria-invalid={Boolean(errors.name)} {...register('name')} />
        {errors.name && <span className="field-error" role="alert">{t('required')}</span>}
      </label>
      <label className="form-field"><span>{t('language')}</span>
        <select {...register('preferredLanguage')}>
          {Object.entries(languageLabels).map(([code, label]) => <option key={code} value={code}>{label}</option>)}
        </select>
      </label>
      {mutation.isError && <p className="form-alert" role="alert">{t(errorKey(mutation.error))}</p>}
      {saved && !isDirty && <p className="form-notice" role="status">{t('profileSaved')}</p>}
      <button type="submit" className="button button-dark" disabled={!isDirty || mutation.isPending}>{t('saveChanges')}</button>
    </form>
  </div>
}

function SubscriptionPanel() {
  const { t } = useTranslation()
  const query = useQuery({ queryKey: ['member', 'subscription'], queryFn: memberApi.subscription })
  if (query.isPending) return <BookGridSkeleton count={1} />
  if (query.isError) return <ErrorState label={t(errorKey(query.error))} onRetry={() => query.refetch()} />
  const { subscription, active } = query.data
  return <div className="stat-grid">
    <div className="stat-card">
      <span className="stat-label">{t('subscription')}</span>
      <strong className="stat-value">{subscription?.plan?.name || '—'}</strong>
    </div>
    <div className="stat-card">
      <span className="stat-label">{t('subscription')}</span>
      <strong className={`stat-value ${active ? 'is-active' : ''}`}>{active ? t('subscriptionActive') : t('subscriptionInactive')}</strong>
    </div>
    {subscription?.expiresAt && <div className="stat-card">
      <span className="stat-label">{t('subscription')}</span>
      <strong className="stat-value">{new Date(subscription.expiresAt).toLocaleDateString()}</strong>
    </div>}
  </div>
}

function SettingsPanel() {
  const { t } = useTranslation()
  const { language, setLanguage, reader, setReader } = usePreferences()
  return <div className="settings-panel">
    <fieldset className="settings-group">
      <legend>{t('language')}</legend>
      <div className="segmented" role="radiogroup">
        {Object.entries(languageLabels).map(([code, label]) => <label key={code} className={`segment${language === code ? ' is-active' : ''}`}>
          <input type="radio" name="language" value={code} checked={language === code} onChange={() => setLanguage(code)} />
          <span>{label}</span>
        </label>)}
      </div>
    </fieldset>
    <fieldset className="settings-group">
      <legend>{t('appearance')}</legend>
      <div className="segmented" role="radiogroup">
        {[['light', t('light')], ['sepia', t('sepia')], ['dark', t('dark')]].map(([value, label]) => <label key={value} className={`segment${reader.theme === value ? ' is-active' : ''}`}>
          <input type="radio" name="reader-theme" value={value} checked={reader.theme === value} onChange={() => setReader({ theme: value })} />
          <span>{label}</span>
        </label>)}
      </div>
    </fieldset>
    <p className="service-note">
      <Link className="text-link inline" to="/profile">{t('profile')}</Link>
    </p>
  </div>
}

export function MemberPage({ section = 'library' }) {
  const { t } = useTranslation()
  const current = sections.includes(section) ? section : 'library'
  const user = useSession((state) => state.user)

  let body
  if (bookSections.includes(current)) body = <LibraryGrid section={current} />
  else if (current === 'vocabulary') body = <VocabularyList />
  else if (current === 'statistics') body = <StatisticsPanel />
  else if (current === 'profile') body = <ProfilePanel />
  else if (current === 'subscription') body = <SubscriptionPanel />
  else body = <SettingsPanel />

  return <div className="content-page member-page">
    <div className="page-intro">
      <p className="eyebrow">{user?.name ? `${t('privateTitle')} · ${user.name}` : t('privateTitle')}</p>
      <h1>{t(titleKeys[current])}</h1>
      <p>{t('privateBody')}</p>
    </div>
    <nav className="member-nav" aria-label={t('navLibrary')}>
      {sections.map((key) => <Link key={key} className={current === key ? 'active' : ''} to={`/${key}`} aria-current={current === key ? 'page' : undefined}>{t(titleKeys[key])}</Link>)}
    </nav>
    {body}
  </div>
}
