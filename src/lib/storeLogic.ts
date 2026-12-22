import { CartItem, Category, Order, Product, Review, UserProfile } from '../types';
import { getProductImage } from './assets';

export type SortOption = 'featured' | 'price-asc' | 'price-desc' | 'rating' | 'discount';
export type PriceRange = 'all' | 'under-50k' | '50k-250k' | 'above-250k';

export interface ResolvedCartRow {
  productId: string;
  qty: number;
  product: Product;
  imageUrl: string;
  isHidden: boolean;
  isOutOfStock: boolean;
  exceedsStock: boolean;
}

/**
 * Shared cart row resolver used by CartScreen and Self-Test.
 * Preserves hidden or out-of-stock products with their resolved image URL so
 * the Cart displays clear availability badges instead of silently dropping images.
 */
export function resolveCartRows(cartItems: CartItem[], products: Product[]): ResolvedCartRow[] {
  return cartItems
    .map((item) => {
      const product = products.find((p) => p.id === item.productId);
      if (!product) return null;
      const isHidden = product.isActive === false;
      const isOutOfStock = isHidden || !product.inStock || product.stock <= 0;
      const exceedsStock = !isOutOfStock && item.qty > product.stock;
      return {
        productId: item.productId,
        qty: item.qty,
        product,
        imageUrl: getProductImage(product, 300),
        isHidden,
        isOutOfStock,
        exceedsStock,
      };
    })
    .filter((row): row is ResolvedCartRow => row !== null);
}

export interface AdminDashboardStats {
  todayCount: number;
  pendingCount: number;
  lowStockList: Product[];
  collectedRevenue: number;
}

/**
 * Shared Dashboard COD Collected & KPI calculation used by AdminDashboardScreen and Self-Test.
 */
export function computeAdminDashboardStats(
  orders: Order[],
  products: Product[],
  now: Date = new Date()
): AdminDashboardStats {
  const todayStr = now.toDateString();
  const todayOrders = orders.filter((o) => {
    try {
      const d =
        typeof o.createdAt?.toDate === 'function'
          ? o.createdAt.toDate()
          : new Date(o.createdAt);
      return d.toDateString() === todayStr;
    } catch {
      return false;
    }
  });

  const pendingOrders = orders.filter((o) => o.status === 'pending');
  const lowStock = products.filter((p) => p.isActive && p.stock <= 5);
  const collectedRevenue = orders
    .filter((o) => o.payment?.status === 'collected' || o.status === 'delivered')
    .reduce((sum, o) => sum + (o.total || 0), 0);

  return {
    todayCount: todayOrders.length,
    pendingCount: pendingOrders.length,
    lowStockList: lowStock,
    collectedRevenue,
  };
}

export type CheckoutVerificationResult =
  | { status: 'ok'; freshCartItems: { product: Product; qty: number }[] }
  | { status: 'price_changed'; message: 'Price updated, please review' }
  | { status: 'unavailable'; message: string };

/**
 * Shared Checkout price & availability re-check logic used by CheckoutScreen and Self-Test.
 */
export function verifyCheckoutCartWithLatest(
  resolvedItems: { product: Product; qty: number }[],
  latestMap: Map<string, Product | null>
): CheckoutVerificationResult {
  let priceChanged = false;
  let unavailableMsg: string | null = null;
  const freshCartItems: { product: Product; qty: number }[] = [];

  for (const { product, qty } of resolvedItems) {
    const latest = latestMap.get(product.id);
    if (!latest || !latest.isActive || !latest.inStock || latest.stock < qty) {
      unavailableMsg = `${product.name} is unavailable or does not have enough stock. Please review your cart.`;
      continue;
    }
    if (Math.round(latest.price) !== Math.round(product.price)) {
      priceChanged = true;
    }
    freshCartItems.push({ product: latest, qty });
  }

  if (priceChanged) {
    return { status: 'price_changed', message: 'Price updated, please review' };
  }

  if (unavailableMsg) {
    return { status: 'unavailable', message: unavailableMsg };
  }

  return { status: 'ok', freshCartItems };
}

function parseNumericValue(value: unknown, fallback = 0): number {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : fallback;
  }
  if (typeof value === 'string') {
    const cleaned = value.replace(/pkr|rs\.?|[, ]/gi, '').trim();
    if (!cleaned) return fallback;
    const parsed = Number(cleaned);
    return Number.isFinite(parsed) ? parsed : fallback;
  }
  return fallback;
}

function normalizeText(value: unknown): string {
  return String(value ?? '').trim().toLowerCase();
}

function normalizeCapacitySpacing(text: string): string {
  return text.replace(/(\d+(?:\.\d+)?)\s*(kwh|kw|watts?|w|volts?|v|ah)\b/gi, (_, num, unit) => {
    const u = String(unit).toLowerCase();
    if (u.startsWith('watt')) return `${num}w`;
    if (u.startsWith('volt')) return `${num}v`;
    return `${num}${u}`;
  });
}

