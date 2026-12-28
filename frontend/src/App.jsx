import { useCallback, useEffect, useMemo, useState } from 'react'
import CartDrawer from './components/CartDrawer.jsx'
import CheckoutModal from './components/CheckoutModal.jsx'
import Footer from './components/Footer.jsx'
import Header from './components/Header.jsx'
import Hero from './components/Hero.jsx'
import ProductCard from './components/ProductCard.jsx'
import ProductDetailView from './components/ProductDetailView.jsx'
import QuickViewModal from './components/QuickViewModal.jsx'
import Toast from './components/Toast.jsx'
import WishlistDrawer from './components/WishlistDrawer.jsx'
import AdminView from './components/AdminView.jsx'
import AdminLogin from './components/AdminLogin.jsx'
import { getAuthToken, logout } from './api/client.js'
import { useStore } from './context/StoreContext.jsx'
import { translations } from './data/translations.js'

const CATEGORY_FILTERS = [
  { value: 'all', key: 'catalog.all' },
  { value: 'electronics', key: 'catalog.electronics' },
  { value: 'apparel', key: 'catalog.apparel' },
  { value: 'accessories', key: 'catalog.accessories' },
]

const SORT_OPTIONS = [
  { value: 'featured', key: 'catalog.sortFeatured' },
  { value: 'price-asc', key: 'catalog.sortPriceAsc' },
  { value: 'price-desc', key: 'catalog.sortPriceDesc' },
]

function parseRoute() {
  if (window.location.pathname === '/admin') {
    return { view: 'admin', productId: null }
  }
  if (window.location.hash === '#admin') {
    return { view: 'admin', productId: null }
  }
  if (window.location.hash.startsWith('#product/')) {
    let productId = window.location.hash.slice('#product/'.length)
    try {
      productId = decodeURIComponent(productId)
    } catch {
      productId = window.location.hash.slice('#product/'.length)
    }
    return { view: 'product', productId }
  }
  return { view: 'catalog', productId: null }
}

