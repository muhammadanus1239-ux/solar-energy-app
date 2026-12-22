import {
  collection,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getDocsFromServer,
  setDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  limit,
  startAfter,
  onSnapshot,
  runTransaction,
  serverTimestamp,
  Timestamp,
  QueryDocumentSnapshot,
  DocumentData,
  Unsubscribe,
  writeBatch,
  Firestore,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  AppNotification,
  Banner,
  CartItem,
  Category,
  Order,
  OrderItemSnapshot,
  OrderStatus,
  PriceHistoryEntry,
  Product,
  Review,
  UserAddress,
  UserProfile,
} from '../types';
import { OFFICIAL_PRODUCT_IDS, SEED_BANNERS, SEED_CATEGORIES, SEED_PRODUCTS } from './seedData';
import { buildSearchKeywords, calculateDeliveryFee, calculateDiscountPercent } from './format';

export function isSafeMediaUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/')) return !trimmed.startsWith('//');
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

const PAGE_SIZE = 20;

class DomainValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'DomainValidationError';
  }
}

// Simple in-memory cache per Schema §8 ("banners/categories cache")
let cachedCategories: Category[] | null = null;
let cachedBanners: Banner[] | null = null;

export function invalidateCatalogCache() {
  cachedCategories = null;
  cachedBanners = null;
}

// ==========================================
// CATEGORIES & BANNERS
// ==========================================

export async function fetchCategories(
  includeHidden = false,
  targetDb: Firestore = db
): Promise<Category[]> {
  if (!includeHidden && targetDb === db && cachedCategories) return cachedCategories;
  try {
    const q = query(collection(targetDb, 'categories'), orderBy('order', 'asc'), limit(PAGE_SIZE));
    const snap = await getDocs(q);
    if (snap.empty) {
      return includeHidden ? SEED_CATEGORIES : SEED_CATEGORIES.filter((c) => c.isActive);
    }
    const items = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Category, 'id'>) }));
    if (!includeHidden) {
      const active = items.filter((c) => c.isActive);
      if (targetDb === db) cachedCategories = active;
      return active;
    }
    return items;
  } catch (error) {
    // Fallback gracefully on permission or initial setup edge cases
    console.warn('fetchCategories fallback:', error);
    return includeHidden ? SEED_CATEGORIES : SEED_CATEGORIES.filter((c) => c.isActive);
  }
}

export async function fetchBanners(
  includeHidden = false,
  targetDb: Firestore = db
): Promise<Banner[]> {
  if (!includeHidden && targetDb === db && cachedBanners) return cachedBanners;
  try {
    const q = query(collection(targetDb, 'banners'), orderBy('order', 'asc'), limit(PAGE_SIZE));
    const snap = await getDocs(q);
    if (snap.empty) {
      return includeHidden ? SEED_BANNERS : SEED_BANNERS.filter((b) => b.isActive);
    }
    const items = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Banner, 'id'>) }));
    if (!includeHidden) {
      const active = items.filter((b) => b.isActive);
      if (targetDb === db) cachedBanners = active;
      return active;
    }
    return items;
  } catch (error) {
    console.warn('fetchBanners fallback:', error);
    return includeHidden ? SEED_BANNERS : SEED_BANNERS.filter((b) => b.isActive);
  }
}

// ==========================================
// PRODUCTS (PAGINATED limit(20))
// ==========================================

export interface ProductsPageResult {
  items: Product[];
  lastDoc: QueryDocumentSnapshot<DocumentData> | null;
  hasMore: boolean;
  fromSeedFallback: boolean;
}

export async function fetchProductsPage(
  params: {
    categoryId?: string;
    includeHidden?: boolean;
    lastDoc?: QueryDocumentSnapshot<DocumentData> | null;
    pageSize?: number;
  } = {},
  targetDb: Firestore = db
): Promise<ProductsPageResult> {
  const { categoryId, includeHidden = false, lastDoc = null, pageSize = PAGE_SIZE } = params;
  try {
    const constraints: any[] = [];
    if (!includeHidden) {
      constraints.push(where('isActive', '==', true));
    }
    if (categoryId && categoryId !== 'all') {
      constraints.push(where('categoryId', '==', categoryId));
    }
    constraints.push(orderBy('createdAt', 'desc'));
    if (lastDoc) {
      constraints.push(startAfter(lastDoc));
    }
    constraints.push(limit(pageSize));

    const q = query(collection(targetDb, 'products'), ...constraints);
    const snap = await getDocs(q);

    if (snap.empty && !lastDoc) {
      // Check if collection is truly empty before falling back to seed
      const probe = await getDocs(query(collection(targetDb, 'products'), limit(1)));
      if (probe.empty) {
        let filtered = SEED_PRODUCTS;
        if (!includeHidden) filtered = filtered.filter((p) => p.isActive);
        if (categoryId && categoryId !== 'all') {
          filtered = filtered.filter((p) => p.categoryId === categoryId);
        }
        return {
          items: filtered.slice(0, pageSize),
          lastDoc: null,
          hasMore: false,
          fromSeedFallback: true,
        };
      }
    }

    const items = snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<Product, 'id'>),
    }));

    return {
      items,
      lastDoc: snap.docs[snap.docs.length - 1] || null,
      hasMore: snap.docs.length === pageSize,
      fromSeedFallback: false,
    };
  } catch (error) {
    // Handle missing composite index or initial read gracefully by falling back to newest 50
    try {
      const orderedFallbackQ = query(
        collection(targetDb, 'products'),
        orderBy('createdAt', 'desc'),
        limit(50)
      );
      let snap = await getDocs(orderedFallbackQ).catch(() => null);
      if (!snap) {
        snap = await getDocs(query(collection(targetDb, 'products'), limit(50)));
      }
      if (snap.empty) {
        let filtered = SEED_PRODUCTS;
        if (!includeHidden) filtered = filtered.filter((p) => p.isActive);
        if (categoryId && categoryId !== 'all') {
          filtered = filtered.filter((p) => p.categoryId === categoryId);
        }
        return { items: filtered.slice(0, pageSize), lastDoc: null, hasMore: false, fromSeedFallback: true };
      }
      let items = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Product, 'id'>) }));
      if (!includeHidden) items = items.filter((p) => p.isActive);
      if (categoryId && categoryId !== 'all') items = items.filter((p) => p.categoryId === categoryId);
      return { items: items.slice(0, pageSize), lastDoc: null, hasMore: false, fromSeedFallback: false };
    } catch {
      let filtered = SEED_PRODUCTS;
      if (categoryId && categoryId !== 'all') filtered = filtered.filter((p) => p.categoryId === categoryId);
      return { items: filtered.slice(0, pageSize), lastDoc: null, hasMore: false, fromSeedFallback: true };
    }
  }
}

