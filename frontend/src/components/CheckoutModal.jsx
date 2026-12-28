import { useEffect, useRef, useState } from 'react'
import { ApiError } from '../api/client.js'
import { useStore } from '../context/StoreContext.jsx'
import { showToast } from '../utils/toast.js'

const INITIAL_FORM = {
  fullName: '',
  phone: '',
  email: '',
  cityAddress: '',
  notes: '',
  payment: 'cod',
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const PHONE_PATTERN = /^[+\d\s().-]+$/
const NOTES_MAX_LENGTH = 300

function getOrderNumber(order) {
  const suffix = order && typeof order.id === 'string'
    ? order.id.slice(-5).toUpperCase()
    : ''
  return suffix ? `#ORD-${suffix}` : '#ORD'
}

function CheckoutModal({ isOpen, onClose }) {
  const {
    cartItems,
    cartSubtotal,
    currency,
    t,
    formatPrice,
    placeOrder,
    clearCart,
    refreshProducts,
  } = useStore()
  const [form, setForm] = useState(INITIAL_FORM)
  const [errors, setErrors] = useState({})
  const [submitError, setSubmitError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [completedOrder, setCompletedOrder] = useState(null)
  const fullNameRef = useRef(null)
  const phoneRef = useRef(null)
  const emailRef = useRef(null)
  const cityAddressRef = useRef(null)
  const notesRef = useRef(null)
  const paymentRef = useRef(null)
  const continueRef = useRef(null)

  useEffect(() => {
    document.body.classList.toggle('checkout-open', Boolean(isOpen))
    return () => {
      document.body.classList.remove('checkout-open')
    }
  }, [isOpen])

  useEffect(() => {
    if (!isOpen) {
      return undefined
    }
    setForm(INITIAL_FORM)
    setErrors({})
    setSubmitError('')
    setIsSubmitting(false)
    setCompletedOrder(null)
    const frame = window.requestAnimationFrame(() => {
      fullNameRef.current?.focus()
    })
    return () => window.cancelAnimationFrame(frame)
  }, [isOpen])

  useEffect(() => {
    if (!isOpen) {
      return undefined
    }
    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && !isSubmitting) {
        onClose?.()
      }
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, isSubmitting, onClose])

  useEffect(() => {
    if (!completedOrder) {
      return undefined
    }
    const frame = window.requestAnimationFrame(() => {
      continueRef.current?.focus()
    })
    return () => window.cancelAnimationFrame(frame)
  }, [completedOrder])

  const setField = (field, value) => {
    setForm((current) => ({ ...current, [field]: value }))
    setSubmitError('')
    if (errors[field]) {
      setErrors((current) => ({ ...current, [field]: '' }))
    }
  }

  const validateForm = () => {
    const fullName = form.fullName.trim()
    const phone = form.phone.trim()
    const email = form.email.trim()
    const cityAddress = form.cityAddress.trim()
    const notes = form.notes.trim()
    const phoneDigits = phone.replace(/\D/g, '')
    const nextErrors = {}

    if (fullName.length < 2) {
      nextErrors.fullName = t('checkout.errName')
    }
    if (!phone) {
      nextErrors.phone = t('checkout.errPhoneEmpty')
    } else if (
      !PHONE_PATTERN.test(phone)
      || phoneDigits.length < 7
      || phoneDigits.length > 15
    ) {
      nextErrors.phone = t('checkout.errPhoneInvalid')
    }
    if (!email) {
      nextErrors.email = t('checkout.errEmailEmpty')
    } else if (!EMAIL_PATTERN.test(email)) {
      nextErrors.email = t('checkout.errEmailInvalid')
    }
    if (!cityAddress) {
      nextErrors.cityAddress = t('checkout.errCityAddressEmpty')
    } else if (cityAddress.length < 5) {
      nextErrors.cityAddress = t('checkout.errCityAddressShort')
    }
    if (notes.length > NOTES_MAX_LENGTH) {
      nextErrors.notes = t('checkout.errNotesLong')
    }
    if (!form.payment) {
      nextErrors.payment = t('checkout.errPayment')
    }

    setErrors(nextErrors)
    if (nextErrors.fullName) {
      fullNameRef.current?.focus()
      return null
    }
    if (nextErrors.phone) {
      phoneRef.current?.focus()
      return null
    }
    if (nextErrors.email) {
      emailRef.current?.focus()
      return null
    }
    if (nextErrors.cityAddress) {
      cityAddressRef.current?.focus()
      return null
    }
    if (nextErrors.notes) {
      notesRef.current?.focus()
      return null
    }
    if (nextErrors.payment) {
      paymentRef.current?.focus()
      return null
    }
    return {
      fullName,
      phone,
      email,
      cityAddress,
      notes,
      payment: form.payment,
    }
  }

  const resolveOrderError = async (error) => {
    if (!(error instanceof ApiError)) {
      return t('checkout.errGeneric')
    }
    if (error.status === 429) {
      return t('api.rateLimit')
    }
    if (error.status === 409 && error.code === 'INSUFFICIENT_STOCK') {
      await refreshProducts({ silent: true })
      const details = error.details && typeof error.details === 'object' ? error.details : {}
      const name = typeof details.slug === 'string' ? details.slug : ''
      const available = Number(details.available)
      if (Number.isFinite(available)) {
        return t('checkout.errStock', { count: available, name })
      }
      return t('checkout.errStockGeneric')
    }
    if (error.status === 404 && error.code === 'PRODUCT_NOT_FOUND') {
      await refreshProducts({ silent: true })
      return t('checkout.errProductNotFound')
    }
    if (error.code === 'NETWORK_ERROR') {
      return t('checkout.errNetwork')
    }
    if (error.status === 400) {
      return t('api.invalidRequest')
    }
    if (error.status === 409) {
      await refreshProducts({ silent: true })
      return t('api.conflict')
    }
    return error.message || t('checkout.errGeneric')
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (isSubmitting) {
      return
    }
    const data = validateForm()
    if (!data) {
      return
    }
    const items = cartItems.map((item) => ({
      productId: item.product.id,
      quantity: item.quantity,
    }))
    if (items.length === 0) {
      setSubmitError(t('checkout.emptyCartToast'))
      return
    }
    setIsSubmitting(true)
    setSubmitError('')
    try {
      const order = await placeOrder({
        customerName: data.fullName,
        customerEmail: data.email,
        phone: data.phone,
        cityAddress: data.cityAddress,
        notes: data.notes,
        paymentMethod: 'cod',
        currency,
        items,
      })
      clearCart()
      setCompletedOrder({ ...order, paymentMethod: 'cod' })
      showToast(t('checkout.thanks'))
    } catch (error) {
      const message = await resolveOrderError(error)
      setSubmitError(message)
      showToast(message, 'error')
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleClose = () => {
    if (isSubmitting) {
      return
    }
    onClose?.()
  }

  const hasError = (field) => Boolean(errors[field])

  return (
    <>
      <div
        className="modal-overlay"
        id="checkoutOverlay"
        aria-hidden={isOpen ? 'false' : 'true'}
        onClick={handleClose}
      ></div>
      <div
        className="checkout-modal"
        id="checkoutModal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="checkoutTitle"
        aria-hidden={isOpen ? 'false' : 'true'}
      >
        <div className="checkout-modal-header">
          <div>
            <p className="eyebrow">{t('checkout.eyebrow')}</p>
            <h2 id="checkoutTitle">{t('checkout.title')}</h2>
          </div>
          <button
            className="modal-close"
            id="closeCheckout"
            type="button"
            aria-label={t('checkout.close')}
            disabled={isSubmitting}
            onClick={handleClose}
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
              focusable="false"
            >
              <path d="M6 6l12 12"></path>
              <path d="M18 6L6 18"></path>
            </svg>
          </button>
        </div>

        <div className="checkout-form-view" id="checkoutFormView" hidden={Boolean(completedOrder)}>
          <p className="checkout-summary">
            <span>{t('checkout.totalDue')}</span>{' '}
            <strong id="checkoutTotal">{formatPrice(cartSubtotal)}</strong>
          </p>
          <form className="checkout-form" id="checkoutForm" noValidate onSubmit={handleSubmit}>
            <div className="field">
              <label htmlFor="fullName">{t('checkout.fullName')}</label>
              <input
                ref={fullNameRef}
                id="fullName"
                name="fullName"
                type="text"
                autoComplete="name"
                placeholder={t('checkout.fullNamePlaceholder')}
                aria-describedby="fullNameError"
                aria-invalid={hasError('fullName') ? 'true' : undefined}
                value={form.fullName}
                onChange={(event) => setField('fullName', event.target.value)}
              />
              <p className="field-error" id="fullNameError" aria-live="polite">
                {errors.fullName || ''}
              </p>
            </div>
            <div className="field">
              <label htmlFor="phone">{t('checkout.phone')}</label>
              <input
                ref={phoneRef}
                id="phone"
                name="phone"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                maxLength="32"
                placeholder={t('checkout.phonePlaceholder')}
                aria-describedby="phoneError"
                aria-invalid={hasError('phone') ? 'true' : undefined}
                value={form.phone}
                onChange={(event) => setField('phone', event.target.value)}
              />
              <p className="field-error" id="phoneError" aria-live="polite">
                {errors.phone || ''}
              </p>
            </div>
            <div className="field">
              <label htmlFor="email">{t('checkout.email')}</label>
              <input
                ref={emailRef}
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                placeholder={t('checkout.emailPlaceholder')}
                aria-describedby="emailError"
                aria-invalid={hasError('email') ? 'true' : undefined}
                value={form.email}
                onChange={(event) => setField('email', event.target.value)}
              />
              <p className="field-error" id="emailError" aria-live="polite">
                {errors.email || ''}
              </p>
            </div>
            <div className="field">
              <label htmlFor="cityAddress">{t('checkout.cityAddress')}</label>
              <input
                ref={cityAddressRef}
                id="cityAddress"
                name="cityAddress"
                type="text"
                autoComplete="street-address"
                maxLength="200"
                placeholder={t('checkout.cityAddressPlaceholder')}
                aria-describedby="cityAddressError"
                aria-invalid={hasError('cityAddress') ? 'true' : undefined}
                value={form.cityAddress}
                onChange={(event) => setField('cityAddress', event.target.value)}
              />
              <p className="field-error" id="cityAddressError" aria-live="polite">
                {errors.cityAddress || ''}
              </p>
            </div>
            <div className="field">
              <label htmlFor="notes">{t('checkout.notes')}</label>
              <textarea
                ref={notesRef}
                id="notes"
                name="notes"
                rows="2"
                maxLength={NOTES_MAX_LENGTH}
                placeholder={t('checkout.notesPlaceholder')}
                aria-describedby="notesError"
                aria-invalid={hasError('notes') ? 'true' : undefined}
                value={form.notes}
                onChange={(event) => setField('notes', event.target.value)}
              ></textarea>
              <p className="field-error" id="notesError" aria-live="polite">
                {errors.notes || ''}
              </p>
            </div>
            <fieldset
              className="field payment-field"
              aria-invalid={hasError('payment') ? 'true' : undefined}
            >
              <legend>{t('checkout.payment')}</legend>
              <div className="payment-options">
                <label className="payment-option">
                  <input
                    ref={paymentRef}
                    type="radio"
                    name="payment"
                    value="cod"
                    checked={form.payment === 'cod'}
                    onChange={(event) => setField('payment', event.target.value)}
                  />
                  <span>{t('checkout.cashOnDelivery')}</span>
                </label>
              </div>
              {form.payment === 'cod' ? (
                <p className="checkout-cod-note" id="codNote">
                  {t('checkout.codNote')}
                </p>
              ) : null}
              <p className="field-error" id="paymentError" aria-live="polite">
                {errors.payment || ''}
              </p>
            </fieldset>
            {submitError ? (
              <p className="field-error" id="checkoutError" role="alert">
                {submitError}
              </p>
            ) : null}
            <button className="btn btn-primary checkout-submit" type="submit" disabled={isSubmitting}>
              {isSubmitting ? t('checkout.submitting') : t('checkout.placeOrder')}
            </button>
          </form>
        </div>

        {completedOrder ? (
          <div className="checkout-success" id="checkoutSuccess">
            <span className="success-icon" aria-hidden="true">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                focusable="false"
              >
                <path d="M5 12.5l4.2 4.2L19 7"></path>
              </svg>
            </span>
            <p className="eyebrow">{t('checkout.confirmedEyebrow')}</p>
            <h3>{t('checkout.thanks')}</h3>
            <p>
              <span>{t('checkout.confirmedPrefix')}</span>{' '}
              <strong id="orderNumber">{getOrderNumber(completedOrder)}</strong>{' '}
              <span>{t('checkout.confirmedMiddle')}</span>{' '}
              <strong id="orderEmail">{completedOrder.customerEmail}</strong>
              <span>{t('checkout.confirmedSuffix')}</span>
            </p>
            <p className="success-total">
              <span>{t('checkout.orderTotal')}</span>{' '}
              <strong id="orderTotal">
                {formatPrice(completedOrder.total, completedOrder.currency)}
              </strong>
            </p>
            {completedOrder.paymentMethod === 'cod' ? (
              <p className="checkout-cod-note">{t('checkout.codNote')}</p>
            ) : null}
            <button
              ref={continueRef}
              className="btn btn-primary"
              id="continueShoppingBtn"
              type="button"
              onClick={handleClose}
            >
              {t('checkout.continue')}
            </button>
          </div>
        ) : null}
      </div>
    </>
  )
}

export default CheckoutModal