function App() {
  const {
    products,
    productsLoading,
    productsError,
    refreshProducts,
    t,
  } = useStore()

  const [route, setRoute] = useState(parseRoute)
  const [quickViewProductId, setQuickViewProductId] = useState(null)
  const [isCartOpen, setIsCartOpen] = useState(false)
  const [isWishlistOpen, setIsWishlistOpen] = useState(false)
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false)
  const [activeFilter, setActiveFilter] = useState('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [activeSort, setActiveSort] = useState('featured')
  const [isAdminAuthed, setIsAdminAuthed] = useState(() => Boolean(getAuthToken()))
  const [adminSessionKey, setAdminSessionKey] = useState(0)

  useEffect(() => {
    const handleHashChange = () => setRoute(parseRoute())
    window.addEventListener('hashchange', handleHashChange)
    return () => window.removeEventListener('hashchange', handleHashChange)
  }, [])

  useEffect(() => {
    if (route.view !== 'catalog') {
      return
    }
    const hash = window.location.hash
    if (!hash || hash === '#catalog' || hash === '#home') {
      return
    }
    const frame = window.requestAnimationFrame(() => {
      document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: 'smooth' })
    })
    return () => window.cancelAnimationFrame(frame)
  }, [route])

  const openCart = useCallback(() => {
    setIsWishlistOpen(false)
    setIsCheckoutOpen(false)
    setIsCartOpen(true)
  }, [])

  const openWishlist = useCallback(() => {
    setIsCartOpen(false)
    setIsCheckoutOpen(false)
    setIsWishlistOpen(true)
  }, [])

  const closeCart = useCallback(() => setIsCartOpen(false), [])
  const closeWishlist = useCallback(() => setIsWishlistOpen(false), [])

  const openCheckout = useCallback(() => {
    setIsCartOpen(false)
    setIsWishlistOpen(false)
    setIsCheckoutOpen(true)
  }, [])

  const closeCheckout = useCallback(() => setIsCheckoutOpen(false), [])

  const openQuickView = useCallback((productId) => {
    if (products.some((item) => item.id === productId)) {
      setIsCartOpen(false)
      setIsWishlistOpen(false)
      setQuickViewProductId(productId)
    }
  }, [products])

  const closeQuickView = useCallback(() => setQuickViewProductId(null), [])

  const handleAdminLogout = useCallback(() => {
    logout()
    setIsAdminAuthed(false)
  }, [])

  const handleAdminLoginSuccess = useCallback(() => {
    setAdminSessionKey((current) => current + 1)
    setIsAdminAuthed(true)
  }, [])

  const resetCatalogControls = useCallback(() => {
    setActiveFilter('all')
    setSearchQuery('')
    setActiveSort('featured')
  }, [])

  const quickViewProduct = quickViewProductId
    ? products.find((product) => product.id === quickViewProductId) || null
    : null

  const visibleProducts = useMemo(() => {
    const query = searchQuery.trim().toLowerCase()
    const filtered = products.filter((product) => {
      const base = translations.en.products[product.id] || {}
      const names = product.names && typeof product.names === 'object' ? product.names : {}
      const searchable = [
        product.id,
        base.name,
        base.category,
        product.categoryKey,
        names.en,
        names.ar,
        names.fr,
      ]
        .join(' ')
        .toLowerCase()
      const matchesCategory = activeFilter === 'all' || product.categoryKey === activeFilter
      const matchesSearch = !query || searchable.includes(query)
      return matchesCategory && matchesSearch
    })

    if (activeSort === 'price-asc') {
      return [...filtered].sort((a, b) => a.price - b.price)
    }

    if (activeSort === 'price-desc') {
      return [...filtered].sort((a, b) => b.price - a.price)
    }

    return filtered
  }, [products, activeFilter, searchQuery, activeSort])

  const isFiltered = activeFilter !== 'all' || searchQuery.trim() !== ''
  const countKey = visibleProducts.length === 0
    ? 'catalog.countZero'
    : (isFiltered
      ? 'catalog.countFiltered'
      : (visibleProducts.length === 1 ? 'catalog.countOne' : 'catalog.countAll'))
  const countVariables = isFiltered
    ? { visible: visibleProducts.length, total: products.length }
    : { count: visibleProducts.length }
  const countText = productsLoading && products.length === 0
    ? t('catalog.loading')
    : t(countKey, countVariables)
  const isInitialLoading = productsLoading && products.length === 0
  const isInitialError = !productsLoading && Boolean(productsError) && products.length === 0

  return (
    <>
      <Header
        onOpenCart={openCart}
        onOpenWishlist={openWishlist}
      />

      <main>
        {route.view === 'product' ? (
          <ProductDetailView productId={route.productId} />
        ) : null}

        {route.view === 'admin' ? (
          isAdminAuthed ? (
            <AdminView
              key={`admin-session-${adminSessionKey}`}
              onLogout={handleAdminLogout}
              onRelogin={handleAdminLogout}
            />
          ) : (
            <AdminLogin onSuccess={handleAdminLoginSuccess} />
          )
        ) : null}

        {route.view === 'catalog' && (
          <div>
            <Hero />

            <section className="section products-section" id="products">
              <div className="container">
                <div className="section-heading">
                  <div>
                    <p className="eyebrow">{t('catalog.eyebrow')}</p>
                    <h2>{t('catalog.title')}</h2>
                  </div>
                  <p className="section-note" id="productCount" aria-live="polite">
                    {countText}
                  </p>
                </div>
                <div className="catalog-controls">
                  <div
                    className="filter-bar"
                    role="group"
                    aria-label={t('catalog.filterAria')}
                  >
                    {CATEGORY_FILTERS.map((filter) => {
                      const isActive = activeFilter === filter.value
                      return (
                        <button
                          key={filter.value}
                          className={`filter-btn${isActive ? ' active' : ''}`}
                          type="button"
                          data-filter={filter.value}
                          aria-pressed={isActive}
                          onClick={() => setActiveFilter(filter.value)}
                        >
                          {t(filter.key)}
                        </button>
                      )
                    })}
                  </div>
                  <div className="catalog-tools">
                    <div className="search-field">
                      <label className="sr-only" htmlFor="searchInput">
                        {t('catalog.searchLabel')}
                      </label>
                      <svg
                        className="search-icon"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                        focusable="false"
                      >
                        <circle cx="11" cy="11" r="7"></circle>
                        <path d="M20 20l-3.5-3.5"></path>
                      </svg>
                      <input
                        className="search-input"
                        id="searchInput"
                        type="search"
                        placeholder={t('catalog.searchPlaceholder')}
                        autoComplete="off"
                        spellCheck="false"
                        aria-controls="productsGrid"
                        value={searchQuery}
                        onChange={(event) => setSearchQuery(event.target.value)}
                      />
                      <button
                        className="search-clear"
                        id="clearSearchBtn"
                        type="button"
                        aria-label={t('catalog.clearSearch')}
                        hidden={searchQuery.length === 0}
                        onClick={() => {
                          setSearchQuery('')
                          document.getElementById('searchInput')?.focus()
                        }}
                      >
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
                          <path d="M6 6l12 12"></path>
                          <path d="M18 6L6 18"></path>
                        </svg>
                      </button>
                    </div>
                    <div className="sort-field">
                      <label className="sr-only" htmlFor="sortSelect">
                        {t('catalog.sortLabel')}
                      </label>
                      <select
                        className="sort-select"
                        id="sortSelect"
                        aria-controls="productsGrid"
                        value={activeSort}
                        onChange={(event) => setActiveSort(event.target.value)}
                      >
                        {SORT_OPTIONS.map((option) => (
                          <option key={option.value} value={option.value}>
                            {t(option.key)}
                          </option>
                        ))}
                      </select>
                      <svg
                        className="sort-chevron"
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
                  </div>
                </div>
                <div
                  className="products-grid"
                  id="productsGrid"
                  aria-busy={productsLoading ? 'true' : 'false'}
                >
                  {isInitialLoading ? (
                    <div className="products-empty" role="status">
                      <span className="products-empty-icon" aria-hidden="true">
                        <svg
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.8"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          focusable="false"
                        >
                          <path d="M6 8h12l1 12H5L6 8Z"></path>
                          <path d="M9 8V6a3 3 0 0 1 6 0v2"></path>
                        </svg>
                      </span>
                      <h3>{t('catalog.loadingTitle')}</h3>
                      <p>{t('catalog.loadingText')}</p>
                    </div>
                  ) : isInitialError ? (
                    <div className="products-empty" role="alert">
                      <span className="products-empty-icon" aria-hidden="true">
                        <svg
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.8"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          focusable="false"
                        >
                          <circle cx="12" cy="12" r="9"></circle>
                          <path d="M12 7.5v5"></path>
                          <path d="M12 16.2h.01"></path>
                        </svg>
                      </span>
                      <h3>{t('catalog.errorTitle')}</h3>
                      <p>{t('catalog.errorText')}</p>
                      <button
                        className="btn btn-secondary"
                        type="button"
                        onClick={() => refreshProducts()}
                      >
                        {t('catalog.retry')}
                      </button>
                    </div>
                  ) : visibleProducts.length === 0 ? (
                    <div className="products-empty">
                      <span className="products-empty-icon" aria-hidden="true">
                        <svg
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.8"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          focusable="false"
                        >
                          <circle cx="11" cy="11" r="7"></circle>
                          <path d="M20 20l-3.5-3.5"></path>
                        </svg>
                      </span>
                      <h3>{t('catalog.emptyTitle')}</h3>
                      <p>{t('catalog.emptyText')}</p>
                      <button
                        className="btn btn-secondary"
                        type="button"
                        data-action="clear-filters"
                        onClick={resetCatalogControls}
                      >
                        {t('catalog.clearFilters')}
                      </button>
                    </div>
                  ) : (
                    visibleProducts.map((product) => (
                      <ProductCard
                        key={product.id}
                        product={product}
                        onQuickView={openQuickView}
                      />
                    ))
                  )}
                </div>
              </div>
            </section>
          </div>
        )}
      </main>

      <Footer />

      <CartDrawer isOpen={isCartOpen} onClose={closeCart} onCheckout={openCheckout} />
      <WishlistDrawer isOpen={isWishlistOpen} onClose={closeWishlist} />
      <QuickViewModal product={quickViewProduct} onClose={closeQuickView} />
      <CheckoutModal isOpen={isCheckoutOpen} onClose={closeCheckout} />
      <Toast />
    </>
  )
}

export default App