function formatCanonicalCapacityToken(numStr: string, rawUnit: string): string {
  const num = Number(numStr);
  const cleanNum = Number.isFinite(num) ? String(num) : numStr;
  const u = rawUnit.toLowerCase();
  if (u === 'kwh') return `${cleanNum}kWh`;
  if (u === 'kw') return `${cleanNum}kW`;
  if (u === 'w' || u.startsWith('watt')) return `${cleanNum}W`;
  if (u === 'v' || u.startsWith('volt')) return `${cleanNum}V`;
  if (u === 'ah') return `${cleanNum}Ah`;
  return `${cleanNum}${rawUnit}`;
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function extractTokensFromText(text: string): string[] {
  const tokens: string[] = [];
  const regex = /\b(\d+(?:\.\d+)?)\s*(kwh|kw|watts?|w|volts?|v|ah)\b/gi;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(text)) !== null) {
    tokens.push(formatCanonicalCapacityToken(match[1], match[2]));
  }
  return tokens;
}

const CAPACITY_UNIT_ORDER: Record<string, number> = {
  w: 1,
  kw: 2,
  kwh: 3,
  v: 4,
  ah: 5,
};

function compareCapacityTokens(a: string, b: string): number {
  const parse = (tok: string) => {
    const m = tok.match(/^(\d+(?:\.\d+)?)(kwh|kw|w|v|ah)$/i);
    if (!m) return { unitRank: 99, val: 0 };
    return {
      unitRank: CAPACITY_UNIT_ORDER[m[2].toLowerCase()] ?? 99,
      val: Number(m[1]) || 0,
    };
  };
  const pa = parse(a);
  const pb = parse(b);
  if (pa.unitRank !== pb.unitRank) return pa.unitRank - pb.unitRank;
  if (pa.val !== pb.val) return pa.val - pb.val;
  return a.localeCompare(b);
}

/**
 * Extracts deduplicated, sorted brand names from active customer-visible products.
 */
export function extractCustomerFilterBrands(products: Product[]): string[] {
  const map = new Map<string, string>();
  for (const p of products) {
    if (p.isActive !== true) continue;
    const trimmed = String(p.brand || '').trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (!map.has(key)) {
      map.set(key, trimmed);
    }
  }
  return Array.from(map.values()).sort((a, b) => a.localeCompare(b));
}

/**
 * Extracts normalized, deduplicated capacity/rating tokens from active products.
 */
export function extractCustomerFilterCapacities(products: Product[]): string[] {
  const map = new Map<string, string>();
  const primarySpecKeys = new Set(['power', 'capacity', 'batteryvoltage', 'battery', 'inverter', 'output']);

  for (const p of products) {
    if (p.isActive !== true) continue;
    const sources: string[] = [String(p.name || '')];

    for (const [k, v] of Object.entries(p.specs || {})) {
      const keyNorm = k.trim().toLowerCase().replace(/\s+/g, '');
      if (!primarySpecKeys.has(keyNorm)) continue;
      const valStr = String(v ?? '').trim();
      if (!valStr) continue;

      if (keyNorm === 'power' && /^\d+(?:\.\d+)?$/.test(valStr)) {
        const numericVal = Number(valStr);
        sources.push(numericVal >= 100 ? `${valStr}W` : `${valStr}kW`);
      } else {
        sources.push(valStr);
      }
    }

    for (const src of sources) {
      for (const token of extractTokensFromText(src)) {
        const normKey = token.toLowerCase();
        if (!map.has(normKey)) {
          map.set(normKey, token);
        }
      }
    }
  }

  return Array.from(map.values()).sort(compareCapacityTokens);
}

export function productMatchesCapacity(product: Product, selectedCapacity: string): boolean {
  const capTrimmed = selectedCapacity.trim();
  if (!capTrimmed || capTrimmed.toLowerCase() === 'all') return true;

  const target = normalizeCapacitySpacing(capTrimmed.toLowerCase()).replace(/\s+/g, '');
  const specsEntries = Object.entries(product.specs || {});
  const specsText = specsEntries.map(([k, v]) => `${k} ${v ?? ''}`).join(' ');
  const combined = normalizeCapacitySpacing(
    `${product.name || ''} ${specsText} ${(product.features || []).join(' ')} ${product.description || ''}`.toLowerCase()
  );

  const boundaryRegex = new RegExp(`(^|[^a-z0-9.])${escapeRegExp(target)}($|[^a-z0-9])`, 'i');
  if (boundaryRegex.test(combined)) {
    return true;
  }

  // Fallback for bare numeric specs (e.g. specs.Power = 550 or "550" matching "550W")
  const numericTargetMatch = target.match(/^(\d+(?:\.\d+)?)(kwh|kw|w|v|ah)$/i);
  if (numericTargetMatch) {
    const targetNum = Number(numericTargetMatch[1]);
    for (const [k, v] of specsEntries) {
      const keyNorm = k.trim().toLowerCase();
      if (keyNorm === 'power' || keyNorm === 'capacity' || keyNorm === 'wattage' || keyNorm === 'voltage') {
        const rawSpec = String(v ?? '').trim();
        if (/^\d+(?:\.\d+)?$/.test(rawSpec) && Number(rawSpec) === targetNum) {
          return true;
        }
      }
    }
  }

  return false;
}

