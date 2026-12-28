import { useCallback, useEffect, useState } from 'react'
import {
  ApiError,
  createProduct,
  deleteProduct,
  fetchOrders,
  updateOrderStatus,
  updateProduct,
} from '../api/client.js'
import { useStore } from '../context/StoreContext.jsx'
import { PRODUCT_CATEGORIES, PRODUCT_LANGUAGES } from '../data/products.js'
import { showToast } from '../utils/toast.js'

const EMPTY_NEW_PRODUCT = {
  id: '',
  title: '',
  description: '',
  category: 'electronics',
  price: '',
  stock: '10',
  image: '',
  sizes: '',
  specs: '',
}

const CATEGORY_LABEL_KEYS = {
  electronics: 'admin.categoryElectronics',
  apparel: 'admin.categoryApparel',
  accessories: 'admin.categoryAccessories',
}

const ORDER_STATUSES = ['pending', 'confirmed', 'cancelled']

const ORDER_FILTER_STATUSES = ['pending', 'confirmed', 'shipped', 'delivered', 'cancelled']

const ORDER_STATUS_KEYS = {
  pending: 'admin.statusPending',
  confirmed: 'admin.statusConfirmed',
  shipped: 'admin.statusShipped',
  delivered: 'admin.statusDelivered',
  cancelled: 'admin.statusCancelled',
  new: 'admin.statusNew',
  processing: 'admin.statusProcessing',
}

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
const SAFE_HTTP_IMAGE = /^https?:\/\/[^\s"'<>`]+$/i
const SAFE_LOCAL_IMAGE = /^(?:\.\.?\/|\/)?[A-Za-z0-9_\-./]+\.(?:png|jpe?g|webp|gif|svg)$/i

function localizedValue(map, language) {
  if (!map || typeof map !== 'object') {
    return ''
  }
  return map[language] || map.en || map.ar || map.fr || ''
}

function formatSpecs(specs) {
  if (Array.isArray(specs)) {
    return specs.join(', ')
  }
  if (specs && typeof specs === 'object') {
    return Object.keys(specs).join(', ')
  }
  return ''
}

function productToDraft(product, language) {
  return {
    title: localizedValue(product.names, language),
    description: localizedValue(product.descriptions, language),
    category: product.categoryKey,
    price: String(product.price),
    stock: String(product.stock),
    image: product.image,
    sizes: Array.isArray(product.sizes) ? product.sizes.join(', ') : '',
    specs: formatSpecs(product.specs),
  }
}

function slugify(value) {
  return String(value)
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64)
}

function parseList(value) {
  const result = []
  String(value)
    .split(',')
    .map((entry) => entry.trim())
    .filter(Boolean)
    .forEach((entry) => {
      if (!result.includes(entry)) {
        result.push(entry)
      }
    })
  return result
}

function isValidImage(value) {
  return SAFE_HTTP_IMAGE.test(value) || SAFE_LOCAL_IMAGE.test(value)
}

function buildProductPayload(draft, existingProduct, language) {
  const title = draft.title.trim()
  if (!title) {
    return { error: 'title' }
  }
  const descriptionText = draft.description.trim() || title
  const price = Number(draft.price)
  if (draft.price === '' || !Number.isFinite(price) || price < 0 || price > 1000000) {
    return { error: 'price' }
  }
  const stock = Number(draft.stock)
  if (draft.stock === '' || !Number.isInteger(stock) || stock < 0 || stock > 1000000) {
    return { error: 'stock' }
  }
  const image = draft.image.trim()
  if (!image || image.length > 500 || !isValidImage(image)) {
    return { error: 'image' }
  }
  if (!draft.category) {
    return { error: 'category' }
  }
  const existingNames = existingProduct && existingProduct.names ? existingProduct.names : {}
  const existingDescriptions = existingProduct && existingProduct.descriptions
    ? existingProduct.descriptions
    : {}
  const names = {}
  const descriptions = {}
  PRODUCT_LANGUAGES.forEach((code) => {
    names[code] = code === language
      ? title
      : (existingNames[code] || existingNames.en || title)
    descriptions[code] = code === language
      ? descriptionText
      : (existingDescriptions[code] || existingDescriptions.en || descriptionText)
  })
  return {
    payload: {
      category: draft.category,
      price: Math.round(price * 100) / 100,
      stock,
      image,
      sizes: parseList(draft.sizes),
      specs: parseList(draft.specs),
      name: names,
      description: descriptions,
    },
  }
}

