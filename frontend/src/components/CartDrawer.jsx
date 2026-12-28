import { useEffect } from 'react'
import { useStore } from '../context/StoreContext.jsx'
import { showToast } from '../utils/toast.js'

function CartDrawer({ isOpen, onClose, onCheckout }) {
  const {
    cartItems,
    cartCount,
    cartSubtotal,
    changeQuantity,
    removeFromCart,
    clearCart,
    t,
    formatPrice,
    getProductText,
    getProductStock,
  } = useStore()

  useEffect(() => {
    document.body.classList.toggle('cart-open', Boolean(isOpen))
    return () => {
      document.body.classList.remove('cart-open')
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

  const itemLabel = t(cartCount === 1 ? 'cart.itemOne' : 'cart.itemMany')

  const handleBrowse = () => {
    onClose?.()
    document.getElementById('products')?.scrollIntoView?.({ behavior: 'smooth' })
  }

  const handleCheckout = () => {
    if (cartItems.length === 0) {
      showToast(t('checkout.emptyCartToast'), 'error')
      return
    }
    onCheckout?.()
  }

  return (
    <>
      <div
        className="cart-overlay"
        id="cartOverlay"
        aria-hidden={isOpen ? 'false' : 'true'}
        onClick={onClose}
      ></div>
      <aside
        className="cart-drawer"
        id="cartDrawer"
        role="dialog"
        aria-modal="true"
        aria-labelledby="cartTitle"
        aria-hidden={isOpen ? 'false' : 'true'}
      >
        <div className="cart-header">
          <div className="cart-heading">
            <h2 id="cartTitle">{t('cart.title')}</h2>
            <span className="cart-items-count" id="cartItemCount">{cartCount} {itemLabel}</span>
          </div>
          <button
            className="cart-close"
            id="closeCart"
            type="button"
            aria-label={t('cart.close')}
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
        <div className="cart-items" id="cartItems">
          {cartItems.length === 0 ? (
            <div className="cart-empty">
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
                  <path d="M6 8h12l1 12H5L6 8Z"></path>
                  <path d="M9 8V6a3 3 0 0 1 6 0v2"></path>
                </svg>
              </span>
              <h3>{t('cart.emptyTitle')}</h3>
              <p>{t('cart.emptyText')}</p>
              <button
                className="btn btn-secondary"
                type="button"
                data-action="browse"
                onClick={handleBrowse}
              >
                {t('cart.browse')}
              </button>
            </div>
          ) : (
            <ul className="cart-list">
              {cartItems.map(({ id, product, quantity }) => {
                const text = getProductText(product)
                const maxQuantity = Math.min(99, getProductStock(product))
                const lineTotal = formatPrice(product.price * quantity)
                return (
                  <li className="cart-item" data-id={id} key={id}>
                    <img
                      className="cart-thumb"
                      src={product.image}
                      alt={text.name}
                      width="72"
                      height="72"
                    />
                    <div className="cart-item-body">
                      <div className="cart-item-top">
                        <div>
                          <h3 className="cart-item-title">{text.name}</h3>
                          <p className="cart-item-price">{formatPrice(product.price)}</p>
                        </div>
                        <button
                          className="cart-remove"
                          type="button"
                          data-action="remove"
                          data-id={id}
                          aria-label={t('cart.removeAria', { name: text.name })}
                          onClick={() => removeFromCart(id)}
                        >
                          {t('cart.remove')}
                        </button>
                      </div>
                      <div className="cart-item-bottom">
                        <div
                          className="qty-control"
                          role="group"
                          aria-label={t('cart.quantityGroup', { name: text.name })}
                        >
                          <button
                            className="qty-btn"
                            type="button"
                            data-action="decrement"
                            data-id={id}
                            aria-label={t('cart.decreaseAria', { name: text.name })}
                            disabled={quantity <= 1}
                            onClick={() => changeQuantity(id, -1)}
                          >
                            -
                          </button>
                          <span className="qty-value" aria-live="polite">{quantity}</span>
                          <button
                            className="qty-btn"
                            type="button"
                            data-action="increment"
                            data-id={id}
                            aria-label={t('cart.increaseAria', { name: text.name })}
                            disabled={quantity >= maxQuantity}
                            onClick={() => changeQuantity(id, 1)}
                          >
                            +
                          </button>
                        </div>
                        <span className="cart-line-total">{lineTotal}</span>
                      </div>
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </div>
        <div className="cart-footer">
          <div className="promo-block">
            <div className="promo-form">
              <label className="sr-only" htmlFor="promoInput">{t('cart.promoLabel')}</label>
              <input
                className="promo-input"
                id="promoInput"
                type="text"
                placeholder={t('cart.promoPlaceholder')}
                autoComplete="off"
                spellCheck="false"
              />
              <button className="promo-apply" id="applyPromoBtn" type="button">
                {t('cart.apply')}
              </button>
            </div>
            <p className="promo-status" id="promoStatus" role="status" aria-live="polite"></p>
            <div className="cart-totals">
              <div className="cart-subtotal-row">
                <span>{t('cart.subtotal')}</span>
                <span id="cartSubtotal">{formatPrice(cartSubtotal)}</span>
              </div>
              <div className="cart-discount-row" id="discountRow" hidden>
                <span id="discountLabel">{t('cart.discountLabel', { code: 'SAVE10' })}</span>
                <span id="cartDiscount">-{formatPrice(0)}</span>
              </div>
              <div className="cart-total-row">
                <span>{t('cart.total')}</span>
                <span id="cartTotal">{formatPrice(cartSubtotal)}</span>
              </div>
            </div>
          </div>
          <p className="cart-note">{t('cart.note')}</p>
          <button
            className="btn btn-primary"
            id="checkoutBtn"
            type="button"
            onClick={handleCheckout}
          >
            {t('cart.checkout')}
          </button>
          <button
            className="btn btn-secondary"
            id="clearCartBtn"
            type="button"
            disabled={cartItems.length === 0}
            onClick={() => clearCart()}
          >
            {t('cart.clear')}
          </button>
        </div>
      </aside>
    </>
  )
}

export default CartDrawer
