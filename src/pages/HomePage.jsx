import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { ArrowRight, ArrowUpRight, BookOpen, Headphones, Languages } from 'lucide-react'
import { catalogApi, errorKey } from '../lib/api'
import { BookCard, BookGridSkeleton, EmptyState, ErrorState } from '../components/Books'
import { GirihPanel } from '../components/Girih'

function Collection({ title, books, href = '/explore', query }) {
  const { t } = useTranslation()
  if (query.isPending) return <section className="collection-section"><h2 className="collection-title">{title}</h2><BookGridSkeleton count={4} /></section>
  if (query.isError) return <section className="collection-section"><ErrorState label={t(errorKey(query.error))} onRetry={() => query.refetch()} /></section>
  if (!books.length) return null
  return <section className="collection-section" aria-labelledby={`collection-${href}`}>
    <div className="section-heading">
      <h2 id={`collection-${href}`}>{title}</h2>
      <Link className="text-link" to={href}>{t('viewAll')} <ArrowRight size={16} aria-hidden="true" /></Link>
    </div>
    <div className="book-grid">{books.slice(0, 4).map((book) => <BookCard key={book.id} book={book} />)}</div>
  </section>
}

export function HomePage() {
  const { t } = useTranslation()
  const popular = useQuery({ queryKey: ['books', 'home', 'popular'], queryFn: () => catalogApi.list({ sort: 'popular', limit: 8 }) })
  const newest = useQuery({ queryKey: ['books', 'home', 'newest'], queryFn: () => catalogApi.list({ sort: 'newest', limit: 8 }) })
  const audio = useQuery({ queryKey: ['books', 'home', 'audio'], queryFn: () => catalogApi.list({ format: 'audio', limit: 8 }) })
  const categories = useQuery({ queryKey: ['categories'], queryFn: catalogApi.categories })

  const hasCatalog = popular.isSuccess && popular.data.items.length > 0
  const nothingYet = popular.isSuccess && newest.isSuccess && audio.isSuccess && !hasCatalog && !newest.data.items.length

  return <div className="home-page">
    <section className="hero-section">
      <div className="hero-copy">
        <p className="hero-eyebrow">{t('heroEyebrow')}</p>
        <h1>{t('heroTitle')}</h1>
        <p className="hero-description">{t('heroBody')}</p>
        <div className="hero-actions">
          <Link to="/explore" className="button button-dark">{t('discoverBooks')}<ArrowRight size={16} aria-hidden="true" /></Link>
          <Link to="/pricing" className="button button-soft">{t('membership')}<ArrowUpRight size={15} aria-hidden="true" /></Link>
        </div>
      </div>
      <GirihPanel className="hero-art">
        <ul className="hero-modes">
          <li><BookOpen size={18} aria-hidden="true" />{t('modeRead')}</li>
          <li><Headphones size={18} aria-hidden="true" />{t('modeListen')}</li>
          <li><Languages size={18} aria-hidden="true" />{t('modeWords')}</li>
        </ul>
      </GirihPanel>
    </section>

    {categories.isSuccess && categories.data.items.length > 0 && <section className="discovery-strip" aria-label={t('allCategories')}>
      <div className="strip-lead"><span className="strip-icon"><BookOpen size={18} aria-hidden="true" /></span><span>{t('exploreBody')}</span></div>
      <div className="strip-categories">
        {categories.data.items.slice(0, 5).map((category) => <Link key={category.id} to={`/explore?category=${encodeURIComponent(category.slug)}`} className="category-chip">{category.name}<ArrowUpRight size={12} aria-hidden="true" /></Link>)}
      </div>
    </section>}

    {nothingYet && <section className="catalog-placeholder"><EmptyState title={t('noResults')} body={t('noResultsBody')} action={t('discoverBooks')} /></section>}

    <div className="collections">
      <Collection title={t('trending')} books={popular.data?.items ?? []} query={popular} />
      <Collection title={t('newArrivals')} href="/explore?sort=newest" books={newest.data?.items ?? []} query={newest} />
      <Collection title={t('audiobooks')} href="/explore" books={audio.data?.items ?? []} query={audio} />
    </div>

    <section className="membership-banner">
      <div className="banner-copy"><h2>{t('priceTitle')}</h2><p>{t('priceBody')}</p></div>
      <Link className="button button-light" to="/pricing">{t('membership')}<ArrowRight size={15} aria-hidden="true" /></Link>
    </section>
  </div>
}
