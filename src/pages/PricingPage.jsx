import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Check, Sparkles } from 'lucide-react'
import { errorKey, memberApi } from '../lib/api'
import { ErrorState, LoadingState } from '../components/Books'

// Copy per plan code. Prices and billing details come from the API.
const planCopy = {
  FREE: { features: ['freePlanBody'], eyebrow: 'FREE', titleKey: 'freePlan', bodyKey: 'freePlanBody' },
  PREMIUM: { features: ['premiumPlanBody'], eyebrow: 'PREMIUM', titleKey: 'premiumPlan', bodyKey: 'premiumPlanBody', featured: true },
}

function formatPrice(plan, locale) {
  if (plan.priceMinor == null) return null
  const amount = plan.priceMinor / 100
  try {
    return new Intl.NumberFormat(locale, { style: 'currency', currency: plan.currency || 'UZS', maximumFractionDigits: 0 }).format(amount)
  } catch {
    return `${amount} ${plan.currency}`
  }
}

export function PricingPage() {
  const { t, i18n } = useTranslation()
  const query = useQuery({ queryKey: ['plans'], queryFn: memberApi.plans })

  return <div className="content-page pricing-page">
    <div className="page-intro centered-intro">
      <p className="eyebrow">{t('navPricing')}</p>
      <h1>{t('priceTitle')}</h1>
      <p>{t('priceBody')}</p>
    </div>

    {query.isPending && <LoadingState label={t('loading')} />}
    {query.isError && <ErrorState label={t(errorKey(query.error))} onRetry={() => query.refetch()} />}

    {query.isSuccess && <div className="pricing-grid">
      {query.data.map((plan) => {
        const copy = planCopy[plan.code] || { features: [], eyebrow: plan.code, titleKey: null, bodyKey: null }
        const price = formatPrice(plan, i18n.language)
        return <article key={plan.code} className={`plan-card${copy.featured ? ' plan-featured' : ''}`}>
          {copy.featured && <span className="plan-ribbon"><Sparkles size={13} aria-hidden="true" />{t('premium')}</span>}
          <p className="eyebrow">{copy.eyebrow}</p>
          <h2>{plan.name}</h2>
          {copy.bodyKey && <p className="plan-description">{t(copy.bodyKey)}</p>}
          <div className="plan-price">
            {price
              ? <><strong>{price}</strong>{plan.billingPeriod && <span className="price-period">/ {plan.billingPeriod}</span>}</>
              : <span className="price-custom">—</span>}
          </div>
          <ul className="plan-features">
            {copy.features.map((key) => <li key={key}><Check size={15} aria-hidden="true" />{t(key)}</li>)}
          </ul>
          <button type="button" className={`button ${copy.featured ? 'button-dark' : 'button-outline'} plan-action`} disabled>
            {copy.featured ? t('choosePlan') : t('currentPlan')}
          </button>
          {copy.featured && <p className="payment-note">{t('paymentNote')}</p>}
        </article>
      })}
    </div>}
  </div>
}