function getEffectiveDiscountPercent(p: Product, price: number): number {
  const stored = parseNumericValue(p.discountPercent, 0);
  if (stored > 0) return stored;
  const oldPrice = parseNumericValue(p.oldPrice, 0);
  if (oldPrice > price && oldPrice > 0) {
    return Math.round(((oldPrice - price) / oldPrice) * 100);
  }
  return 0;
}

/**
 * Shared customer catalog filtering & sorting used by ProductListScreen and Self-Test.
 */
export function filterAndSortCustomerProducts(params: {
  products: Product[];
  categories?: Category[];
  searchQuery?: string;
  selectedCategory?: string;
  selectedBrand?: string;
  selectedCapacity?: string;
  priceRange?: PriceRange;
  inStockOnly?: boolean;
  sortBy?: SortOption;
}): Product[] {
  const {
    products,
    categories = [],
    searchQuery = '',
    selectedCategory = 'all',
    selectedBrand = 'all',
    selectedCapacity = 'all',
    priceRange = 'all',
    inStockOnly = false,
    sortBy = 'featured',
  } = params;

  const categoryById = new Map<string, Category>();
  const categoryByName = new Map<string, Category>();
  for (const cat of categories) {
    if (cat.id) categoryById.set(normalizeText(cat.id), cat);
    if (cat.name) categoryByName.set(normalizeText(cat.name), cat);
  }

  const selCatNorm = normalizeText(selectedCategory);
  const selBrandNorm = normalizeText(selectedBrand);
  const qNorm = normalizeCapacitySpacing(normalizeText(searchQuery));
  const searchTerms = qNorm ? qNorm.split(/\s+/).filter(Boolean) : [];

  let list = products.filter((p) => {
    if (p.isActive !== true) return false;

    const stockNum = parseNumericValue(p.stock, 0);
    const isAvailable = p.inStock === true && stockNum > 0;
    if (inStockOnly && !isAvailable) return false;

    if (selCatNorm && selCatNorm !== 'all') {
      const prodCatNorm = normalizeText(p.categoryId);
      const matchedCatByName = categoryByName.get(selCatNorm);
      const prodCatObj = categoryById.get(prodCatNorm);
      const categoryMatches =
        prodCatNorm === selCatNorm ||
        (matchedCatByName ? prodCatNorm === normalizeText(matchedCatByName.id) : false) ||
        (prodCatObj ? normalizeText(prodCatObj.name) === selCatNorm : false);
      if (!categoryMatches) return false;
    }

    if (selBrandNorm && selBrandNorm !== 'all') {
      if (normalizeText(p.brand) !== selBrandNorm) return false;
    }

    const price = parseNumericValue(p.price, 0);
    if (priceRange === 'under-50k' && price >= 50000) return false;
    if (priceRange === '50k-250k' && (price < 50000 || price > 250000)) return false;
    if (priceRange === 'above-250k' && price <= 250000) return false;

    if (!productMatchesCapacity(p, selectedCapacity)) return false;

    if (searchTerms.length > 0) {
      const catName = categoryById.get(normalizeText(p.categoryId))?.name || '';
      const specsText = Object.entries(p.specs || {})
        .map(([k, v]) => `${k} ${v ?? ''}`)
        .join(' ');
      const hay = normalizeCapacitySpacing(
        `${p.name || ''} ${p.brand || ''} ${p.categoryId || ''} ${catName} ${specsText} ${(
          p.features || []
        ).join(' ')} ${p.description || ''} ${(p.searchKeywords || []).join(' ')}`.toLowerCase()
      );
      if (!searchTerms.every((term) => hay.includes(term))) return false;
    }

    return true;
  });

  switch (sortBy) {
    case 'price-asc':
      list = [...list].sort(
        (a, b) =>
          parseNumericValue(a.price, 0) - parseNumericValue(b.price, 0) ||
          String(a.name || '').localeCompare(String(b.name || ''))
      );
      break;
    case 'price-desc':
      list = [...list].sort(
        (a, b) =>
          parseNumericValue(b.price, 0) - parseNumericValue(a.price, 0) ||
          String(a.name || '').localeCompare(String(b.name || ''))
      );
      break;
    case 'rating':
      list = [...list].sort(
        (a, b) =>
          parseNumericValue(b.ratingAvg, 0) - parseNumericValue(a.ratingAvg, 0) ||
          parseNumericValue(b.ratingCount, 0) - parseNumericValue(a.ratingCount, 0)
      );
      break;
    case 'discount':
      list = [...list].sort(
        (a, b) =>
          getEffectiveDiscountPercent(b, parseNumericValue(b.price, 0)) -
            getEffectiveDiscountPercent(a, parseNumericValue(a.price, 0)) ||
          parseNumericValue(b.ratingAvg, 0) - parseNumericValue(a.ratingAvg, 0)
      );
      break;
    default:
      list = [...list].sort(
        (a, b) =>
          Number(Boolean(b.isFeatured)) - Number(Boolean(a.isFeatured)) ||
          parseNumericValue(b.ratingAvg, 0) - parseNumericValue(a.ratingAvg, 0)
      );
  }

  return list;
}

