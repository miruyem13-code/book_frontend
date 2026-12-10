import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import ePub from 'epubjs'
import * as pdfjs from 'pdfjs-dist'
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { ArrowLeft, ArrowRight, Minus, Plus } from 'lucide-react'
import { catalogApi, errorKey, progressApi } from '../lib/api'
import { usePreferences } from '../store/preferences'
import { ErrorState, LoadingState } from '../components/Books'

pdfjs.GlobalWorkerOptions.workerSrc = pdfWorkerUrl

const READER_THEMES = {
  light: { color: '#2d302a', background: '#fffdf8' },
  sepia: { color: '#3b3429', background: '#efe2c8' },
  dark: { color: '#e7e1d3', background: '#252820' },
}

function epubStyles(prefs) {
  const theme = READER_THEMES[prefs.theme] || READER_THEMES.light
  return {
    body: {
      color: theme.color,
      background: theme.background,
      'font-size': `${prefs.fontSize}px`,
      'line-height': String(prefs.lineHeight),
      'font-family': prefs.fontFamily === 'serif' ? 'Georgia, serif' : 'Arial, sans-serif',
    },
  }
}

function ReaderControls({ bookTitle, prefs, setReader, onPrevious, onNext, canPrevious, canNext, bookId }) {
  const { t } = useTranslation()
  return <header className="reader-toolbar">
    <Link to={`/books/${encodeURIComponent(bookId)}`} className="icon-button reader-back" aria-label={t('backToBook')}><ArrowLeft size={18} /></Link>
    <span className="reader-title">{bookTitle || t('readerTitle')}</span>
    <div className="reader-tools">
      <div className="reader-setting" role="group" aria-label={t('fontSize')}>
        <button type="button" className="icon-button" disabled={prefs.fontSize <= 14} onClick={() => setReader({ fontSize: Math.max(14, prefs.fontSize - 1) })} aria-label={`${t('fontSize')} −`}><Minus size={16} /></button>
        <span aria-live="polite">{prefs.fontSize}</span>
        <button type="button" className="icon-button" disabled={prefs.fontSize >= 30} onClick={() => setReader({ fontSize: Math.min(30, prefs.fontSize + 1) })} aria-label={`${t('fontSize')} +`}><Plus size={16} /></button>
      </div>
      <label className="reader-select"><span className="sr-only">{t('appearance')}</span>
        <select value={prefs.theme} onChange={(event) => setReader({ theme: event.target.value })}>
          <option value="light">{t('light')}</option>
          <option value="sepia">{t('sepia')}</option>
          <option value="dark">{t('dark')}</option>
        </select>
      </label>
    </div>
    <div className="reader-page-nav">
      <button type="button" className="icon-button" onClick={onPrevious} disabled={!canPrevious} aria-label={t('backToBook')}><ArrowLeft size={17} /></button>
      <button type="button" className="icon-button" onClick={onNext} disabled={!canNext} aria-label={t('viewAll')}><ArrowRight size={17} /></button>
    </div>
  </header>
}

function EpubReader({ book, source, startPosition, prefs, setReader }) {
  const { t } = useTranslation()
  const containerRef = useRef(null)
  const renditionRef = useRef(null)
  const startRef = useRef(startPosition)
  const prefsRef = useRef(prefs)
  const [error, setError] = useState('')
  const [ready, setReady] = useState(false)
  const [hasPrevious, setHasPrevious] = useState(false)
  const [hasNext, setHasNext] = useState(true)

  useEffect(() => {
    let active = true
    let rendition
    const publication = ePub(source)
    const onReady = async () => {
      if (!active || !containerRef.current) return
      rendition = publication.renderTo(containerRef.current, { width: '100%', height: '100%', spread: 'none' })
      renditionRef.current = rendition
      rendition.themes.default(epubStyles(prefsRef.current))
      try {
        await rendition.display(startRef.current || undefined)
      } catch {
        // A saved position that no longer resolves (edited chapter, stale or malformed value) must not
        // block reading. Fall back to the start of the book and let the next relocation save a fresh position.
        try {
          await rendition.display()
        } catch {
          if (active) setError(t('readerLoadError'))
          return
        }
      }
      if (active) setReady(true)
      rendition.on('relocated', (location) => {
        if (!active) return
        setHasPrevious(location.start?.index > 0 || location.start?.displayed?.page > 1)
        setHasNext(!location.atEnd)
        const cfi = location.start?.cfi
        // Progress is best-effort: a failed save must never interrupt reading. The server throttles writes.
        if (cfi) progressApi.saveReading(book.id, { position: cfi }).catch(() => {})
      })
    }
    publication.ready.then(onReady).catch(() => { if (active) setError(t('readerLoadError')) })
    return () => {
      active = false
      renditionRef.current = null
      if (rendition) rendition.destroy()
      publication.destroy()
    }
    // The rendition is rebuilt only when the book changes; later preference changes are applied below.
  }, [source, book.id, t])

  useEffect(() => {
    prefsRef.current = prefs
    renditionRef.current?.themes.default(epubStyles(prefs))
  }, [prefs])

  if (error) return <ErrorState label={error} />
  return <div className={`reader-frame theme-${prefs.theme}`}>
    <ReaderControls
      bookId={book.id}
      bookTitle={book.title}
      prefs={prefs}
      setReader={setReader}
      onPrevious={() => renditionRef.current?.prev()}
      onNext={() => renditionRef.current?.next()}
      canPrevious={hasPrevious}
      canNext={hasNext}
    />
    {!ready && <LoadingState label={t('loading')} />}
    <div className="epub-reader" ref={containerRef} />
  </div>
}

