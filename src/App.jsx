import { useEffect } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useLocation, useParams } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { ShieldAlert } from 'lucide-react'
import { AppShell } from './components/AppShell'
import { onSessionExpired, refreshSession } from './lib/api'
import { useSession } from './store/session'
import { HomePage } from './pages/HomePage'
import { ExplorePage } from './pages/ExplorePage'
import { BookPage } from './pages/BookPage'
import { PricingPage } from './pages/PricingPage'
import { AuthPage, ResetPasswordPage, VerifyEmailPage } from './pages/AuthPage'
import { MemberPage } from './pages/MemberPage'
import { AdminPage } from './pages/AdminPage'
import { NotFoundPage } from './pages/NotFoundPage'
import { ReaderPage } from './pages/ReaderPage'
import { ListenPage } from './pages/ListenPage'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      refetchOnWindowFocus: false,
      // Retry only transient failures; a 4xx will not succeed on a second try.
      retry: (failureCount, error) => (!error?.response || error.response.status >= 500) && failureCount < 1,
    },
    mutations: { retry: 0 },
  },
})

const memberSections = ['library', 'favorites', 'history', 'vocabulary', 'statistics', 'profile', 'subscription', 'settings']

function RouteLoading() {
  return <div className="route-loading"><span className="spinner" /></div>
}

function AccessDenied() {
  const { t } = useTranslation()
  return <div className="auth-state">
    <span className="auth-state-icon"><ShieldAlert size={22} /></span>
    <p>{t('accessDenied')}</p>
  </div>
}

// Gate for member and admin pages. Guests are sent to sign-in and come back afterwards.
function RequireAuth({ admin = false, children }) {
  const location = useLocation()
  const { status, user } = useSession()
  if (status === 'loading') return <RouteLoading />
  if (status === 'guest') return <Navigate to="/login" replace state={{ from: location.pathname }} />
  if (admin && !['ADMIN', 'SUPERADMIN'].includes(user?.role)) return <AccessDenied />
  return children
}

// Sign-in and registration pages make no sense for someone who is already signed in.
function GuestOnly({ children }) {
  const status = useSession((state) => state.status)
  if (status === 'loading') return <RouteLoading />
  if (status === 'authenticated') return <Navigate to="/library" replace />
  return children
}

function CategoryRedirect() {
  const { slug } = useParams()
  return <Navigate replace to={`/explore?category=${encodeURIComponent(slug || '')}`} />
}

function SessionBootstrap({ children }) {
  useEffect(() => {
    let active = true
    refreshSession()
      .then((user) => { if (active) useSession.getState().setUser(user) })
      .catch(() => { if (active) useSession.getState().setUser(null) })
    const unsubscribe = onSessionExpired(() => useSession.getState().clear())
    return () => {
      active = false
      unsubscribe()
    }
  }, [])
  return children
}

function DocumentTitle() {
  const { t } = useTranslation()
  useEffect(() => {
    document.title = `${t('brand')} — ${t('footerNote')}`
  }, [t])
  return null
}

function RouteMap() {
  return <Routes>
    <Route element={<AppShell />}>
      <Route index element={<HomePage />} />
      <Route path="explore" element={<ExplorePage />} />
      <Route path="search" element={<ExplorePage />} />
      <Route path="categories/:slug" element={<CategoryRedirect />} />
      <Route path="books/:id" element={<BookPage />} />
      <Route path="pricing" element={<PricingPage />} />

      <Route path="login" element={<GuestOnly><AuthPage mode="login" /></GuestOnly>} />
      <Route path="register" element={<GuestOnly><AuthPage mode="register" /></GuestOnly>} />
      <Route path="forgot-password" element={<GuestOnly><AuthPage mode="forgot" /></GuestOnly>} />
      <Route path="reset-password" element={<ResetPasswordPage />} />
      <Route path="verify-email" element={<VerifyEmailPage />} />

      <Route path="reader/:bookId" element={<RequireAuth><ReaderPage /></RequireAuth>} />
      <Route path="listen/:bookId" element={<RequireAuth><ListenPage /></RequireAuth>} />
      {memberSections.map((section) => (
        <Route key={section} path={section} element={<RequireAuth><MemberPage section={section} /></RequireAuth>} />
      ))}

      <Route path="admin" element={<Navigate to="/admin/analytics" replace />} />
      <Route path="admin/:section" element={<RequireAuth admin><AdminPage /></RequireAuth>} />
      <Route path="*" element={<NotFoundPage />} />
    </Route>
  </Routes>
}

export default function App() {
  return <QueryClientProvider client={queryClient}>
    <BrowserRouter>
      <SessionBootstrap>
        <DocumentTitle />
        <RouteMap />
      </SessionBootstrap>
    </BrowserRouter>
  </QueryClientProvider>
}
