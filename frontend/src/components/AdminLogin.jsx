import { useState } from 'react'
import { login } from '../api/client.js'
import { useStore } from '../context/StoreContext.jsx'

function AdminLogin({ onSuccess }) {
  const {
    t,
  } = useStore()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (isSubmitting) {
      return
    }
    setIsSubmitting(true)
    setError('')
    try {
      await login({ email: email.trim(), password })
      onSuccess?.()
    } catch (err) {
      setError(err && err.message ? err.message : t('admin.loginError'))
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <section className="admin-main">
      <div className="admin-lock">
        <div className="admin-lock-card">
          <span className="admin-lock-icon" aria-hidden="true">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              focusable="false"
            >
              <rect x="5" y="10" width="14" height="10" rx="2.5"></rect>
              <path d="M8.5 10V7.5a3.5 3.5 0 0 1 7 0V10"></path>
              <path d="M12 14.2v2.2"></path>
            </svg>
          </span>
          <p className="eyebrow">{t('admin.loginTitle')}</p>
          <h1>{t('admin.loginTitle')}</h1>
          <p className="admin-lock-text">{t('admin.loginSubtitle')}</p>
          <form className="admin-lock-form" onSubmit={handleSubmit} noValidate>
            <div className="admin-field">
              <label htmlFor="adminLoginEmail">{t('admin.loginEmail')}</label>
              <input
                id="adminLoginEmail"
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                autoComplete="username"
                required
              />
            </div>
            <div className="admin-field">
              <label htmlFor="adminLoginPassword">{t('admin.loginPassword')}</label>
              <input
                id="adminLoginPassword"
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                autoComplete="current-password"
                required
              />
            </div>
            {error ? (
              <p className="admin-form-error" role="alert">
                {error}
              </p>
            ) : null}
            <button className="btn admin-btn-primary admin-lock-submit" type="submit" disabled={isSubmitting}>
              {isSubmitting ? t('admin.saving') : t('admin.loginSubmit')}
            </button>
          </form>
        </div>
      </div>
    </section>
  )
}

export default AdminLogin