/**
 * Shared customer product stock/visibility badge & CTA state used by ProductDetailScreen and Self-Test.
 */
export function getCustomerProductAvailability(product: Product): {
  isOutOfStock: boolean;
  statusLabel: string;
  ctaLabel: string;
} {
  const isOutOfStock = !product.isActive || !product.inStock || product.stock <= 0;
  const statusLabel = !product.isActive
    ? 'Currently Hidden'
    : isOutOfStock
    ? 'Out of Stock'
    : `In Stock (${product.stock} left)`;
  const ctaLabel = !product.isActive
    ? 'Unavailable'
    : isOutOfStock
    ? 'Out of Stock'
    : 'Add to Cart';
  return { isOutOfStock, statusLabel, ctaLabel };
}

export type AddToCartValidationResult =
  | { ok: true; nextItems: CartItem[]; message: string }
  | { ok: false; level: 'error' | 'info'; message: string };

/**
 * Shared Add-to-Cart validation logic used by App.tsx and Self-Test.
 */
export function validateAddToCart(
  cartItems: CartItem[],
  product: Product,
  qty = 1
): AddToCartValidationResult {
  if (!product.inStock || product.stock <= 0 || !product.isActive) {
    return {
      ok: false,
      level: 'error',
      message: 'This product is currently out of stock.',
    };
  }
  const existing = cartItems.find((i) => i.productId === product.id);
  if (!existing && cartItems.length >= 8) {
    return {
      ok: false,
      level: 'error',
      message: 'Cart limit reached: you can add up to 8 different products per order.',
    };
  }
  if (existing && existing.qty >= Math.min(20, product.stock)) {
    return {
      ok: false,
      level: 'info',
      message:
        existing.qty >= 20
          ? 'Maximum 20 units allowed per product in one order.'
          : `Only ${product.stock} left in stock.`,
    };
  }
  const nextQty = Math.min(20, product.stock, (existing?.qty || 0) + qty);
  const nextItems = existing
    ? cartItems.map((i) => (i.productId === product.id ? { ...i, qty: nextQty } : i))
    : [...cartItems, { productId: product.id, qty: nextQty }];
  return {
    ok: true,
    nextItems,
    message: `Added ${product.name} to cart.`,
  };
}

/**
 * Shared product rating & count computation used by ProductDetailScreen and Self-Test.
 */
export function calculateProductRatingStats(
  baseAvg: number | undefined,
  baseCount: number | undefined,
  reviews: Pick<Review, 'rating'>[]
): { avg: number; count: number } {
  const safeBaseCount = baseCount || 0;
  const safeBaseAvg = baseAvg || 5.0;
  const count = safeBaseCount + reviews.length;
  if (reviews.length === 0) {
    return { avg: safeBaseAvg, count };
  }
  const liveSum = reviews.reduce((acc, r) => acc + r.rating, 0);
  const baseSum = safeBaseAvg * safeBaseCount;
  return {
    avg: (baseSum + liveSum) / count,
    count,
  };
}

/**
 * Shared Admin route/role guard used by AdminGuard, AdminSelfTestScreen, and Self-Test.
 */
export function evaluateAdminGuardAccess(profile: UserProfile | null): {
  allowed: boolean;
  reason?: 'unauthenticated' | 'disabled' | 'not_admin';
} {
  if (!profile) {
    return { allowed: false, reason: 'unauthenticated' };
  }
  if (profile.isActive === false) {
    return { allowed: false, reason: 'disabled' };
  }
  if (profile.role !== 'admin') {
    return { allowed: false, reason: 'not_admin' };
  }
  return { allowed: true };
}
