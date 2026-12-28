import { useEffect } from 'react'
import { useStore } from '../context/StoreContext.jsx'

const HEART_PATH = 'M12 20.3l-1.1-1C6.2 15.2 3.5 12.7 3.5 9.6A4.6 4.6 0 0 1 12 6.9a4.6 4.6 0 0 1 8.5 2.7c0 3.1-2.7 5.6-7.4 9.7l-1.1 1Z'

function WishlistDrawer({ isOpen, onClose }) {
  const {
    wishlistItems,
    wishlistCount,
    toggleWishlist,
    addToCart,
    clearWishlist,
    t,
    formatPrice,
    getProductText,
    getStockState,
  } = useStore()

  useEffect(() => {
    document.body.classList.toggle('wishlist-open', Boolean(isOpen))
    return () => {
      document.body.classList.remove('wishlist-open')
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

  const itemLabel = t(wishlistCount === 1 ? 'wishlist.itemOne' : 'wishlist.itemMany')

  const handleBrowse = () => {
    onClose?.()
    document.getElementById('products')?.scrollIntoView?.({ behavior: 'smooth' })
  }

  return (
    <>
      <div
        className="cart-overlay"
        id="wishlistOverlay"
        aria-hidden={isOpen ? 'false' : 'true'}
        onClick={onClose}
      ></div>
      <aside
        className="cart-drawer wishlist-drawer"
        id="wishlistDrawer"
        role="dialog"
        aria-modal="true"
        aria-labelledby="wishlistTitle"
        aria-hidden={isOpen ? 'false' : 'true'}
      >
        <div className="cart-header">
          <div className="cart-heading">
            <h2 id="wishlistTitle">{t('wishlist.title')}</h2>
            <span className="cart-items-count" id="wishlistItemCount">
              {wishlistCount} {itemLabel}
            </span>
          </div>
          <button
            className="cart-close"
            id="closeWishlist"
            type="button"
            aria-label={t('wishlist.close')}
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
        </div>
        <div className="cart-items" id="wishlistItems">
          {wishlistItems.length === 0 ? (
            <div className="cart-empty wishlist-empty">
              <span className="cart-empty-icon" aria-hidden="true">
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  focusable="false"
                >
                  <path d={HEART_PATH}></path>
                </svg>
              </span>
              <h3>{t('wishlist.emptyTitle')}</h3>
              <p>{t('wishlist.emptyText')}</p>
              <button
                className="btn btn-secondary"
                type="button"
                data-action="browse-wishlist"
                onClick={handleBrowse}
              >
                {t('wishlist.browse')}
              </button>
            </div>
          ) : (
            <ul className="wishlist-list">
              {wishlistItems.map((product) => {
                const text = getProductText(product)
                const stockState = getStockState(product)
                const isOutOfStock = stockState.stock <= 0
                const addLabel = t(
                  isOutOfStock ? 'catalog.outOfStockAria' : 'wishlist.addToCartAria',
                  { name: text.name },
                )
                const addText = isOutOfStock
                  ? t('catalog.outOfStock')
                  : t('wishlist.addToCart')
                return (
                  <li className="wishlist-item" data-id={product.id} key={product.id}>
                    <img
                      className="wishlist-thumb"
                      src={product.image}
                      alt={text.name}
                      width="72"
                      height="72"
                    />
                    <div className="wishlist-item-body">
                      <div className="wishlist-item-top">
                        <div>
                          <p className="wishlist-item-category">{text.category}</p>
                          <h3 className="wishlist-item-title">{text.name}</h3>
                          <p className="wishlist-item-price">{formatPrice(product.price)}</p>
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
                        </div>
                        <button
                          className="wishlist-remove"
                          type="button"
                          data-action="wishlist-remove"
                          data-id={product.id}
                          aria-label={t('wishlist.removeAria', { name: text.name })}
                          onClick={() => toggleWishlist(product.id)}
                        >
                          <svg
                            viewBox="0 0 24 24"
                            fill="currentColor"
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
                      <button
                        className="btn-add wishlist-add-btn"
                        type="button"
                        data-action="wishlist-add"
                        data-id={product.id}
                        aria-label={addLabel}
                        disabled={isOutOfStock}
                        aria-disabled={isOutOfStock ? 'true' : undefined}
                        onClick={() => addToCart(product.id)}
                      >
                        {addText}
                      </button>
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </div>
        <div className="cart-footer">
          <p className="cart-note">{t('wishlist.note')}</p>
          <button
            className="btn btn-secondary"
            id="clearWishlistBtn"
            type="button"
            disabled={wishlistItems.length === 0}
            onClick={() => clearWishlist()}
          >
            {t('wishlist.clear')}
          </button>
        </div>
      </aside>
    </>
  )
}

export default WishlistDrawer