function PdfReader({ book, source, startPage, prefs, setReader }) {
  const { t } = useTranslation()
  const canvasRef = useRef(null)
  const containerRef = useRef(null)
  const [pdf, setPdf] = useState(null)
  const [page, setPage] = useState(startPage)
  const [error, setError] = useState('')
  const [rendering, setRendering] = useState(true)

  useEffect(() => {
    let active = true
    const task = pdfjs.getDocument(source)
    task.promise.then((document) => {
      if (active) setPdf(document)
    }).catch(() => { if (active) { setError(t('readerLoadError')); setRendering(false) } })
    return () => {
      active = false
      task.destroy()
    }
  }, [source, t])

  useEffect(() => {
    if (!pdf || !canvasRef.current || !containerRef.current) return undefined
    let active = true
    let renderTask
    setRendering(true)
    pdf.getPage(page).then((pdfPage) => {
      if (!active) return
      const base = pdfPage.getViewport({ scale: 1 })
      const scale = Math.min(1.7, (containerRef.current.clientWidth - 40) / base.width)
      const viewport = pdfPage.getViewport({ scale })
      const canvas = canvasRef.current
      canvas.height = viewport.height
      canvas.width = viewport.width
      renderTask = pdfPage.render({ canvasContext: canvas.getContext('2d'), viewport })
      return renderTask.promise.then(() => {
        if (!active) return
        setRendering(false)
        progressApi.saveReading(book.id, { position: String(page), page }).catch(() => {})
      })
    }).catch((reason) => {
      // pdf.js cancels superseded renders when the page changes; that is not a failure.
      if (active && reason?.name !== 'RenderingCancelledException') setError(t('readerLoadError'))
    })
    return () => {
      active = false
      renderTask?.cancel()
    }
  }, [pdf, page, book.id, t])

  if (error) return <ErrorState label={error} />
  return <div className={`reader-frame theme-${prefs.theme}`}>
    <ReaderControls
      bookId={book.id}
      bookTitle={book.title}
      prefs={prefs}
      setReader={setReader}
      onPrevious={() => setPage((value) => Math.max(1, value - 1))}
      onNext={() => setPage((value) => Math.min(pdf?.numPages || value, value + 1))}
      canPrevious={page > 1}
      canNext={Boolean(pdf && page < pdf.numPages)}
    />
    <div className="pdf-reading-area" ref={containerRef}>
      {rendering && <LoadingState label={t('loading')} />}
      <canvas className="pdf-canvas" ref={canvasRef} aria-label={`${t('readerTitle')} ${page}`} />
      {pdf && <span className="pdf-page-count">{page} / {pdf.numPages}</span>}
    </div>
  </div>
}

export function ReaderPage() {
  const { t } = useTranslation()
  const { bookId } = useParams()
  const { reader, setReader } = usePreferences()
  const bookQuery = useQuery({ queryKey: ['book', bookId], queryFn: () => catalogApi.book(bookId) })
  const book = bookQuery.data
  const sourceQuery = useQuery({
    queryKey: ['reader-url', bookId],
    queryFn: () => catalogApi.readerUrl(bookId),
    enabled: Boolean(book?.hasEbook),
    // Presigned URLs live for five minutes; re-use one for a little less than that.
    staleTime: 4 * 60 * 1000,
    gcTime: 4 * 60 * 1000,
  })
  const progressQuery = useQuery({
    queryKey: ['progress', 'reading', bookId],
    queryFn: () => progressApi.reading(bookId),
    enabled: Boolean(book),
  })

  if (bookQuery.isPending) return <div className="reader-page"><LoadingState label={t('loading')} /></div>
  if (bookQuery.isError) return <div className="reader-page"><ErrorState label={t(errorKey(bookQuery.error))} onRetry={() => bookQuery.refetch()} /></div>
  if (!book.hasEbook) return <div className="reader-page"><ErrorState label={t('readerUnavailable')} /></div>
  if (sourceQuery.isPending || progressQuery.isPending) return <div className="reader-page"><LoadingState label={t('loading')} /></div>
  if (sourceQuery.isError) return <div className="reader-page"><ErrorState label={t(errorKey(sourceQuery.error))} onRetry={() => sourceQuery.refetch()} /></div>

  const { url, mimeType = '' } = sourceQuery.data
  const progress = progressQuery.data
  const isEpub = mimeType.includes('epub')
  const isPdf = mimeType.includes('pdf')
  if (!isEpub && !isPdf) return <div className="reader-page"><ErrorState label={t('readerUnavailable')} /></div>

  return <div className="reader-page">
    {isEpub
      ? <EpubReader book={book} source={url} startPosition={progress?.position} prefs={reader} setReader={setReader} />
      : <PdfReader book={book} source={url} startPage={Number(progress?.page || progress?.position) || 1} prefs={reader} setReader={setReader} />}
  </div>
}
