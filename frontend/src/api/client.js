import { translations } from '../data/translations.js'

const DEFAULT_API_URL = 'http://localhost:4000/api'
const SUPPORTED_LANGUAGES = ['en', 'ar', 'fr']
const SUPPORTED_CURRENCIES = ['USD', 'EUR']
const LANGUAGE_STORAGE_KEY = 'vela-language'

function resolveApiUrl() {
  const configured = import.meta.env.VITE_API_URL
  const base = typeof configured === 'string' && configured.trim()
    ? configured.trim()
    : DEFAULT_API_URL
  return base.replace(/\/+$/, '')
}

export const API_URL = resolveApiUrl()

function getActiveLanguage() {
  try {
    const stored = localStorage.getItem(LANGUAGE_STORAGE_KEY)
    if (SUPPORTED_LANGUAGES.includes(stored)) {
      return stored
    }
  } catch {
    return 'en'
  }
  return 'en'
}

function getLocalizedApiMessage(key, language = getActiveLanguage()) {
  const localized = translations[language] && translations[language].api
  const fallback = translations.en.api
  if (localized && typeof localized[key] === 'string') {
    return localized[key]
  }
  return typeof fallback[key] === 'string' ? fallback[key] : ''
}

export function getApiErrorMessage(status, language) {
  if (status === 429) {
    return getLocalizedApiMessage('rateLimit', language)
  }
  if (status === 400) {
    return getLocalizedApiMessage('invalidRequest', language)
  }
  if (status === 409) {
    return getLocalizedApiMessage('conflict', language)
  }
  return getLocalizedApiMessage('unknown', language)
}

const AUTH_TOKEN_KEY = 'vela-admin-token'

export function getAuthToken() {
  try {
    const stored = localStorage.getItem(AUTH_TOKEN_KEY)
    if (typeof stored !== 'string') {
      return null
    }
    const trimmed = stored.trim()
    return trimmed || null
  } catch {
    return null
  }
}

export function setAuthToken(token) {
  try {
    const trimmed = typeof token === 'string' ? token.trim() : ''
    if (!trimmed) {
      localStorage.removeItem(AUTH_TOKEN_KEY)
      return
    }
    localStorage.setItem(AUTH_TOKEN_KEY, trimmed)
  } catch {
    return
  }
}

export function clearAuthToken() {
  try {
    localStorage.removeItem(AUTH_TOKEN_KEY)
  } catch {
    return
  }
}

export class ApiError extends Error {
  constructor(message, options = {}) {
    super(message)
    this.name = 'ApiError'
    this.status = options.status ?? 0
    this.code = options.code ?? 'REQUEST_FAILED'
    this.details = options.details ?? null
    this.retryAfterSeconds = options.retryAfterSeconds ?? null
  }
}

async function readResponseBody(response) {
  if (response.status === 204) {
    return null
  }
  const contentType = response.headers.get('content-type') || ''
  if (contentType.includes('application/json')) {
    try {
      return await response.json()
    } catch {
      return null
    }
  }
  const text = await response.text().catch(() => '')
  return text || null
}

async function request(path, options = {}) {
  const { method = 'GET', body, signal } = options
  const isLoginRequest = path === '/auth/login'
  const headers = { Accept: 'application/json' }
  const token = getAuthToken()
  if (token && !isLoginRequest) {
    headers.Authorization = `Bearer ${token}`
  }
  const init = { method, headers, signal }
  if (body !== undefined) {
    const isFormData = typeof FormData !== 'undefined' && body instanceof FormData
    if (isFormData) {
      init.body = body
    } else {
      headers['Content-Type'] = 'application/json'
      init.body = JSON.stringify(body)
    }
  }

  let response
  try {
    response = await fetch(`${API_URL}${path}`, init)
  } catch (error) {
    if (error && error.name === 'AbortError') {
      throw error
    }
    throw new ApiError('Could not connect to the store API.', {
      code: 'NETWORK_ERROR',
    })
  }

  const payload = await readResponseBody(response)
  if (!response.ok) {
    const status = response.status
    const isAuthFailure = (status === 401 || status === 403) && !isLoginRequest
    if (isAuthFailure) {
      clearAuthToken()
    }
    const payloadObject = payload && typeof payload === 'object' && !Array.isArray(payload)
      ? payload
      : null
    const serverMessage = payloadObject && typeof payloadObject.error === 'string'
      ? payloadObject.error
      : ''
    const fallbackCode = status === 429
      ? 'RATE_LIMITED'
      : (status === 400
        ? 'INVALID_REQUEST'
        : (status === 409
          ? 'CONFLICT'
          : (status === 401 ? 'AUTH_REQUIRED' : (status === 403 ? 'FORBIDDEN' : 'REQUEST_FAILED'))))
    const code = payloadObject && typeof payloadObject.code === 'string'
      ? payloadObject.code
      : fallbackCode
    const details = payloadObject && payloadObject.details !== undefined
      ? payloadObject.details
      : null
    const retryAfterHeader = Number(response.headers.get('retry-after'))
    const retryAfterPayload = payloadObject && payloadObject.retryAfterSeconds !== undefined
      ? Number(payloadObject.retryAfterSeconds)
      : Number.NaN
    const retryAfterSeconds = Number.isFinite(retryAfterPayload) && retryAfterPayload > 0
      ? retryAfterPayload
      : (Number.isFinite(retryAfterHeader) && retryAfterHeader > 0 ? retryAfterHeader : null)
    let message = serverMessage || `Request failed with status ${status}.`
    if (status === 429 || status === 400 || status === 409) {
      message = getApiErrorMessage(status) || message
    } else if (isAuthFailure) {
      message = getLocalizedApiMessage('authRequired') || message
    }
    throw new ApiError(message, {
      status,
      code,
      details,
      retryAfterSeconds,
    })
  }

  return payload
}

