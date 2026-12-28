import { useEffect, useState } from 'react'
import { useStore } from '../context/StoreContext.jsx'
import { showToast } from '../utils/toast.js'

const HEART_PATH = 'M12 20.3l-1.1-1C6.2 15.2 3.5 12.7 3.5 9.6A4.6 4.6 0 0 1 12 6.9a4.6 4.6 0 0 1 8.5 2.7c0 3.1-2.7 5.6-7.4 9.7l-1.1 1Z'

function QuickViewModal({ product, onClose }) {
  const {
    t,
    formatPrice,
    getProductText,
    getProductSpecs,
    getProductSizes,
    getStockState,
    isWishlisted,
    toggleWishlist,
    addToCart,
  } = useStore()
  const [sizeSelection, setSizeSelection] = useState({ productId: null, size: '' })
  const isOpen = Boolean(product)

  useEffect(() => {
    document.body.classList.toggle('quick-view-open', isOpen)
    return () => {
      document.body.classList.remove('quick-view-open')
    }
  }, [isOpen])

  useEffect(() => {
    if (!isOpen) {
      return undefined
    }
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        onClose?.()
      }
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [isOpen, onClose])

  const text = getProductText(product)
  const stockState = getStockState(product)
  const isOutOfStock = !product || stockState.stock <= 0
  const saved = product ? isWishlisted(product.id) : false
  const sizes = getProductSizes(product)
  const specs = getProductSpecs(product)
  const defaultSize = sizes.length > 0 ? (sizes.includes('M') ? 'M' : sizes[0]) : ''
  const selectedSize = product
    && sizeSelection.productId === product.id
    && sizes.includes(sizeSelection.size)
    ? sizeSelection.size
    : defaultSize
  const detailsHref = product
    ? `#product/${encodeURIComponent(product.id)}`
    : '#catalog'
  const addLabel = t(isOutOfStock ? 'catalog.outOfStockAria' : 'catalog.addToCartAria', {
    name: text.name,
  })
  const addText = isOutOfStock ? t('catalog.outOfStock') : t('catalog.addToCart')
  const wishlistLabel = t(saved ? 'wishlist.heartRemoveAria' : 'wishlist.heartAddAria', {
    name: text.name,
  })

  const handleAddToCart = () => {
    if (!product || isOutOfStock) {
      return
    }
    if (addToCart(product.id)) {
      showToast(t('toast.cartAdded', { name: text.name }))
      onClose?.()
    } else {
      showToast(t('toast.stockLimit', { count: stockState.stock, name: text.name }), 'error')
    }
  }

  const handleToggleWishlist = () => {
    if (product) {
      toggleWishlist(product.id)
    }
  }

  return (
    <>
      <div
        className="modal-overlay"
        id="quickViewOverlay"
        aria-hidden={isOpen ? 'false' : 'true'}
        onClick={onClose}
      ></div>
      <div
        className="quick-view-modal"
        id="quickViewModal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="quickViewTitle"
        aria-hidden={isOpen ? 'false' : 'true'}
      >
        <button
          className="modal-close quick-view-close"
          id="closeQuickView"
          type="button"
          aria-label={t('quickview.close')}
          onClick={onClose}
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
        <div className="quick-view-media">
          <img
            id="quickViewImage"
            src={product ? product.image : undefined}
            alt={text.alt}
            width="800"
            height="800"
          />
          <span className="quick-view-tag" id="quickViewCategory">{text.category}</span>
        </div>
        <div className="quick-view-body">
          <p className="eyebrow">{t('quickview.eyebrow')}</p>
          <h2 id="quickViewTitle">{text.name}</h2>
          <div className="quick-view-price-row">
            <p className="quick-view-price" id="quickViewPrice">
              {product ? formatPrice(product.price) : ''}
            </p>
            <button
              className={`wishlist-toggle quick-view-wishlist${saved ? ' is-active' : ''}`}
              id="quickViewWishlistBtn"
              type="button"
              aria-pressed={saved}
              aria-label={wishlistLabel}
              data-wishlist={product ? product.id : undefined}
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
                <path d={HEART_PATH}></path>
              </svg>
            </button>
          </div>
          <div className="quick-view-stock" id="quickViewStock">
            {product ? (
              <div className="product-stock">
                <span
                  className={`stock-badge is-${stockState.key}`}
                  data-stock-state={stockState.key}
                >
                  {stockState.label}
                </span>
                {stockState.stock > 0 ? (
                  <span className="stock-remaining">
                    {t('catalog.stockRemaining', { count: stockState.stock })}
                  </span>
                ) : null}
              </div>
            ) : null}
          </div>
          <p className="quick-view-description" id="quickViewDescription">{text.description}</p>
          {sizes.length > 0 ? (
            <div className="product-size-block">
              <div className="product-size-head">
                <p className="product-size-label">{t('productPage.sizeLabel')}</p>
              </div>
              <div
                className="size-options"
                role="group"
                aria-label={t('productPage.sizeLabel')}
              >
                {sizes.map((size) => {
                  const isSelected = size === selectedSize
                  return (
                    <button
                      key={size}
                      className={`size-pill${isSelected ? ' is-selected' : ''}`}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => setSizeSelection({ productId: product.id, size })}
                    >
                      {size}
                    </button>
                  )
                })}
              </div>
            </div>
          ) : null}
          {specs.length > 0 ? (
            <div className="product-specs">
              <h3 className="product-specs-heading">{t('productPage.specsHeading')}</h3>
              <dl className="specs-list">
                {specs.map((spec) => (
                  <div className="spec-row" key={`${spec.label}-${spec.value}`}>
                    <dt>{spec.label}</dt>
                    <dd>{spec.value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          ) : null}
          <a
            className="product-details-link quick-view-details"
            id="quickViewDetailsLink"
            href={detailsHref}
          >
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
          <button
            className={`btn btn-primary quick-view-add${isOutOfStock ? ' is-out-of-stock' : ''}`}
            id="quickViewAddBtn"
            type="button"
            disabled={isOutOfStock}
            aria-label={addLabel}
            onClick={handleAddToCart}
          >
            {addText}
          </button>
        </div>
      </div>
    </>
  )
}

export default QuickViewModal
