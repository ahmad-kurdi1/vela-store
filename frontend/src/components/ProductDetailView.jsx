import { useStore } from '../context/StoreContext.jsx'
import { showToast } from '../utils/toast.js'
import { optimizeCloudinaryUrl } from '../utils/cloudinary.js'

function ProductDetailView({ productId }) {
  const {
    products,
    productsLoading,
    productsError,
    refreshProducts,
    t,
    toggleWishlist,
    addToCart,
    formatPrice,
    getProductText,
    getProductSpecs,
    getProductSizes,
    getStockState,
    isWishlisted,
  } = useStore()

  const product = products.find((item) => item.id === productId) || null

  if (!product) {
    const isLoading = productsLoading && products.length === 0
    return (
      <section className="section product-detail-section">
        <div className="container">
          <div className="product-not-found" id="productNotFound">
            <h1>{isLoading ? t('catalog.loadingTitle') : t('productPage.notFoundTitle')}</h1>
            <p>{isLoading ? t('catalog.loadingText') : t('productPage.notFoundText')}</p>
            {!isLoading && productsError ? (
              <button
                className="btn btn-secondary"
                type="button"
                onClick={() => refreshProducts()}
              >
                {t('catalog.retry')}
              </button>
            ) : null}
            {!isLoading ? (
              <a className="btn btn-primary" href="#products">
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
                  <path d="M19 12H5"></path>
                  <path d="M11 18l-6-6 6-6"></path>
                </svg>
                <span>{t('productPage.backToStore')}</span>
              </a>
            ) : null}
          </div>
        </div>
      </section>
    )
  }

  const text = getProductText(product)
  const specs = getProductSpecs(product)
  const sizes = getProductSizes(product)
  const stockState = getStockState(product)
  const isOutOfStock = stockState.stock <= 0
  const wishlisted = isWishlisted(product.id)
  const addLabel = t(isOutOfStock ? 'catalog.outOfStockAria' : 'catalog.addToCartAria', {
    name: text.name,
  })

  const handleAddToCart = () => {
    if (isOutOfStock) {
      showToast(t('toast.outOfStock', { name: text.name }), 'error')
      return
    }
    if (addToCart(product.id)) {
      showToast(t('toast.cartAdded', { name: text.name }))
    } else {
      showToast(t('toast.stockLimit', { count: stockState.stock, name: text.name }), 'error')
    }
  }

  const handleToggleWishlist = () => {
    const added = toggleWishlist(product.id)
    if (added === true) {
      showToast(t('wishlist.addedToast', { name: text.name }))
    } else if (added === false) {
      showToast(t('wishlist.removedToast', { name: text.name }))
    }
  }

  return (
    <section className="section product-detail-section">
      <div className="container">
        <nav className="breadcrumbs" aria-label="Breadcrumb">
          <a href="#home">{t('productPage.breadcrumbHome')}</a>
          <span className="breadcrumb-sep" aria-hidden="true">/</span>
          <a href="#products">{t('productPage.breadcrumbProducts')}</a>
          <span className="breadcrumb-sep" aria-hidden="true">/</span>
          <span className="breadcrumb-current" aria-current="page">
            {text.name}
          </span>
        </nav>

        <div className="product-detail" id="productDetail">
          <div className="product-gallery">
            <div className="product-gallery-panel">
              <img
                src={optimizeCloudinaryUrl(product.image, { width: 1000 })}
                alt={text.alt || text.name}
                width={1000}
                height={1000}
              />
              {product.badge ? (
                <span className="product-badge">{product.badge}</span>
              ) : null}
            </div>
          </div>
          <div className="product-summary">
            <p className="eyebrow" id="productCategory">
              {text.category}
            </p>
            <h1 id="productTitle">{text.name}</h1>
            {product.rating !== undefined ? (
              <div className="product-meta-row">
                <div className="product-rating" id="productRating">
                  <svg
                    viewBox="0 0 24 24"
                    fill="currentColor"
                    stroke="currentColor"
                    strokeWidth="1.2"
                    strokeLinejoin="round"
                    aria-hidden="true"
                    focusable="false"
                  >
                    <path d="M12 3.6l2.6 5.3 5.8.8-4.2 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.2-4.1 5.8-.8L12 3.6Z"></path>
                  </svg>
                  <strong id="productRatingValue">
                    {product.rating.toString(10)}
                  </strong>
                  <span>{t('productPage.ratingOutOf')}</span>
                </div>
              </div>
            ) : null}
            <p className="product-detail-price" id="productPrice">
              {formatPrice(product.price)}
            </p>
            <div className="product-stock product-detail-stock" id="productStock">
              <span className={`stock-badge is-${stockState.key}`}>
                {stockState.label}
              </span>
              {stockState.stock > 0 ? (
                <span className="stock-remaining">
                  {t('catalog.stockRemaining', { count: stockState.stock })}
                </span>
              ) : null}
            </div>
            <p className="product-detail-description" id="productDescription">
              {text.description}
            </p>

            {sizes.length > 0 ? (
              <div className="product-size-block" id="productSizeBlock">
                <div className="product-size-head">
                  <p className="product-size-label">
                    <span>{t('productPage.sizeLabel')}</span>:
                    <strong id="selectedSizeLabel">
                      {sizes.join(', ')}
                    </strong>
                  </p>
                </div>
                <div
                  className="size-options"
                  id="sizeOptions"
                  role="group"
                  aria-label={t('productPage.sizeLabel')}
                >
                  {sizes.map((size) => (
                    <span key={size} className="size-option">
                      {size}
                    </span>
                  ))}
                </div>
              </div>
            ) : null}

            <div className="product-actions">
              <button
                className={`btn btn-primary product-add-btn${isOutOfStock ? ' is-out-of-stock' : ''}`}
                id="productAddBtn"
                type="button"
                disabled={isOutOfStock}
                aria-label={addLabel}
                onClick={handleAddToCart}
              >
                {isOutOfStock ? t('catalog.outOfStock') : t('catalog.addToCart')}
              </button>
              <button
                className={`wishlist-toggle product-wishlist-btn${wishlisted ? ' is-active' : ''}`}
                type="button"
                aria-pressed={wishlisted}
                aria-label={
                  wishlisted
                    ? t('wishlist.heartRemoveAria', { name: text.name })
                    : t('wishlist.heartAddAria', { name: text.name })
                }
                onClick={handleToggleWishlist}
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
              </button>
            </div>

            {specs.length > 0 ? (
              <div className="product-specs" id="productSpecsBlock">
                <h2 className="product-specs-heading">
                  {t('productPage.specsHeading')}
                </h2>
                <dl className="specs-list" id="productSpecs">
                  {specs.slice(0, 4).map((spec) => (
                    <div key={`${spec.label}-${spec.value}`} className="spec-item">
                      <dt>{spec.label}</dt>
                      <dd>{spec.value}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </section>
  )
}

export default ProductDetailView