function normalizeLocalizedMap(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return {}
  }
  const result = {}
  SUPPORTED_LANGUAGES.forEach((code) => {
    const entry = value[code]
    if (typeof entry === 'string' && entry.trim()) {
      result[code] = entry.trim()
    }
  })
  return result
}

function normalizeSpecs(value) {
  if (Array.isArray(value)) {
    return value
      .filter((entry) => typeof entry === 'string' && entry.trim())
      .map((entry) => entry.trim())
  }
  if (value && typeof value === 'object') {
    return value
  }
  return []
}

export function normalizeProduct(raw) {
  if (!raw || typeof raw !== 'object') {
    return null
  }
  const id = typeof raw.slug === 'string' && raw.slug.trim()
    ? raw.slug.trim()
    : (typeof raw.id === 'string' ? raw.id.trim() : '')
  if (!id) {
    return null
  }
  const price = Number(raw.price)
  const stock = Number(raw.stock)
  const rating = raw.rating === null || raw.rating === undefined || raw.rating === ''
    ? null
    : Number(raw.rating)
  const product = {
    id,
    backendId: typeof raw._id === 'string' ? raw._id : '',
    categoryKey: typeof raw.category === 'string'
      ? raw.category
      : (typeof raw.categoryKey === 'string' ? raw.categoryKey : ''),
    price: Number.isFinite(price) && price >= 0 ? price : 0,
    image: typeof raw.image === 'string' ? raw.image : '',
    stock: Number.isInteger(stock) && stock >= 0 ? stock : 0,
    sizes: Array.isArray(raw.sizes)
      ? raw.sizes.filter((size) => typeof size === 'string' && size.trim()).map((size) => size.trim())
      : [],
    specs: normalizeSpecs(raw.specs),
    names: normalizeLocalizedMap(raw.name || raw.names),
    descriptions: normalizeLocalizedMap(raw.description || raw.descriptions),
  }
  if (typeof raw.badge === 'string' && raw.badge) {
    product.badge = raw.badge
  }
  if (rating !== null && Number.isFinite(rating) && rating >= 0 && rating <= 5) {
    product.rating = rating
  }
  if (typeof raw.name === 'string' && raw.name.trim() && !product.names.en) {
    product.names.en = raw.name.trim()
  }
  return product
}

const DELIVERY_SOURCE_KEYS = [
  'delivery',
  'deliveryDetails',
  'delivery_details',
  'shipping',
  'shippingAddress',
  'shipping_address',
  'addressInfo',
  'address_info',
  'customer',
  'payment',
]

const PHONE_KEYS = [
  'phone',
  'phoneNumber',
  'phone_number',
  'mobile',
  'mobileNumber',
  'mobile_number',
  'telephone',
  'tel',
]

const CITY_ADDRESS_KEYS = [
  'cityAddress',
  'city_address',
  'deliveryAddress',
  'delivery_address',
  'shippingAddress',
  'shipping_address',
  'fullAddress',
  'full_address',
  'address',
]

const NOTES_KEYS = [
  'notes',
  'note',
  'deliveryNotes',
  'delivery_notes',
  'orderNotes',
  'order_notes',
  'instructions',
  'comment',
]

