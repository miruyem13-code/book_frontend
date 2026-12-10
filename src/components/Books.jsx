import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { BookOpen, Bookmark, Headphones, Star } from 'lucide-react'
import { errorKey, favoritesApi } from '../lib/api'
import { bookAuthors, languageLabels } from '../lib/catalog'
import { useSession } from '../store/session'

export function LoadingState({ label }) {
  return <div className="loading-state" role="status"><span className="spinner" />{label}</div>
}

export function BookGridSkeleton({ count = 8 }) {
  return <div className="book-grid" aria-hidden="true">
    {Array.from({ length: count }, (_, index) => <div className="book-card book-card-skeleton" key={index}>
      <div className="skeleton skeleton-cover" />
      <div className="skeleton skeleton-line" />
      <div className="skeleton skeleton-line short" />
    </div>)}
  </div>
}

export function ErrorState({ label, onRetry }) {
  const { t } = useTranslation()
  return <div className="state-card error-state" role="alert">
    <span className="state-icon">!</span>
    <p>{label}</p>
    {onRetry && <button className="button button-outline" onClick={onRetry}>{t('retry')}</button>}
  </div>
}

export function EmptyState({ title, body, action, actionTo = '/explore' }) {
  return <div className="state-card empty-state">
    <div className="empty-art" aria-hidden="true"><span /><span /><span /></div>
    <h3>{title}</h3>
    {body && <p>{body}</p>}
    {action && <Link className="button button-outline" to={actionTo}>{action}</Link>}
  </div>
}

// Favorite ids for the signed-in member. Guests get an empty set and no request.
function useFavoriteIds() {
  const status = useSession((state) => state.status)
  const query = useQuery({
    queryKey: ['favorite-ids'],
    queryFn: favoritesApi.ids,
    enabled: status === 'authenticated',
  })
  return new Set(query.data ?? [])
}

export function BookCard({ book }) {
  const { t } = useTranslation()
  const location = useLocation()
  const navigate = useNavigate()
  const status = useSession((state) => state.status)
  const favoriteIds = useFavoriteIds()
  const client = useQueryClient()
  const favorite = favoriteIds.has(book.id)
  const mutation = useMutation({
    mutationFn: () => (favorite ? favoritesApi.remove(book.id) : favoritesApi.add(book.id)),
    onSettled: () => client.invalidateQueries({ queryKey: ['favorite-ids'] }),
  })

  function toggleFavorite() {
    if (status !== 'authenticated') {
      navigate('/login', { state: { from: location.pathname } })
      return
    }
    mutation.mutate()
  }

  const author = bookAuthors(book)
  const isPremium = Boolean(book.isPremium)
  const hasAudio = Boolean(book.hasAudio)
  const rating = book.averageRating

  return <article className="book-card">
    <div className="book-cover-wrap">
      <Link to={`/books/${encodeURIComponent(book.id)}`} className={`book-cover${book.coverUrl ? '' : ' cover-blank'}`} aria-label={book.title}>
        {book.coverUrl
          ? <img src={book.coverUrl} alt="" loading="lazy" />
          : <span className="cover-mark"><span className="cover-mark-icon"><BookOpen size={18} strokeWidth={1.4} /></span>{t('brand')}<i /></span>}
        <span className={`cover-tier ${isPremium ? 'tier-premium' : ''}`}>{isPremium ? t('premium') : t('free')}</span>
      </Link>
      <button
        type="button"
        className={`favorite-button${favorite ? ' is-favorite' : ''}`}
        onClick={toggleFavorite}
        disabled={mutation.isPending}
        aria-label={favorite ? t('removeBook') : t('saveBook')}
        aria-pressed={favorite}
      >
        <Bookmark size={17} fill={favorite ? 'currentColor' : 'none'} aria-hidden="true" />
      </button>
    </div>
    <div className="book-card-copy">
      <div className="book-card-meta">
        <span>{languageLabels[book.language] || book.language || ''}</span>
        {rating != null && <span className="rating"><Star size={12} fill="currentColor" aria-hidden="true" />{Number(rating).toFixed(1)}</span>}
      </div>
      <Link className="book-title" to={`/books/${encodeURIComponent(book.id)}`}>{book.title}</Link>
      {author && <p className="book-author">{author}</p>}
      {hasAudio && <span className="format-hint"><Headphones size={13} aria-hidden="true" />{t('audio')}</span>}
      {mutation.isError && <span className="inline-error" role="alert">{t(errorKey(mutation.error))}</span>}
    </div>
  </article>
}