function describeFieldError(key, t) {
  switch (key) {
    case 'title':
      return t('admin.titleInvalid')
    case 'price':
      return t('admin.priceInvalid')
    case 'stock':
      return t('admin.stockInvalid')
    case 'image':
      return t('admin.imageInvalid')
    case 'category':
      return t('admin.categoryInvalid')
    case 'id':
      return t('admin.productIdInvalid')
    default:
      return t('admin.productInvalid')
  }
}

function isAuthStatusError(error) {
  return error instanceof ApiError && (error.status === 401 || error.status === 403)
}

function describeApiError(error, t, fallbackKey) {
  if (error instanceof ApiError) {
    if (error.code === 'PRODUCT_EXISTS' || error.code === 'DUPLICATE_KEY') {
      return t('admin.productDuplicate')
    }
    if (error.code === 'LAST_PRODUCT') {
      return t('admin.deleteLastBlocked')
    }
    if (error.code === 'PRODUCT_IN_USE') {
      return t('admin.productInUse')
    }
    if (error.code === 'NETWORK_ERROR') {
      return t('admin.networkError')
    }
    if (error.status === 401 || error.status === 403) {
      return t('admin.reloginRequired')
    }
    if (error.status === 429) {
      return t('api.rateLimit')
    }
    if (error.status === 400) {
      return t('api.invalidRequest')
    }
    if (error.status === 409) {
      return t('api.conflict')
    }
    if (typeof error.message === 'string' && error.message) {
      return error.message
    }
  }
  return t(fallbackKey)
}

function formatPaymentMethod(value, t) {
  if (typeof value !== 'string') {
    return ''
  }
  const trimmed = value.trim()
  if (!trimmed) {
    return ''
  }
  const normalized = trimmed.toLowerCase()
  if (normalized === 'cod' || normalized === 'cash on delivery') {
    return t('admin.paymentCod')
  }
  if (normalized === 'card') {
    return t('admin.paymentCard')
  }
  return trimmed
}