export async function fetchAllProductsForCatalog(
  includeHidden = false,
  targetDb: Firestore = db
): Promise<Product[]> {
  try {
    const batchSize = 100;
    const allItems: Product[] = [];
    let cursor: QueryDocumentSnapshot<DocumentData> | null = null;
    let useSimpleOrdered = false;

    for (let page = 0; page < 10; page++) {
      const constraints: any[] = [];
      if (!includeHidden && !useSimpleOrdered) {
        constraints.push(where('isActive', '==', true));
      }
      constraints.push(orderBy('createdAt', 'desc'));
      if (cursor) constraints.push(startAfter(cursor));
      constraints.push(limit(batchSize));

      let snap = await getDocs(query(collection(targetDb, 'products'), ...constraints)).catch(
        () => null
      );

      if (!snap && page === 0) {
        useSimpleOrdered = true;
        const fallbackConstraints: any[] = [orderBy('createdAt', 'desc')];
        if (cursor) fallbackConstraints.push(startAfter(cursor));
        fallbackConstraints.push(limit(batchSize));
        snap = await getDocs(
          query(collection(targetDb, 'products'), ...fallbackConstraints)
        ).catch(() => null);
      }

      if (!snap && page === 0) {
        snap = await getDocs(query(collection(targetDb, 'products'), limit(500)));
        if (snap.empty) {
          return includeHidden ? SEED_PRODUCTS : SEED_PRODUCTS.filter((p) => p.isActive);
        }
        const raw = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Product, 'id'>) }));
        return includeHidden ? raw : raw.filter((p) => p.isActive);
      }

      if (!snap) break;
      if (snap.empty) {
        if (page === 0) {
          const probe = await getDocs(query(collection(targetDb, 'products'), limit(1)));
          if (probe.empty) {
            return includeHidden ? SEED_PRODUCTS : SEED_PRODUCTS.filter((p) => p.isActive);
          }
        }
        break;
      }

      snap.docs.forEach((d) => {
        allItems.push({ id: d.id, ...(d.data() as Omit<Product, 'id'>) });
      });

      if (snap.docs.length < batchSize) break;
      cursor = snap.docs[snap.docs.length - 1];
    }

    return includeHidden ? allItems : allItems.filter((p) => p.isActive);
  } catch {
    return includeHidden ? SEED_PRODUCTS : SEED_PRODUCTS.filter((p) => p.isActive);
  }
}

export async function fetchProductById(
  productId: string,
  targetDb: Firestore = db
): Promise<Product | null> {
  const ref = doc(targetDb, 'products', productId);
  try {
    const snap = await getDocFromServer(ref);
    if (snap.exists()) {
      return { id: snap.id, ...(snap.data() as Omit<Product, 'id'>) };
    }
  } catch {
    try {
      const snap = await getDoc(ref);
      if (snap.exists()) {
        return { id: snap.id, ...(snap.data() as Omit<Product, 'id'>) };
      }
    } catch {
      // ignore and check seed
    }
  }
  return SEED_PRODUCTS.find((p) => p.id === productId) || null;
}

export async function fetchLatestProductsByIds(
  productIds: string[],
  targetDb: Firestore = db
): Promise<Map<string, Product | null>> {
  const uniqueIds = Array.from(new Set(productIds.filter(Boolean)));
  const entries = await Promise.all(
    uniqueIds.map(async (id): Promise<[string, Product | null]> => {
      const ref = doc(targetDb, 'products', id);
      try {
        const snap = await getDocFromServer(ref);
        return [id, snap.exists() ? { id: snap.id, ...(snap.data() as Omit<Product, 'id'>) } : null];
      } catch (err: any) {
        const msg = String(err?.message || '').toLowerCase();
        const code = String(err?.code || '').toLowerCase();
        if (code === 'unavailable' || msg.includes('offline')) {
          const snap = await getDoc(ref);
          return [id, snap.exists() ? { id: snap.id, ...(snap.data() as Omit<Product, 'id'>) } : null];
        }
        throw err;
      }
    })
  );
  return new Map(entries);
}

