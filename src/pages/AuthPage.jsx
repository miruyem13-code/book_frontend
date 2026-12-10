import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { useMutation } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useTranslation } from 'react-i18next'
import { ArrowRight, CheckCircle2, ChevronLeft, XCircle } from 'lucide-react'
import { authApi, errorKey } from '../lib/api'
import { useSession } from '../store/session'
import { LoadingState } from '../components/Books'
import { GirihPanel } from '../components/Girih'

const PASSWORD_MIN = 10

// Shared layout for every auth screen: story panel on the left, form on the right.
function AuthFrame({ eyebrowKey = 'brand', title, subtitle, children }) {
  const { t } = useTranslation()
  return <div className="auth-page">
    <GirihPanel className="auth-story">
      <div className="auth-story-copy">
        <p className="auth-story-brand">{t(eyebrowKey)}</p>
        <p className="auth-quote">{t('accountTitle')}</p>
        <p className="auth-story-caption">{t('accountBody')}</p>
      </div>
    </GirihPanel>
    <section className="auth-panel">
      <Link to="/" className="back-link"><ChevronLeft size={16} aria-hidden="true" />{t('backHome')}</Link>
      <div className="auth-form-wrap">
        <h1>{title}</h1>
        {subtitle && <p className="auth-subtitle">{subtitle}</p>}
        {children}
      </div>
      <p className="auth-legal">{t('footerNote')}</p>
    </section>
  </div>
}

function Field({ label, error, ...input }) {
  return <label className="form-field">
    <span>{label}</span>
    <input {...input} aria-invalid={Boolean(error)} />
    {error && <span className="field-error" role="alert">{error}</span>}
  </label>
}

function Notice({ tone = 'info', children }) {
  return <p className={`form-${tone === 'error' ? 'alert' : 'notice'}`} role={tone === 'error' ? 'alert' : 'status'}>{children}</p>
}

export function AuthPage({ mode = 'login' }) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const location = useLocation()
  const [notice, setNotice] = useState(null)
  const isRegister = mode === 'register'
  const isForgot = mode === 'forgot'

  const schema = useMemo(() => {
    const email = z.string().trim().min(1, t('required')).email(t('invalidEmail'))
    if (isForgot) return z.object({ email })
    if (isRegister) {
      return z.object({
        name: z.string().trim().min(1, t('required')).max(120),
        email,
        password: z.string().min(PASSWORD_MIN, t('passwordLength')).max(128),
        confirmPassword: z.string().min(1, t('required')),
      }).refine((value) => value.password === value.confirmPassword, { message: t('passwordsMismatch'), path: ['confirmPassword'] })
    }
    return z.object({ email, password: z.string().min(1, t('required')) })
  }, [isForgot, isRegister, t])

  const form = useForm({ resolver: zodResolver(schema), defaultValues: { name: '', email: '', password: '', confirmPassword: '' } })
  const { register, handleSubmit, reset, formState: { errors } } = form

  // Registers, then signs in right away when the server has already verified the account.
  async function registerAndMaybeLogin(values) {
    const registered = await authApi.register({ name: values.name, email: values.email, password: values.password })
    if (registered?.user?.emailVerified) {
      const user = await authApi.login({ email: values.email, password: values.password })
      return { autoLoggedIn: true, user }
    }
    return { autoLoggedIn: false }
  }

  const mutation = useMutation({
    mutationFn: (values) => {
      if (isForgot) return authApi.forgotPassword(values.email)
      if (isRegister) return registerAndMaybeLogin(values)
      return authApi.login({ email: values.email, password: values.password })
    },
    onMutate: () => setNotice(null),
    onSuccess: (result) => {
      if (isForgot) {
        setNotice({ tone: 'notice', text: t('forgotSent') })
        return
      }
      if (isRegister) {
        // Dev auto-verify: the account is already verified, so the user goes straight into the site.
        if (result.autoLoggedIn) {
          useSession.getState().setUser(result.user)
          navigate('/library', { replace: true })
          return
        }
        reset({ name: '', email: '', password: '', confirmPassword: '' })
        setNotice({ tone: 'notice', text: import.meta.env.DEV ? `${t('registerSuccess')} ${t('devMailHint')}` : t('registerSuccess') })
        return
      }
      useSession.getState().setUser(result)
      navigate(location.state?.from || '/library', { replace: true })
    },
    onError: (error) => {
      // A unique-constraint conflict on registration can only mean the email is taken.
      const key = isRegister && error?.response?.data?.error?.code === 'CONFLICT' ? 'errEmailTaken' : errorKey(error)
      setNotice({ tone: 'error', text: t(key) })
    },
  })

  function submit(values) {
    mutation.mutate(values)
  }

  const copy = isForgot
    ? { title: t('resetPassword'), submit: t('sendResetLink') }
    : isRegister
      ? { title: t('createAccount'), submit: t('createAccount') }
      : { title: t('welcomeBack'), submit: t('signIn') }

  return <AuthFrame title={copy.title} subtitle={t('accountBody')}>
    <form className="auth-form" onSubmit={handleSubmit(submit, () => setNotice(null))} noValidate>
      {isRegister && <Field label={t('fullName')} autoComplete="name" error={errors.name?.message} {...register('name')} />}
      <Field label={t('email')} type="email" autoComplete="email" error={errors.email?.message} {...register('email')} />
      {!isForgot && <Field label={t('password')} type="password" autoComplete={isRegister ? 'new-password' : 'current-password'} error={errors.password?.message} {...register('password')} />}
      {isRegister && <Field label={t('confirmPassword')} type="password" autoComplete="new-password" error={errors.confirmPassword?.message} {...register('confirmPassword')} />}
      {!isRegister && !isForgot && <Link className="forgot-link" to="/forgot-password">{t('forgotPassword')}</Link>}
      {notice && <Notice tone={notice.tone}>{notice.text}</Notice>}
      <button type="submit" className="button button-dark auth-submit" disabled={mutation.isPending}>
        {mutation.isPending ? t('loading') : copy.submit}<ArrowRight size={16} aria-hidden="true" />
      </button>
    </form>
    <p className="auth-switch">
      {isRegister ? t('haveAccount') : t('noAccount')}
      <Link to={isRegister ? '/login' : '/register'}>{isRegister ? t('signIn') : t('signUp')}</Link>
    </p>
  </AuthFrame>
}

