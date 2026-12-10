import axios from 'axios'

// Matches the backend contract: every route lives under /api/v1, successful bodies are
// { data }, list bodies are { data, meta }, and failures are { error: { code, message } }.
export const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api/v1'

// The access token lives in memory only. Session persistence comes from the HttpOnly
// refresh cookie, which the browser sends back to /api/v1/auth/refresh on page load.
let accessToken = null
const sessionExpiredListeners = new Set()

export function setAccessToken(token) {
  accessToken = token || null
}

export function onSessionExpired(listener) {
  sessionExpiredListeners.add(listener)
  return () => sessionExpiredListeners.delete(listener)
}

// Plain client for refresh, so a failing refresh cannot re-enter the retry interceptor.
const rawClient = axios.create({ baseURL: API_BASE, timeout: 20000, withCredentials: true })

export const api = axios.create({ baseURL: API_BASE, timeout: 20000, withCredentials: true })

api.interceptors.request.use((config) => {
  if (accessToken) config.headers.Authorization = `Bearer ${accessToken}`
  return config
})

let refreshing = null

export function refreshSession() {
  if (!refreshing) {
    refreshing = rawClient.post('/auth/refresh')
      .then(({ data }) => {
        setAccessToken(data.data.accessToken)
        return data.data.user
      })
      .catch((error) => {
        setAccessToken(null)
        throw error
      })
      .finally(() => { refreshing = null })
  }
  return refreshing
}

// Auth endpoints must never trigger a refresh-and-retry, otherwise a wrong password would look like an expired session.
const NO_REFRESH_RETRY = new Set([
  '/auth/login', '/auth/register', '/auth/refresh', '/auth/logout', '/auth/verify-email',
  '/auth/verification/resend', '/auth/password/forgot', '/auth/password/reset',
])

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const config = error.config
    const shouldRetry = error.response?.status === 401
      && config
      && !config._retried
      && !NO_REFRESH_RETRY.has(config.url)
      && accessToken

    if (shouldRetry) {
      config._retried = true
      try {
        await refreshSession()
        config.headers.Authorization = `Bearer ${accessToken}`
        return api(config)
      } catch {
        sessionExpiredListeners.forEach((listener) => listener())
      }
    }
    return Promise.reject(error)
  },
)

const ERROR_KEYS = {
  EMAIL_NOT_VERIFIED: 'errEmailNotVerified',
  INVALID_CREDENTIALS: 'errInvalidCredentials',
  RATE_LIMITED: 'errRateLimited',
  EMAIL_NOT_CONFIGURED: 'errEmailNotConfigured',
  EMAIL_DELIVERY_FAILED: 'errEmailDelivery',
  ACCOUNT_DISABLED: 'errAccountDisabled',
  VALIDATION_ERROR: 'errValidation',
  ORIGIN_NOT_ALLOWED: 'errOriginNotAllowed',
  SERVICE_NOT_INITIALIZED: 'errNotInitialized',
  INVALID_VERIFICATION_TOKEN: 'verifyFailed',
  INVALID_RESET_TOKEN: 'verifyFailed',
  PREMIUM_REQUIRED: 'premiumRequired',
}

// Returns an i18n key, so callers stay translation-agnostic.
export function errorKey(error) {
  if (!error?.response) return 'apiUnavailable'
  return ERROR_KEYS[error.response.data?.error?.code] ?? 'errGeneric'
}

const unwrap = (promise) => promise.then(({ data }) => data.data)

const unwrapPage = (promise) => promise.then(({ data }) => ({
  items: Array.isArray(data.data) ? data.data : [],
  meta: data.meta ?? { page: 1, limit: 0, total: 0, totalPages: 1 },
}))

export const catalogApi = {
  list: (params) => unwrapPage(api.get('/books', { params })),
  book: (id) => unwrap(api.get(`/books/${encodeURIComponent(id)}`)),
  categories: () => unwrapPage(api.get('/categories', { params: { limit: 100 } })),
  audioFile: (audioFileId) => unwrap(api.get(`/audio/${encodeURIComponent(audioFileId)}`)),
  audioUrl: (audioFileId) => unwrap(api.get(`/audio/${encodeURIComponent(audioFileId)}/url`)),
  readerUrl: (bookId) => unwrap(api.get(`/books/${encodeURIComponent(bookId)}/asset-url`, { params: { kind: 'BOOK_CONTENT' } })),
}

export const authApi = {
  login: (values) => unwrap(api.post('/auth/login', values)).then((session) => {
    setAccessToken(session.accessToken)
    return session.user
  }),
  register: (values) => unwrap(api.post('/auth/register', values)),
  logout: () => api.post('/auth/logout'),
  me: () => unwrap(api.get('/auth/me')),
  verifyEmail: (token) => unwrap(api.post('/auth/verify-email', { token })),
  forgotPassword: (email) => api.post('/auth/password/forgot', { email }),
  resetPassword: (values) => api.post('/auth/password/reset', values),
}

export const favoritesApi = {
  // Favorites are paged; 100 is the API maximum, which covers the ids the UI needs.
  ids: () => unwrapPage(api.get('/favorites', { params: { limit: 100 } })).then(({ items }) => items.map((book) => book.id)),
  add: (bookId) => api.put(`/favorites/${encodeURIComponent(bookId)}`),
  remove: (bookId) => api.delete(`/favorites/${encodeURIComponent(bookId)}`),
}

export const progressApi = {
  reading: (bookId) => unwrap(api.get(`/progress/reading/${encodeURIComponent(bookId)}`)),
  listening: (bookId) => unwrap(api.get(`/progress/listening/${encodeURIComponent(bookId)}`)),
  saveReading: (bookId, body) => api.put(`/progress/reading/${encodeURIComponent(bookId)}`, body),
  saveListening: (bookId, body) => api.put(`/progress/listening/${encodeURIComponent(bookId)}`, body),
}

export const memberApi = {
  library: (params) => unwrapPage(api.get('/users/me/library', { params })),
  favorites: (params) => unwrapPage(api.get('/favorites', { params })),
  history: (params) => unwrapPage(api.get('/users/me/history', { params })),
  vocabulary: (params) => unwrapPage(api.get('/vocabulary/me', { params })),
  statistics: () => unwrap(api.get('/users/me/statistics')),
  subscription: () => unwrap(api.get('/users/me/subscription')),
  profile: () => unwrap(api.get('/users/me')),
  updateProfile: (values) => unwrap(api.patch('/users/me', values)),
  plans: () => unwrap(api.get('/plans')),
}

export const adminApi = {
  overview: () => unwrap(api.get('/admin/overview')),
  list: (section, params) => unwrapPage(api.get(`/admin/${section}`, { params })),
}