function AdminView({ onLogout, onRelogin }) {
  const {
    products,
    productsLoading,
    productsError,
    refreshProducts,
    t,
    formatPrice,
    getProductStock,
    language,
  } = useStore()

  const [activeTab, setActiveTab] = useState('products')
  const [stockFilter, setStockFilter] = useState('all')
  const [showAddForm, setShowAddForm] = useState(false)
  const [newProduct, setNewProduct] = useState(EMPTY_NEW_PRODUCT)
  const [newProductError, setNewProductError] = useState('')
  const [isCreating, setIsCreating] = useState(false)
  const [drafts, setDrafts] = useState({})
  const [cardErrors, setCardErrors] = useState({})
  const [savingId, setSavingId] = useState('')
  const [deletingId, setDeletingId] = useState('')
  const [orders, setOrders] = useState([])
  const [ordersLoading, setOrdersLoading] = useState(false)
  const [ordersError, setOrdersError] = useState('')
  const [ordersNeedsRelogin, setOrdersNeedsRelogin] = useState(false)
  const [orderStatusFilter, setOrderStatusFilter] = useState('all')
  const [updatingOrderId, setUpdatingOrderId] = useState('')

  useEffect(() => {
    const nextDrafts = {}
    products.forEach((product) => {
      nextDrafts[product.id] = productToDraft(product, language)
    })
    setDrafts(nextDrafts)
  }, [products, language])

  const loadOrders = useCallback(async () => {
    setOrdersLoading(true)
    setOrdersError('')
    setOrdersNeedsRelogin(false)
    try {
      const list = await fetchOrders()
      setOrders(list)
    } catch (error) {
      if (isAuthStatusError(error)) {
        setOrders([])
        setOrdersNeedsRelogin(true)
        return
      }
      setOrdersError(describeApiError(error, t, 'admin.ordersError'))
    } finally {
      setOrdersLoading(false)
    }
  }, [t])

  useEffect(() => {
    loadOrders()
  }, [activeTab, loadOrders])

  const updateDraft = (productId, field, value) => {
    setDrafts((current) => ({
      ...current,
      [productId]: {
        ...(current[productId] || {}),
        [field]: value,
      },
    }))
    setCardErrors((current) => (
      current[productId] ? { ...current, [productId]: '' } : current
    ))
  }

  const resetDraft = (product) => {
    setDrafts((current) => ({
      ...current,
      [product.id]: productToDraft(product, language),
    }))
    setCardErrors((current) => (
      current[product.id] ? { ...current, [product.id]: '' } : current
    ))
  }

  const handleSaveProduct = async (event, product) => {
    event.preventDefault()
    if (savingId || deletingId) {
      return
    }
    const draft = drafts[product.id] || productToDraft(product, language)
    const result = buildProductPayload(draft, product, language)
    if (result.error) {
      setCardErrors((current) => ({
        ...current,
        [product.id]: describeFieldError(result.error, t),
      }))
      return
    }
    setSavingId(product.id)
    setCardErrors((current) => ({ ...current, [product.id]: '' }))
    try {
      await updateProduct(product.id, result.payload)
      await refreshProducts({ silent: true })
      showToast(t('admin.productSavedToast'))
    } catch (error) {
      const message = describeApiError(error, t, 'admin.productInvalid')
      setCardErrors((current) => ({ ...current, [product.id]: message }))
      showToast(message, 'error')
    } finally {
      setSavingId('')
    }
  }

  const handleDeleteProduct = async (product) => {
    if (savingId || deletingId) {
      return
    }
    const name = localizedValue(product.names, language) || product.id
    if (!window.confirm(t('admin.confirmDelete', { name }))) {
      return
    }
    setDeletingId(product.id)
    setCardErrors((current) => ({ ...current, [product.id]: '' }))
    try {
      await deleteProduct(product.id)
      await refreshProducts({ silent: true })
      showToast(t('admin.productDeletedToast'))
    } catch (error) {
      const message = describeApiError(error, t, 'admin.productInvalid')
      setCardErrors((current) => ({ ...current, [product.id]: message }))
      showToast(message, 'error')
    } finally {
      setDeletingId('')
    }
  }

  const handleCreateProduct = async (event) => {
    event.preventDefault()
    if (isCreating) {
      return
    }
    const id = slugify(newProduct.id || newProduct.title)
    if (!id || !SLUG_PATTERN.test(id)) {
      setNewProductError(describeFieldError('id', t))
      return
    }
    const result = buildProductPayload(newProduct, null, language)
    if (result.error) {
      setNewProductError(describeFieldError(result.error, t))
      return
    }
    setIsCreating(true)
    setNewProductError('')
    try {
      await createProduct({ ...result.payload, slug: id })
      await refreshProducts({ silent: true })
      setNewProduct(EMPTY_NEW_PRODUCT)
      setShowAddForm(false)
      showToast(t('admin.productAddedToast'))
    } catch (error) {
      const message = describeApiError(error, t, 'admin.productInvalid')
      setNewProductError(message)
      showToast(message, 'error')
    } finally {
      setIsCreating(false)
    }
  }

  const handleOrderStatusChange = async (order, status) => {
    if (updatingOrderId) {
      return
    }
    setUpdatingOrderId(order.id)
    try {
      const updated = await updateOrderStatus(order.id, status)
      setOrders((current) => current.map((entry) => (
        entry.id === order.id ? updated : entry
      )))
      showToast(t('admin.orderStatusUpdatedToast'))
      if (status === 'cancelled') {
        await refreshProducts({ silent: true })
      }
    } catch (error) {
      if (isAuthStatusError(error)) {
        setOrdersNeedsRelogin(true)
      }
      const message = describeApiError(error, t, 'admin.ordersError')
      showToast(message, 'error')
    } finally {
      setUpdatingOrderId('')
    }
  }

  const formatOrderDate = (value) => {
    if (!value) {
      return ''
    }
    const date = new Date(value)
    if (Number.isNaN(date.getTime())) {
      return ''
    }
    try {
      return new Intl.DateTimeFormat(language, {
        dateStyle: 'medium',
        timeStyle: 'short',
      }).format(date)
    } catch {
      return date.toLocaleString()
    }
  }

  const getCategoryOptions = (product) => {
    const options = [...PRODUCT_CATEGORIES]
    if (product && product.categoryKey && !options.includes(product.categoryKey)) {
      options.push(product.categoryKey)
    }
    return options
  }

  const getCategoryLabel = (categoryKey) => {
    const key = CATEGORY_LABEL_KEYS[categoryKey]
    return key ? t(key) : categoryKey
  }

  const visibleProducts = products.filter((product) => {
    if (stockFilter === 'all') {
      return true
    }
    const stock = getProductStock(product)
    if (stockFilter === 'low') {
      return stock > 0 && stock <= 4
    }
    if (stockFilter === 'out') {
      return stock <= 0
    }
    return true
  })

  const visibleOrders = orderStatusFilter === 'all'
    ? orders
    : orders.filter((order) => order.status === orderStatusFilter)

  const getOrderStatusLabel = (status) => t(ORDER_STATUS_KEYS[status] || ORDER_STATUS_KEYS.pending)

  const previewImage = newProduct.image.trim()
  const previewState = !previewImage
    ? 'empty'
    : (isValidImage(previewImage) ? 'ready' : 'error')
  const previewText = previewState === 'ready'
    ? previewImage
    : (previewState === 'error'
      ? t('admin.imagePreviewInvalid')
      : t('admin.imagePreviewEmpty'))

  const renderProductCard = (product) => {
    const draft = drafts[product.id] || productToDraft(product, language)
    const displayName = draft.title || localizedValue(product.names, language) || product.id
    const stock = getProductStock(product)
    const stockLabel = stock > 0 ? t('catalog.inStock') : t('catalog.outOfStock')
    const badgeKey = stock > 0 ? 'in' : 'out'
    const isSaving = savingId === product.id
    const isDeleting = deletingId === product.id
    const cardError = cardErrors[product.id] || ''

    return (
      <form
        className="admin-product-card"
        data-product-form={product.id}
        key={product.id}
        noValidate
        onSubmit={(event) => handleSaveProduct(event, product)}
      >
        <div className="admin-product-head">
          <img className="admin-product-thumb" src={product.image} alt="" width="64" height="64" />
          <div className="admin-product-meta">
            <p className="admin-product-id" dir="ltr">{product.id}</p>
            <p className="admin-product-name">{displayName}</p>
            <p className="admin-product-sub">
              <span>{getCategoryLabel(draft.category)}</span>
              <span aria-hidden="true">·</span>
              <bdi dir="ltr">{formatPrice(product.price)}</bdi>
            </p>
            <div className="product-stock">
              <span className={`stock-badge is-${badgeKey}`}>
                {stockLabel}
              </span>
              <span className="admin-stock-count">
                {t('admin.stockUnits', { count: stock })}
              </span>
            </div>
          </div>
          <div className="admin-product-actions">
            <button className="btn admin-btn-sm admin-btn-primary" type="submit" disabled={isSaving || isDeleting}>
              {isSaving ? t('admin.saving') : t('admin.saveProduct')}
            </button>
            <button
              className="btn admin-btn-sm admin-btn-danger"
              type="button"
              data-delete-product={product.id}
              disabled={isSaving || isDeleting}
              onClick={() => handleDeleteProduct(product)}
            >
              {isDeleting ? t('admin.deleting') : t('admin.deleteProduct')}
            </button>
          </div>
        </div>
        <div className="admin-form-grid admin-product-grid">
          <div className="admin-field admin-field-wide">
            <label htmlFor={`product-${product.id}-title`}>
              {t('admin.editTitle', { language: language.toUpperCase() })}
            </label>
            <input
              id={`product-${product.id}-title`}
              name="title"
              type="text"
              autoComplete="off"
              maxLength="120"
              placeholder={t('admin.titlePlaceholder')}
              value={draft.title}
              onChange={(event) => updateDraft(product.id, 'title', event.target.value)}
            />
          </div>
          <div className="admin-field admin-field-wide">
            <label htmlFor={`product-${product.id}-description`}>
              {t('admin.descriptionLabel', { language: language.toUpperCase() })}
            </label>
            <textarea
              id={`product-${product.id}-description`}
              name="description"
              rows="2"
              maxLength="1200"
              placeholder={t('admin.descriptionPlaceholder')}
              value={draft.description}
              onChange={(event) => updateDraft(product.id, 'description', event.target.value)}
            ></textarea>
          </div>
          <div className="admin-field">
            <label htmlFor={`product-${product.id}-category`}>{t('admin.categoryLabel')}</label>
            <select
              id={`product-${product.id}-category`}
              name="category"
              value={draft.category}
              onChange={(event) => updateDraft(product.id, 'category', event.target.value)}
            >
              {getCategoryOptions(product).map((category) => (
                <option key={category} value={category}>
                  {getCategoryLabel(category)}
                </option>
              ))}
            </select>
          </div>
          <div className="admin-field">
            <label htmlFor={`product-${product.id}-price`}>{t('admin.priceLabel')}</label>
            <input
              id={`product-${product.id}-price`}
              name="price"
              type="number"
              min="0"
              max="1000000"
              step="0.01"
              inputMode="decimal"
              value={draft.price}
              onChange={(event) => updateDraft(product.id, 'price', event.target.value)}
            />
          </div>
          <div className="admin-field">
            <label htmlFor={`product-${product.id}-stock`}>{t('admin.stockLabel')}</label>
            <input
              id={`product-${product.id}-stock`}
              name="stock"
              type="number"
              min="0"
              max="1000000"
              step="1"
              inputMode="numeric"
              placeholder="0"
              value={draft.stock}
              onChange={(event) => updateDraft(product.id, 'stock', event.target.value)}
            />
            <p className="admin-hint">{t('admin.stockHint')}</p>
          </div>
          <div className="admin-field admin-field-wide">
            <label htmlFor={`product-${product.id}-image`}>{t('admin.imageLabel')}</label>
            <input
              id={`product-${product.id}-image`}
              name="image"
              type="text"
              maxLength="500"
              placeholder={t('admin.imagePlaceholder')}
              value={draft.image}
              onChange={(event) => updateDraft(product.id, 'image', event.target.value)}
            />
          </div>
          <div className="admin-field">
            <label htmlFor={`product-${product.id}-sizes`}>{t('admin.sizesLabel')}</label>
            <input
              id={`product-${product.id}-sizes`}
              name="sizes"
              type="text"
              autoComplete="off"
              placeholder={t('admin.sizesPlaceholder')}
              value={draft.sizes}
              onChange={(event) => updateDraft(product.id, 'sizes', event.target.value)}
            />
          </div>
          <div className="admin-field">
            <label htmlFor={`product-${product.id}-specs`}>{t('admin.specsLabel')}</label>
            <input
              id={`product-${product.id}-specs`}
              name="specs"
              type="text"
              autoComplete="off"
              placeholder={t('admin.specsPlaceholder')}
              value={draft.specs}
              onChange={(event) => updateDraft(product.id, 'specs', event.target.value)}
            />
          </div>
        </div>
        <p className="admin-form-error" role="alert" aria-live="polite">
          {cardError}
        </p>
        <div className="admin-form-actions">
          <button className="btn btn-primary" type="submit" disabled={isSaving || isDeleting}>
            {isSaving ? t('admin.saving') : t('admin.saveProduct')}
          </button>
          <button
            className="btn admin-btn-outline"
            type="button"
            disabled={isSaving || isDeleting}
            onClick={() => resetDraft(product)}
          >
            {t('admin.cancel')}
          </button>
        </div>
      </form>
    )
  }

  const renderProductList = () => {
    if (productsLoading && products.length === 0) {
      return (
        <p className="admin-empty" role="status">
          {t('admin.loadingProducts')}
        </p>
      )
    }
    if (productsError && products.length === 0) {
      return (
        <div className="admin-empty" role="alert">
          <p>{t('admin.productsError')}</p>
          <button
            className="btn admin-btn-outline"
            type="button"
            onClick={() => refreshProducts()}
          >
            {t('admin.retry')}
          </button>
        </div>
      )
    }
    if (products.length === 0) {
      return <p className="admin-empty">{t('admin.productsEmpty')}</p>
    }
    if (visibleProducts.length === 0) {
      return <p className="admin-empty">{t('admin.stockFilterEmpty')}</p>
    }
    return visibleProducts.map(renderProductCard)
  }

  const renderOrderCard = (order) => {
    const isUpdating = updatingOrderId === order.id
    const isLocked = order.status === 'cancelled'
    const paymentLabel = formatPaymentMethod(order.paymentMethod, t)
    const deliveryRows = [
      {
        key: 'phone',
        label: t('admin.orderPhone'),
        value: order.phone || '—',
        missing: !order.phone,
      },
      {
        key: 'cityAddress',
        label: t('admin.orderCityAddress'),
        value: order.cityAddress || '—',
        missing: !order.cityAddress,
      },
      {
        key: 'notes',
        label: t('admin.orderNotes'),
        value: order.notes || '—',
        missing: !order.notes,
      },
      {
        key: 'payment',
        label: t('admin.orderPayment'),
        value: paymentLabel || '—',
        missing: !paymentLabel,
      },
    ]
    return (
      <article className="admin-order-card" key={order.id}>
        <div className="admin-order-head">
          <div>
            <p className="admin-order-id">#{order.id.slice(-6).toUpperCase()}</p>
            <p className="admin-order-date">
              {order.customerName}
              {order.customerEmail ? ` · ${order.customerEmail}` : ''}
              {order.createdAt ? ` · ${formatOrderDate(order.createdAt)}` : ''}
            </p>
          </div>
          <div className="admin-order-side">
            <span className={`admin-order-badge is-${order.status}`}>
              {getOrderStatusLabel(order.status)}
            </span>
            <span className="admin-order-total">
              {formatPrice(order.total, order.currency)}
            </span>
          </div>
        </div>
        <div className="admin-order-delivery">
          <p className="admin-order-delivery-title">{t('admin.orderDeliveryDetails')}</p>
          <dl className="admin-order-delivery-list">
            {deliveryRows.map((row) => (
              <div className="admin-order-delivery-row" key={row.key}>
                <dt>{row.label}</dt>
                <dd className={row.missing ? 'is-missing' : undefined}>{row.value}</dd>
              </div>
            ))}
          </dl>
        </div>
        <div className="admin-order-items">
          {order.items.map((item, index) => (
            <div className="admin-order-item" key={`${order.id}-${item.productId}-${item.size}-${index}`}>
              <span className="admin-order-item-name">{item.name}</span>
              {item.size ? <span className="admin-order-item-qty">({item.size})</span> : null}
              <span className="admin-order-item-qty">
                {item.quantity} × {formatPrice(item.unitPrice, order.currency)}
              </span>
              <span className="admin-order-item-total">
                {formatPrice(item.unitPrice * item.quantity, order.currency)}
              </span>
            </div>
          ))}
        </div>
        <div className="admin-order-foot">
          <label className="admin-status-field">
            <span>{t('admin.orderStatus')}</span>
            <select
              className={`admin-select admin-status-select is-${order.status}`}
              value={order.status}
              disabled={isLocked || isUpdating}
              onChange={(event) => handleOrderStatusChange(order, event.target.value)}
            >
              {ORDER_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {t(ORDER_STATUS_KEYS[status])}
                </option>
              ))}
            </select>
          </label>
        </div>
      </article>
    )
  }

  const renderOrders = () => {
    if (ordersLoading) {
      return (
        <p className="admin-empty" role="status">
          {t('admin.loadingOrders')}
        </p>
      )
    }
    if (ordersNeedsRelogin) {
      return (
        <div className="admin-empty admin-relogin" role="alert">
          <p>{t('admin.reloginRequired')}</p>
          <button
            className="btn btn-primary"
            type="button"
            onClick={onRelogin || onLogout}
          >
            {t('admin.reloginAction')}
          </button>
        </div>
      )
    }
    if (ordersError) {
      return (
        <div className="admin-empty" role="alert">
          <p>{ordersError}</p>
          <button className="btn admin-btn-outline" type="button" onClick={loadOrders}>
            {t('admin.retry')}
          </button>
        </div>
      )
    }
    if (orders.length === 0) {
      return <p className="admin-empty" id="ordersEmpty">{t('admin.ordersEmpty')}</p>
    }
    if (visibleOrders.length === 0) {
      return <p className="admin-empty">{t('admin.statusFilterEmpty')}</p>
    }
    return (
      <div className="admin-orders" id="adminOrderList">
        {visibleOrders.map(renderOrderCard)}
      </div>
    )
  }

  return (
    <section className="admin-main">
      <div className="container">
        <div className="admin-dashboard">
          <div className="admin-heading">
            <div>
              <p className="eyebrow">{t('admin.eyebrow')}</p>
              <h1>{t('admin.title')}</h1>
              <p className="admin-subtitle">{t('admin.subtitle')}</p>
            </div>
            <button
              className="btn admin-btn-outline"
              type="button"
              onClick={onLogout}
            >
              {t('admin.logout')}
            </button>
          </div>

          <div className="admin-tabs" role="tablist" aria-label={t('admin.tabsLabel')}>
            <button
              className={`admin-tab${activeTab === 'products' ? ' is-active' : ''}`}
              type="button"
              role="tab"
              aria-selected={activeTab === 'products'}
              aria-controls="adminPanelProducts"
              onClick={() => setActiveTab('products')}
            >
              {t('admin.tabProducts')}
            </button>
            <button
              className={`admin-tab${activeTab === 'orders' ? ' is-active' : ''}`}
              type="button"
              role="tab"
              aria-selected={activeTab === 'orders'}
              aria-controls="adminPanelOrders"
              onClick={() => setActiveTab('orders')}
            >
              {t('admin.tabOrders')}
            </button>
          </div>

          <section
            className="admin-panel"
            id="adminPanelProducts"
            role="tabpanel"
            hidden={activeTab !== 'products'}
          >
            <div className="admin-panel-head">
              <div>
                <h2>{t('admin.productsTitle')}</h2>
                <p>{t('admin.productsSubtitle')}</p>
              </div>
              <div className="admin-pill-row">
                <span className="admin-status-pill is-active">
                  {t('admin.liveCatalog')}
                </span>
                <span className="admin-count-pill">
                  {t('admin.productCount', { count: products.length })}
                </span>
              </div>
            </div>

            <div className="admin-toolbar">
              <button
                className="btn btn-primary"
                id="addProductBtn"
                type="button"
                aria-controls="addProductForm"
                aria-expanded={showAddForm}
                onClick={() => {
                  setShowAddForm((current) => !current)
                  setNewProductError('')
                }}
              >
                {t('admin.addProduct')}
              </button>
              <button
                className="btn admin-btn-outline"
                type="button"
                disabled={productsLoading}
                onClick={() => refreshProducts()}
              >
                {productsLoading ? t('admin.loadingProducts') : t('admin.refresh')}
              </button>
            </div>

            <div className="admin-stock-filter">
              <span className="admin-filter-label">{t('admin.stockFilterLabel')}</span>
              <div
                className="admin-filter-buttons"
                role="group"
                aria-label={t('admin.stockFilterLabel')}
              >
                <button
                  className={`admin-filter-btn${stockFilter === 'all' ? ' is-active' : ''}`}
                  type="button"
                  aria-pressed={stockFilter === 'all'}
                  onClick={() => setStockFilter('all')}
                >
                  {t('admin.stockFilterAll')}
                </button>
                <button
                  className={`admin-filter-btn${stockFilter === 'low' ? ' is-active' : ''}`}
                  type="button"
                  aria-pressed={stockFilter === 'low'}
                  onClick={() => setStockFilter('low')}
                >
                  {t('admin.stockFilterLow')}
                </button>
                <button
                  className={`admin-filter-btn${stockFilter === 'out' ? ' is-active' : ''}`}
                  type="button"
                  aria-pressed={stockFilter === 'out'}
                  onClick={() => setStockFilter('out')}
                >
                  {t('admin.stockFilterOut')}
                </button>
              </div>
            </div>

            <form
              className="admin-add-form admin-card"
              id="addProductForm"
              hidden={!showAddForm}
              noValidate
              onSubmit={handleCreateProduct}
            >
              <div className="admin-card-head">
                <h3>{t('admin.addProductTitle')}</h3>
              </div>
              <div className="admin-form-grid">
                <div className="admin-field">
                  <label htmlFor="newProductId">{t('admin.idLabel')}</label>
                  <input
                    id="newProductId"
                    name="id"
                    type="text"
                    maxLength="64"
                    autoComplete="off"
                    placeholder={slugify(newProduct.title) || t('admin.idPlaceholder')}
                    value={newProduct.id}
                    onChange={(event) => {
                      setNewProduct((current) => ({ ...current, id: event.target.value }))
                      setNewProductError('')
                    }}
                  />
                  <p className="admin-hint">{t('admin.idAutoHint')}</p>
                </div>
                <div className="admin-field">
                  <label htmlFor="newProductTitle">{t('admin.titlePlaceholder')}</label>
                  <input
                    id="newProductTitle"
                    name="title"
                    type="text"
                    maxLength="120"
                    autoComplete="off"
                    placeholder={t('admin.titlePlaceholder')}
                    value={newProduct.title}
                    onChange={(event) => {
                      setNewProduct((current) => ({ ...current, title: event.target.value }))
                      setNewProductError('')
                    }}
                  />
                </div>
                <div className="admin-field">
                  <label htmlFor="newProductCategory">{t('admin.categoryLabel')}</label>
                  <select
                    id="newProductCategory"
                    name="category"
                    value={newProduct.category}
                    onChange={(event) => setNewProduct((current) => ({
                      ...current,
                      category: event.target.value,
                    }))}
                  >
                    {PRODUCT_CATEGORIES.map((category) => (
                      <option key={category} value={category}>
                        {getCategoryLabel(category)}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="admin-field">
                  <label htmlFor="newProductPrice">{t('admin.priceLabel')}</label>
                  <input
                    id="newProductPrice"
                    name="price"
                    type="number"
                    min="0"
                    max="1000000"
                    step="0.01"
                    inputMode="decimal"
                    placeholder="49"
                    value={newProduct.price}
                    onChange={(event) => {
                      setNewProduct((current) => ({ ...current, price: event.target.value }))
                      setNewProductError('')
                    }}
                  />
                </div>
                <div className="admin-field">
                  <label htmlFor="newProductStock">{t('admin.stockLabel')}</label>
                  <input
                    id="newProductStock"
                    name="stock"
                    type="number"
                    min="0"
                    max="1000000"
                    step="1"
                    inputMode="numeric"
                    placeholder="10"
                    value={newProduct.stock}
                    onChange={(event) => {
                      setNewProduct((current) => ({ ...current, stock: event.target.value }))
                      setNewProductError('')
                    }}
                  />
                  <p className="admin-hint">{t('admin.stockHint')}</p>
                </div>
                <div className="admin-field admin-field-wide">
                  <label htmlFor="newProductImage">{t('admin.imageLabel')}</label>
                  <input
                    id="newProductImage"
                    name="image"
                    type="text"
                    maxLength="500"
                    placeholder={t('admin.imagePlaceholder')}
                    value={newProduct.image}
                    onChange={(event) => {
                      setNewProduct((current) => ({ ...current, image: event.target.value }))
                      setNewProductError('')
                    }}
                  />
                  <span className="admin-preview-label">{t('admin.imagePreviewLabel')}</span>
                  <div
                    className="admin-image-preview"
                    id="newProductImagePreview"
                    data-state={previewState}
                    aria-live="polite"
                  >
                    {previewState === 'ready' ? (
                      <img src={previewImage} alt={t('admin.imagePreviewAlt')} width="64" height="64" />
                    ) : null}
                    <span className="admin-image-preview-text">{previewText}</span>
                  </div>
                </div>
                <div className="admin-field admin-field-wide">
                  <label htmlFor="newProductDescription">{t('admin.descriptionLabel', { language: language.toUpperCase() })}</label>
                  <textarea
                    id="newProductDescription"
                    name="description"
                    rows="2"
                    maxLength="1200"
                    placeholder={t('admin.descriptionPlaceholder')}
                    value={newProduct.description}
                    onChange={(event) => {
                      setNewProduct((current) => ({ ...current, description: event.target.value }))
                      setNewProductError('')
                    }}
                  ></textarea>
                </div>
                <div className="admin-field">
                  <label htmlFor="newProductSizes">{t('admin.sizesLabel')}</label>
                  <input
                    id="newProductSizes"
                    name="sizes"
                    type="text"
                    autoComplete="off"
                    placeholder={t('admin.sizesPlaceholder')}
                    value={newProduct.sizes}
                    onChange={(event) => setNewProduct((current) => ({
                      ...current,
                      sizes: event.target.value,
                    }))}
                  />
                  <p className="admin-hint">{t('admin.sizesHint')}</p>
                </div>
                <div className="admin-field">
                  <label htmlFor="newProductSpecs">{t('admin.specsLabel')}</label>
                  <input
                    id="newProductSpecs"
                    name="specs"
                    type="text"
                    autoComplete="off"
                    placeholder={t('admin.specsPlaceholder')}
                    value={newProduct.specs}
                    onChange={(event) => setNewProduct((current) => ({
                      ...current,
                      specs: event.target.value,
                    }))}
                  />
                  <p className="admin-hint">{t('admin.specsHint')}</p>
                </div>
              </div>
              <p className="admin-form-error" id="addProductError" role="alert" aria-live="polite">
                {newProductError}
              </p>
              <div className="admin-form-actions">
                <button className="btn btn-primary" type="submit" disabled={isCreating}>
                  {isCreating ? t('admin.saving') : t('admin.createProduct')}
                </button>
                <button
                  className="btn admin-btn-outline"
                  id="cancelAddProductBtn"
                  type="button"
                  disabled={isCreating}
                  onClick={() => {
                    setShowAddForm(false)
                    setNewProduct(EMPTY_NEW_PRODUCT)
                    setNewProductError('')
                  }}
                >
                  {t('admin.cancel')}
                </button>
              </div>
            </form>

            <div className="admin-product-list" id="adminProductList">
              {renderProductList()}
            </div>
          </section>

          <section
            className="admin-panel"
            id="adminPanelOrders"
            role="tabpanel"
            hidden={activeTab !== 'orders'}
          >
            <div className="admin-panel-head">
              <div>
                <h2>{t('admin.ordersTitle')}</h2>
                <p>{t('admin.ordersSubtitle')}</p>
              </div>
              <span className="admin-count-pill">{orders.length}</span>
            </div>
            <div className="admin-toolbar">
              <button
                className="btn admin-btn-outline"
                type="button"
                disabled={ordersLoading}
                onClick={loadOrders}
              >
                {ordersLoading ? t('admin.loadingOrders') : t('admin.refresh')}
              </button>
            </div>
            <div className="admin-stock-filter admin-order-filter">
              <span className="admin-filter-label">{t('admin.statusFilterLabel')}</span>
              <div
                className="admin-filter-buttons"
                role="group"
                aria-label={t('admin.statusFilterLabel')}
              >
                <button
                  className={`admin-filter-btn${orderStatusFilter === 'all' ? ' is-active' : ''}`}
                  type="button"
                  aria-pressed={orderStatusFilter === 'all'}
                  onClick={() => setOrderStatusFilter('all')}
                >
                  {t('admin.statusFilterAll')}
                </button>
                {ORDER_FILTER_STATUSES.map((status) => (
                  <button
                    key={status}
                    className={`admin-filter-btn${orderStatusFilter === status ? ' is-active' : ''}`}
                    type="button"
                    aria-pressed={orderStatusFilter === status}
                    onClick={() => setOrderStatusFilter(status)}
                  >
                    {getOrderStatusLabel(status)}
                  </button>
                ))}
              </div>
            </div>
            {renderOrders()}
          </section>
        </div>
      </div>
    </section>
  )
}

export default AdminView