export function ResetPasswordPage() {
  const { t } = useTranslation()
  const [params] = useSearchParams()
  const token = params.get('token') || ''
  const [done, setDone] = useState(false)
  const schema = useMemo(() => z.object({
    password: z.string().min(PASSWORD_MIN, t('passwordLength')).max(128),
    confirmPassword: z.string().min(1, t('required')),
  }).refine((value) => value.password === value.confirmPassword, { message: t('passwordsMismatch'), path: ['confirmPassword'] }), [t])
  const { register, handleSubmit, formState: { errors } } = useForm({ resolver: zodResolver(schema), defaultValues: { password: '', confirmPassword: '' } })

  const mutation = useMutation({
    mutationFn: (values) => authApi.resetPassword({ token, password: values.password }),
    onSuccess: () => setDone(true),
  })

  return <AuthFrame title={t('resetPassword')} subtitle={t('newPassword')}>
    {!token && <Notice tone="error">{t('verifyFailed')}</Notice>}
    {token && done && <>
      <Notice>{t('resetDone')}</Notice>
      <Link className="button button-dark auth-submit" to="/login">{t('backToLogin')}</Link>
    </>}
    {token && !done && <form className="auth-form" onSubmit={handleSubmit((values) => mutation.mutate(values))} noValidate>
      <Field label={t('newPassword')} type="password" autoComplete="new-password" error={errors.password?.message} {...register('password')} />
      <Field label={t('confirmPassword')} type="password" autoComplete="new-password" error={errors.confirmPassword?.message} {...register('confirmPassword')} />
      {mutation.isError && <Notice tone="error">{t(errorKey(mutation.error))}</Notice>}
      <button type="submit" className="button button-dark auth-submit" disabled={mutation.isPending}>{t('resetPassword')}<ArrowRight size={16} aria-hidden="true" /></button>
    </form>}
  </AuthFrame>
}

export function VerifyEmailPage() {
  const { t } = useTranslation()
  const [params] = useSearchParams()
  const token = params.get('token') || ''
  const started = useRef(false)
  const [state, setState] = useState(token ? 'loading' : 'failed')

  useEffect(() => {
    // Verification tokens are single-use. Guard against StrictMode's double effect run sending it twice.
    if (!token || started.current) return
    started.current = true
    authApi.verifyEmail(token)
      .then(() => setState('success'))
      .catch(() => setState('failed'))
  }, [token])

  return <AuthFrame title={t('verifyTitle')}>
    {state === 'loading' && <LoadingState label={t('verifyLoading')} />}
    {state === 'success' && <div className="verify-result"><CheckCircle2 size={34} aria-hidden="true" /><p>{t('verifySuccess')}</p><Link className="button button-dark" to="/login">{t('goToLogin')}</Link></div>}
    {state === 'failed' && <div className="verify-result is-failed"><XCircle size={34} aria-hidden="true" /><p>{t('verifyFailed')}</p><Link className="button button-outline" to="/login">{t('backToLogin')}</Link></div>}
  </AuthFrame>
}
