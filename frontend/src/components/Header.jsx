import { useStore } from '../context/StoreContext.jsx'

const LANGUAGES = [
  { code: 'en', label: 'EN' },
  { code: 'ar', label: 'AR' },
  { code: 'fr', label: 'FR' },
]

function Header({ onOpenCart, onOpenWishlist }) {
  const {
    language,
    setLanguage,
    currency,
    setCurrency,
    theme,
    toggleTheme,
    wishlistCount,
    cartCount,
    t,
  } = useStore()

  const isDark = theme === 'dark'
  const themeLabel = t(isDark ? 'nav.switchToLight' : 'nav.switchToDark')
  const cartItemLabel = t(cartCount === 1 ? 'cart.itemOne' : 'cart.itemMany')
  const cartAria = t('nav.openCart', { count: cartCount, items: cartItemLabel })
  const wishlistItemLabel = t(wishlistCount === 1 ? 'wishlist.itemOne' : 'wishlist.itemMany')
  const wishlistAria = t('wishlist.openAria', {
    count: wishlistCount,
    items: wishlistItemLabel,
  })

  return (
    <header className="site-header">
      <nav className="nav container" aria-label={t('nav.primaryLabel')}>
        <a className="brand" href="#home" aria-label={t('nav.brandHome')}>
          <span className="brand-mark" aria-hidden="true">V</span>
          <span>Vela</span>
        </a>
        <ul className="nav-links">
          <li><a href="#home">{t('nav.home')}</a></li>
          <li><a href="#products">{t('nav.products')}</a></li>
          <li><a href="#about">{t('nav.about')}</a></li>
        </ul>
        <div className="nav-actions">
          <button
            className="theme-toggle"
            id="themeToggle"
            type="button"
            aria-label={themeLabel}
            aria-pressed={isDark}
            onClick={toggleTheme}
          >
            <svg
              className="theme-icon icon-moon"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
              focusable="false"
            >
              <path d="M20.5 14.2A8.5 8.5 0 0 1 9.8 3.5a7.2 7.2 0 1 0 10.7 10.7Z"></path>
            </svg>
            <svg
              className="theme-icon icon-sun"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
              focusable="false"
            >
              <circle cx="12" cy="12" r="4"></circle>
              <path d="M12 2v2"></path>
              <path d="M12 20v2"></path>
              <path d="M4.93 4.93l1.42 1.42"></path>
              <path d="M17.65 17.65l1.42 1.42"></path>
              <path d="M2 12h2"></path>
              <path d="M20 12h2"></path>
              <path d="M4.93 19.07l1.42-1.42"></path>
              <path d="M17.65 6.35l1.42-1.42"></path>
            </svg>
          </button>
          <div className="lang-switcher" role="group" aria-label={t('nav.languageLabel')}>
            {LANGUAGES.map((item) => {
              const isActive = language === item.code
              return (
                <button
                  key={item.code}
                  className={`lang-btn${isActive ? ' is-active' : ''}`}
                  type="button"
                  data-lang={item.code}
                  lang={item.code}
                  aria-pressed={isActive}
                  onClick={() => setLanguage(item.code)}
                >
                  {item.label}
                </button>
              )
            })}
          </div>
          <div className="currency-field">
            <label className="sr-only" htmlFor="currencySelect">{t('nav.currencyLabel')}</label>
            <select
              className="currency-select"
              id="currencySelect"
              value={currency}
              onChange={(event) => setCurrency(event.target.value)}
            >
              <option value="USD">USD $</option>
              <option value="EUR">EUR €</option>
            </select>
            <svg
              className="currency-chevron"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
              focusable="false"
            >
              <path d="M6 9l6 6 6-6"></path>
            </svg>
          </div>
          <button
            className="wishlist-button"
            id="wishlistToggle"
            type="button"
            aria-label={wishlistAria}
            aria-controls="wishlistDrawer"
            aria-expanded="false"
            onClick={onOpenWishlist}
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
              <path d="M12 20.3l-1.1-1C6.2 15.2 3.5 12.7 3.5 9.6A4.6 4.6 0 0 1 12 6.9a4.6 4.6 0 0 1 8.5 2.7c0 3.1-2.7 5.6-7.4 9.7l-1.1 1Z"></path>
            </svg>
            <span className="wishlist-label">{t('wishlist.button')}</span>
            <span className="wishlist-count" id="wishlistCount" aria-hidden="true">{wishlistCount}</span>
          </button>
          <button
            className="cart-button"
            id="cartToggle"
            type="button"
            aria-label={cartAria}
            aria-controls="cartDrawer"
            aria-expanded="false"
            onClick={onOpenCart}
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
              <path d="M6 8h12l1 12H5L6 8Z"></path>
              <path d="M9 8V6a3 3 0 0 1 6 0v2"></path>
            </svg>
            <span className="cart-label">{t('nav.cart')}</span>
            <span className="cart-count" id="cartCount" aria-hidden="true">{cartCount}</span>
          </button>
        </div>
      </nav>
    </header>
  )
}

export default Header
