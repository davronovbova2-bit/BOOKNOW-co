import { useEffect, useState } from 'react'
import Icon from './Icon.jsx'
import EmptyState from './EmptyState.jsx'
import SectionPageHeader from './SectionPageHeader.jsx'
import { useAppSettings } from '../context/AppSettingsContext.jsx'

const paymentApiUrl = import.meta.env.VITE_PAYMENT_API_URL?.trim().replace(/\/+$/, '') || ''

function PaymentMethodsPage({ onBack }) {
  const { t } = useAppSettings()
  const [showSetupNotice, setShowSetupNotice] = useState(false)
  const [serviceStatus, setServiceStatus] = useState(paymentApiUrl ? 'checking' : 'setup')
  const [paymentStatus, setPaymentStatus] = useState(null)
  const [paymentStatusError, setPaymentStatusError] = useState(false)
  const paymentReference = new URLSearchParams(window.location.search).get('payment_reference')

  useEffect(() => {
    if (!paymentApiUrl) {
      return undefined
    }

    const controller = new AbortController()

    fetch(`${paymentApiUrl}/health`, { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error('Payment service health check failed')
        return response.json()
      })
      .then((health) => setServiceStatus(health.clickConfigured ? 'ready' : 'setup'))
      .catch((error) => {
        if (error.name !== 'AbortError') setServiceStatus('offline')
      })

    return () => controller.abort()
  }, [])

  useEffect(() => {
    if (!paymentReference) return undefined
    if (!paymentApiUrl) return undefined

    let active = true
    let retryTimer

    async function checkPaymentStatus() {
      try {
        const response = await fetch(
          `${paymentApiUrl}/api/payments/${encodeURIComponent(paymentReference)}`,
        )
        if (!response.ok) throw new Error('Payment status request failed')
        const result = await response.json()
        if (!active) return

        setPaymentStatus(result)
        setPaymentStatusError(false)
        if (result.status === 'created' || result.status === 'prepared') {
          retryTimer = window.setTimeout(checkPaymentStatus, 2500)
        }
      } catch {
        if (!active) return
        setPaymentStatusError(true)
      }
    }

    checkPaymentStatus()
    return () => {
      active = false
      window.clearTimeout(retryTimer)
    }
  }, [paymentReference])

  const serviceMessages = {
    checking: ['payments.serviceCheckingTitle', 'payments.serviceCheckingCopy'],
    ready: ['payments.serviceReadyTitle', 'payments.serviceReadyCopy'],
    setup: ['payments.serviceSetupTitle', 'payments.serviceSetupCopy'],
    offline: ['payments.serviceOfflineTitle', 'payments.serviceOfflineCopy'],
  }
  const [serviceTitle, serviceCopy] = serviceMessages[serviceStatus]
  const paymentMessage = paymentStatusError || Boolean(paymentReference && !paymentApiUrl)
    ? ['payments.receiptErrorTitle', 'payments.receiptErrorCopy']
    : paymentStatus?.status === 'paid'
      ? ['payments.receiptPaidTitle', 'payments.receiptPaidCopy']
      : paymentStatus?.status === 'cancelled'
        ? ['payments.receiptCancelledTitle', 'payments.receiptCancelledCopy']
        : paymentStatus
          ? ['payments.receiptWaitingTitle', 'payments.receiptWaitingCopy']
          : ['payments.receiptCheckingTitle', 'payments.receiptCheckingCopy']

  return (
    <section className="section-page payment-page" aria-label={t('payments.title')}>
      <SectionPageHeader
        eyebrow={t('payments.eyebrow')}
        title={t('payments.title')}
        description={t('payments.description')}
        onBack={onBack}
        action={
          <button
            className="section-primary-button payment-add-button"
            onClick={() => setShowSetupNotice(true)}
          >
            <Icon name="plus" size={15} />{t('payments.add')}
          </button>
        }
      />

      <div className="payment-security-note">
        <Icon name="shield" size={18} />
        <div>
          <strong>{t('payments.securityTitle')}</strong>
          <p>{t('payments.securityCopy')}</p>
        </div>
      </div>

      <div className={`payment-service-status payment-service-${serviceStatus}`} role="status">
        <Icon name={serviceStatus === 'ready' ? 'check' : 'info'} size={17} />
        <div>
          <strong>{t(serviceTitle)}</strong>
          <p>{t(serviceCopy)}</p>
        </div>
      </div>

      {paymentReference && (
        <div
          className={`payment-receipt-status payment-receipt-${paymentStatus?.status || 'checking'}`}
          role="status"
          aria-live="polite"
        >
          <Icon name={paymentStatus?.status === 'paid' ? 'check' : 'clock'} size={17} />
          <div>
            <strong>{t(paymentMessage[0])}</strong>
            <p>{t(paymentMessage[1])}</p>
            {typeof paymentStatus?.amountUzs === 'number' && (
              <span>{paymentStatus.amountUzs.toLocaleString()} UZS</span>
            )}
          </div>
        </div>
      )}

      {showSetupNotice && (
        <div className="payment-setup-notice" role="status">
          <p>{t('payments.notice')}</p>
          <button onClick={() => setShowSetupNotice(false)} aria-label={t('payments.dismiss')}>
            <Icon name="close" size={16} />
          </button>
        </div>
      )}

      <div className="payment-section-heading">
        <h2>{t('payments.saved')}</h2>
        <span>{t('payments.savedCount')}</span>
      </div>
      <EmptyState
        icon="creditCard"
        eyebrow={t('payments.emptyKicker')}
        title={t('payments.emptyTitle')}
        description={t('payments.emptyCopy')}
      />

      <div className="payment-history">
        <div className="payment-section-heading">
          <h2>{t('payments.activity')}</h2>
          <span>{t('payments.transactions')}</span>
        </div>
        <p>{t('payments.activityCopy')}</p>
      </div>
    </section>
  )
}

export default PaymentMethodsPage
