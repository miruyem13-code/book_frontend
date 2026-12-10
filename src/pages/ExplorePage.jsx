import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { ChevronLeft, ChevronRight, Search } from 'lucide-react'
import { catalogApi, errorKey } from '../lib/api'
import { BookCard, BookGridSkeleton, EmptyState, ErrorState } from '../components/Books'
import { languageLabels } from '../lib/catalog'

const sortOptions = ['popular', 'newest', 'rating']

// Remounted (via key) whenever the query changes, so its draft text always starts from the URL.
function ExploreSearch({ initialValue, onSubmit }) {
  const { t } = useTranslation()
  const [text, setText] = useState(initialValue)
  function submit(event) {
    event.preventDefault()
    onSubmit(text.trim())
  }
  return <form className="explore-search" role="search" onSubmit={submit}>
    <Search size={19} aria-hidden="true" />
    <label className="sr-only" htmlFor="explore-query">{t('searchPlaceholder')}</label>
    <input id="explore-query" type="search" value={text} onChange={(event) => setText(event.target.value)} placeholder={t('searchPlaceholder')} />
    <button className="button button-dark" type="submit">{t('searchTitle')}</button>
  </form>
}

// The URL is the single source of truth for filters, so a filtered view can be shared or reloaded.
export function ExplorePage() {
  const { t } = useTranslation()
  const [params, setParams] = useSearchParams()
  const query = params.get('q') || ''
  const sortParam = params.get('sort')
  const sort = sortOptions.includes(sortParam) ? sortParam : 'popular'
  const language = params.get('language') || ''
  const category = params.get('category') || ''
  const page = Math.max(1, Number(params.get('page')) || 1)
  const booksQuery = useQuery({
    queryKey: ['books', 'explore', query, sort, language, category, page],
    queryFn: () => catalogApi.list({ search: query || undefined, sort, language: language || undefined, category: category || undefined, page, limit: 12 }),
    placeholderData: (previous) => previous,
  })
  const categoriesQuery = useQuery({ queryKey: ['categories'], queryFn: catalogApi.categories })

  const books = booksQuery.data?.items ?? []
  const meta = booksQuery.data?.meta
  const totalPages = meta?.totalPages ?? 1
  const hasFilters = Boolean(query || language || category || sort !== 'popular')

  function update(changes) {
    const next = new URLSearchParams(params)
    Object.entries(changes).forEach(([key, value]) => {
      if (value) next.set(key, value)
      else next.delete(key)
    })
    if (!('page' in changes)) next.delete('page')
    setParams(next)
  }

  const title = query ? `${t('searchTitle')}: “${query}”` : t('exploreTitle')

  return <div className="content-page explore-page">
    <div className="page-intro">
      <p className="eyebrow">{t('navExplore')}</p>
      <h1>{title}</h1>
      <p>{t('exploreBody')}</p>
    </div>

    <ExploreSearch key={query} initialValue={query} onSubmit={(value) => update({ q: value })} />

    <div className="filter-toolbar">
      <label className="filter-control">
        <span>{t('filter')}</span>
        <select value={sort} onChange={(event) => update({ sort: event.target.value })}>
          <option value="popular">{t('sortPopular')}</option>
          <option value="newest">{t('sortNewest')}</option>
          <option value="rating">{t('sortRating')}</option>
        </select>
      </label>
      <label className="filter-control">
        <span>{t('language')}</span>
        <select value={language} onChange={(event) => update({ language: event.target.value })}>
          <option value="">{t('language')}</option>
          {Object.entries(languageLabels).map(([code, label]) => <option key={code} value={code}>{label}</option>)}
        </select>
      </label>
      <label className="filter-control">
        <span>{t('category')}</span>
        <select value={category} onChange={(event) => update({ category: event.target.value })}>
          <option value="">{t('allCategories')}</option>
          {(categoriesQuery.data?.items ?? []).map((item) => <option key={item.id} value={item.slug}>{item.name}</option>)}
        </select>
      </label>
      {hasFilters && <button type="button" className="text-button" onClick={() => setParams(new URLSearchParams())}>{t('clearFilters')}</button>}
      {meta && <span className="results-count" aria-live="polite">{meta.total} {t('resultsFor').toLowerCase()}</span>}
    </div>

    {booksQuery.isPending && <BookGridSkeleton count={12} />}
    {booksQuery.isError && <ErrorState label={t(errorKey(booksQuery.error))} onRetry={() => booksQuery.refetch()} />}
    {booksQuery.isSuccess && books.length === 0 && <EmptyState title={t('noResults')} body={t('noResultsBody')} />}
    {books.length > 0 && <div className={`book-grid explore-grid${booksQuery.isFetching ? ' is-refreshing' : ''}`}>
      {books.map((book) => <BookCard key={book.id} book={book} />)}
    </div>}

    {totalPages > 1 && <nav className="pagination" aria-label={t('allBooks')}>
      <button type="button" className="icon-button" disabled={page <= 1} onClick={() => update({ page: String(page - 1) })} aria-label={t('backToBook')}><ChevronLeft size={18} /></button>
      <span>{page} / {totalPages}</span>
      <button type="button" className="icon-button" disabled={page >= totalPages} onClick={() => update({ page: String(page + 1) })} aria-label={t('viewAll')}><ChevronRight size={18} /></button>
    </nav>}
  </div>
}