const PAYMENT_METHOD_KEYS = [
  'paymentMethod',
  'payment_method',
  'paymentType',
  'payment_type',
  'payment',
  'method',
]

const ADDRESS_OBJECT_KEYS = [
  'address',
  'cityAddress',
  'city_address',
  'shippingAddress',
  'shipping_address',
]

function collectDeliverySources(raw) {
  const sources = []
  const queue = [raw]
  const seen = new Set()
  while (queue.length > 0) {
    const current = queue.shift()
    if (!current || typeof current !== 'object' || Array.isArray(current) || seen.has(current)) {
      continue
    }
    seen.add(current)
    sources.push(current)
    DELIVERY_SOURCE_KEYS.forEach((key) => {
      const value = current[key]
      if (value && typeof value === 'object' && !Array.isArray(value)) {
        queue.push(value)
      }
    })
    ADDRESS_OBJECT_KEYS.forEach((key) => {
      const value = current[key]
      if (value && typeof value === 'object' && !Array.isArray(value)) {
        queue.push(value)
      }
    })
  }
  return sources
}

function pickTextField(sources, keys) {
  for (const source of sources) {
    if (!source || typeof source !== 'object') {
      continue
    }
    for (const key of keys) {
      const value = source[key]
      if (typeof value === 'string' && value.trim()) {
        return value.trim()
      }
      if (typeof value === 'number' && Number.isFinite(value)) {
        return String(value)
      }
    }
  }
  return ''
}

function pickCityAddress(raw, sources) {
  const direct = pickTextField(sources, CITY_ADDRESS_KEYS)
  if (direct) {
    return direct
  }
  const objectKeys = ADDRESS_OBJECT_KEYS
  const partKeys = [
    'full',
    'formatted',
    'text',
    'line1',
    'line2',
    'street',
    'city',
    'state',
    'postalCode',
    'zip',
    'country',
  ]
  const candidates = [raw, ...sources]
  for (const source of candidates) {
    if (!source || typeof source !== 'object') {
      continue
    }
    for (const key of objectKeys) {
      const nested = source[key]
      if (!nested || typeof nested !== 'object' || Array.isArray(nested)) {
        continue
      }
      const parts = partKeys
        .map((partKey) => {
          const value = nested[partKey]
          return typeof value === 'string' ? value.trim() : ''
        })
        .filter(Boolean)
      if (parts.length > 0) {
        return parts.join(', ')
      }
    }
  }
  return ''
}

export function normalizeOrder(raw) {
  if (!raw || typeof raw !== 'object') {
    return null
  }
  const id = typeof raw._id === 'string'
    ? raw._id
    : (typeof raw.id === 'string' ? raw.id : '')
  if (!id) {
    return null
  }
  const sources = collectDeliverySources(raw)
  const currency = typeof raw.currency === 'string'
    && SUPPORTED_CURRENCIES.includes(raw.currency.toUpperCase())
    ? raw.currency.toUpperCase()
    : 'USD'
  const total = Number(raw.total)
  return {
    id,
    customerName: typeof raw.customerName === 'string' && raw.customerName.trim()
      ? raw.customerName.trim()
      : 'Guest',
    customerEmail: typeof raw.customerEmail === 'string' ? raw.customerEmail.trim() : '',
    phone: pickTextField(sources, PHONE_KEYS),
    cityAddress: pickCityAddress(raw, sources),
    notes: pickTextField(sources, NOTES_KEYS),
    paymentMethod: pickTextField(sources, PAYMENT_METHOD_KEYS),
    currency,
    total: Number.isFinite(total) ? total : 0,
    status: typeof raw.status === 'string' ? raw.status : 'pending',
    items: Array.isArray(raw.items)
      ? raw.items.map((item) => {
        const quantity = Number(item && item.quantity)
        const unitPrice = Number(item && item.unitPrice)
        return {
          productId: item && typeof item.productId === 'string' ? item.productId : '',
          slug: item && typeof item.slug === 'string' ? item.slug : '',
          name: item && typeof item.nameSnapshot === 'string'
            ? item.nameSnapshot
            : (item && typeof item.slug === 'string' ? item.slug : ''),
          unitPrice: Number.isFinite(unitPrice) ? unitPrice : 0,
          quantity: Number.isFinite(quantity) ? quantity : 0,
          size: item && typeof item.size === 'string' ? item.size : '',
        }
      })
      : [],
    createdAt: typeof raw.createdAt === 'string' ? raw.createdAt : '',
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : '',
  }
}

