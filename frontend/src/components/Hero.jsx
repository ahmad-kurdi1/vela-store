import { useStore } from '../context/StoreContext.jsx'

function Hero() {
  const { t } = useStore()

  return (
    <section className="hero" id="home">
      <div className="container hero-grid">
        <div className="hero-content">
          <p className="eyebrow">{t('hero.eyebrow')}</p>
          <h1>
            <span>{t('hero.titleLead')}</span>{' '}
            <span className="accent-text">{t('hero.titleAccent')}</span>
          </h1>
          <p className="hero-subtitle">{t('hero.subtitle')}</p>
          <div className="hero-actions">
            <a className="btn btn-primary" href="#products">
              <span>{t('hero.shopNow')}</span>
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
                <path d="M5 12h14"></path>
                <path d="M13 6l6 6-6 6"></path>
              </svg>
            </a>
          </div>
          <ul className="hero-perks">
            <li>
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
                focusable="false"
              >
                <path d="M5 12.5l4.2 4.2L19 7"></path>
              </svg>
              <span>{t('hero.freeShipping')}</span>
            </li>
            <li>
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
                focusable="false"
              >
                <path d="M5 12.5l4.2 4.2L19 7"></path>
              </svg>
              <span>{t('hero.returns')}</span>
            </li>
          </ul>
        </div>
        <div className="hero-visual">
          <div className="hero-panel">
            <img
              src="https://images.unsplash.com/photo-1441986300917-64674bd600d8?auto=format&fit=crop&w=1200&q=80"
              alt={t('hero.imageAlt')}
              width="1200"
              height="1300"
              fetchPriority="high"
            />
          </div>
          <span className="hero-badge">{t('hero.badge')}</span>
          <div className="hero-card">
            <span className="hero-card-icon" aria-hidden="true">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                focusable="false"
              >
                <path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3Z"></path>
              </svg>
            </span>
            <div>
              <strong>{t('hero.trusted')}</strong>
              <span>{t('hero.rating')}</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

export default Hero