// ==========================================
// WISHLIST & CART (Schema: carts/{uid}, wishlists/{uid})
// ==========================================

export async function fetchWishlistIds(
  uid: string,
  targetDb: Firestore = db
): Promise<string[]> {
  const path = `wishlists/${uid}`;
  try {
    const snap = await getDoc(doc(targetDb, 'wishlists', uid));
    if (!snap.exists()) return [];
    const data = snap.data();
    return Array.isArray(data?.productIds) ? data.productIds : [];
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveWishlistIds(
  uid: string,
  productIds: string[],
  targetDb: Firestore = db
): Promise<void> {
  const path = `wishlists/${uid}`;
  const cleanIds = Array.from(
    new Set(productIds.filter((id) => typeof id === 'string' && id.trim().length > 0))
  ).slice(0, 100);
  try {
    await setDoc(doc(targetDb, 'wishlists', uid), {
      productIds: cleanIds,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchCartItems(
  uid: string,
  targetDb: Firestore = db
): Promise<CartItem[]> {
  const path = `carts/${uid}`;
  try {
    const snap = await getDoc(doc(targetDb, 'carts', uid));
    if (!snap.exists()) return [];
    const data = snap.data();
    return Array.isArray(data?.items) ? data.items : [];
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveCartItems(
  uid: string,
  items: CartItem[],
  targetDb: Firestore = db
): Promise<void> {
  const path = `carts/${uid}`;
  // Schema: Cart mein sirf productId aur qty; max 8 different products, max 20 qty each
  const clean = items
    .filter((i) => i.productId && i.qty > 0)
    .slice(0, 8)
    .map((i) => ({ productId: i.productId, qty: Math.min(20, Math.floor(i.qty)) }));
  try {
    await setDoc(doc(targetDb, 'carts', uid), {
      items: clean,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// ==========================================
// ADDRESSES (users/{uid}/addresses/{addressId})
// ==========================================

export async function fetchUserAddresses(
  uid: string,
  targetDb: Firestore = db
): Promise<UserAddress[]> {
  const path = `users/${uid}/addresses`;
  try {
    const snap = await getDocs(
      query(collection(targetDb, 'users', uid, 'addresses'), limit(PAGE_SIZE))
    );
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<UserAddress, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveUserAddress(
  uid: string,
  address: Omit<UserAddress, 'id'>,
  addressId?: string
): Promise<string> {
  const path = `users/${uid}/addresses`;
  const cleanAddress: Omit<UserAddress, 'id'> = {
    label: (address.label.trim() || 'Home').slice(0, 40),
    fullName: address.fullName.trim().slice(0, 80),
    phone: address.phone.trim().slice(0, 15),
    city: address.city.trim().slice(0, 60),
    area: address.area.trim().slice(0, 100),
    street: address.street.trim().slice(0, 200),
    isDefault: Boolean(address.isDefault),
  };

  if (
    cleanAddress.fullName.length < 2 ||
    cleanAddress.phone.length < 10 ||
    cleanAddress.city.length < 2 ||
    cleanAddress.area.length < 2 ||
    cleanAddress.street.length < 2
  ) {
    throw new DomainValidationError(
      'Please enter valid recipient name, phone (03XXXXXXXXX), city, area, and street.'
    );
  }

  try {
    if (cleanAddress.isDefault) {
      const existing = await getDocs(collection(db, 'users', uid, 'addresses'));
      const batch = writeBatch(db);
      existing.docs.forEach((d) => {
        if (d.id !== addressId && d.data().isDefault) {
          batch.update(d.ref, { isDefault: false });
        }
      });
      await batch.commit();
    }

    if (addressId) {
      await setDoc(doc(db, 'users', uid, 'addresses', addressId), cleanAddress);
      return addressId;
    } else {
      const ref = await addDoc(collection(db, 'users', uid, 'addresses'), cleanAddress);
      return ref.id;
    }
  } catch (error) {
    if (error instanceof DomainValidationError) throw error;
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteUserAddress(uid: string, addressId: string): Promise<void> {
  const path = `users/${uid}/addresses/${addressId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'addresses', addressId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ==========================================
// ORDERS (TRANSACTION CREATE + REALTIME LISTENER)
// ==========================================

export async function createCodOrderTransaction(
  params: {
    userId: string;
    customer: { name: string; phone: string; email: string };
    address: { city: string; area: string; street: string };
    cartItems: { product: Product; qty: number }[];
    notes: string;
  },
  targetDb: Firestore = db
): Promise<Order> {
  const { userId, customer, address, cartItems, notes } = params;

  const orderItems: OrderItemSnapshot[] = cartItems
    .filter(({ product, qty }) => product?.id && qty > 0 && Math.round(product.price) > 0)
    .slice(0, 8)
    .map(({ product, qty }) => ({
      productId: product.id,
      name: (product.name.trim() || 'Solar Product').slice(0, 140),
      image: (product.images?.[0] || '').slice(0, 500),
      price: Math.round(product.price),
      qty: Math.min(20, Math.max(1, Math.floor(qty))),
    }));

  if (orderItems.length === 0) {
    throw new DomainValidationError('Your cart has no valid items to order.');
  }

  const subtotal = orderItems.reduce((sum, item) => sum + item.price * item.qty, 0);
  const deliveryFee = calculateDeliveryFee(subtotal);
  const total = subtotal + deliveryFee;

  let orderNumber = `AS-${Math.floor(100000 + (Date.now() % 900000))}`;
  const orderRef = doc(collection(targetDb, 'orders'));
  const counterRef = doc(targetDb, 'meta', 'orderCounter');

  try {
    await runTransaction(targetDb, async (tx) => {
      // Increment sequential counter ONLY if it already exists (create is admin-only)
      try {
        const counterSnap = await tx.get(counterRef);
        const rawLast = counterSnap.exists() ? counterSnap.data()?.last : undefined;
        if (typeof rawLast === 'number' && Number.isInteger(rawLast)) {
          const nextNum = rawLast + 1;
          orderNumber = `AS-${nextNum}`;
          tx.update(counterRef, { last: nextNum });
        }
      } catch {
        // Keep timestamp-based AS-XXXXXX order number per TRD §5
      }

      const nowTs = Timestamp.now();
      const safeNotes = notes.trim().slice(0, 500);
      tx.set(orderRef, {
        orderNumber,
        userId,
        customer,
        address,
        items: orderItems,
        subtotal,
        deliveryFee,
        total,
        payment: { method: 'cod', status: 'pending' },
        status: 'pending',
        statusHistory: [{ status: 'pending', at: nowTs, by: userId }],
        notes: safeNotes,
        stockDeducted: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      tx.set(doc(targetDb, 'carts', userId), {
        items: [],
        updatedAt: serverTimestamp(),
      });
    });
  } catch (error) {
    if (error instanceof DomainValidationError) throw error;
    handleFirestoreError(error, OperationType.CREATE, `orders/${orderRef.id}`);
  }

  return {
    id: orderRef.id,
    orderNumber,
    userId,
    customer,
    address,
    items: orderItems,
    subtotal,
    deliveryFee,
    total,
    payment: { method: 'cod', status: 'pending' },
    status: 'pending',
    statusHistory: [{ status: 'pending', at: new Date(), by: userId }],
    notes: notes.trim(),
    stockDeducted: false,
    createdAt: new Date(),
    updatedAt: new Date(),
  };
}

export function subscribeCustomerOrders(
  uid: string,
  onData: (orders: Order[]) => void,
  onError: (err: Error) => void,
  targetDb: Firestore = db
): Unsubscribe {
  const q = query(
    collection(targetDb, 'orders'),
    where('userId', '==', uid),
    orderBy('createdAt', 'desc'),
    limit(PAGE_SIZE)
  );
  return onSnapshot(
    q,
    (snap) => {
      const orders = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<Order, 'id'>),
      }));
      onData(orders);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, 'orders');
      } catch (wrapped: any) {
        onError(wrapped);
      }
    }
  );
}

export async function cancelCustomerPendingOrder(
  orderId: string,
  uid: string,
  targetDb: Firestore = db
): Promise<void> {
  const orderRef = doc(targetDb, 'orders', orderId);
  try {
    await runTransaction(targetDb, async (tx) => {
      const snap = await tx.get(orderRef);
      if (!snap.exists()) throw new DomainValidationError('Order not found.');
      const data = snap.data() as Omit<Order, 'id'>;
      if (data.userId !== uid) throw new DomainValidationError('Unauthorized to cancel this order.');
      if (data.status !== 'pending') {
        throw new DomainValidationError('Only pending orders can be cancelled.');
      }
      const nextHistory = [
        ...(data.statusHistory || []).slice(-24),
        { status: 'cancelled' as OrderStatus, at: Timestamp.now(), by: uid },
      ];
      tx.update(orderRef, {
        status: 'cancelled',
        statusHistory: nextHistory,
        updatedAt: serverTimestamp(),
      });
    });
  } catch (error) {
    if (error instanceof DomainValidationError) throw error;
    handleFirestoreError(error, OperationType.UPDATE, `orders/${orderId}`);
  }
}

// ==========================================
// NOTIFICATIONS (REALTIME LISTENER)
// ==========================================

export function subscribeNotifications(
  uid: string,
  onData: (items: AppNotification[]) => void,
  onError: (err: Error) => void,
  targetDb: Firestore = db
): Unsubscribe {
  const q = query(
    collection(targetDb, 'notifications'),
    where('userId', '==', uid),
    orderBy('createdAt', 'desc'),
    limit(PAGE_SIZE)
  );
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<AppNotification, 'id'>),
      }));
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, 'notifications');
      } catch (wrapped: any) {
        onError(wrapped);
      }
    }
  );
}

export async function markNotificationRead(notificationId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'notifications', notificationId), { read: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `notifications/${notificationId}`);
  }
}

export async function markAllNotificationsRead(items: AppNotification[]): Promise<void> {
  const unread = items.filter((n) => !n.read);
  if (unread.length === 0) return;
  try {
    const batch = writeBatch(db);
    unread.forEach((n) => {
      batch.update(doc(db, 'notifications', n.id), { read: true });
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, 'notifications');
  }
}

// ==========================================
// REVIEWS (DELIVERED ORDERS ONLY)
// ==========================================

export async function fetchProductReviews(
  productId: string,
  targetDb: Firestore = db
): Promise<Review[]> {
  try {
    const q = query(
      collection(targetDb, 'reviews'),
      where('productId', '==', productId),
      orderBy('createdAt', 'desc'),
      limit(PAGE_SIZE)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Review, 'id'>) }));
  } catch {
    try {
      const simpleQ = query(
        collection(targetDb, 'reviews'),
        where('productId', '==', productId),
        limit(50)
      );
      const snap = await getDocs(simpleQ);
      const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Review, 'id'>) }));
      return list.sort((a, b) => {
        const at = typeof a.createdAt?.toMillis === 'function' ? a.createdAt.toMillis() : 0;
        const bt = typeof b.createdAt?.toMillis === 'function' ? b.createdAt.toMillis() : 0;
        return bt - at;
      });
    } catch {
      return [];
    }
  }
}

export async function hasProductReviewForOrder(
  orderId: string,
  productId: string,
  targetDb: Firestore = db
): Promise<boolean> {
  const reviewId = `${orderId}_${productId}`;
  try {
    const snap = await getDocFromServer(doc(targetDb, 'reviews', reviewId));
    return snap.exists();
  } catch {
    try {
      const snap = await getDoc(doc(targetDb, 'reviews', reviewId));
      return snap.exists();
    } catch {
      return false;
    }
  }
}

export async function submitProductReview(
  params: {
    productId: string;
    userId: string;
    userName: string;
    orderId: string;
    rating: number;
    comment: string;
  },
  targetDb: Firestore = db
): Promise<Review> {
  const { productId, userId, userName, orderId, rating, comment } = params;
  const safeUserName = (userName.trim() || 'Customer').slice(0, 80);
  const safeComment = comment.trim().slice(0, 1000);
  if (!safeComment) {
    throw new DomainValidationError('Please write a review comment.');
  }
  const reviewId = `${orderId}_${productId}`;
  const reviewRef = doc(targetDb, 'reviews', reviewId);

  let alreadyExists = false;
  try {
    const snap = await getDocFromServer(reviewRef);
    alreadyExists = snap.exists();
  } catch {
    try {
      const snap = await getDoc(reviewRef);
      alreadyExists = snap.exists();
    } catch {
      alreadyExists = false;
    }
  }
  if (alreadyExists) {
    throw new DomainValidationError('You already reviewed this product');
  }

  try {
    await setDoc(reviewRef, {
      productId,
      userId,
      userName: safeUserName,
      orderId,
      rating: Math.min(5, Math.max(1, Math.round(rating))),
      comment: safeComment,
      createdAt: serverTimestamp(),
    });
    return {
      id: reviewId,
      productId,
      userId,
      userName: safeUserName,
      orderId,
      rating,
      comment: safeComment,
      createdAt: new Date(),
    };
  } catch (error) {
    if (error instanceof DomainValidationError) throw error;
    handleFirestoreError(error, OperationType.CREATE, `reviews/${reviewId}`);
  }
}

// ==========================================
// ADMIN OPERATIONS
// ==========================================

export function subscribeAdminOrders(
  statusFilter: OrderStatus | 'all',
  onData: (orders: Order[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const q =
    statusFilter === 'all'
      ? query(collection(db, 'orders'), orderBy('createdAt', 'desc'), limit(PAGE_SIZE))
      : query(
          collection(db, 'orders'),
          where('status', '==', statusFilter),
          orderBy('createdAt', 'desc'),
          limit(PAGE_SIZE)
        );
  return onSnapshot(
    q,
    (snap) => {
      const orders = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<Order, 'id'>),
      }));
      onData(orders);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, 'orders');
      } catch (wrapped: any) {
        onError(wrapped);
      }
    }
  );
}

const STATUS_NOTIFICATION_COPY: Record<OrderStatus, { title: string; body: (num: string) => string }> = {
  pending: {
    title: 'Order Placed',
    body: (num) => `Your order ${num} is pending confirmation from Askari Solar.`,
  },
  confirmed: {
    title: 'Order Confirmed',
    body: (num) => `Your order ${num} has been confirmed and is entering preparation.`,
  },
  packed: {
    title: 'Order Packed',
    body: (num) => `Your solar equipment for order ${num} is packed and ready for dispatch.`,
  },
  shipped: {
    title: 'Order Shipped',
    body: (num) => `Your order ${num} is on the way! Keep cash ready for COD delivery.`,
  },
  delivered: {
    title: 'Order Delivered',
    body: (num) => `Order ${num} has been delivered. Thank you for choosing Askari Solar!`,
  },
  cancelled: {
    title: 'Order Cancelled',
    body: (num) => `Order ${num} has been cancelled. Call Askari support for assistance.`,
  },
};

export async function adminUpdateOrderStatus(params: {
  orderId: string;
  nextStatus: OrderStatus;
  adminUid: string;
}): Promise<void> {
  const { orderId, nextStatus, adminUid } = params;
  const orderRef = doc(db, 'orders', orderId);

  let targetUserId = '';
  let orderNumber = '';
  let statusActuallyChanged = false;

  try {
    await runTransaction(db, async (tx) => {
      const orderSnap = await tx.get(orderRef);
      if (!orderSnap.exists()) throw new DomainValidationError('Order not found.');

      const orderData = orderSnap.data() as Omit<Order, 'id'>;
      targetUserId = orderData.userId;
      orderNumber = orderData.orderNumber;

      // Guard against duplicate clicks / idempotent Confirm
      if (orderData.status === nextStatus) {
        return;
      }
      if (orderData.status === 'cancelled' || orderData.status === 'delivered') {
        throw new DomainValidationError(`Cannot change a ${orderData.status} order.`);
      }
      if (nextStatus === 'confirmed' && orderData.status !== 'pending') {
        throw new DomainValidationError('Only pending orders can be confirmed.');
      }

      let nextStockDeducted = Boolean(orderData.stockDeducted);
      const shouldDeduct = nextStatus === 'confirmed' && !nextStockDeducted;
      const shouldRestore = nextStatus === 'cancelled' && nextStockDeducted;

      // Aggregate quantities by productId so duplicate lines never overwrite each other
      const qtyByProduct = new Map<string, { qty: number; name: string }>();
      for (const item of orderData.items || []) {
        if (!item?.productId || item.qty <= 0) continue;
        const prev = qtyByProduct.get(item.productId);
        qtyByProduct.set(item.productId, {
          qty: (prev?.qty || 0) + Math.floor(item.qty),
          name: item.name || prev?.name || 'Product',
        });
      }

      // IMPORTANT: Firestore transactions require ALL reads before ANY writes
      const stockWrites: { ref: ReturnType<typeof doc>; newStock: number }[] = [];

      if (shouldDeduct || shouldRestore) {
        const productEntries = Array.from(qtyByProduct.entries());
        const productRefs = productEntries.map(([pid]) => doc(db, 'products', pid));
        const productSnaps = await Promise.all(productRefs.map((ref) => tx.get(ref)));

        for (let idx = 0; idx < productEntries.length; idx++) {
          const [, info] = productEntries[idx];
          const pRef = productRefs[idx];
          const pSnap = productSnaps[idx];

          if (shouldDeduct) {
            if (!pSnap.exists()) {
              throw new DomainValidationError(
                `Cannot confirm order: "${info.name}" no longer exists in catalog.`
              );
            }
            const curStock = Math.max(0, Math.round(Number(pSnap.data()?.stock || 0)));
            if (curStock < info.qty) {
              throw new DomainValidationError(
                `Insufficient stock for ${info.name}: only ${curStock} available, ${info.qty} requested.`
              );
            }
            const newStock = Math.max(0, curStock - info.qty);
            stockWrites.push({ ref: pRef, newStock });
          } else if (shouldRestore && pSnap.exists()) {
            const curStock = Math.max(0, Math.round(Number(pSnap.data()?.stock || 0)));
            const newStock = Math.max(0, curStock + info.qty);
            stockWrites.push({ ref: pRef, newStock });
          }
        }
      }

      // Execute all writes after all reads succeed
      for (const write of stockWrites) {
        tx.update(write.ref, {
          stock: write.newStock,
          inStock: write.newStock > 0,
          updatedAt: serverTimestamp(),
        });
      }

      if (shouldDeduct) nextStockDeducted = true;
      if (shouldRestore) nextStockDeducted = false;

      const nextHistory = [
        ...(orderData.statusHistory || []).slice(-24),
        { status: nextStatus, at: Timestamp.now(), by: adminUid },
      ];

      tx.update(orderRef, {
        status: nextStatus,
        stockDeducted: nextStockDeducted,
        statusHistory: nextHistory,
        updatedAt: serverTimestamp(),
      });
      statusActuallyChanged = true;
    });

    if (statusActuallyChanged && targetUserId) {
      try {
        const copy = STATUS_NOTIFICATION_COPY[nextStatus];
        await addDoc(collection(db, 'notifications'), {
          userId: targetUserId,
          title: copy.title.slice(0, 120),
          body: copy.body(orderNumber).slice(0, 500),
          orderId,
          read: false,
          createdAt: serverTimestamp(),
        });
      } catch (notifErr) {
        console.warn('Non-blocking notification creation failed:', notifErr);
      }
    }
  } catch (error) {
    if (error instanceof DomainValidationError) throw error;
    handleFirestoreError(error, OperationType.UPDATE, `orders/${orderId}`);
  }
}

export async function adminTogglePaymentCollected(
  orderId: string,
  collected: boolean
): Promise<void> {
  try {
    await updateDoc(doc(db, 'orders', orderId), {
      'payment.status': collected ? 'collected' : 'pending',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `orders/${orderId}`);
  }
}

export async function adminSaveProduct(params: {
  product: Omit<Product, 'id' | 'createdAt' | 'updatedAt' | 'discountPercent' | 'searchKeywords' | 'ratingAvg' | 'ratingCount'>;
  existingProduct?: Product | null;
  adminUid: string;
}): Promise<string> {
  const { product, existingProduct, adminUid } = params;
  const name = product.name.trim().slice(0, 140);
  const brand = product.brand.trim().slice(0, 60);
  const categoryId = product.categoryId.trim().slice(0, 60);
  const description = (product.description || '').trim().slice(0, 2000);
  const warranty = (product.warranty || '').trim().slice(0, 200);
  if (
    typeof product.price !== 'number' ||
    !Number.isInteger(product.price) ||
    product.price <= 0
  ) {
    throw new DomainValidationError('Product price must be a whole integer greater than PKR 0.');
  }
  const price = product.price;
  const oldPrice = product.oldPrice ? Math.max(0, Math.round(Number(product.oldPrice))) : 0;
  const discountPercent = Math.min(99, Math.max(0, calculateDiscountPercent(price, oldPrice)));
  const stock = Math.max(0, Math.round(Number(product.stock) || 0));
  const inStock = Boolean(product.inStock) && stock > 0;
  const isActive = Boolean(product.isActive);
  const isFeatured = Boolean(product.isFeatured);
  const images = (product.images || [])
    .map((u) => (typeof u === 'string' ? u.trim().slice(0, 500) : ''))
    .filter((u) => Boolean(u) && isSafeMediaUrl(u))
    .slice(0, 10);
  const features = (product.features || [])
    .map((f) => (typeof f === 'string' ? f.trim() : ''))
    .filter(Boolean)
    .slice(0, 20);
  const specs: Record<string, string> = {};
  Object.entries(product.specs || {}).forEach(([k, v]) => {
    const cleanK = String(k).trim();
    const cleanV = String(v).trim();
    if (cleanK && cleanV) specs[cleanK] = cleanV;
  });

  if (name.length < 2 || brand.length < 1 || categoryId.length < 1) {
    throw new DomainValidationError('Product name, brand, and category are required.');
  }

  const searchKeywords = buildSearchKeywords(name, brand, categoryId).slice(0, 30);

  const cleanPayload = {
    name,
    brand,
    categoryId,
    description,
    price,
    oldPrice,
    discountPercent,
    images,
    specs,
    features,
    warranty,
    stock,
    inStock,
    isActive,
    isFeatured,
    searchKeywords,
  };

  try {
    if (existingProduct) {
      const pRef = doc(db, 'products', existingProduct.id);
      let existsInFirestore = true;
      try {
        const existingSnap = await getDocFromServer(pRef);
        existsInFirestore = existingSnap.exists();
      } catch {
        const existingSnap = await getDoc(pRef).catch(() => null);
        existsInFirestore = existingSnap ? existingSnap.exists() : true;
      }

      if (existsInFirestore) {
        await updateDoc(pRef, {
          ...cleanPayload,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(pRef, {
          ...cleanPayload,
          ratingAvg: existingProduct.ratingAvg ?? 5.0,
          ratingCount: existingProduct.ratingCount ?? 0,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      const prevPrice = Math.max(0, Math.round(Number(existingProduct.price) || 0));
      if (prevPrice !== price) {
        await addDoc(collection(db, 'products', existingProduct.id, 'priceHistory'), {
          oldPrice: prevPrice,
          newPrice: price,
          changedBy: adminUid,
          changedAt: serverTimestamp(),
        });
      }
      return existingProduct.id;
    } else {
      const pRef = await addDoc(collection(db, 'products'), {
        ...cleanPayload,
        ratingAvg: 5.0,
        ratingCount: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return pRef.id;
    }
  } catch (error) {
    if (error instanceof DomainValidationError) throw error;
    handleFirestoreError(error, OperationType.WRITE, 'products');
  }
}

export async function adminQuickUpdatePrice(params: {
  product: Product;
  newPrice: number;
  adminUid: string;
}): Promise<void> {
  const { product, newPrice, adminUid } = params;
  if (
    typeof newPrice !== 'number' ||
    !Number.isInteger(newPrice) ||
    newPrice <= 0
  ) {
    throw new DomainValidationError('Price must be a whole integer greater than PKR 0.');
  }
  const rounded = newPrice;
  const prevPrice = Math.max(0, Math.round(Number(product.price) || 0));
  if (rounded === prevPrice) return;
  const oldPriceInt = Math.max(0, Math.round(Number(product.oldPrice) || 0));
  const discountPercent = Math.min(
    99,
    Math.max(0, calculateDiscountPercent(rounded, oldPriceInt))
  );

  try {
    await updateDoc(doc(db, 'products', product.id), {
      price: rounded,
      discountPercent,
      updatedAt: serverTimestamp(),
    });
    await addDoc(collection(db, 'products', product.id, 'priceHistory'), {
      oldPrice: prevPrice,
      newPrice: rounded,
      changedBy: adminUid,
      changedAt: serverTimestamp(),
    });
  } catch (error) {
    if (error instanceof DomainValidationError) throw error;
    handleFirestoreError(error, OperationType.UPDATE, `products/${product.id}`);
  }
}

export async function adminUpdateProductFlags(
  productId: string,
  updates: Partial<Pick<Product, 'isActive' | 'inStock' | 'stock'>>
): Promise<void> {
  const payload: Record<string, any> = { updatedAt: serverTimestamp() };
  if (typeof updates.isActive === 'boolean') payload.isActive = updates.isActive;
  if (typeof updates.stock === 'number') {
    const cleanStock = Math.max(0, Math.round(updates.stock));
    payload.stock = cleanStock;
    payload.inStock = cleanStock > 0 && (updates.inStock ?? true);
  } else if (typeof updates.inStock === 'boolean') {
    payload.inStock = updates.inStock;
  }

  try {
    await updateDoc(doc(db, 'products', productId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `products/${productId}`);
  }
}

export async function adminHardDeleteProduct(productId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'products', productId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `products/${productId}`);
  }
}

export async function adminFetchPriceHistory(productId: string): Promise<PriceHistoryEntry[]> {
  try {
    const q = query(
      collection(db, 'products', productId, 'priceHistory'),
      orderBy('changedAt', 'desc'),
      limit(20)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<PriceHistoryEntry, 'id'>),
    }));
  } catch {
    return [];
  }
}

export async function adminSaveCategory(
  category: Omit<Category, 'id'>,
  categoryId?: string
): Promise<string> {
  const name = category.name.trim().slice(0, 60);
  if (name.length < 2) {
    throw new DomainValidationError('Category name must be at least 2 characters.');
  }
  const icon = category.icon.trim().slice(0, 500);
  if (icon && !isSafeMediaUrl(icon)) {
    throw new DomainValidationError('Category icon URL must be an https://, http://, or local asset path.');
  }
  const payload: Omit<Category, 'id'> = {
    name,
    icon,
    order: Math.max(0, Math.round(Number(category.order) || 0)),
    isActive: Boolean(category.isActive),
  };
  try {
    let savedId = categoryId || '';
    if (categoryId) {
      await setDoc(doc(db, 'categories', categoryId), payload, { merge: true });
    } else {
      const ref = await addDoc(collection(db, 'categories'), payload);
      savedId = ref.id;
    }
    invalidateCatalogCache();
    return savedId;
  } catch (error) {
    if (error instanceof DomainValidationError) throw error;
    handleFirestoreError(error, OperationType.WRITE, 'categories');
  }
}

export async function adminDeleteCategory(categoryId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'categories', categoryId));
    invalidateCatalogCache();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `categories/${categoryId}`);
  }
}

export async function adminSaveBanner(
  banner: Omit<Banner, 'id'>,
  bannerId?: string
): Promise<string> {
  const title = banner.title.trim().slice(0, 120);
  if (title.length < 2) {
    throw new DomainValidationError('Banner title must be at least 2 characters.');
  }
  const imageUrl = banner.imageUrl.trim().slice(0, 500);
  if (!isSafeMediaUrl(imageUrl)) {
    throw new DomainValidationError('Banner image URL must be a valid https://, http://, or local asset path.');
  }
  const payload: Omit<Banner, 'id'> = {
    imageUrl,
    title,
    subtitle: (banner.subtitle || '').trim().slice(0, 200),
    link: banner.link.trim().slice(0, 128),
    order: Math.max(0, Math.round(Number(banner.order) || 0)),
    isActive: Boolean(banner.isActive),
  };
  try {
    let savedId = bannerId || '';
    if (bannerId) {
      await setDoc(doc(db, 'banners', bannerId), payload, { merge: true });
    } else {
      const ref = await addDoc(collection(db, 'banners'), payload);
      savedId = ref.id;
    }
    invalidateCatalogCache();
    return savedId;
  } catch (error) {
    if (error instanceof DomainValidationError) throw error;
    handleFirestoreError(error, OperationType.WRITE, 'banners');
  }
}

export async function adminDeleteBanner(bannerId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'banners', bannerId));
    invalidateCatalogCache();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `banners/${bannerId}`);
  }
}

export async function adminFetchCustomers(): Promise<UserProfile[]> {
  try {
    const q = query(collection(db, 'users'), orderBy('createdAt', 'desc'), limit(PAGE_SIZE));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      uid: d.id,
      ...(d.data() as Omit<UserProfile, 'uid'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'users');
  }
}

export async function seedInitialDataToFirestore(): Promise<{
  categories: number;
  products: number;
  banners: number;
  deactivated: number;
}> {
  const ops: Array<(batch: ReturnType<typeof writeBatch>) => void> = [];

  for (const cat of SEED_CATEGORIES) {
    const { id, ...rest } = cat;
    ops.push((batch) => batch.set(doc(db, 'categories', id), rest, { merge: true }));
  }

  for (const banner of SEED_BANNERS) {
    const { id, ...rest } = banner;
    ops.push((batch) => batch.set(doc(db, 'banners', id), rest, { merge: true }));
  }

  for (const prod of SEED_PRODUCTS) {
    const { id, createdAt, updatedAt, ...rest } = prod;
    ops.push((batch) =>
      batch.set(
        doc(db, 'products', id),
        {
          ...rest,
          oldPrice: prod.oldPrice ?? 0,
          discountPercent: prod.discountPercent ?? 0,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      )
    );
  }

  // Mark any non-official / legacy dummy products in Firestore as unavailable & out-of-stock
  let deactivated = 0;
  try {
    const existingSnap = await getDocsFromServer(collection(db, 'products')).catch(() =>
      getDocs(collection(db, 'products'))
    );
    existingSnap.docs.forEach((docSnap) => {
      if (OFFICIAL_PRODUCT_IDS.has(docSnap.id)) return;
      const data = docSnap.data();
      const needsDeactivate =
        data?.isActive !== false || data?.inStock !== false || Number(data?.stock || 0) > 0;
      if (needsDeactivate) {
        deactivated++;
        ops.push((batch) =>
          batch.update(doc(db, 'products', docSnap.id), {
            isActive: false,
            inStock: false,
            stock: 0,
            updatedAt: serverTimestamp(),
          })
        );
      }
    });
  } catch {
    // Non-fatal if initial collection query fails; official catalog upsert still runs
  }

  const counterRef = doc(db, 'meta', 'orderCounter');
  try {
    const counterSnap = await getDocFromServer(counterRef);
    if (!counterSnap.exists()) {
      ops.push((batch) => batch.set(counterRef, { last: 100245 }));
    }
  } catch {
    try {
      const counterSnap = await getDoc(counterRef);
      if (!counterSnap.exists()) {
        ops.push((batch) => batch.set(counterRef, { last: 100245 }));
      }
    } catch {
      ops.push((batch) => batch.set(counterRef, { last: 100245 }));
    }
  }

  try {
    const CHUNK_SIZE = 400;
    for (let i = 0; i < ops.length; i += CHUNK_SIZE) {
      const batch = writeBatch(db);
      ops.slice(i, i + CHUNK_SIZE).forEach((fn) => fn(batch));
      await batch.commit();
    }
    invalidateCatalogCache();
    return {
      categories: SEED_CATEGORIES.length,
      products: SEED_PRODUCTS.length,
      banners: SEED_BANNERS.length,
      deactivated,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'seed');
  }
}
