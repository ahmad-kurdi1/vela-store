import { useStore } from '../context/StoreContext.jsx'
import { showToast } from '../utils/toast.js'
import { optimizeCloudinaryUrl } from '../utils/cloudinary.js'

function ProductCard({ product, onQuickView }) {
  const {
    t,
    formatPrice,
    getProductText,
    getProductSizes,
    getStockState,
    isWishlisted,
    toggleWishlist,
    addToCart,
  } = useStore()

  if (!product) {
    return null
  }

  const text = getProductText(product)
  const stockState = getStockState(product)
  const saved = isWishlisted(product.id)
  const isOutOfStock = stockState.stock <= 0
  const wishlistLabel = t(saved ? 'wishlist.heartRemoveAria' : 'wishlist.heartAddAria', {
    name: text.name,
  })
  const quickViewLabel = t('catalog.quickViewAria', { name: text.name })
  const addLabel = t(isOutOfStock ? 'catalog.outOfStockAria' : 'catalog.addToCartAria', {
    name: text.name,
  })
  const addText = isOutOfStock ? t('catalog.outOfStock') : t('catalog.addToCart')
  const sizes = getProductSizes(product)
  const detailsHref = `#product/${encodeURIComponent(product.id)}`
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
  const stockBadge = (
    <span className={`stock-badge is-${stockState.key}`} data-stock-state={stockState.key}>
      {stockState.label}
    </span>
  )
  const remaining = stockState.stock > 0 ? (
    <span className="stock-remaining">
      {t('catalog.stockRemaining', { count: stockState.stock })}
    </span>
  ) : null

  return (
    <article className="product-card">
      <div className="product-media">
        <button
          className="product-media-btn"
          type="button"
          data-quick-view={product.id}
          aria-label={quickViewLabel}
          onClick={() => onQuickView?.(product.id)}
        >
          <img
            src={optimizeCloudinaryUrl(product.image, { width: 500 })}
            alt={text.alt}
            width="500"
            height="500"
          />
          <span className="product-media-hint">{t('catalog.quickView')}</span>
        </button>
        <span className="product-tag">{text.category}</span>
        <button
          className={`wishlist-toggle${saved ? ' is-active' : ''}`}
          type="button"
          data-wishlist={product.id}
          aria-pressed={saved}
          aria-label={wishlistLabel}
          onClick={() => toggleWishlist(product.id)}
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
      <div className="product-info">
        <div className="product-stock">
          {stockBadge}
          {remaining}
        </div>
        {sizes.length > 0 ? (
          <p className="product-sizes">
            <span>{t('productPage.sizeLabel')}:</span>{' '}
            <strong>{sizes.join(', ')}</strong>
          </p>
        ) : null}
        <h3 className="product-title">
          <button
            className="product-title-btn"
            type="button"
            data-quick-view={product.id}
            onClick={() => onQuickView?.(product.id)}
          >
            {text.name}
          </button>
        </h3>
        <a className="product-details-link" href={detailsHref}>
          <span>{t('productPage.viewDetails')}</span>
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
        <div className="product-bottom">
          <span className="product-price">{formatPrice(product.price)}</span>
          <button
            className="btn-add"
            type="button"
            data-add={product.id}
            aria-label={addLabel}
            disabled={isOutOfStock}
            aria-disabled={isOutOfStock ? 'true' : undefined}
            onClick={handleAddToCart}
          >
            {addText}
          </button>
        </div>
      </div>
    </article>
  )
}

export default ProductCard
