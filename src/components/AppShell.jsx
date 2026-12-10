import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { BookOpen, Bookmark, ChevronDown, Headphones, Languages, Library, LogOut, Menu, Moon, Search, Sun, X } from 'lucide-react'
import i18n, { supportedLanguages } from '../i18n'
import { authApi, setAccessToken } from '../lib/api'
import { usePreferences } from '../store/preferences'
import { useSession } from '../store/session'
import { languageLabels } from '../lib/catalog'

export function AppShell() {
  const { t } = useTranslation()
  const { language, setLanguage, theme, setTheme } = usePreferences()
  const session = useSession()
  const [menuOpen, setMenuOpen] = useState(false)
  const [resolvedTheme, setResolvedTheme] = useState('light')
  const [search, setSearch] = useState('')
  const navigate = useNavigate()
  const location = useLocation()
  const isMember = session.status === 'authenticated'

  // Keep i18next and the persisted preference in step, whichever side changed.
  useEffect(() => {
    if (i18n.language !== language) i18n.changeLanguage(language)
    document.documentElement.lang = language
  }, [language])

  // Apply light/dark to the whole page. "system" follows the OS setting and updates live.
  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const apply = () => {
      const resolved = theme === 'system' ? (media.matches ? 'dark' : 'light') : theme
      document.documentElement.dataset.theme = resolved
      setResolvedTheme(resolved)
    }
    apply()
    if (theme !== 'system') return undefined
    media.addEventListener('change', apply)
    return () => media.removeEventListener('change', apply)
  }, [theme])

  function toggleTheme() {
    setTheme(resolvedTheme === 'dark' ? 'light' : 'dark')
  }

  function closeMenu() {
    setMenuOpen(false)
  }

  function submitSearch(event) {
    event.preventDefault()
    const value = search.trim()
    if (value) navigate(`/search?q=${encodeURIComponent(value)}`)
    closeMenu()
  }

  async function logout() {
    try { await authApi.logout() } catch { /* the local session is cleared regardless */ }
    setAccessToken(null)
    session.clear()
    navigate('/')
  }

  const links = [
    { to: '/', label: t('navHome'), end: true },
    { to: '/explore', label: t('navExplore') },
    { to: '/pricing', label: t('navPricing') },
  ]
  const memberLinks = [
    { to: '/library', label: t('navLibrary'), icon: Library },
    { to: '/favorites', label: t('navFavorites'), icon: Bookmark },
    { to: '/history', label: t('navHistory'), icon: Headphones },
  ]

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main">{t('skipToContent')}</a>
      <header className="site-header">
        <div className="header-inner">
          <Link className="wordmark" to="/" aria-label={t('brand')}>
            <span className="wordmark-icon"><BookOpen size={19} strokeWidth={1.7} aria-hidden="true" /></span>
            <span>{t('brand')}</span><span className="wordmark-period">.</span>
          </Link>
          <nav className="desktop-nav" aria-label={t('navExplore')}>
            {links.map((link) => <NavLink key={link.to} to={link.to} end={link.end}>{link.label}</NavLink>)}
          </nav>
          <form className="header-search" role="search" onSubmit={submitSearch}>
            <Search size={16} aria-hidden="true" />
            <label className="sr-only" htmlFor="global-search">{t('searchPlaceholder')}</label>
            <input id="global-search" type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder={t('searchPlaceholder')} />
          </form>
          <div className="header-actions">
            <button type="button" className="icon-button theme-toggle" onClick={toggleTheme} aria-label={t('appearance')} title={t('appearance')}>
              {resolvedTheme === 'dark' ? <Sun size={17} aria-hidden="true" /> : <Moon size={17} aria-hidden="true" />}
            </button>
            <label className="language-picker">
              <Languages size={16} aria-hidden="true" />
              <span className="sr-only">{t('language')}</span>
              <select value={language} onChange={(event) => setLanguage(event.target.value)}>
                {supportedLanguages.map((code) => <option key={code} value={code}>{code.toUpperCase()}</option>)}
              </select>
              <ChevronDown size={12} aria-hidden="true" />
            </label>
            {isMember ? <>
              <Link className="header-login" to="/library">{session.user?.name || t('navLibrary')}</Link>
              <button type="button" className="icon-button" onClick={logout} aria-label={t('signOut')} title={t('signOut')}><LogOut size={17} /></button>
            </> : <>
              <Link className="header-login" to="/login">{t('signIn')}</Link>
              <Link className="button button-dark header-join" to="/register">{t('signUp')}</Link>
            </>}
            <button
              type="button"
              className="icon-button mobile-menu-button"
              onClick={() => setMenuOpen((open) => !open)}
              aria-label={menuOpen ? t('closeMenu') : t('openMenu')}
              aria-expanded={menuOpen}
              aria-controls="mobile-menu"
            >
              {menuOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>
        </div>
        {menuOpen && <div className="mobile-menu" id="mobile-menu">
          <form className="mobile-search" role="search" onSubmit={submitSearch}>
            <Search size={16} aria-hidden="true" />
            <label className="sr-only" htmlFor="mobile-search">{t('searchPlaceholder')}</label>
            <input id="mobile-search" type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder={t('searchPlaceholder')} />
          </form>
          {links.map((link) => <NavLink key={link.to} to={link.to} end={link.end} onClick={closeMenu}>{link.label}</NavLink>)}
          {isMember && memberLinks.map(({ to, label, icon: Icon }) => <NavLink key={to} to={to} onClick={closeMenu}><Icon size={16} aria-hidden="true" />{label}</NavLink>)}
          {isMember
            ? <button type="button" className="mobile-menu-action" onClick={() => { closeMenu(); logout() }}><LogOut size={16} aria-hidden="true" />{t('signOut')}</button>
            : <>
              <NavLink to="/login" onClick={closeMenu}>{t('signIn')}</NavLink>
              <Link className="button button-dark mobile-menu-join" to="/register" onClick={closeMenu}>{t('signUp')}</Link>
            </>}
        </div>}
      </header>
      <main id="main" tabIndex={-1} key={location.pathname} className="page-main"><Outlet /></main>
      <footer className="site-footer">
        <Link className="wordmark footer-mark" to="/"><span className="wordmark-icon"><BookOpen size={17} aria-hidden="true" /></span><span>{t('brand')}</span><span className="wordmark-period">.</span></Link>
        <span>{t('footerNote')}</span>
        <span className="footer-language">{languageLabels[language]}</span>
      </footer>
    </div>
  )
}
