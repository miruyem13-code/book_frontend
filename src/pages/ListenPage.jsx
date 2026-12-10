import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { ArrowLeft, Headphones, Pause, Play, RotateCcw, RotateCw, Volume2 } from 'lucide-react'
import { catalogApi, errorKey, progressApi } from '../lib/api'
import { ErrorState, LoadingState } from '../components/Books'
import { languageLabels } from '../lib/catalog'

const SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 2, 2.5, 3]
const SAVE_EVERY_SECONDS = 10

function formatTime(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00'
  const value = Math.floor(seconds)
  const hours = Math.floor(value / 3600)
  const minutes = Math.floor((value % 3600) / 60)
  const secs = String(value % 60).padStart(2, '0')
  return hours ? `${hours}:${String(minutes).padStart(2, '0')}:${secs}` : `${minutes}:${secs}`
}

function AudioPlayer({ book, audioFile, resumeSec, files, onSelectFile }) {
  const { t } = useTranslation()
  const audioRef = useRef(null)
  const lastSavedRef = useRef(-SAVE_EVERY_SECONDS)
  const latestRef = useRef({ position: resumeSec, duration: audioFile.durationSec || 0 })
  const [playing, setPlaying] = useState(false)
  const [duration, setDuration] = useState(audioFile.durationSec || 0)
  const [current, setCurrent] = useState(resumeSec)
  const [speed, setSpeed] = useState(1)
  const [volume, setVolume] = useState(0.85)
  const [playError, setPlayError] = useState('')

  const urlQuery = useQuery({
    queryKey: ['audio-url', audioFile.id],
    queryFn: () => catalogApi.audioUrl(audioFile.id),
    // Presigned audio URLs live for five minutes.
    staleTime: 4 * 60 * 1000,
    gcTime: 4 * 60 * 1000,
  })
  const detailQuery = useQuery({ queryKey: ['audio-file', audioFile.id], queryFn: () => catalogApi.audioFile(audioFile.id) })

  // Keep the latest position in a ref so the unmount save below sees the final value.
  useEffect(() => {
    latestRef.current = { position: current, duration }
  }, [current, duration])

  useEffect(() => {
    const save = (force) => {
      const { position, duration: total } = latestRef.current
      progressApi.saveListening(book.id, {
        positionSec: Math.max(0, Math.floor(position)),
        durationSec: total ? Math.floor(total) : undefined,
        audioFileId: audioFile.id,
        force,
      }).catch(() => {})
    }
    // Flush the final position when the member leaves the page.
    return () => save(true)
  }, [book.id, audioFile.id])

  function saveIfDue(position) {
    if (Math.floor(position) - lastSavedRef.current >= SAVE_EVERY_SECONDS) {
      lastSavedRef.current = Math.floor(position)
      progressApi.saveListening(book.id, {
        positionSec: lastSavedRef.current,
        durationSec: duration ? Math.floor(duration) : undefined,
        audioFileId: audioFile.id,
      }).catch(() => {})
    }
  }

  function onLoadedMetadata(event) {
    const audio = event.currentTarget
    setDuration(audio.duration)
    // Resume once, when metadata is known. Re-assigning currentTime on every update causes seek stutter.
    if (resumeSec > 0 && resumeSec < audio.duration) audio.currentTime = resumeSec
    audio.playbackRate = speed
    audio.volume = volume
  }

  function onTimeUpdate(event) {
    const position = event.currentTarget.currentTime
    setCurrent(position)
    saveIfDue(position)
  }

  async function togglePlayback() {
    const audio = audioRef.current
    if (!audio || !urlQuery.data) return
    setPlayError('')
    if (audio.paused) {
      try {
        await audio.play()
        setPlaying(true)
      } catch {
        setPlaying(false)
        setPlayError(t('audioLoadError'))
      }
    } else {
      audio.pause()
      setPlaying(false)
    }
  }

  function seekTo(seconds) {
    const audio = audioRef.current
    const target = Math.min(Math.max(0, seconds), duration || seconds)
    if (audio) audio.currentTime = target
    setCurrent(target)
  }

  const title = book.title || t('listenTitle')
  const author = (book.authors || []).map((author) => author.name).join(', ')
  const chapters = detailQuery.data?.chapters || []
  const currentChapter = chapters.filter((chapter) => current >= chapter.startSec).pop()

  return <div className="listening-room">
    <header className="listen-toolbar">
      <Link to={`/books/${encodeURIComponent(book.id)}`} className="icon-button" aria-label={t('backToBook')}><ArrowLeft size={18} /></Link>
      <span>{t('listenTitle')}</span>
      {files.length > 1 && <label className="listen-language">
        <span className="sr-only">{t('language')}</span>
        <select value={audioFile.id} onChange={(event) => onSelectFile(event.target.value)}>
          {files.map((file) => <option key={file.id} value={file.id}>{languageLabels[file.language] || file.language}</option>)}
        </select>
      </label>}
    </header>

    <div className="player-layout">
      <div className={`player-cover${book.coverUrl ? '' : ' cover-blank'}`}>
        {book.coverUrl ? <img src={book.coverUrl} alt="" /> : <Headphones size={38} strokeWidth={1.4} aria-hidden="true" />}
      </div>
      <p className="eyebrow">{languageLabels[audioFile.language] || audioFile.language}</p>
      <h1>{title}</h1>
      {author && <p className="player-author">{author}</p>}

      {urlQuery.isPending && <LoadingState label={t('loading')} />}
      {urlQuery.isError && <ErrorState label={t(errorKey(urlQuery.error))} onRetry={() => urlQuery.refetch()} />}

      {urlQuery.data && <>
        <audio
          ref={audioRef}
          src={urlQuery.data.url}
          preload="metadata"
          onLoadedMetadata={onLoadedMetadata}
          onTimeUpdate={onTimeUpdate}
          onPause={() => setPlaying(false)}
          onPlay={() => setPlaying(true)}
          onEnded={() => setPlaying(false)}
          onError={() => { setPlaying(false); setPlayError(t('audioLoadError')) }}
        />
        <div className="audio-seek">
          <input
            type="range"
            min="0"
            max={duration || 0}
            step="0.1"
            value={Math.min(current, duration || current)}
            aria-label={t('listenTitle')}
            aria-valuetext={formatTime(current)}
            onChange={(event) => seekTo(Number(event.target.value))}
          />
          <div className="audio-time"><span>{formatTime(current)}</span><span>{formatTime(duration)}</span></div>
        </div>

        <div className="audio-controls">
          <button type="button" className="icon-button skip-control" onClick={() => seekTo(current - 15)} aria-label={t('rewind')}><RotateCcw size={21} /><small>15</small></button>
          <button type="button" className="play-button" onClick={togglePlayback} aria-label={playing ? t('pause') : t('play')}>
            {playing ? <Pause size={22} fill="currentColor" /> : <Play size={22} fill="currentColor" />}
          </button>
          <button type="button" className="icon-button skip-control" onClick={() => seekTo(current + 15)} aria-label={t('forward')}><RotateCw size={21} /><small>15</small></button>
        </div>

        {playError && <p className="player-error" role="alert">{playError}</p>}

        <div className="player-extras">
          <label className="speed-control">
            <span>{t('speed')}</span>
            <select value={speed} onChange={(event) => { const rate = Number(event.target.value); setSpeed(rate); if (audioRef.current) audioRef.current.playbackRate = rate }}>
              {SPEEDS.map((rate) => <option key={rate} value={rate}>{rate}×</option>)}
            </select>
          </label>
          <label className="volume-control">
            <Volume2 size={16} aria-hidden="true" />
            <span className="sr-only">{t('appearance')}</span>
            <input type="range" min="0" max="1" step="0.01" value={volume} onChange={(event) => { const level = Number(event.target.value); setVolume(level); if (audioRef.current) audioRef.current.volume = level }} />
          </label>
        </div>

        {chapters.length > 0 && <label className="chapter-control">
          <span>{currentChapter?.title || t('audiobooks')}</span>
          <select value={currentChapter?.id || ''} onChange={(event) => { const chapter = chapters.find((item) => item.id === event.target.value); if (chapter) seekTo(chapter.startSec) }}>
            {chapters.map((chapter) => <option key={chapter.id} value={chapter.id}>{chapter.title}</option>)}
          </select>
        </label>}
      </>}
    </div>
  </div>
}

