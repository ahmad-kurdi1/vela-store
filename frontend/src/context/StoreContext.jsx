import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { fetchProducts, submitOrder as submitOrderRequest } from '../api/client.js'
import { translations } from '../data/translations.js'

const STORAGE_KEYS = {
  cart: 'vela-cart-v1',
  wishlist: 'vela-wishlist-v1',
  theme: 'vela-theme',
  language: 'vela-language',
  currency: 'vela-currency',
}
const SUPPORTED_LANGUAGES = ['en', 'ar', 'fr']
const SUPPORTED_CURRENCIES = ['USD', 'EUR']
const SUPPORTED_THEMES = ['light', 'dark']
const CURRENCY_RATES = {
  USD: 1,
  EUR: 0.92,
}
const MAX_CART_QUANTITY = 99
const LOW_STOCK_THRESHOLD = 4
const priceFormatters = {
  USD: new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
  }),
  EUR: new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'EUR',
  }),
}

const StoreContext = createContext(null)

function safeGetStorage(key) {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

function safeSetStorage(key, value) {
  try {
    localStorage.setItem(key, value)
  } catch {
    return
  }
}

function getInitialTheme() {
  const stored = safeGetStorage(STORAGE_KEYS.theme)
  return SUPPORTED_THEMES.includes(stored) ? stored : 'light'
}

function getInitialLanguage() {
  const stored = safeGetStorage(STORAGE_KEYS.language)
  return SUPPORTED_LANGUAGES.includes(stored) ? stored : 'en'
}

function getInitialCurrency() {
  const stored = safeGetStorage(STORAGE_KEYS.currency)
  return stored === 'EUR' ? 'EUR' : 'USD'
}

function getProductStock(product) {
  if (
    !product
    || typeof product.stock !== 'number'
    || !Number.isInteger(product.stock)
    || product.stock < 0
  ) {
    return 0
  }
  return product.stock
}

function getCartLimit(product) {
  return Math.min(MAX_CART_QUANTITY, getProductStock(product))
}

function getProductSizes(product) {
  return product && Array.isArray(product.sizes)
    ? product.sizes.filter((size) => typeof size === 'string' && size.trim() !== '')
    : []
}

function loadStoredWishlist() {
  try {
    const saved = JSON.parse(safeGetStorage(STORAGE_KEYS.wishlist))
    if (!Array.isArray(saved)) {
      return []
    }
    return saved.filter((id, index) => (
      typeof id === 'string'
      && id !== ''
      && saved.indexOf(id) === index
    ))
  } catch {
    return []
  }
}

function loadStoredCart() {
  try {
    const saved = JSON.parse(safeGetStorage(STORAGE_KEYS.cart))
    if (!Array.isArray(saved)) {
      return []
    }
    return saved
      .map((item) => ({
        id: item && typeof item.id === 'string' ? item.id : '',
        quantity: item && Number.isFinite(Number(item.quantity))
          ? Math.floor(Number(item.quantity))
          : 0,
      }))
      .filter((item) => item.id && item.quantity > 0)
      .reduce((entries, item) => {
        const existing = entries.find((entry) => entry.id === item.id)
        if (existing) {
          existing.quantity = Math.min(existing.quantity + item.quantity, MAX_CART_QUANTITY)
        } else {
          entries.push({ id: item.id, quantity: Math.min(item.quantity, MAX_CART_QUANTITY) })
        }
        return entries
      }, [])
  } catch {
    return []
  }
}

function reconcileCartWithProducts(cart, products) {
  return cart
    .map((item) => {
      const product = products.find((entry) => entry.id === item.id)
      if (!product) {
        return null
      }
      const quantity = Math.min(item.quantity, getCartLimit(product))
      return quantity > 0 ? { id: item.id, quantity } : null
    })
    .filter(Boolean)
}

function cartsEqual(first, second) {
  if (first.length !== second.length) {
    return false
  }
  return first.every((item, index) => (
    item.id === second[index].id && item.quantity === second[index].quantity
  ))
}

function reconcileWishlistWithProducts(wishlist, products) {
  return wishlist.filter((id) => products.some((product) => product.id === id))
}

function translate(language, key, variables = {}) {
  const resolve = (source) => key
    .split('.')
    .reduce(
      (value, part) => (value && value[part] !== undefined ? value[part] : undefined),
      source,
    )
  let value = resolve(translations[language])
  if (value === undefined) {
    value = resolve(translations.en)
  }
  if (typeof value !== 'string') {
    return key
  }
  return value.replace(/\{(\w+)\}/g, (match, name) => (
    variables[name] !== undefined ? String(variables[name]) : match
  ))
}

export function StoreProvider({ children }) {
  const [products, setProducts] = useState([])
  const [productsLoading, setProductsLoading] = useState(true)
  const [productsError, setProductsError] = useState(null)
  const [hasLoadedProducts, setHasLoadedProducts] = useState(false)
  const [language, setLanguageState] = useState(getInitialLanguage)
  const [currency, setCurrencyState] = useState(getInitialCurrency)
  const [theme, setThemeState] = useState(getInitialTheme)
  const [cart, setCart] = useState(loadStoredCart)
  const [wishlist, setWishlist] = useState(loadStoredWishlist)
  const cartRef = useRef(cart)
  const wishlistRef = useRef(wishlist)
  const requestIdRef = useRef(0)
  const mountedRef = useRef(true)

  const isRtl = language === 'ar'
  const dir = isRtl ? 'rtl' : 'ltr'

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
    }
  }, [])

  useEffect(() => {
    document.documentElement.lang = language
    document.documentElement.dir = dir
  }, [language, dir])

  useEffect(() => {
    if (theme === 'dark') {
      document.documentElement.setAttribute('data-theme', 'dark')
    } else {
      document.documentElement.removeAttribute('data-theme')
    }
  }, [theme])

  const refreshProducts = useCallback(async (options = {}) => {
    const silent = Boolean(options.silent)
    const requestId = requestIdRef.current + 1
    requestIdRef.current = requestId
    if (!silent) {
      setProductsLoading(true)
      setProductsError(null)
    }
    try {
      const list = await fetchProducts()
      if (!mountedRef.current || requestId !== requestIdRef.current) {
        return false
      }
      setProducts(list)
      setProductsError(null)
      setProductsLoading(false)
      setHasLoadedProducts(true)
      return true
    } catch (error) {
      if (!mountedRef.current || requestId !== requestIdRef.current) {
        return false
      }
      setProductsLoading(false)
      if (!silent) {
        setProductsError(
          error && typeof error.message === 'string' && error.message
            ? error.message
            : 'Unable to load products.',
        )
      }
      return false
    }
  }, [])

  useEffect(() => {
    refreshProducts()
  }, [refreshProducts])

  const commitCart = useCallback((nextCart) => {
    cartRef.current = nextCart
    setCart(nextCart)
    safeSetStorage(STORAGE_KEYS.cart, JSON.stringify(nextCart))
  }, [])

  useEffect(() => {
    if (!hasLoadedProducts) {
      return
    }
    const nextCart = reconcileCartWithProducts(cartRef.current, products)
    if (!cartsEqual(nextCart, cartRef.current)) {
      commitCart(nextCart)
    }
    const nextWishlist = reconcileWishlistWithProducts(wishlistRef.current, products)
    if (nextWishlist.length !== wishlistRef.current.length) {
      wishlistRef.current = nextWishlist
      setWishlist(nextWishlist)
      safeSetStorage(STORAGE_KEYS.wishlist, JSON.stringify(nextWishlist))
    }
  }, [products, hasLoadedProducts, commitCart])

  const placeOrder = useCallback(async (payload) => {
    const order = await submitOrderRequest(payload)
    await refreshProducts({ silent: true })
    return order
  }, [refreshProducts])

  const setLanguage = useCallback((nextLanguage) => {
    if (!SUPPORTED_LANGUAGES.includes(nextLanguage)) {
      return
    }
    setLanguageState(nextLanguage)
    safeSetStorage(STORAGE_KEYS.language, nextLanguage)
  }, [])

  const setCurrency = useCallback((nextCurrency) => {
    if (!SUPPORTED_CURRENCIES.includes(nextCurrency)) {
      return
    }
    setCurrencyState(nextCurrency)
    safeSetStorage(STORAGE_KEYS.currency, nextCurrency)
  }, [])

  const setTheme = useCallback((nextTheme) => {
    if (!SUPPORTED_THEMES.includes(nextTheme)) {
      return
    }
    setThemeState(nextTheme)
    safeSetStorage(STORAGE_KEYS.theme, nextTheme)
  }, [])

  const toggleTheme = useCallback(() => {
    const nextTheme = theme === 'dark' ? 'light' : 'dark'
    setThemeState(nextTheme)
    safeSetStorage(STORAGE_KEYS.theme, nextTheme)
  }, [theme])

  const t = useCallback((key, variables) => translate(language, key, variables), [language])

  const formatPrice = useCallback((value, currencyOverride) => {
    const activeCurrency = SUPPORTED_CURRENCIES.includes(currencyOverride)
      ? currencyOverride
      : currency
    const converted = Math.round(Number(value) * CURRENCY_RATES[activeCurrency] * 100) / 100
    return priceFormatters[activeCurrency].format(converted)
  }, [currency])

  const getProductText = useCallback((product) => {
    if (!product) {
      return { name: '', category: '', description: '', alt: '' }
    }
    const localized = translations[language].products[product.id] || {}
    const fallback = translations.en.products[product.id] || {}
    const base = { ...fallback, ...localized }
    const names = product.names && typeof product.names === 'object' ? product.names : {}
    const descriptions = product.descriptions && typeof product.descriptions === 'object'
      ? product.descriptions
      : {}
    const overrideName = names[language] || names.en || names.ar || names.fr || ''
    const overrideDescription = descriptions[language]
      || descriptions.en
      || descriptions.ar
      || descriptions.fr
      || ''
    const translatedName = base.name || fallback.name || ''
    const rawName = typeof product.name === 'string' ? product.name : ''
    const name = overrideName
      || translatedName
      || rawName
      || product.id
    const backendDescription = overrideDescription
      || (typeof product.description === 'string' ? product.description : '')
    const description = backendDescription && backendDescription !== name
      ? backendDescription
      : (base.description || fallback.description || backendDescription || '')
    const category = base.category
      || fallback.category
      || translations[language].catalog[product.categoryKey]
      || translations.en.catalog[product.categoryKey]
      || product.categoryKey
    const alt = base.alt || fallback.alt || name
    return { name, category, description, alt }
  }, [language])

  const getStockState = useCallback((product) => {
    const stock = getProductStock(product)
    if (stock <= 0) {
      return { key: 'out', stock, label: t('catalog.outOfStock') }
    }
    if (stock <= LOW_STOCK_THRESHOLD) {
      return { key: 'low', stock, label: t('catalog.lowStock') }
    }
    return { key: 'in', stock, label: t('catalog.inStock') }
  }, [t])

  const getProductSpecs = useCallback((product) => {
    if (!product) {
      return []
    }
    const rawSpecs = product.specs
    if (rawSpecs && typeof rawSpecs === 'object' && !Array.isArray(rawSpecs)) {
      return Object.entries(rawSpecs)
        .map(([key, entry]) => {
          if (entry && typeof entry === 'object' && !Array.isArray(entry)) {
            const value = entry.value !== undefined && entry.value !== null
              ? String(entry.value)
              : ''
            if (!value) {
              return null
            }
            return { label: entry.label ? String(entry.label) : key, value }
          }
          if (entry === null || entry === undefined || typeof entry === 'object') {
            return null
          }
          const value = String(entry)
          return value ? { label: key, value } : null
        })
        .filter(Boolean)
        .slice(0, 8)
    }
    const keys = Array.isArray(rawSpecs) ? rawSpecs : []
    const languageSpecs = translations[language].productPage.specs || {}
    const englishSpecs = translations.en.productPage.specs || {}
    const localized = languageSpecs[product.id] || {}
    const fallback = englishSpecs[product.id] || {}
    return keys
      .map((key) => {
        const base = fallback[key] || {}
        const entry = localized[key] || base
        const label = entry.label || base.label || key
        const value = entry.value || base.value || ''
        if (!value) {
          return null
        }
        return { label, value }
      })
      .filter(Boolean)
  }, [language])

  const addToCart = useCallback((productId) => {
    const product = products.find((item) => item.id === productId)
    if (!product) {
      return false
    }
    const maxQuantity = getCartLimit(product)
    if (maxQuantity <= 0) {
      return false
    }
    const current = cartRef.current
    const entry = current.find((item) => item.id === productId)
    if (entry && entry.quantity >= maxQuantity) {
      return false
    }
    const nextCart = entry
      ? current.map((item) => (
        item.id === productId
          ? { ...item, quantity: Math.min(item.quantity + 1, maxQuantity) }
          : item
      ))
      : [...current, { id: productId, quantity: 1 }]
    commitCart(nextCart)
    return true
  }, [products, commitCart])

  const changeQuantity = useCallback((productId, delta) => {
    const current = cartRef.current
    const entry = current.find((item) => item.id === productId)
    const product = products.find((item) => item.id === productId)
    if (!entry || !product) {
      return false
    }
    const maxQuantity = getCartLimit(product)
    const nextQuantity = entry.quantity + delta
    if (!Number.isFinite(delta) || nextQuantity < 1 || nextQuantity > maxQuantity) {
      return false
    }
    commitCart(current.map((item) => (
      item.id === productId ? { ...item, quantity: nextQuantity } : item
    )))
    return true
  }, [products, commitCart])

  const removeFromCart = useCallback((productId) => {
    const current = cartRef.current
    if (!current.some((item) => item.id === productId)) {
      return false
    }
    commitCart(current.filter((item) => item.id !== productId))
    return true
  }, [commitCart])

  const clearCart = useCallback(() => {
    if (cartRef.current.length === 0) {
      return
    }
    commitCart([])
  }, [commitCart])

  const toggleWishlist = useCallback((productId) => {
    if (!products.some((product) => product.id === productId)) {
      return null
    }
    const current = wishlistRef.current
    const exists = current.includes(productId)
    const nextWishlist = exists
      ? current.filter((id) => id !== productId)
      : [...current, productId]
    wishlistRef.current = nextWishlist
    setWishlist(nextWishlist)
    safeSetStorage(STORAGE_KEYS.wishlist, JSON.stringify(nextWishlist))
    return !exists
  }, [products])

  const clearWishlist = useCallback(() => {
    if (wishlistRef.current.length === 0) {
      return
    }
    wishlistRef.current = []
    setWishlist([])
    safeSetStorage(STORAGE_KEYS.wishlist, JSON.stringify([]))
  }, [])

  const isWishlisted = useCallback(
    (productId) => wishlist.includes(productId),
    [wishlist],
  )

  const cartItems = useMemo(() => cart
    .map((entry) => {
      const product = products.find((item) => item.id === entry.id)
      return product ? { ...entry, product } : null
    })
    .filter(Boolean), [cart, products])

  const cartCount = useMemo(
    () => cart.reduce((sum, item) => sum + item.quantity, 0),
    [cart],
  )

  const cartSubtotal = useMemo(
    () => cartItems.reduce((sum, item) => sum + item.product.price * item.quantity, 0),
    [cartItems],
  )

  const wishlistItems = useMemo(
    () => wishlist
      .map((id) => products.find((product) => product.id === id))
      .filter(Boolean),
    [products, wishlist],
  )

  const wishlistCount = wishlist.length

  const value = useMemo(() => ({
    products,
    productsLoading,
    productsError,
    refreshProducts,
    placeOrder,
    language,
    dir,
    isRtl,
    setLanguage,
    currency,
    setCurrency,
    theme,
    setTheme,
    toggleTheme,
    cart,
    cartItems,
    cartCount,
    cartSubtotal,
    addToCart,
    changeQuantity,
    removeFromCart,
    clearCart,
    wishlist,
    wishlistItems,
    wishlistCount,
    toggleWishlist,
    clearWishlist,
    isWishlisted,
    t,
    formatPrice,
    formatCurrency: formatPrice,
    getProductText,
    getProductStock,
    getProductSizes,
    getProductSpecs,
    getStockState,
  }), [
    products,
    productsLoading,
    productsError,
    refreshProducts,
    placeOrder,
    language,
    dir,
    isRtl,
    setLanguage,
    currency,
    setCurrency,
    theme,
    setTheme,
    toggleTheme,
    cart,
    cartItems,
    cartCount,
    cartSubtotal,
    addToCart,
    changeQuantity,
    removeFromCart,
    clearCart,
    wishlist,
    wishlistItems,
    wishlistCount,
    toggleWishlist,
    clearWishlist,
    isWishlisted,
    t,
    formatPrice,
    getProductText,
    getProductSpecs,
    getStockState,
  ])

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
}

export function useStore() {
  const context = useContext(StoreContext)
  if (!context) {
    throw new Error('useStore must be used within a StoreProvider')
  }
  return context
}
