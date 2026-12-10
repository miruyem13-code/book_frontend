import { Link, useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { ArrowRight, BookOpen, ChevronLeft, Headphones } from 'lucide-react'
import { catalogApi, errorKey } from '../lib/api'
import { ErrorState, LoadingState } from '../components/Books'
import { bookAuthors, languageLabels } from '../lib/catalog'
import { useSession } from '../store/session'

export function BookPage() {
  const { t } = useTranslation()
  const { id } = useParams()
  const status = useSession((state) => state.status)
  const query = useQuery({ queryKey: ['book', id], queryFn: () => catalogApi.book(id) })

  if (query.isPending) return <div className="content-page"><LoadingState label={t('loading')} /></div>
  if (query.isError) {
    const notFound = query.error?.response?.status === 404
    return <div className="content-page"><ErrorState label={notFound ? t('noResults') : t(errorKey(query.error))} onRetry={notFound ? undefined : () => query.refetch()} /></div>
  }

  const book = query.data
  const author = bookAuthors(book)
  const audioFile = book.audioFiles?.[0]
  const categories = book.categories || []
  const chapters = book.chapters || []

  return <div className="content-page detail-page">
    <Link to="/explore" className="back-link"><ChevronLeft size={16} aria-hidden="true" />{t('navExplore')}</Link>
    <div className="book-detail-layout">
      <div className={`detail-cover${book.coverUrl ? '' : ' cover-blank'}`}>
        {book.coverUrl
          ? <img src={book.coverUrl} alt={book.title} />
          : <div className="cover-mark"><BookOpen size={32} strokeWidth={1.2} aria-hidden="true" />{t('brand')}</div>}
      </div>
      <div className="detail-copy">
        <p className="eyebrow">{categories.map((category) => category.name).join(' · ') || languageLabels[book.language]}</p>
        <h1>{book.title}</h1>
        {book.subtitle && <p className="detail-subtitle">{book.subtitle}</p>}
        {author && <p className="detail-author">{author}</p>}
        <div className="detail-meta">
          <span>{languageLabels[book.language] || book.language}</span>
          {book.averageRating != null && <span>★ {Number(book.averageRating).toFixed(1)} <span className="muted">({book.reviewCount})</span></span>}
          <span className={book.isPremium ? 'meta-premium' : ''}>{book.isPremium ? t('premium') : t('free')}</span>
        </div>
        {book.description && <p className="detail-description">{book.description}</p>}

        <div className="detail-actions">
          {book.hasEbook && <Link className="button button-dark" to={`/reader/${encodeURIComponent(book.id)}`}>{t('readNow')}<ArrowRight size={16} aria-hidden="true" /></Link>}
          {audioFile && <Link className="button button-outline" to={`/listen/${encodeURIComponent(book.id)}`}><Headphones size={16} aria-hidden="true" />{t('listenNow')}</Link>}
        </div>
        {!book.hasEbook && !audioFile && <p className="service-note">{t('readerUnavailable')}</p>}
        {book.isPremium && status !== 'authenticated' && <p className="service-note">{t('premiumRequired')} <Link className="text-link inline" to="/login">{t('signIn')}</Link></p>}

        {chapters.length > 0 && <section className="chapter-list" aria-label={t('allBooks')}>
          <h2>{t('chapters')}</h2>
          <ol>{chapters.map((chapter) => <li key={chapter.id}>{chapter.title}</li>)}</ol>
        </section>}
      </div>
    </div>
  </div>
}