export function ListenPage() {
  const { t } = useTranslation()
  const { bookId } = useParams()
  const [selectedId, setSelectedId] = useState('')
  const bookQuery = useQuery({ queryKey: ['book', bookId], queryFn: () => catalogApi.book(bookId) })
  const progressQuery = useQuery({
    queryKey: ['progress', 'listening', bookId],
    queryFn: () => progressApi.listening(bookId),
    enabled: bookQuery.isSuccess,
  })

  if (bookQuery.isPending || progressQuery.isPending) return <div className="reader-page player-page"><LoadingState label={t('loading')} /></div>
  if (bookQuery.isError) return <div className="reader-page player-page"><ErrorState label={t(errorKey(bookQuery.error))} onRetry={() => bookQuery.refetch()} /></div>

  const book = bookQuery.data
  const files = book.audioFiles || []
  if (!files.length) return <div className="reader-page player-page"><ErrorState label={t('audioUnavailable')} /></div>

  const audioFile = files.find((file) => file.id === selectedId) || files[0]
  const progress = progressQuery.data
  const resumeSec = progress && progress.audioFileId === audioFile.id ? progress.positionSec || 0 : 0

  return <div className="reader-page player-page">
    <AudioPlayer key={audioFile.id} book={book} audioFile={audioFile} files={files} resumeSec={resumeSec} onSelectFile={setSelectedId} />
  </div>
}