function buildQuery(params) {
  const search = new URLSearchParams()
  Object.entries(params).forEach(([key, value]) => {
    if (typeof value === 'string' && value.trim()) {
      search.set(key, value.trim())
    }
  })
  const query = search.toString()
  return query ? `?${query}` : ''
}

export async function fetchProducts(options = {}) {
  const { category, search, signal } = options
  const data = await request(`/products${buildQuery({ category, search })}`, { signal })
  if (!Array.isArray(data)) {
    throw new ApiError('The store returned an unexpected product list.', {
      code: 'INVALID_RESPONSE',
    })
  }
  return data.map(normalizeProduct).filter(Boolean)
}

export async function fetchProduct(id, options = {}) {
  const data = await request(`/products/${encodeURIComponent(id)}`, { signal: options.signal })
  const product = normalizeProduct(data)
  if (!product) {
    throw new ApiError('The store returned an unexpected product.', {
      code: 'INVALID_RESPONSE',
    })
  }
  return product
}

export async function createProduct(payload) {
  const data = await request('/products', { method: 'POST', body: payload })
  const product = normalizeProduct(data)
  if (!product) {
    throw new ApiError('The store returned an unexpected product.', {
      code: 'INVALID_RESPONSE',
    })
  }
  return product
}

export async function updateProduct(id, payload) {
  const data = await request(`/products/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: payload,
  })
  const product = normalizeProduct(data)
  if (!product) {
    throw new ApiError('The store returned an unexpected product.', {
      code: 'INVALID_RESPONSE',
    })
  }
  return product
}

export async function deleteProduct(id) {
  return request(`/products/${encodeURIComponent(id)}`, { method: 'DELETE' })
}

export async function uploadProductImage(file) {
  const formData = new FormData()
  formData.append('image', file)
  const data = await request('/upload', { method: 'POST', body: formData })
  const url = data && typeof data === 'object' && typeof data.url === 'string'
    ? data.url.trim()
    : ''
  if (!url) {
    throw new ApiError('The store returned an unexpected upload response.', {
      code: 'INVALID_RESPONSE',
    })
  }
  return {
    url,
    publicId: data && typeof data.publicId === 'string' ? data.publicId : '',
  }
}

function extractOrderList(data) {
  if (Array.isArray(data)) {
    return data
  }
  if (!data || typeof data !== 'object') {
    return null
  }
  if (Array.isArray(data.orders)) {
    return data.orders
  }
  if (Array.isArray(data.data)) {
    return data.data
  }
  if (data.data && typeof data.data === 'object' && Array.isArray(data.data.orders)) {
    return data.data.orders
  }
  if (Array.isArray(data.items)) {
    return data.items
  }
  if (Array.isArray(data.results)) {
    return data.results
  }
  return null
}

export async function fetchOrders(options = {}) {
  const { status, signal } = options
  const data = await request(`/orders${buildQuery({ status })}`, { signal })
  const list = extractOrderList(data)
  if (!list) {
    throw new ApiError('The store returned an unexpected order list.', {
      code: 'INVALID_RESPONSE',
    })
  }
  return list.map(normalizeOrder).filter(Boolean)
}

export async function fetchOrder(id, options = {}) {
  const data = await request(`/orders/${encodeURIComponent(id)}`, { signal: options.signal })
  const order = normalizeOrder(data)
  if (!order) {
    throw new ApiError('The store returned an unexpected order.', {
      code: 'INVALID_RESPONSE',
    })
  }
  return order
}

export async function submitOrder(payload) {
  const data = await request('/orders', { method: 'POST', body: payload })
  const order = normalizeOrder(data)
  if (!order) {
    throw new ApiError('The store returned an unexpected order.', {
      code: 'INVALID_RESPONSE',
    })
  }
  return order
}

export async function login(credentials) {
  const data = await request('/auth/login', { method: 'POST', body: credentials })
  if (!data || typeof data !== 'object' || typeof data.token !== 'string') {
    throw new ApiError('The store returned an unexpected login response.', {
      code: 'INVALID_RESPONSE',
    })
  }
  setAuthToken(data.token)
  return data
}

export function logout() {
  clearAuthToken()
}

export async function updateOrderStatus(id, status) {
  const data = await request(`/orders/${encodeURIComponent(id)}/status`, {
    method: 'PATCH',
    body: { status },
  })
  const order = normalizeOrder(data)
  if (!order) {
    throw new ApiError('The store returned an unexpected order.', {
      code: 'INVALID_RESPONSE',
    })
  }
  return order
}

export async function deleteOrder(id) {
  return request(`/orders/${encodeURIComponent(id)}`, { method: 'DELETE' })
}
