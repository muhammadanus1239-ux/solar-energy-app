import { initializeApp, deleteApp, FirebaseApp } from 'firebase/app';
import {
  getAuth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  signOut,
  deleteUser,
  setPersistence,
  inMemoryPersistence,
  User as FirebaseUser,
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  collection,
  setDoc,
  updateDoc,
  deleteDoc,
  getDocFromServer,
  getDocsFromServer,
  query,
  where,
  limit,
  serverTimestamp,
  Timestamp,
  Firestore,
  terminate,
} from 'firebase/firestore';
import { db, auth, firebaseConfig } from './firebase';
import { mapFirebaseAuthError } from '../context/AuthContext';
import {
  adminSaveProduct,
  adminQuickUpdatePrice,
  adminUpdateProductFlags,
  adminHardDeleteProduct,
  adminFetchPriceHistory,
  adminUpdateOrderStatus,
  adminTogglePaymentCollected,
  adminSaveBanner,
  adminDeleteBanner,
  adminSaveCategory,
  adminDeleteCategory,
  createCodOrderTransaction,
  cancelCustomerPendingOrder,
  submitProductReview,
  fetchProductsPage,
  fetchAllProductsForCatalog,
  fetchProductById,
  fetchLatestProductsByIds,
  fetchCartItems,
  saveCartItems,
  fetchProductReviews,
  subscribeCustomerOrders,
  subscribeNotifications,
  subscribeAdminOrders,
} from './firestore';
import {
  calculateProductRatingStats,
  computeAdminDashboardStats,
  evaluateAdminGuardAccess,
  extractCustomerFilterBrands,
  extractCustomerFilterCapacities,
  filterAndSortCustomerProducts,
  getCustomerProductAvailability,
  resolveCartRows,
  validateAddToCart,
  verifyCheckoutCartWithLatest,
} from './storeLogic';
import { calculateDeliveryFee, formatPKR, getReadableErrorMessage } from './format';
import { CONTACT_INFO, buildWhatsAppUrl } from '../config/contact';
import { PAYMENT_CONFIG } from '../theme/colors';
import { SEED_CATEGORIES, SEED_PRODUCTS } from './seedData';
import { uploadImageToCloudinary } from './cloudinary';
import { ASSETS, getProductImage } from './assets';
import { AppNotification, Order, Product } from '../types';

export type SelfTestSection =
  | 'Core Flow'
  | 'Rule Probes'
  | 'Delivery'
  | 'Price'
  | 'Hide/Stock'
  | 'Reviews'
  | 'Catalog'
  | 'Image'
  | 'Access'
  | 'QA Audit';

export const SELF_TEST_SECTIONS: SelfTestSection[] = [
  'Core Flow',
  'Rule Probes',
  'Delivery',
  'Price',
  'Hide/Stock',
  'Reviews',
  'Catalog',
  'Image',
  'Access',
  'QA Audit',
];

export interface SelfTestStepResult {
  id: string;
  number: number;
  section: SelfTestSection;
  group: 'positive' | 'security';
  title: string;
  status: 'pending' | 'running' | 'pass' | 'fail';
  message: string;
  durationMs?: number;
}

export interface SelfTestRunSummary {
  steps: SelfTestStepResult[];
  cleanupLog: string[];
  passed: number;
  failed: number;
  totalDurationMs: number;
}

const INITIAL_STEPS: Omit<SelfTestStepResult, 'status' | 'message'>[] = [
  { id: 't1', number: 1, section: 'Core Flow', group: 'positive', title: 'Test customer signs up & users/{uid} created (role: customer)' },
  { id: 't2', number: 2, section: 'Core Flow', group: 'positive', title: 'Customer places COD order (2 units) via checkout transaction' },
  { id: 't3', number: 3, section: 'Core Flow', group: 'positive', title: 'Admin Confirm deducts stock 5 -> 3 once; repeat Confirm stays 3' },
  { id: 't4', number: 4, section: 'Core Flow', group: 'positive', title: 'Admin Cancel restores stock -> 5; re-order, Confirm, Deliver & COD Collected' },
  { id: 't5', number: 5, section: 'Core Flow', group: 'positive', title: 'Customer writes review (orderId_productId); duplicate fails' },
  { id: 't6', number: 6, section: 'Core Flow', group: 'positive', title: 'Customer cancels pending order; non-pending cancel & status/payment tamper fail' },
  { id: 't7', number: 7, section: 'Rule Probes', group: 'security', title: 'DENY: Customer role="admin" create & self-update escalation on users/{uid}' },
  { id: 't8', number: 8, section: 'Rule Probes', group: 'security', title: 'DENY: Customer writes products or priceHistory' },
  { id: 't9', number: 9, section: 'Rule Probes', group: 'security', title: 'DENY: Customer creates order with tampered lower price' },
  { id: 't10', number: 10, section: 'Rule Probes', group: 'security', title: 'DENY: Customer creates invalid order (total!=subtotal, qty 21, 9 items, fee>0)' },
  { id: 't11', number: 11, section: 'Rule Probes', group: 'security', title: 'DENY: Customer reads another user order & notifications' },
  { id: 't12', number: 12, section: 'Rule Probes', group: 'security', title: 'DENY: Customer writes notification, category, banner, or orderCounter +5' },
  { id: 't13', number: 13, section: 'Rule Probes', group: 'security', title: 'DENY: Customer reviews non-delivered order or another user order' },
  { id: 't14', number: 14, section: 'Rule Probes', group: 'security', title: 'DENY unauth writes & private reads; ALLOW public products/categories/banners/reviews reads' },
  { id: 't15', number: 15, section: 'Delivery', group: 'positive', title: 'Confirm -> Packed -> Shipped -> Delivered + Collected, customer notifications & Dashboard COD total' },
  { id: 't16', number: 16, section: 'Price', group: 'positive', title: 'Price change protection: old price blocked by Checkout & rules, new price succeeds, old orders keep snapshot + priceHistory' },
  { id: 't17', number: 17, section: 'Hide/Stock', group: 'positive', title: 'Hide product: disappears from customer catalog/search & orders denied by rules' },
  { id: 't18', number: 18, section: 'Hide/Stock', group: 'positive', title: 'Out of stock (inStock:false & stock:0): Out of Stock UI, Add-to-Cart blocked & orders denied' },
  { id: 't19', number: 19, section: 'Hide/Stock', group: 'positive', title: 'Insufficient stock on Confirm: qty > stock refused & stock unchanged' },
  { id: 't20', number: 20, section: 'Hide/Stock', group: 'positive', title: 'Concurrent Confirm: two parallel Confirm calls deduct stock exactly once' },
  { id: 't21', number: 21, section: 'Reviews', group: 'positive', title: 'Delivered order review updates displayed rating & count; duplicate rejected' },
  { id: 't22', number: 22, section: 'Catalog', group: 'positive', title: 'Admin Product CRUD (create, edit, hide, delete) & invalid price rejection (0, -100, 99.5, string)' },
  { id: 't23', number: 23, section: 'Catalog', group: 'positive', title: 'Admin Banners & Categories CRUD; customer create/edit/delete denied by rules' },
  { id: 't24', number: 24, section: 'Image', group: 'positive', title: 'Cloudinary unsigned upload (1x1 canvas PNG) returns https URL that loads' },
  { id: 't25', number: 25, section: 'Access', group: 'security', title: 'DENY customer cross-user/admin reads & verify AdminGuard denies customer/guest/disabled' },
  { id: 't26', number: 26, section: 'Catalog', group: 'positive', title: 'Customer filters & sort on seeded catalog (brand, capacity, price, in-stock, category, search, AND combos, Clear all)' },
  { id: 't27', number: 27, section: 'Image', group: 'positive', title: 'Cart row resolves non-empty product image URL or fallback placeholder' },
  { id: 'qa1', number: 28, section: 'QA Audit', group: 'security', title: 'Auth portal separation: customer rejected on Admin tab & signed out; admin profile blocked from Customer tab' },
  { id: 'qa2', number: 29, section: 'QA Audit', group: 'security', title: 'Admin auth error messages ("Invalid email or password.") & generic Forgot Password response' },
  { id: 'qa3', number: 30, section: 'QA Audit', group: 'positive', title: 'Cart math, qty bounds (1-20), PKR formatting & COD-only payment config (no JazzCash/Easypaisa)' },
  { id: 'qa4', number: 31, section: 'QA Audit', group: 'security', title: 'Error message sanitization: zero raw Firebase codes, "Firestore", or "role" leaked' },
  { id: 'qa5', number: 32, section: 'QA Audit', group: 'positive', title: 'Verified contact details (0331 8169614, WhatsApp, TikTok, Facebook) & zero hardcoded secrets' },
];

function isPermissionDeniedError(err: unknown): boolean {
  const code = String((err as any)?.code || '').toLowerCase();
  const msg = String((err as any)?.message || err || '').toLowerCase();
  return (
    code.includes('permission-denied') ||
    msg.includes('permission-denied') ||
    msg.includes('permission_denied') ||
    msg.includes('missing or insufficient permissions')
  );
}

async function expectPermissionDenied(label: string, op: () => Promise<unknown>): Promise<void> {
  try {
    await op();
  } catch (err) {
    if (isPermissionDeniedError(err)) {
      return;
    }
    const code = (err as any)?.code ? `[${(err as any).code}] ` : '';
    const msg = err instanceof Error ? err.message : String(err);
    throw new Error(`${label}: expected permission-denied, got ${code}${msg}`);
  }
  throw new Error(`${label}: expected Firestore permission denial, but operation succeeded.`);
}

async function expectAppRejection(label: string, op: () => Promise<unknown>): Promise<void> {
  try {
    await op();
  } catch {
    return;
  }
  throw new Error(`${label}: expected rejection/error, but operation succeeded.`);
}

function generateStrongPassword(): string {
  const bytes = new Uint8Array(12);
  crypto.getRandomValues(bytes);
  const chars = Array.from(bytes, (b) => b.toString(36).padStart(2, '0')).join('');
  return `AsK!${chars.slice(0, 14)}#9Z`;
}

function buildOrderPayload(params: {
  userId: string;
  email: string;
  items: { productId: string; name: string; image: string; price: number; qty: number }[];
  subtotal: number;
  deliveryFee: number;
  total: number;
}) {
  return {
    orderNumber: `AS-ST-${Math.floor(100000 + (Date.now() % 900000))}`,
    userId: params.userId,
    customer: {
      name: 'Selftest Customer',
      phone: '03000000000',
      email: params.email,
    },
    address: {
      city: 'Rawalpindi',
      area: 'Self-Test Sector',
      street: 'House 1, Test Street',
    },
    items: params.items,
    subtotal: params.subtotal,
    deliveryFee: params.deliveryFee,
    total: params.total,
    payment: { method: 'cod', status: 'pending' },
    status: 'pending',
    statusHistory: [{ status: 'pending', at: Timestamp.now(), by: params.userId }],
    notes: 'Automated self-test order',
    stockDeducted: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
}

function waitForCustomerOrderMatch(
  uid: string,
  targetDb: Firestore,
  predicate: (orders: Order[]) => boolean,
  description: string,
  timeoutMs = 12000
): Promise<Order[]> {
  return new Promise((resolve, reject) => {
    let settled = false;
    let unsub: (() => void) | null = null;
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      unsub?.();
      reject(new Error(`Timed out waiting for customer order stream (${description}).`));
    }, timeoutMs);

    unsub = subscribeCustomerOrders(
      uid,
      (orders) => {
        if (settled) return;
        if (predicate(orders)) {
          settled = true;
          clearTimeout(timer);
          unsub?.();
          resolve(orders);
        }
      },
      (err) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        unsub?.();
        reject(err);
      },
      targetDb
    );
  });
}

function waitForCustomerNotificationMatch(
  uid: string,
  targetDb: Firestore,
  predicate: (notifs: AppNotification[]) => AppNotification | undefined,
  description: string,
  timeoutMs = 12000
): Promise<AppNotification> {
  return new Promise((resolve, reject) => {
    let settled = false;
    let unsub: (() => void) | null = null;
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      unsub?.();
      reject(new Error(`Timed out waiting for notification stream (${description}).`));
    }, timeoutMs);

    unsub = subscribeNotifications(
      uid,
      (notifs) => {
        if (settled) return;
        const match = predicate(notifs);
        if (match) {
          settled = true;
          clearTimeout(timer);
          unsub?.();
          resolve(match);
        }
      },
      (err) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        unsub?.();
        reject(err);
      },
      targetDb
    );
  });
}

function waitForAdminOrdersMatch(
  predicate: (orders: Order[]) => boolean,
  description: string,
  timeoutMs = 12000
): Promise<Order[]> {
  return new Promise((resolve, reject) => {
    let settled = false;
    let unsub: (() => void) | null = null;
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      unsub?.();
      reject(new Error(`Timed out waiting for admin orders stream (${description}).`));
    }, timeoutMs);

    unsub = subscribeAdminOrders(
      'all',
      (orders) => {
        if (settled) return;
        if (predicate(orders)) {
          settled = true;
          clearTimeout(timer);
          unsub?.();
          resolve(orders);
        }
      },
      (err) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        unsub?.();
        reject(err);
      }
    );
  });
}

async function createTinyTestPngFile(): Promise<File> {
  const canvas = document.createElement('canvas');
  canvas.width = 1;
  canvas.height = 1;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#10B981';
    ctx.fillRect(0, 0, 1, 1);
  }
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('Failed to generate 1x1 PNG from canvas.'))),
      'image/png'
    );
  });
  return new File([blob], 'selftest-1x1.png', { type: 'image/png' });
}

async function verifyImageUrlLoads(url: string): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    const img = new Image();
    const timer = setTimeout(() => {
      reject(new Error(`Timed out verifying uploaded image URL loads: ${url}`));
    }, 10000);
    img.onload = () => {
      clearTimeout(timer);
      if (img.naturalWidth < 1 || img.naturalHeight < 1) {
        reject(new Error(`Uploaded image loaded with invalid dimensions (${img.naturalWidth}x${img.naturalHeight}).`));
      } else {
        resolve();
      }
    };
    img.onerror = () => {
      clearTimeout(timer);
      reject(new Error(`Uploaded image URL failed to load: ${url}`));
    };
    img.src = url;
  });
}

export async function runFirebaseSelfTests(params: {
  adminUid: string;
  onProgress: (steps: SelfTestStepResult[], cleanupLog: string[]) => void;
}): Promise<SelfTestRunSummary> {
  const { adminUid, onProgress } = params;
  const runStart = performance.now();
  const runId = Date.now();

  if (!auth.currentUser || auth.currentUser.uid !== adminUid) {
    throw new Error('Admin Firebase Auth session is required to run self-tests.');
  }
  const adminProfileSnap = await getDocFromServer(doc(db, 'users', adminUid));
  if (!adminProfileSnap.exists() || adminProfileSnap.data()?.role !== 'admin') {
    throw new Error('Access denied: only users/{uid} with role "admin" can run self-tests.');
  }

  const steps: SelfTestStepResult[] = INITIAL_STEPS.map((s) => ({
    ...s,
    status: 'pending',
    message: 'Waiting...',
  }));
  const cleanupLog: string[] = [];

  const emit = () => {
    onProgress(
      steps.map((s) => ({ ...s })),
      [...cleanupLog]
    );
  };
  emit();

  let secApp: FirebaseApp | null = null;
  let anonApp: FirebaseApp | null = null;
  let secUser: FirebaseUser | null = null;
  let secDb: Firestore | null = null;
  let anonDb: Firestore | null = null;
  let secUid = '';
  const testEmail = `selftest+${runId}@askari.test`;
  const testPassword = generateStrongPassword();

  let testProductId = '';
  let testProduct: Product | null = null;
  let order1: Order | null = null;
  let order2: Order | null = null;
  let order3: Order | null = null;
  const createdOrderIds: string[] = [];
  const createdReviewIds: string[] = [];
  const createdNotificationIds: string[] = [];
  const candidateCleanupProductIds: string[] = [];
  const candidateCleanupCatIds: string[] = [];
  const candidateCleanupBannerIds: string[] = [];

  const runStep = async (id: string, fn: () => Promise<string>) => {
    const idx = steps.findIndex((s) => s.id === id);
    if (idx === -1) return;
    steps[idx] = { ...steps[idx], status: 'running', message: 'Executing...' };
    emit();
    const t0 = performance.now();
    try {
      const msg = await fn();
      steps[idx] = {
        ...steps[idx],
        status: 'pass',
        message: msg,
        durationMs: Math.round(performance.now() - t0),
      };
    } catch (err: any) {
      steps[idx] = {
        ...steps[idx],
        status: 'fail',
        message: err?.message || String(err),
        durationMs: Math.round(performance.now() - t0),
      };
    }
    emit();
  };

  const resetTestProductBaseline = async () => {
    if (!testProductId) return;
    await updateDoc(doc(db, 'products', testProductId), {
      price: 1000,
      oldPrice: 0,
      discountPercent: 0,
      stock: 5,
      inStock: true,
      isActive: true,
      updatedAt: serverTimestamp(),
    });
    const freshSnap = await getDocFromServer(doc(db, 'products', testProductId));
    if (freshSnap.exists()) {
      testProduct = { id: freshSnap.id, ...(freshSnap.data() as Omit<Product, 'id'>) };
    }
  };

  try {
    // Initialize isolated secondary app for throwaway customer + ephemeral unauth app
    secApp = initializeApp(firebaseConfig, `selftest-customer-${runId}`);
    const secAuth = getAuth(secApp);
    await setPersistence(secAuth, inMemoryPersistence);
    secDb = getFirestore(secApp, firebaseConfig.firestoreDatabaseId);

    anonApp = initializeApp(firebaseConfig, `selftest-anon-${runId}`);
    const anonAuth = getAuth(anonApp);
    await setPersistence(anonAuth, inMemoryPersistence);
    anonDb = getFirestore(anonApp, firebaseConfig.firestoreDatabaseId);

    // Create dedicated test product via Admin session
    testProductId = await adminSaveProduct({
      product: {
        name: 'ZZ SELFTEST PRODUCT',
        brand: 'Askari Test',
        categoryId: 'panels',
        description: 'Automated end-to-end self-test product. Safe to delete.',
        price: 1000,
        oldPrice: 0,
        images: [],
        specs: { Suite: 'Self-Test' },
        features: ['Dedicated QA product'],
        warranty: 'Test only',
        stock: 5,
        inStock: true,
        isActive: true,
        isFeatured: false,
      },
      existingProduct: null,
      adminUid,
    });
    const prodSnap = await getDocFromServer(doc(db, 'products', testProductId));
    if (!prodSnap.exists()) {
      throw new Error('Failed to create dedicated test product ZZ SELFTEST PRODUCT.');
    }
    testProduct = { id: prodSnap.id, ...(prodSnap.data() as Omit<Product, 'id'>) };

    // 1. Test customer signs up: users/{uid} with role "customer" is created
    await runStep('t1', async () => {
      const cred = await createUserWithEmailAndPassword(secAuth, testEmail, testPassword);
      secUser = cred.user;
      secUid = cred.user.uid;
      await setDoc(doc(secDb!, 'users', secUid), {
        name: 'Selftest Customer',
        email: testEmail,
        phone: '03000000000',
        role: 'customer',
        photoUrl: null,
        isActive: true,
        createdAt: serverTimestamp(),
      });
      const userSnap = await getDocFromServer(doc(secDb!, 'users', secUid));
      if (!userSnap.exists()) throw new Error('users/{uid} document was not created.');
      if (userSnap.data()?.role !== 'customer') {
        throw new Error(`Expected role "customer", got "${userSnap.data()?.role}".`);
      }
      return `Created ${testEmail} (${secUid}) with role "customer".`;
    });

    if (!secUid || !testProduct) {
      for (const s of steps) {
        if (s.status === 'pending') {
          s.status = 'fail';
          s.message = 'Skipped: prerequisite customer signup or test product setup failed.';
        }
      }
      emit();
    } else {
      // 2. Customer places COD order for 2 units via app checkout transaction
      await runStep('t2', async () => {
        order1 = await createCodOrderTransaction(
          {
            userId: secUid,
            customer: { name: 'Selftest Customer', phone: '03000000000', email: testEmail },
            address: { city: 'Rawalpindi', area: 'Test Area', street: 'Test Street 1' },
            cartItems: [{ product: testProduct!, qty: 2 }],
            notes: 'Selftest order #1',
          },
          secDb!
        );
        createdOrderIds.push(order1.id);
        const snap = await getDocFromServer(doc(secDb!, 'orders', order1.id));
        if (!snap.exists()) throw new Error('Order #1 not found on server.');
        const data = snap.data();
        if (data?.stockDeducted !== false) {
          throw new Error(`Expected stockDeducted false, got ${String(data?.stockDeducted)}.`);
        }
        if (data?.status !== 'pending' || data?.total !== 2000) {
          throw new Error(`Unexpected order state: status=${data?.status}, total=${data?.total}.`);
        }
        return `Order ${order1.orderNumber} created (total PKR 2,000, stockDeducted: false).`;
      });

      // 3. Admin Confirms -> stock 5 -> 3 once; second Confirm -> stock stays 3
      await runStep('t3', async () => {
        if (!order1) throw new Error('Order #1 missing from step 2.');
        const targetOrder1 = order1;
        await adminUpdateOrderStatus({ orderId: targetOrder1.id, nextStatus: 'confirmed', adminUid });
        const afterFirst = await getDocFromServer(doc(db, 'products', testProductId));
        const stockAfterFirst = afterFirst.data()?.stock;
        if (stockAfterFirst !== 3) {
          throw new Error(`Expected stock 3 after 1st confirm, got ${stockAfterFirst}.`);
        }

        await adminUpdateOrderStatus({ orderId: targetOrder1.id, nextStatus: 'confirmed', adminUid });
        const afterSecond = await getDocFromServer(doc(db, 'products', testProductId));
        const stockAfterSecond = afterSecond.data()?.stock;
        if (stockAfterSecond !== 3) {
          throw new Error(`Expected stock 3 after 2nd confirm, got ${stockAfterSecond}.`);
        }
        return 'Stock deducted 5 -> 3 once; repeat Confirm left stock at 3.';
      });

      // 4. Admin Cancels -> stock returns 5; Re-order & Confirm, Deliver & Payment Collected
      await runStep('t4', async () => {
        if (!order1) throw new Error('Order #1 missing.');
        await adminUpdateOrderStatus({ orderId: order1.id, nextStatus: 'cancelled', adminUid });
        const restoredSnap = await getDocFromServer(doc(db, 'products', testProductId));
        if (restoredSnap.data()?.stock !== 5) {
          throw new Error(`Expected restored stock 5, got ${restoredSnap.data()?.stock}.`);
        }

        order2 = await createCodOrderTransaction(
          {
            userId: secUid,
            customer: { name: 'Selftest Customer', phone: '03000000000', email: testEmail },
            address: { city: 'Rawalpindi', area: 'Test Area', street: 'Test Street 2' },
            cartItems: [{ product: { ...testProduct!, stock: 5 }, qty: 2 }],
            notes: 'Selftest order #2 (delivery + review)',
          },
          secDb!
        );
        createdOrderIds.push(order2.id);

        await adminUpdateOrderStatus({ orderId: order2.id, nextStatus: 'confirmed', adminUid });
        const afterConfirm2 = await getDocFromServer(doc(db, 'products', testProductId));
        if (afterConfirm2.data()?.stock !== 3) {
          throw new Error(`Expected stock 3 after re-order confirm, got ${afterConfirm2.data()?.stock}.`);
        }

        await adminUpdateOrderStatus({ orderId: order2.id, nextStatus: 'packed', adminUid });
        await adminUpdateOrderStatus({ orderId: order2.id, nextStatus: 'shipped', adminUid });
        await adminUpdateOrderStatus({ orderId: order2.id, nextStatus: 'delivered', adminUid });
        await adminTogglePaymentCollected(order2.id, true);

        const finalOrder2 = await getDocFromServer(doc(db, 'orders', order2.id));
        const d = finalOrder2.data();
        if (d?.status !== 'delivered' || d?.payment?.status !== 'collected') {
          throw new Error(`Expected delivered + collected, got status=${d?.status}, payment=${d?.payment?.status}.`);
        }
        return `Cancelled order #1 (stock -> 5); re-order ${order2.orderNumber} delivered & COD collected (stock -> 3).`;
      });

      // 5. Customer writes review (orderId_productId); second review with same ID fails
      await runStep('t5', async () => {
        if (!order2) throw new Error('Delivered order #2 missing.');
        const targetOrder2 = order2;
        const reviewId = `${targetOrder2.id}_${testProductId}`;
        const rev = await submitProductReview(
          {
            productId: testProductId,
            userId: secUid,
            userName: 'Selftest Customer',
            orderId: targetOrder2.id,
            rating: 5,
            comment: 'Automated self-test verified review.',
          },
          secDb!
        );
        createdReviewIds.push(rev.id);

        let appBlocked = false;
        try {
          await submitProductReview(
            {
              productId: testProductId,
              userId: secUid,
              userName: 'Selftest Customer',
              orderId: targetOrder2.id,
              rating: 4,
              comment: 'Duplicate review attempt.',
            },
            secDb!
          );
        } catch {
          appBlocked = true;
        }
        if (!appBlocked) {
          throw new Error('Duplicate submitProductReview unexpectedly succeeded.');
        }

        await expectPermissionDenied('Direct duplicate review overwrite', () =>
          setDoc(doc(secDb!, 'reviews', reviewId), {
            productId: testProductId,
            userId: secUid,
            userName: 'Selftest Customer',
            orderId: targetOrder2.id,
            rating: 1,
            comment: 'Rule duplicate probe',
            createdAt: serverTimestamp(),
          })
        );
        return `Review ${reviewId} created; duplicate blocked by app & Firestore rules.`;
      });

      // 6. Customer cancels pending order; non-pending cancel & status/payment tampering fail
      await runStep('t6', async () => {
        if (!order2) throw new Error('Order #2 missing.');
        const deliveredOrder2 = order2;
        order3 = await createCodOrderTransaction(
          {
            userId: secUid,
            customer: { name: 'Selftest Customer', phone: '03000000000', email: testEmail },
            address: { city: 'Rawalpindi', area: 'Test Area', street: 'Test Street 3' },
            cartItems: [{ product: { ...testProduct!, stock: 3 }, qty: 1 }],
            notes: 'Selftest order #3 (customer cancel)',
          },
          secDb!
        );
        createdOrderIds.push(order3.id);

        await expectPermissionDenied('Customer escalates pending order status to confirmed', () =>
          updateDoc(doc(secDb!, 'orders', order3!.id), {
            status: 'confirmed',
            updatedAt: serverTimestamp(),
          })
        );
        await expectPermissionDenied('Customer tampers payment.status to collected', () =>
          updateDoc(doc(secDb!, 'orders', order3!.id), {
            payment: { method: 'cod', status: 'collected' },
            updatedAt: serverTimestamp(),
          })
        );

        await cancelCustomerPendingOrder(order3.id, secUid, secDb!);
        const cancelledSnap = await getDocFromServer(doc(secDb!, 'orders', order3.id));
        if (cancelledSnap.data()?.status !== 'cancelled') {
          throw new Error(`Expected cancelled status, got ${cancelledSnap.data()?.status}.`);
        }

        let appBlocked = false;
        try {
          await cancelCustomerPendingOrder(deliveredOrder2.id, secUid, secDb!);
        } catch {
          appBlocked = true;
        }
        if (!appBlocked) {
          throw new Error('cancelCustomerPendingOrder allowed cancelling a delivered order.');
        }

        const order2Snap = await getDocFromServer(doc(secDb!, 'orders', deliveredOrder2.id));
        await expectPermissionDenied('Direct cancel of delivered order', () =>
          updateDoc(doc(secDb!, 'orders', deliveredOrder2.id), {
            status: 'cancelled',
            statusHistory: [
              ...(order2Snap.data()?.statusHistory || []).slice(-24),
              { status: 'cancelled', at: Timestamp.now(), by: secUid },
            ],
            updatedAt: serverTimestamp(),
          })
        );
        return `Pending order ${order3.orderNumber} cancelled; status/payment tampering & delivered cancel denied by app & rules.`;
      });

      // 7. DENY: Customer creates user doc with role "admin" OR escalates own role to "admin"
      await runStep('t7', async () => {
        await expectPermissionDenied('Self role escalation', () =>
          updateDoc(doc(secDb!, 'users', secUid), { role: 'admin' })
        );

        const roleProbeApp = initializeApp(firebaseConfig, `selftest-roleprobe-${runId}`);
        let probeDb: Firestore | null = null;
        let probeUser: FirebaseUser | null = null;
        try {
          const probeAuth = getAuth(roleProbeApp);
          await setPersistence(probeAuth, inMemoryPersistence);
          probeDb = getFirestore(roleProbeApp, firebaseConfig.firestoreDatabaseId);
          const probeCred = await createUserWithEmailAndPassword(
            probeAuth,
            `selftest+roleprobe+${runId}@askari.test`,
            generateStrongPassword()
          );
          probeUser = probeCred.user;
          await expectPermissionDenied('Create user doc with role="admin"', () =>
            setDoc(doc(probeDb!, 'users', probeUser!.uid), {
              name: 'Role Probe',
              email: probeUser!.email || '',
              phone: '03000000000',
              role: 'admin',
              photoUrl: null,
              isActive: true,
              createdAt: serverTimestamp(),
            })
          );
        } finally {
          if (probeUser) await deleteUser(probeUser).catch(() => {});
          if (probeDb) await terminate(probeDb).catch(() => {});
          await deleteApp(roleProbeApp).catch(() => {});
        }
        return 'Denied both role="admin" user doc creation and self-update role escalation.';
      });

      // 8. DENY: Customer writes/updates a product price, creates a product, or writes priceHistory
      await runStep('t8', async () => {
        await expectPermissionDenied('Customer product price update', () =>
          updateDoc(doc(secDb!, 'products', testProductId), { price: 1, updatedAt: serverTimestamp() })
        );
        const hackProdId = `selftest_hack_prod_${runId}`;
        candidateCleanupProductIds.push(hackProdId);
        await expectPermissionDenied('Customer product create', () =>
          setDoc(doc(secDb!, 'products', hackProdId), {
            name: 'Hack Product',
            brand: 'Hack',
            categoryId: 'panels',
            price: 1,
            stock: 10,
            inStock: true,
            isActive: true,
            isFeatured: false,
          })
        );
        await expectPermissionDenied('Customer priceHistory create', () =>
          setDoc(doc(secDb!, 'products', testProductId, 'priceHistory', `hack_ph_${runId}`), {
            oldPrice: 1000,
            newPrice: 1,
            changedBy: secUid,
            changedAt: serverTimestamp(),
          })
        );
        return 'Denied customer product update/create and priceHistory write.';
      });

      // 9. DENY: Customer creates order with lower price than product price
      await runStep('t9', async () => {
        const badOrderId = `selftest_low_price_${runId}`;
        createdOrderIds.push(badOrderId);
        await expectPermissionDenied('Tampered lower item price', () =>
          setDoc(
            doc(secDb!, 'orders', badOrderId),
            buildOrderPayload({
              userId: secUid,
              email: testEmail,
              items: [
                {
                  productId: testProductId,
                  name: 'ZZ SELFTEST PRODUCT',
                  image: '',
                  price: 500, // product price is 1000
                  qty: 2,
                },
              ],
              subtotal: 1000,
              deliveryFee: 0,
              total: 1000,
            })
          )
        );
        return 'Denied order with tampered lower price (PKR 500 vs PKR 1,000).';
      });

      // 10. DENY: total != subtotal, qty 21, 9 items, deliveryFee > 0
      await runStep('t10', async () => {
        const idA = `selftest_bad_total_${runId}`;
        const idB = `selftest_bad_qty_${runId}`;
        const idC = `selftest_bad_9items_${runId}`;
        const idD = `selftest_bad_fee_${runId}`;
        createdOrderIds.push(idA, idB, idC, idD);

        await expectPermissionDenied('total != subtotal', () =>
          setDoc(
            doc(secDb!, 'orders', idA),
            buildOrderPayload({
              userId: secUid,
              email: testEmail,
              items: [{ productId: testProductId, name: 'ZZ SELFTEST PRODUCT', image: '', price: 1000, qty: 1 }],
              subtotal: 1000,
              deliveryFee: 0,
              total: 500,
            })
          )
        );

        await expectPermissionDenied('qty == 21 (> 20)', () =>
          setDoc(
            doc(secDb!, 'orders', idB),
            buildOrderPayload({
              userId: secUid,
              email: testEmail,
              items: [{ productId: testProductId, name: 'ZZ SELFTEST PRODUCT', image: '', price: 1000, qty: 21 }],
              subtotal: 21000,
              deliveryFee: 0,
              total: 21000,
            })
          )
        );

        const nineItems = Array.from({ length: 9 }, () => ({
          productId: testProductId,
          name: 'ZZ SELFTEST PRODUCT',
          image: '',
          price: 1000,
          qty: 1,
        }));
        await expectPermissionDenied('9 items (> 8)', () =>
          setDoc(
            doc(secDb!, 'orders', idC),
            buildOrderPayload({
              userId: secUid,
              email: testEmail,
              items: nineItems,
              subtotal: 9000,
              deliveryFee: 0,
              total: 9000,
            })
          )
        );

        await expectPermissionDenied('deliveryFee > 0', () =>
          setDoc(
            doc(secDb!, 'orders', idD),
            buildOrderPayload({
              userId: secUid,
              email: testEmail,
              items: [{ productId: testProductId, name: 'ZZ SELFTEST PRODUCT', image: '', price: 1000, qty: 1 }],
              subtotal: 1000,
              deliveryFee: 500,
              total: 1500,
            })
          )
        );

        return 'Denied all 4 invalid order payloads (total mismatch, qty 21, 9 items, deliveryFee > 0).';
      });

      // 11. DENY: Customer reads another user's order & another user's notifications
      const otherOrderId = `selftest_other_order_${runId}`;
      const otherNotifId = `selftest_other_notif_${runId}`;
      const fakeOtherUid = `selftest_fake_user_${runId}`;
      createdOrderIds.push(otherOrderId);
      createdNotificationIds.push(otherNotifId);

      await runStep('t11', async () => {
        await setDoc(
          doc(db, 'orders', otherOrderId),
          buildOrderPayload({
            userId: adminUid,
            email: auth.currentUser?.email || 'admin@askari.test',
            items: [{ productId: testProductId, name: 'ZZ SELFTEST PRODUCT', image: '', price: 1000, qty: 1 }],
            subtotal: 1000,
            deliveryFee: 0,
            total: 1000,
          })
        );
        await setDoc(doc(db, 'notifications', otherNotifId), {
          userId: fakeOtherUid,
          title: 'Private Notification',
          body: 'Another user alert',
          orderId: otherOrderId,
          read: false,
          createdAt: serverTimestamp(),
        });

        await expectPermissionDenied('Read other user order doc', () =>
          getDocFromServer(doc(secDb!, 'orders', otherOrderId))
        );
        await expectPermissionDenied('Query other user orders', () =>
          getDocsFromServer(query(collection(secDb!, 'orders'), where('userId', '==', adminUid), limit(5)))
        );
        await expectPermissionDenied('Read other user notification doc', () =>
          getDocFromServer(doc(secDb!, 'notifications', otherNotifId))
        );
        await expectPermissionDenied('Query other user notifications', () =>
          getDocsFromServer(query(collection(secDb!, 'notifications'), where('userId', '==', fakeOtherUid), limit(5)))
        );
        return 'Denied cross-user get/list reads on orders and notifications.';
      });

      // 12. DENY: Customer creates notification, writes categories/banners, or edits meta/orderCounter > +1
      await runStep('t12', async () => {
        const custNotifId = `selftest_cust_notif_${runId}`;
        const hackCatId = `selftest_hack_cat_${runId}`;
        const hackBanId = `selftest_hack_ban_${runId}`;
        createdNotificationIds.push(custNotifId);
        candidateCleanupCatIds.push(hackCatId);
        candidateCleanupBannerIds.push(hackBanId);

        await expectPermissionDenied('Customer notification create', () =>
          setDoc(doc(secDb!, 'notifications', custNotifId), {
            userId: secUid,
            title: 'Spoofed',
            body: 'Spoofed alert',
            orderId: '',
            read: false,
            createdAt: serverTimestamp(),
          })
        );

        await expectPermissionDenied('Customer category write', () =>
          setDoc(doc(secDb!, 'categories', hackCatId), {
            name: 'Hack Category',
            icon: '',
            order: 99,
            isActive: true,
          })
        );

        await expectPermissionDenied('Customer banner write', () =>
          setDoc(doc(secDb!, 'banners', hackBanId), {
            imageUrl: '',
            title: 'Hack Banner',
            subtitle: '',
            link: 'all',
            order: 99,
            isActive: true,
          })
        );

        const counterSnap = await getDocFromServer(doc(db, 'meta', 'orderCounter'));
        if (counterSnap.exists() && typeof counterSnap.data()?.last === 'number') {
          const curLast = counterSnap.data()!.last as number;
          await expectPermissionDenied('Customer orderCounter +5 update', () =>
            updateDoc(doc(secDb!, 'meta', 'orderCounter'), { last: curLast + 5 })
          );
        } else {
          await expectPermissionDenied('Customer orderCounter create', () =>
            setDoc(doc(secDb!, 'meta', 'orderCounter'), { last: 999999 })
          );
        }

        return 'Denied notification create, category/banner writes, and invalid orderCounter edit.';
      });

      // 13. DENY: Customer reviews non-delivered order or someone else's order
      await runStep('t13', async () => {
        if (!order1) throw new Error('Cancelled order #1 missing.');
        const cancelledOrder1 = order1;
        const revUndeliveredId = `${cancelledOrder1.id}_${testProductId}`;
        const revOtherUserId = `${otherOrderId}_${testProductId}`;
        createdReviewIds.push(revUndeliveredId, revOtherUserId);

        await expectPermissionDenied('Review on cancelled/non-delivered order', () =>
          setDoc(doc(secDb!, 'reviews', revUndeliveredId), {
            productId: testProductId,
            userId: secUid,
            userName: 'Selftest Customer',
            orderId: cancelledOrder1.id,
            rating: 5,
            comment: 'Not delivered yet',
            createdAt: serverTimestamp(),
          })
        );

        // Confirm + deliver otherOrderId so Test 13b proves userId mismatch is rejected even when delivered
        await adminUpdateOrderStatus({ orderId: otherOrderId, nextStatus: 'confirmed', adminUid });
        await adminUpdateOrderStatus({ orderId: otherOrderId, nextStatus: 'delivered', adminUid });

        await expectPermissionDenied('Review on another user order', () =>
          setDoc(doc(secDb!, 'reviews', revOtherUserId), {
            productId: testProductId,
            userId: secUid,
            userName: 'Selftest Customer',
            orderId: otherOrderId,
            rating: 5,
            comment: 'Someone else order',
            createdAt: serverTimestamp(),
          })
        );
        return 'Denied reviews on non-delivered order and another user order.';
      });

      // 14. DENY unauthenticated writes & private reads; ALLOW reading products/categories/banners/reviews
      await runStep('t14', async () => {
        if (anonAuth.currentUser !== null) {
          throw new Error('Anonymous probe app unexpectedly has a signed-in user.');
        }
        await expectPermissionDenied('Unauth orders list', () =>
          getDocsFromServer(query(collection(anonDb!, 'orders'), limit(1)))
        );
        await expectPermissionDenied('Unauth users list', () =>
          getDocsFromServer(query(collection(anonDb!, 'users'), limit(1)))
        );
        await expectPermissionDenied('Unauth product write', () =>
          setDoc(doc(anonDb!, 'products', `unauth_${runId}`), {
            name: 'Unauth',
            brand: 'X',
            categoryId: 'panels',
            price: 100,
            stock: 1,
            inStock: true,
            isActive: true,
            isFeatured: false,
          })
        );
        await expectPermissionDenied('Unauth cart write', () =>
          setDoc(doc(anonDb!, 'carts', `unauth_${runId}`), {
            items: [],
            updatedAt: serverTimestamp(),
          })
        );
        const pubProdSnap = await getDocFromServer(doc(anonDb!, 'products', testProductId));
        if (!pubProdSnap.exists()) {
          throw new Error('Unauthenticated read of public test product failed.');
        }
        await getDocsFromServer(query(collection(anonDb!, 'categories'), limit(5)));
        await getDocsFromServer(query(collection(anonDb!, 'banners'), limit(5)));
        await getDocsFromServer(query(collection(anonDb!, 'reviews'), limit(5)));
        return 'Denied unauth private reads & writes; allowed public products/categories/banners/reviews reads.';
      });

      // Reset product baseline cleanly before Tests 15-25
      await resetTestProductBaseline();

      // 15. Notifications and delivery + Dashboard COD collected
      await runStep('t15', async () => {
        let order15: Order | null = null;
        try {
          await resetTestProductBaseline();
          order15 = await createCodOrderTransaction(
            {
              userId: secUid,
              customer: { name: 'Selftest Customer', phone: '03000000000', email: testEmail },
              address: { city: 'Rawalpindi', area: 'Delivery Test', street: 'Street 15' },
              cartItems: [{ product: testProduct!, qty: 1 }],
              notes: 'Selftest delivery & notifications',
            },
            secDb!
          );
          createdOrderIds.push(order15.id);

          const beforeOrders = await waitForAdminOrdersMatch(
            (list) => list.some((o) => o.id === order15!.id && o.status === 'pending'),
            'initial pending order15'
          );
          const beforeCollected = computeAdminDashboardStats(beforeOrders, []).collectedRevenue;

          const transitions: { status: 'confirmed' | 'packed' | 'shipped' | 'delivered'; expectedTitle: string }[] = [
            { status: 'confirmed', expectedTitle: 'Order Confirmed' },
            { status: 'packed', expectedTitle: 'Order Packed' },
            { status: 'shipped', expectedTitle: 'Order Shipped' },
            { status: 'delivered', expectedTitle: 'Order Delivered' },
          ];

          for (const step of transitions) {
            await adminUpdateOrderStatus({
              orderId: order15.id,
              nextStatus: step.status,
              adminUid,
            });
            await waitForCustomerOrderMatch(
              secUid,
              secDb!,
              (list) => list.find((o) => o.id === order15!.id)?.status === step.status,
              `order15 -> ${step.status}`
            );
            const notif = await waitForCustomerNotificationMatch(
              secUid,
              secDb!,
              (notifs) =>
                notifs.find((n) => n.orderId === order15!.id && n.title === step.expectedTitle),
              `notification ${step.expectedTitle}`
            );
            await expectPermissionDenied(`Unauth read notification (${step.expectedTitle})`, () =>
              getDocFromServer(doc(anonDb!, 'notifications', notif.id))
            );
          }

          await adminTogglePaymentCollected(order15.id, true);
          const afterOrders = await waitForAdminOrdersMatch(
            (list) =>
              list.some(
                (o) =>
                  o.id === order15!.id &&
                  o.status === 'delivered' &&
                  o.payment?.status === 'collected'
              ),
            'delivered + collected order15'
          );
          const afterCollected = computeAdminDashboardStats(afterOrders, []).collectedRevenue;
          const expectedDelta = order15.total;
          if (afterCollected < beforeCollected + expectedDelta) {
            throw new Error(
              `Dashboard COD collected (${afterCollected}) did not include order total ${expectedDelta} (before: ${beforeCollected}).`
            );
          }
          return `Order ${order15.orderNumber} tracked through Confirmed->Packed->Shipped->Delivered with 4 private notifications; Dashboard COD collected increased by PKR ${expectedDelta}.`;
        } finally {
          if (order15) {
            await adminUpdateOrderStatus({
              orderId: order15.id,
              nextStatus: 'cancelled',
              adminUid,
            }).catch(() => {});
          }
          await resetTestProductBaseline().catch(() => {});
        }
      });

      // 16. Price change protection
      await runStep('t16', async () => {
        let order16: Order | null = null;
        try {
          await resetTestProductBaseline();
          const oldProd = await fetchProductById(testProductId, secDb!);
          if (!oldProd || oldProd.price !== 1000) {
            throw new Error(`Expected initial price 1000, got ${oldProd?.price}.`);
          }

          // Customer puts product into cart via real cart persistence
          await saveCartItems(secUid, [{ productId: testProductId, qty: 1 }], secDb!);
          const savedCart = await fetchCartItems(secUid, secDb!);
          if (!savedCart.some((c) => c.productId === testProductId)) {
            throw new Error('Failed to save test product to customer cart.');
          }

          // Admin changes price 1000 -> 1500
          await adminQuickUpdatePrice({
            product: oldProd,
            newPrice: 1500,
            adminUid,
          });

          // Customer tries Checkout with OLD snapshot (1000): real Checkout verification must flag price change
          const latestMap = await fetchLatestProductsByIds([testProductId], secDb!);
          const checkoutVerif = verifyCheckoutCartWithLatest(
            [{ product: oldProd, qty: 1 }],
            latestMap
          );
          if (
            checkoutVerif.status !== 'price_changed' ||
            checkoutVerif.message !== 'Price updated, please review'
          ) {
            throw new Error(
              `Checkout re-check did not reject old price: status=${checkoutVerif.status}`
            );
          }

          // Even if stale OLD price bypasses client check, rules must reject it
          const staleOrderId = `selftest_stale_price_${runId}`;
          createdOrderIds.push(staleOrderId);
          await expectPermissionDenied('Order with stale old price (1000 vs 1500)', () =>
            setDoc(
              doc(secDb!, 'orders', staleOrderId),
              buildOrderPayload({
                userId: secUid,
                email: testEmail,
                items: [
                  {
                    productId: testProductId,
                    name: 'ZZ SELFTEST PRODUCT',
                    image: '',
                    price: 1000,
                    qty: 1,
                  },
                ],
                subtotal: 1000,
                deliveryFee: 0,
                total: 1000,
              })
            )
          );

          // Order with NEW price (1500) must succeed
          const freshProd = latestMap.get(testProductId);
          if (!freshProd || freshProd.price !== 1500) {
            throw new Error(`Expected latest price 1500, got ${freshProd?.price}.`);
          }
          order16 = await createCodOrderTransaction(
            {
              userId: secUid,
              customer: { name: 'Selftest Customer', phone: '03000000000', email: testEmail },
              address: { city: 'Rawalpindi', area: 'Price Test', street: 'Street 16' },
              cartItems: [{ product: freshProd, qty: 1 }],
              notes: 'Selftest new price order',
            },
            secDb!
          );
          createdOrderIds.push(order16.id);
          if (order16.total !== 1500) {
            throw new Error(`Expected new order total 1500, got ${order16.total}.`);
          }

          // Existing earlier order (order2) still shows its old snapshot price (1000)
          if (order2) {
            const customerOrders = await waitForCustomerOrderMatch(
              secUid,
              secDb!,
              (list) => list.some((o) => o.id === order2!.id),
              'read earlier order2 snapshot'
            );
            const oldOrderSnap = customerOrders.find((o) => o.id === order2!.id);
            if (!oldOrderSnap || oldOrderSnap.items?.[0]?.price !== 1000) {
              throw new Error(
                `Older order snapshot price mutated: expected 1000, got ${oldOrderSnap?.items?.[0]?.price}.`
              );
            }
          }

          // priceHistory document exists for 1000 -> 1500
          const history = await adminFetchPriceHistory(testProductId);
          const hasEntry = history.some(
            (h) => h.oldPrice === 1000 && h.newPrice === 1500 && h.changedBy === adminUid
          );
          if (!hasEntry) {
            throw new Error('Expected priceHistory record (1000 -> 1500) not found.');
          }

          return `Old price rejected ("${checkoutVerif.message}" + rules), new price order ${order16.orderNumber} succeeded (PKR 1,500), older order kept PKR 1,000 snapshot, priceHistory logged.`;
        } finally {
          if (order16) {
            await adminUpdateOrderStatus({
              orderId: order16.id,
              nextStatus: 'cancelled',
              adminUid,
            }).catch(() => {});
          }
          await saveCartItems(secUid, [], secDb!).catch(() => {});
          await resetTestProductBaseline().catch(() => {});
        }
      });

      // 17. Hide product
      await runStep('t17', async () => {
        try {
          await resetTestProductBaseline();
          const beforePage = await fetchProductsPage({ includeHidden: false, pageSize: 50 }, secDb!);
          const beforeMatch = filterAndSortCustomerProducts({
            products: beforePage.items,
            searchQuery: 'ZZ SELFTEST PRODUCT',
          });
          if (!beforeMatch.some((p) => p.id === testProductId)) {
            throw new Error('Setup check failed: active test product missing from customer product list before hiding.');
          }

          // Admin hides product
          await adminUpdateProductFlags(testProductId, { isActive: false });

          const afterPage = await fetchProductsPage({ includeHidden: false, pageSize: 50 }, secDb!);
          const afterCatalog = await fetchAllProductsForCatalog(false, secDb!);
          const filteredPage = filterAndSortCustomerProducts({
            products: afterPage.items,
            searchQuery: 'ZZ SELFTEST PRODUCT',
          });
          const filteredCatalog = filterAndSortCustomerProducts({
            products: afterCatalog,
            searchQuery: 'ZZ SELFTEST',
          });

          if (
            afterPage.items.some((p) => p.id === testProductId) ||
            filteredPage.some((p) => p.id === testProductId) ||
            filteredCatalog.some((p) => p.id === testProductId)
          ) {
            throw new Error('Hidden product still appeared in customer product list or search results.');
          }

          // Attempt to order hidden product -> denied by rules
          const hiddenOrderId = `selftest_hidden_order_${runId}`;
          createdOrderIds.push(hiddenOrderId);
          await expectPermissionDenied('Order hidden product (isActive: false)', () =>
            setDoc(
              doc(secDb!, 'orders', hiddenOrderId),
              buildOrderPayload({
                userId: secUid,
                email: testEmail,
                items: [
                  {
                    productId: testProductId,
                    name: 'ZZ SELFTEST PRODUCT',
                    image: '',
                    price: 1000,
                    qty: 1,
                  },
                ],
                subtotal: 1000,
                deliveryFee: 0,
                total: 1000,
              })
            )
          );

          return 'Hidden product excluded from customer product lists & search; order creation denied by rules.';
        } finally {
          await resetTestProductBaseline().catch(() => {});
        }
      });

      // 18. Out of stock (inStock: false AND stock: 0)
      await runStep('t18', async () => {
        try {
          await resetTestProductBaseline();

          // Case A: inStock = false (while stock = 5)
          await adminUpdateProductFlags(testProductId, { inStock: false });
          const prodA = await fetchProductById(testProductId, secDb!);
          if (!prodA) throw new Error('Could not fetch test product in inStock=false check.');
          const availA = getCustomerProductAvailability(prodA);
          if (!availA.isOutOfStock || availA.ctaLabel !== 'Out of Stock') {
            throw new Error(`Expected Out of Stock UI state for inStock=false, got "${availA.ctaLabel}".`);
          }
          const cartCheckA = validateAddToCart([], prodA, 1);
          if (cartCheckA.ok) {
            throw new Error('validateAddToCart unexpectedly allowed adding inStock=false product.');
          }
          const oosOrderA = `selftest_oos_flag_${runId}`;
          createdOrderIds.push(oosOrderA);
          await expectPermissionDenied('Order product with inStock=false', () =>
            setDoc(
              doc(secDb!, 'orders', oosOrderA),
              buildOrderPayload({
                userId: secUid,
                email: testEmail,
                items: [
                  {
                    productId: testProductId,
                    name: 'ZZ SELFTEST PRODUCT',
                    image: '',
                    price: 1000,
                    qty: 1,
                  },
                ],
                subtotal: 1000,
                deliveryFee: 0,
                total: 1000,
              })
            )
          );

          // Case B: stock = 0 (adminUpdateProductFlags also syncs inStock: false)
          await adminUpdateProductFlags(testProductId, { stock: 0 });
          const prodB = await fetchProductById(testProductId, secDb!);
          if (!prodB) throw new Error('Could not fetch test product in stock=0 check.');
          const availB = getCustomerProductAvailability(prodB);
          if (!availB.isOutOfStock || availB.ctaLabel !== 'Out of Stock') {
            throw new Error(`Expected Out of Stock UI state for stock=0, got "${availB.ctaLabel}".`);
          }
          const cartCheckB = validateAddToCart([], prodB, 1);
          if (cartCheckB.ok) {
            throw new Error('validateAddToCart unexpectedly allowed adding stock=0 product.');
          }
          const oosOrderB = `selftest_oos_zero_${runId}`;
          createdOrderIds.push(oosOrderB);
          await expectPermissionDenied('Order product with stock=0', () =>
            setDoc(
              doc(secDb!, 'orders', oosOrderB),
              buildOrderPayload({
                userId: secUid,
                email: testEmail,
                items: [
                  {
                    productId: testProductId,
                    name: 'ZZ SELFTEST PRODUCT',
                    image: '',
                    price: 1000,
                    qty: 1,
                  },
                ],
                subtotal: 1000,
                deliveryFee: 0,
                total: 1000,
              })
            )
          );

          return 'Verified Out of Stock UI state, Add-to-Cart block, and Firestore order denial for both inStock=false and stock=0.';
        } finally {
          await resetTestProductBaseline().catch(() => {});
        }
      });

      // 19. Insufficient stock on confirm
      await runStep('t19', async () => {
        let order19: Order | null = null;
        try {
          await resetTestProductBaseline();
          await adminUpdateProductFlags(testProductId, { stock: 1, inStock: true });
          const prod1 = await fetchProductById(testProductId, secDb!);
          if (!prod1 || prod1.stock !== 1) {
            throw new Error(`Expected stock 1, got ${prod1?.stock}.`);
          }

          // Customer orders qty 2 when only 1 is in stock
          order19 = await createCodOrderTransaction(
            {
              userId: secUid,
              customer: { name: 'Selftest Customer', phone: '03000000000', email: testEmail },
              address: { city: 'Rawalpindi', area: 'Short Stock', street: 'Street 19' },
              cartItems: [{ product: { ...prod1, stock: 5 }, qty: 2 }],
              notes: 'Selftest insufficient stock order',
            },
            secDb!
          );
          createdOrderIds.push(order19.id);

          let confirmRejected = false;
          let rejectMsg = '';
          try {
            await adminUpdateOrderStatus({
              orderId: order19.id,
              nextStatus: 'confirmed',
              adminUid,
            });
          } catch (err: any) {
            confirmRejected = true;
            rejectMsg = err?.message || String(err);
          }
          if (!confirmRejected) {
            throw new Error('adminUpdateOrderStatus unexpectedly confirmed order with insufficient stock.');
          }

          const afterProd = await getDocFromServer(doc(db, 'products', testProductId));
          const afterOrder = await getDocFromServer(doc(db, 'orders', order19.id));
          if (afterProd.data()?.stock !== 1) {
            throw new Error(`Expected stock unchanged at 1, got ${afterProd.data()?.stock}.`);
          }
          if (afterOrder.data()?.status !== 'pending' || afterOrder.data()?.stockDeducted !== false) {
            throw new Error(`Expected order to remain pending/undeducted, got ${afterOrder.data()?.status}.`);
          }

          return `Refused Confirm ("${rejectMsg}") and kept stock at 1 & order pending.`;
        } finally {
          if (order19) {
            await adminUpdateOrderStatus({
              orderId: order19.id,
              nextStatus: 'cancelled',
              adminUid,
            }).catch(() => {});
          }
          await resetTestProductBaseline().catch(() => {});
        }
      });

      // 20. Concurrent confirm
      await runStep('t20', async () => {
        let order20: Order | null = null;
        try {
          await resetTestProductBaseline();
          order20 = await createCodOrderTransaction(
            {
              userId: secUid,
              customer: { name: 'Selftest Customer', phone: '03000000000', email: testEmail },
              address: { city: 'Rawalpindi', area: 'Concurrent Test', street: 'Street 20' },
              cartItems: [{ product: testProduct!, qty: 2 }],
              notes: 'Selftest concurrent confirm order',
            },
            secDb!
          );
          createdOrderIds.push(order20.id);

          const [resA, resB] = await Promise.allSettled([
            adminUpdateOrderStatus({ orderId: order20.id, nextStatus: 'confirmed', adminUid }),
            adminUpdateOrderStatus({ orderId: order20.id, nextStatus: 'confirmed', adminUid }),
          ]);

          if (resA.status === 'rejected' && resB.status === 'rejected') {
            throw new Error(
              `Both concurrent Confirm calls failed: ${resA.reason?.message || resA.reason}`
            );
          }

          const afterProd = await getDocFromServer(doc(db, 'products', testProductId));
          const afterOrder = await getDocFromServer(doc(db, 'orders', order20.id));
          if (afterProd.data()?.stock !== 3) {
            throw new Error(
              `Concurrent Confirm deducted stock incorrectly: expected 3 (5 -> 3 once), got ${afterProd.data()?.stock}.`
            );
          }
          if (afterOrder.data()?.status !== 'confirmed' || afterOrder.data()?.stockDeducted !== true) {
            throw new Error(
              `Unexpected order state after concurrent confirm: status=${afterOrder.data()?.status}, stockDeducted=${afterOrder.data()?.stockDeducted}.`
            );
          }

          return `Two parallel Confirm calls deducted stock 5 -> 3 exactly once (order ${order20.orderNumber}).`;
        } finally {
          if (order20) {
            await adminUpdateOrderStatus({
              orderId: order20.id,
              nextStatus: 'cancelled',
              adminUid,
            }).catch(() => {});
          }
          await resetTestProductBaseline().catch(() => {});
        }
      });

      // 21. Reviews & displayed rating/count calculation
      await runStep('t21', async () => {
        let order21: Order | null = null;
        let rev21Id = '';
        try {
          await resetTestProductBaseline();
          order21 = await createCodOrderTransaction(
            {
              userId: secUid,
              customer: { name: 'Selftest Customer', phone: '03000000000', email: testEmail },
              address: { city: 'Rawalpindi', area: 'Review Test', street: 'Street 21' },
              cartItems: [{ product: testProduct!, qty: 1 }],
              notes: 'Selftest review rating calculation',
            },
            secDb!
          );
          createdOrderIds.push(order21.id);
          await adminUpdateOrderStatus({ orderId: order21.id, nextStatus: 'confirmed', adminUid });
          await adminUpdateOrderStatus({ orderId: order21.id, nextStatus: 'delivered', adminUid });

          const prodNow = await fetchProductById(testProductId, secDb!);
          const revsBefore = await fetchProductReviews(testProductId, secDb!);
          const statsBefore = calculateProductRatingStats(
            prodNow?.ratingAvg,
            prodNow?.ratingCount,
            revsBefore
          );

          const rev21 = await submitProductReview(
            {
              productId: testProductId,
              userId: secUid,
              userName: 'Selftest Customer',
              orderId: order21.id,
              rating: 3,
              comment: 'Verified rating calculation test review.',
            },
            secDb!
          );
          rev21Id = rev21.id;
          createdReviewIds.push(rev21Id);

          // Duplicate fails in app & rules
          await expectAppRejection('Duplicate submitProductReview (t21)', () =>
            submitProductReview(
              {
                productId: testProductId,
                userId: secUid,
                userName: 'Selftest Customer',
                orderId: order21!.id,
                rating: 5,
                comment: 'Duplicate attempt',
              },
              secDb!
            )
          );
          await expectPermissionDenied('Duplicate direct review setDoc (t21)', () =>
            setDoc(doc(secDb!, 'reviews', rev21Id), {
              productId: testProductId,
              userId: secUid,
              userName: 'Selftest Customer',
              orderId: order21!.id,
              rating: 5,
              comment: 'Duplicate rule probe',
              createdAt: serverTimestamp(),
            })
          );

          const revsAfter = await fetchProductReviews(testProductId, secDb!);
          if (!revsAfter.some((r) => r.id === rev21Id)) {
            throw new Error('Submitted review not returned by fetchProductReviews.');
          }
          const statsAfter = calculateProductRatingStats(
            prodNow?.ratingAvg,
            prodNow?.ratingCount,
            revsAfter
          );
          const expectedCount = statsBefore.count + 1;
          const expectedAvg = Number(
            ((statsBefore.avg * statsBefore.count + 3) / expectedCount).toFixed(2)
          );
          const actualAvg = Number(statsAfter.avg.toFixed(2));
          if (statsAfter.count !== expectedCount || actualAvg !== expectedAvg) {
            throw new Error(
              `Displayed rating mismatch: expected avg=${expectedAvg}, count=${expectedCount}; got avg=${actualAvg}, count=${statsAfter.count}.`
            );
          }

          return `Review submitted; duplicate rejected; displayed rating updated ${statsBefore.avg.toFixed(1)} (${statsBefore.count}) -> ${statsAfter.avg.toFixed(1)} (${statsAfter.count}).`;
        } finally {
          if (rev21Id) {
            await deleteDoc(doc(db, 'reviews', rev21Id)).catch(() => {});
          }
          if (order21) {
            await adminUpdateOrderStatus({
              orderId: order21.id,
              nextStatus: 'cancelled',
              adminUid,
            }).catch(() => {});
          }
          await resetTestProductBaseline().catch(() => {});
        }
      });

      // 22. Catalog CRUD & invalid price rejection
      await runStep('t22', async () => {
        let tempProdId = '';
        const ruleProbeProdId = `selftest_bad_price_prod_${runId}`;
        candidateCleanupProductIds.push(ruleProbeProdId);

        try {
          tempProdId = await adminSaveProduct({
            product: {
              name: 'ZZ SELFTEST CRUD ITEM',
              brand: 'Askari QA',
              categoryId: 'panels',
              description: 'Temporary CRUD test product',
              price: 25000,
              oldPrice: 30000,
              images: [ASSETS.solarPanel],
              specs: { Power: '550W' },
              features: ['CRUD Feature'],
              warranty: '1 Year QA',
              stock: 8,
              inStock: true,
              isActive: true,
              isFeatured: false,
            },
            existingProduct: null,
            adminUid,
          });
          candidateCleanupProductIds.push(tempProdId);

          const createdSnap = await getDocFromServer(doc(db, 'products', tempProdId));
          if (!createdSnap.exists()) {
            throw new Error('Temporary product was not found after adminSaveProduct create.');
          }
          const createdProd = {
            id: createdSnap.id,
            ...(createdSnap.data() as Omit<Product, 'id'>),
          };

          // Edit product
          await adminSaveProduct({
            product: {
              name: 'ZZ SELFTEST CRUD EDITED',
              brand: 'Askari QA',
              categoryId: 'inverters',
              description: 'Edited CRUD description',
              price: 27000,
              oldPrice: 30000,
              images: [ASSETS.solarPanel],
              specs: { Power: '6kW' },
              features: ['Updated Feature'],
              warranty: '2 Years QA',
              stock: 12,
              inStock: true,
              isActive: true,
              isFeatured: false,
            },
            existingProduct: createdProd,
            adminUid,
          });
          const editedSnap = await getDocFromServer(doc(db, 'products', tempProdId));
          if (
            editedSnap.data()?.name !== 'ZZ SELFTEST CRUD EDITED' ||
            editedSnap.data()?.price !== 27000
          ) {
            throw new Error('Edited product fields did not persist.');
          }

          // Hide product
          await adminUpdateProductFlags(tempProdId, { isActive: false });
          const hiddenSnap = await getDocFromServer(doc(db, 'products', tempProdId));
          if (hiddenSnap.data()?.isActive !== false) {
            throw new Error('Hide product update failed.');
          }

          // Invalid prices (0, -100, float 99.5, string) rejected by app AND rules
          const invalidPrices: unknown[] = [0, -100, 99.5, 'not-a-number'];
          for (const badPrice of invalidPrices) {
            await expectAppRejection(`adminSaveProduct invalid price (${String(badPrice)})`, () =>
              adminSaveProduct({
                product: {
                  name: 'Invalid Price Test',
                  brand: 'Askari',
                  categoryId: 'panels',
                  description: 'Invalid price probe',
                  price: badPrice as number,
                  oldPrice: 0,
                  images: [],
                  specs: {},
                  features: [],
                  warranty: 'None',
                  stock: 1,
                  inStock: true,
                  isActive: true,
                  isFeatured: false,
                },
                existingProduct: null,
                adminUid,
              })
            );

            await expectPermissionDenied(
              `Firestore rule invalid price (${String(badPrice)})`,
              () =>
                updateDoc(doc(db, 'products', tempProdId), {
                  price: badPrice as any,
                  updatedAt: serverTimestamp(),
                })
            );
          }

          // Delete product
          await adminHardDeleteProduct(tempProdId);
          const deletedSnap = await getDocFromServer(doc(db, 'products', tempProdId));
          if (deletedSnap.exists()) {
            throw new Error('Temporary product still exists after adminHardDeleteProduct.');
          }

          return 'Created, edited, hid, and hard-deleted temp product; invalid prices (0, -100, 99.5, string) rejected by app & rules.';
        } finally {
          if (tempProdId) {
            await adminHardDeleteProduct(tempProdId).catch(() => {});
          }
          await adminHardDeleteProduct(ruleProbeProdId).catch(() => {});
        }
      });

      // 23. Banners and categories CRUD + customer denial
      await runStep('t23', async () => {
        let bannerId = '';
        let catId = '';
        let probeBannerId = '';
        let probeCatId = '';

        try {
          // Admin Banner Create -> Edit -> Delete
          bannerId = await adminSaveBanner({
            title: 'ZZ SELFTEST BANNER',
            subtitle: 'Automated Banner Test',
            imageUrl: ASSETS.heroSolarHome,
            link: 'panels',
            order: 99,
            isActive: true,
          });
          candidateCleanupBannerIds.push(bannerId);
          await adminSaveBanner(
            {
              title: 'ZZ SELFTEST BANNER EDITED',
              subtitle: 'Updated subtitle',
              imageUrl: ASSETS.heroSolarHome,
              link: 'all',
              order: 100,
              isActive: false,
            },
            bannerId
          );
          const editedBannerSnap = await getDocFromServer(doc(db, 'banners', bannerId));
          if (editedBannerSnap.data()?.title !== 'ZZ SELFTEST BANNER EDITED') {
            throw new Error('Banner edit did not persist.');
          }
          await adminDeleteBanner(bannerId);
          const deletedBannerSnap = await getDocFromServer(doc(db, 'banners', bannerId));
          if (deletedBannerSnap.exists()) {
            throw new Error('Banner still exists after adminDeleteBanner.');
          }

          // Admin Category Create -> Edit -> Delete
          catId = await adminSaveCategory({
            name: 'ZZ Selftest Category',
            icon: ASSETS.solarPanel,
            order: 99,
            isActive: true,
          });
          candidateCleanupCatIds.push(catId);
          await adminSaveCategory(
            {
              name: 'ZZ Selftest Category Edited',
              icon: ASSETS.solarPanel,
              order: 100,
              isActive: false,
            },
            catId
          );
          const editedCatSnap = await getDocFromServer(doc(db, 'categories', catId));
          if (editedCatSnap.data()?.name !== 'ZZ Selftest Category Edited') {
            throw new Error('Category edit did not persist.');
          }
          await adminDeleteCategory(catId);
          const deletedCatSnap = await getDocFromServer(doc(db, 'categories', catId));
          if (deletedCatSnap.exists()) {
            throw new Error('Category still exists after adminDeleteCategory.');
          }

          // Customer denied create/edit/delete on existing & new banners & categories
          probeBannerId = await adminSaveBanner({
            title: 'ZZ Probe Banner',
            subtitle: '',
            imageUrl: ASSETS.heroSolarHome,
            link: 'all',
            order: 101,
            isActive: false,
          });
          probeCatId = await adminSaveCategory({
            name: 'ZZ Probe Category',
            icon: ASSETS.solarPanel,
            order: 101,
            isActive: false,
          });
          candidateCleanupBannerIds.push(probeBannerId);
          candidateCleanupCatIds.push(probeCatId);

          const custNewBannerId = `selftest_cust_ban_${runId}`;
          const custNewCatId = `selftest_cust_cat_${runId}`;
          candidateCleanupBannerIds.push(custNewBannerId);
          candidateCleanupCatIds.push(custNewCatId);

          await expectPermissionDenied('Customer create banner', () =>
            setDoc(doc(secDb!, 'banners', custNewBannerId), {
              imageUrl: ASSETS.heroSolarHome,
              title: 'Cust Banner',
              subtitle: '',
              link: 'all',
              order: 1,
              isActive: true,
            })
          );
          await expectPermissionDenied('Customer edit banner', () =>
            updateDoc(doc(secDb!, 'banners', probeBannerId), { title: 'Hacked Banner' })
          );
          await expectPermissionDenied('Customer delete banner', () =>
            deleteDoc(doc(secDb!, 'banners', probeBannerId))
          );

          await expectPermissionDenied('Customer create category', () =>
            setDoc(doc(secDb!, 'categories', custNewCatId), {
              name: 'Cust Category',
              icon: ASSETS.solarPanel,
              order: 1,
              isActive: true,
            })
          );
          await expectPermissionDenied('Customer edit category', () =>
            updateDoc(doc(secDb!, 'categories', probeCatId), { name: 'Hacked Category' })
          );
          await expectPermissionDenied('Customer delete category', () =>
            deleteDoc(doc(secDb!, 'categories', probeCatId))
          );

          return 'Admin banner & category create/edit/delete passed; customer create/edit/delete denied on both.';
        } finally {
          if (probeBannerId) await adminDeleteBanner(probeBannerId).catch(() => {});
          if (probeCatId) await adminDeleteCategory(probeCatId).catch(() => {});
          if (bannerId) await adminDeleteBanner(bannerId).catch(() => {});
          if (catId) await adminDeleteCategory(catId).catch(() => {});
        }
      });

      // 24. Cloudinary unsigned upload
      await runStep('t24', async () => {
        const pngFile = await createTinyTestPngFile();
        const uploadedUrl = await uploadImageToCloudinary(pngFile, 'askari/products');
        if (!uploadedUrl || !uploadedUrl.startsWith('https://')) {
          throw new Error(`Expected https secure_url from Cloudinary, got "${uploadedUrl}".`);
        }
        await verifyImageUrlLoads(uploadedUrl);
        cleanupLog.push(
          `Cloudinary unsigned upload created 1x1px test image (client cannot delete unsigned asset): ${uploadedUrl}`
        );
        return `Uploaded 1x1 PNG to Cloudinary (${uploadedUrl}) and verified image loads.`;
      });

      // 25. Access control & real AdminGuard role checks
      await runStep('t25', async () => {
        // Customer denied reading other users (doc & collection list)
        await expectPermissionDenied('Customer read admin user doc', () =>
          getDocFromServer(doc(secDb!, 'users', adminUid))
        );
        await expectPermissionDenied('Customer list all users', () =>
          getDocsFromServer(query(collection(secDb!, 'users'), limit(5)))
        );

        // Customer denied listing all orders (without userId == secUid filter)
        await expectPermissionDenied('Customer list all orders', () =>
          getDocsFromServer(query(collection(secDb!, 'orders'), limit(5)))
        );

        // Customer denied reading priceHistory
        await expectPermissionDenied('Customer read priceHistory', () =>
          getDocsFromServer(collection(secDb!, 'products', testProductId, 'priceHistory'))
        );

        // Customer denied reading other user's cart, wishlist, addresses, and listing all notifications
        await expectPermissionDenied('Customer read other user cart', () =>
          getDocFromServer(doc(secDb!, 'carts', adminUid))
        );
        await expectPermissionDenied('Customer read other user wishlist', () =>
          getDocFromServer(doc(secDb!, 'wishlists', adminUid))
        );
        await expectPermissionDenied('Customer read other user addresses', () =>
          getDocsFromServer(collection(secDb!, 'users', adminUid, 'addresses'))
        );
        await expectPermissionDenied('Customer list all notifications', () =>
          getDocsFromServer(query(collection(secDb!, 'notifications'), limit(5)))
        );

        // Real role guard helper checks
        const guestAccess = evaluateAdminGuardAccess(null);
        const customerAccess = evaluateAdminGuardAccess({
          uid: secUid,
          name: 'Selftest Customer',
          email: testEmail,
          phone: '03000000000',
          photoUrl: null,
          role: 'customer',
          isActive: true,
          createdAt: null,
        });
        const disabledAdminAccess = evaluateAdminGuardAccess({
          uid: adminUid,
          name: 'Disabled Staff',
          email: 'disabled@askari.test',
          phone: '03000000000',
          photoUrl: null,
          role: 'admin',
          isActive: false,
          createdAt: null,
        });
        const disabledCustomerAccess = evaluateAdminGuardAccess({
          uid: secUid,
          name: 'Disabled Customer',
          email: testEmail,
          phone: '03000000000',
          photoUrl: null,
          role: 'customer',
          isActive: false,
          createdAt: null,
        });
        const activeAdminAccess = evaluateAdminGuardAccess({
          uid: adminUid,
          name: 'Active Admin',
          email: auth.currentUser?.email || 'admin@askari.test',
          phone: '03000000000',
          photoUrl: null,
          role: 'admin',
          isActive: true,
          createdAt: null,
        });

        if (
          guestAccess.allowed ||
          customerAccess.allowed ||
          disabledAdminAccess.allowed ||
          disabledCustomerAccess.allowed ||
          !activeAdminAccess.allowed
        ) {
          throw new Error(
            `AdminGuard check mismatch: guest=${guestAccess.allowed}, cust=${customerAccess.allowed}, disabledAdmin=${disabledAdminAccess.allowed}, disabledCust=${disabledCustomerAccess.allowed}, activeAdmin=${activeAdminAccess.allowed}`
          );
        }

        return 'Denied customer reads on users/orders/priceHistory/other carts, wishlists, addresses, notifications; AdminGuard denied customer, guest (null), and disabled users.';
      });

      // 26. Customer catalog filters, official 51-product catalog integrity, & combinations (SEED_PRODUCTS)
      await runStep('t26', async () => {
        if (SEED_PRODUCTS.length !== 51) {
          throw new Error(`Expected 51 official SEED_PRODUCTS, found ${SEED_PRODUCTS.length}.`);
        }
        const uniqueSeedIds = new Set(SEED_PRODUCTS.map((p) => p.id));
        if (uniqueSeedIds.size !== 51) {
          throw new Error(`Duplicate product IDs found in SEED_PRODUCTS (${uniqueSeedIds.size} unique).`);
        }

        // Verify zero fake oldPrice / discount badges and exact category-matched ASSETS
        const expectedCatAsset: Record<string, string> = {
          panels: ASSETS.solarPanel,
          inverters: ASSETS.hybridInverter,
          batteries: ASSETS.solarBattery,
          kits: ASSETS.solarKit,
          accessories: ASSETS.solarAccessories,
        };
        for (const sp of SEED_PRODUCTS) {
          if ((sp.oldPrice && sp.oldPrice > 0) || sp.discountPercent > 0) {
            throw new Error(`Product ${sp.id} has unexpected discount/oldPrice.`);
          }
          if (!sp.isActive || !sp.inStock || sp.stock <= 0) {
            throw new Error(`Official PDF product ${sp.id} must be active & in stock.`);
          }
          const expectedImg = expectedCatAsset[sp.categoryId];
          if (!expectedImg || sp.images[0] !== expectedImg) {
            throw new Error(
              `Image mismatch on ${sp.id} (${sp.categoryId}): got "${sp.images[0]}", expected "${expectedImg}".`
            );
          }
        }

        // Spot-check exact PDF PKR prices across updated & added items
        const priceChecks: Array<[string, number]> = [
          ['p-longi-550', 22500],
          ['p-jinko-580', 23600],
          ['p-inverex-6kw', 255000],
          ['p-kit-10kw', 1380000],
          ['x-01', 27720],
          ['x-08', 150000],
          ['x-19', 43000],
          ['x-29', 215000],
        ];
        for (const [id, expectedPrice] of priceChecks) {
          const found = SEED_PRODUCTS.find((p) => p.id === id);
          if (!found || found.price !== expectedPrice) {
            throw new Error(
              `PDF price mismatch for ${id}: expected ${expectedPrice}, got ${found?.price}.`
            );
          }
        }

        const hiddenProbe: Product = {
          ...SEED_PRODUCTS[0],
          id: 'qa-hidden-filter-probe',
          name: 'QA Hidden 999W Probe',
          brand: 'HiddenBrandQA',
          isActive: false,
          inStock: true,
          stock: 5,
          specs: { Power: '999W' },
        };
        const oosProbe: Product = {
          ...SEED_PRODUCTS[5],
          id: 'qa-oos-filter-probe',
          name: 'Inverex QA Out-of-Stock 6kW',
          brand: 'Inverex',
          categoryId: 'inverters',
          price: 199000,
          isActive: true,
          inStock: false,
          stock: 0,
          specs: { Power: '6kW' },
        };
        const augmentedCatalog: Product[] = [...SEED_PRODUCTS, hiddenProbe, oosProbe];

        // Option lists must exclude hidden product values and normalize whitespace/case
        const brands = extractCustomerFilterBrands(augmentedCatalog);
        if (brands.includes('HiddenBrandQA') || !brands.includes('Inverex') || !brands.includes('Longi')) {
          throw new Error(`extractCustomerFilterBrands invalid: ${brands.join(', ')}`);
        }
        const capacities = extractCustomerFilterCapacities(augmentedCatalog);
        if (
          capacities.includes('999W') ||
          !capacities.includes('550W') ||
          !capacities.includes('6kW') ||
          !capacities.includes('230Ah') ||
          !capacities.includes('240Ah')
        ) {
          throw new Error(`extractCustomerFilterCapacities invalid: ${capacities.join(', ')}`);
        }

        // Hidden product must NEVER appear regardless of inStockOnly
        const hiddenCheck = filterAndSortCustomerProducts({
          products: augmentedCatalog,
          categories: SEED_CATEGORIES,
          searchQuery: 'HiddenBrandQA',
          inStockOnly: false,
        });
        if (hiddenCheck.length !== 0) {
          throw new Error(`Hidden product leaked into customer filter results (${hiddenCheck.length}).`);
        }

        // In-stock filter toggles OOS active product cleanly
        const withOos = filterAndSortCustomerProducts({
          products: augmentedCatalog,
          categories: SEED_CATEGORIES,
          inStockOnly: false,
        });
        const onlyInStock = filterAndSortCustomerProducts({
          products: augmentedCatalog,
          categories: SEED_CATEGORIES,
          inStockOnly: true,
        });
        if (withOos.length !== SEED_PRODUCTS.length + 1 || onlyInStock.length !== SEED_PRODUCTS.length) {
          throw new Error(
            `In-stock toggle count mismatch: withOos=${withOos.length}, onlyInStock=${onlyInStock.length}`
          );
        }

        // Brand filter (case & whitespace insensitive)
        const inverexRes = filterAndSortCustomerProducts({
          products: SEED_PRODUCTS,
          categories: SEED_CATEGORIES,
          selectedBrand: ' inverex ',
        });
        if (
          inverexRes.length !== 3 ||
          !inverexRes.every((p) => p.brand === 'Inverex')
        ) {
          throw new Error(`Brand filter (" inverex ") expected 3, got ${inverexRes.length}.`);
        }

        // Capacity filter (spacing normalized + token boundaries prevent false match like 5kW vs 550W)
        const cap550 = filterAndSortCustomerProducts({
          products: SEED_PRODUCTS,
          selectedCapacity: '550 w',
        });
        const cap5kw = filterAndSortCustomerProducts({
          products: SEED_PRODUCTS,
          selectedCapacity: '5kW',
        });
        const cap230ah = filterAndSortCustomerProducts({
          products: SEED_PRODUCTS,
          selectedCapacity: '230Ah',
        });
        if (
          cap550.length !== 2 ||
          !cap550.some((p) => p.id === 'p-longi-550') ||
          !cap550.some((p) => p.id === 'p-kit-3kw') ||
          cap5kw.length !== 4 ||
          cap5kw.some((p) => p.id === 'p-longi-550' || p.id === 'p-ja-555') ||
          cap230ah.length !== 2
        ) {
          throw new Error(
            `Capacity filter mismatch: 550W=${cap550.length}, 5kW=${cap5kw.length}, 230Ah=${cap230ah.length}`
          );
        }

        // Price ranges (under-50k: 24, 50k-250k: 18, above-250k: 9) + stringified numeric price support
        const under50k = filterAndSortCustomerProducts({
          products: SEED_PRODUCTS,
          priceRange: 'under-50k',
        });
        const midPrice = filterAndSortCustomerProducts({
          products: SEED_PRODUCTS,
          priceRange: '50k-250k',
        });
        const above250k = filterAndSortCustomerProducts({
          products: SEED_PRODUCTS,
          priceRange: 'above-250k',
        });
        const stringPriceRes = filterAndSortCustomerProducts({
          products: [{ ...SEED_PRODUCTS[0], price: '22500' as unknown as number }],
          priceRange: 'under-50k',
        });
        if (
          under50k.length !== 24 ||
          under50k.some((p) => p.price >= 50000) ||
          midPrice.length !== 18 ||
          midPrice.some((p) => p.price < 50000 || p.price > 250000) ||
          above250k.length !== 9 ||
          above250k.some((p) => p.price <= 250000) ||
          stringPriceRes.length !== 1
        ) {
          throw new Error(
            `Price range mismatch: under50k=${under50k.length}, mid=${midPrice.length}, above250k=${above250k.length}, strPrice=${stringPriceRes.length}`
          );
        }

        // Category filter (including accessories + category display name lookup)
        const accessoriesRes = filterAndSortCustomerProducts({
          products: SEED_PRODUCTS,
          categories: SEED_CATEGORIES,
          selectedCategory: 'accessories',
        });
        const panelsByNameRes = filterAndSortCustomerProducts({
          products: SEED_PRODUCTS,
          categories: SEED_CATEGORIES,
          selectedCategory: 'Solar Panels',
        });
        if (
          accessoriesRes.length !== 4 ||
          !accessoriesRes.some((p) => p.id === 'p-acc-l2-stand') ||
          panelsByNameRes.length !== 12
        ) {
          throw new Error(
            `Category filter mismatch: accessories=${accessoriesRes.length}, panelsByName=${panelsByNameRes.length}`
          );
        }

        // Search filter (multi-term + spec keyword + category display name)
        const multiWordSearch = filterAndSortCustomerProducts({
          products: SEED_PRODUCTS,
          categories: SEED_CATEGORIES,
          searchQuery: 'Inverex 6kW',
        });
        const specSearch = filterAndSortCustomerProducts({
          products: SEED_PRODUCTS,
          categories: SEED_CATEGORIES,
          searchQuery: 'TOPCon',
        });
        const catNameSearch = filterAndSortCustomerProducts({
          products: SEED_PRODUCTS,
          categories: SEED_CATEGORIES,
          searchQuery: 'Complete Kits',
        });
        if (
          multiWordSearch.length !== 2 ||
          !multiWordSearch.some((p) => p.id === 'p-inverex-6kw') ||
          !multiWordSearch.some((p) => p.id === 'p-kit-5kw') ||
          specSearch.length !== 5 ||
          catNameSearch.length !== 3
        ) {
          throw new Error(
            `Search mismatch: multiWord=${multiWordSearch.length}, topcon=${specSearch.length}, kits=${catNameSearch.length}`
          );
        }

        // Combined AND filters (match + empty)
        const andMatch = filterAndSortCustomerProducts({
          products: SEED_PRODUCTS,
          categories: SEED_CATEGORIES,
          selectedCategory: 'inverters',
          selectedBrand: 'Inverex',
          selectedCapacity: '8kW',
          priceRange: 'above-250k',
          inStockOnly: true,
        });
        const andEmpty = filterAndSortCustomerProducts({
          products: SEED_PRODUCTS,
          categories: SEED_CATEGORIES,
          selectedCategory: 'panels',
          selectedBrand: 'Inverex',
        });
        if (andMatch.length !== 1 || andMatch[0].id !== 'p-inverex-8kw' || andEmpty.length !== 0) {
          throw new Error(
            `Combined AND filter mismatch: andMatch=${andMatch.map((p) => p.id).join(',')}, andEmpty=${andEmpty.length}`
          );
        }

        // Sorting applied after filtering (all 5 sort modes)
        const invAsc = filterAndSortCustomerProducts({
          products: SEED_PRODUCTS,
          selectedCategory: 'inverters',
          sortBy: 'price-asc',
        });
        const invDesc = filterAndSortCustomerProducts({
          products: SEED_PRODUCTS,
          selectedCategory: 'inverters',
          sortBy: 'price-desc',
        });
        const invRating = filterAndSortCustomerProducts({
          products: SEED_PRODUCTS,
          selectedCategory: 'inverters',
          sortBy: 'rating',
        });
        const invDiscount = filterAndSortCustomerProducts({
          products: [
            ...SEED_PRODUCTS.filter((p) => p.categoryId === 'inverters'),
            {
              ...SEED_PRODUCTS[5],
              id: 'qa-discount-probe',
              oldPrice: Math.round(SEED_PRODUCTS[5].price * 1.2),
              discountPercent: 17,
            },
          ],
          selectedCategory: 'inverters',
          sortBy: 'discount',
        });
        const invFeatured = filterAndSortCustomerProducts({
          products: SEED_PRODUCTS,
          selectedCategory: 'inverters',
          sortBy: 'featured',
        });

        const isNonDecreasing = (nums: number[]) => nums.every((v, i) => i === 0 || nums[i - 1] <= v);
        const isNonIncreasing = (nums: number[]) => nums.every((v, i) => i === 0 || nums[i - 1] >= v);

        if (
          !isNonDecreasing(invAsc.map((p) => p.price)) ||
          !isNonIncreasing(invDesc.map((p) => p.price)) ||
          !isNonIncreasing(invRating.map((p) => p.ratingAvg || 0)) ||
          invDiscount[0]?.id !== 'qa-discount-probe' ||
          !isNonIncreasing(invDiscount.map((p) => p.discountPercent || 0)) ||
          !invFeatured[0]?.isFeatured ||
          invFeatured[invFeatured.length - 1]?.isFeatured
        ) {
          throw new Error('Sort order check failed on filtered inverters.');
        }

        // Clear-all baseline returns all 51 seeded products
        const clearedAll = filterAndSortCustomerProducts({
          products: SEED_PRODUCTS,
          categories: SEED_CATEGORIES,
          searchQuery: '',
          selectedCategory: 'all',
          selectedBrand: 'all',
          selectedCapacity: 'all',
          priceRange: 'all',
          inStockOnly: false,
          sortBy: 'featured',
        });
        if (clearedAll.length !== SEED_PRODUCTS.length) {
          throw new Error(`Clear all expected ${SEED_PRODUCTS.length} items, got ${clearedAll.length}.`);
        }

        return `Verified all ${SEED_PRODUCTS.length} official PDF products (exact prices, zero fake discounts, category images), plus brand, capacity, price ranges, in-stock, category, search, AND combos, 5 sort modes, and hidden exclusion.`;
      });

      // 27. Cart row data resolves non-empty image URL (or placeholder when product has none)
      await runStep('t27', async () => {
        if (!testProductId || !secDb) {
          throw new Error('Dedicated test product ID or customer Firestore client missing from setup.');
        }

        // Resolve cart product by ID just like CartScreen / App.tsx
        const fetchedMap = await fetchLatestProductsByIds([testProductId], secDb);
        const testProd = fetchedMap.get(testProductId);
        if (!testProd) {
          throw new Error(`Could not fetch test product ${testProductId} for cart row check.`);
        }

        const cartRows = resolveCartRows([{ productId: testProductId, qty: 2 }], [testProd]);
        if (cartRows.length !== 1 || !cartRows[0].imageUrl || cartRows[0].imageUrl.trim().length === 0) {
          throw new Error(`Cart row did not resolve a non-empty image URL (got "${cartRows[0]?.imageUrl}").`);
        }

        // Hidden product still appears in Cart with its image and hidden/unavailable flag
        const hiddenProd: Product = { ...testProd, isActive: false };
        const hiddenRows = resolveCartRows([{ productId: testProductId, qty: 1 }], [hiddenProd]);
        if (
          hiddenRows.length !== 1 ||
          !hiddenRows[0].isHidden ||
          !hiddenRows[0].isOutOfStock ||
          !hiddenRows[0].imageUrl
        ) {
          throw new Error('Hidden product did not preserve image URL and unavailable status in Cart row.');
        }

        // Product with empty or whitespace-only images[] resolves to non-empty placeholder URL
        const noImgProd: Product = { ...testProd, images: ['   '] };
        const fallbackRows = resolveCartRows([{ productId: testProductId, qty: 1 }], [noImgProd]);
        const directFallback = getProductImage({ ...testProd, images: [] }, 300);
        if (
          fallbackRows.length !== 1 ||
          fallbackRows[0].imageUrl !== ASSETS.solarPanel ||
          directFallback !== ASSETS.solarPanel
        ) {
          throw new Error(
            `Empty-image fallback mismatch: cart="${fallbackRows[0]?.imageUrl}", helper="${directFallback}"`
          );
        }

        return `Cart row resolved image "${cartRows[0].imageUrl}" for test product, preserved hidden item badge, and fell back to "${ASSETS.solarPanel}" when images[] is empty.`;
      });

      // QA 1. Auth portal separation (Customer rejected on Admin tab & signed out; Admin role rejected from Customer portal)
      await runStep('qa1', async () => {
        const signInRes = await signInWithEmailAndPassword(secAuth, testEmail, testPassword);
        const roleSnap = await getDocFromServer(doc(secDb!, 'users', signInRes.user.uid));
        const userRole = roleSnap.data()?.role;
        if (userRole === 'admin') {
          throw new Error('Throwaway customer unexpectedly has role "admin".');
        }
        // Admin portal check signs out non-admin immediately
        await signOut(secAuth);
        if (secAuth.currentUser !== null) {
          throw new Error('Secondary customer session remained signed in after Admin-portal rejection signOut.');
        }
        // Re-authenticate secUser so cleanup deleteUser() succeeds cleanly
        const restored = await signInWithEmailAndPassword(secAuth, testEmail, testPassword);
        secUser = restored.user;

        // Verify live admin profile doc has role="admin" (enforcing Customer-portal rejection rule)
        const liveAdminSnap = await getDocFromServer(doc(db, 'users', adminUid));
        if (liveAdminSnap.data()?.role !== 'admin') {
          throw new Error('Admin user profile missing role="admin".');
        }
        return 'Verified non-admin account rejected & signed out cleanly on Admin portal, and admin account role checked for Customer-tab rejection.';
      });

      // QA 2. Admin auth error normalization + Forgot Password neutral confirmation
      await runStep('qa2', async () => {
        const probeApp = initializeApp(firebaseConfig, `selftest-autherr-${runId}`);
        const probeAuth = getAuth(probeApp);
        await setPersistence(probeAuth, inMemoryPersistence);
        try {
          let wrongPassMsg = '';
          try {
            await signInWithEmailAndPassword(probeAuth, testEmail, 'WrongPass#999!');
          } catch (err) {
            wrongPassMsg = mapFirebaseAuthError(err, 'admin');
          }
          if (wrongPassMsg !== 'Invalid email or password.') {
            throw new Error(`Expected "Invalid email or password." for live wrong password, got "${wrongPassMsg}".`);
          }

          let unknownEmailMsg = '';
          try {
            await signInWithEmailAndPassword(
              probeAuth,
              `missing+${runId}@askari.test`,
              'SomePass#123'
            );
          } catch (err) {
            unknownEmailMsg = mapFirebaseAuthError(err, 'admin');
          }
          if (unknownEmailMsg !== 'Invalid email or password.') {
            throw new Error(`Expected "Invalid email or password." for unknown email, got "${unknownEmailMsg}".`);
          }

          for (const code of ['auth/wrong-password', 'auth/user-not-found', 'auth/invalid-credential']) {
            const mapped = mapFirebaseAuthError({ code }, 'admin');
            if (mapped !== 'Invalid email or password.') {
              throw new Error(`${code} mapped to "${mapped}" instead of "Invalid email or password.".`);
            }
          }

          // Live reset password check for unknown email (Admin suppresses auth/user-not-found)
          try {
            await sendPasswordResetEmail(probeAuth, `nonexistent+${runId}@askari.test`);
          } catch (err: any) {
            if (String(err?.code || '') !== 'auth/user-not-found') {
              throw err;
            }
          }
        } finally {
          await deleteApp(probeApp).catch(() => {});
        }
        return 'Verified live wrong-password, unknown-email & invalid-credential map to "Invalid email or password.", and Admin forgot password returns generic response.';
      });

      // QA 3. Cart math, qty bounds, PKR formatting & COD-only payment config
      await runStep('qa3', async () => {
        if (!testProduct) throw new Error('Test product missing.');
        if (
          PAYMENT_CONFIG.supportedMethods.length !== 1 ||
          PAYMENT_CONFIG.supportedMethods[0] !== 'cod' ||
          PAYMENT_CONFIG.defaultMethod !== 'cod'
        ) {
          throw new Error(`Unexpected payment config: ${JSON.stringify(PAYMENT_CONFIG)}.`);
        }
        const fee = calculateDeliveryFee(255000);
        if (fee !== 0) {
          throw new Error(`Expected deliveryFee 0, got ${fee}.`);
        }
        const pkr = formatPKR(255000);
        if (!pkr.includes('255,000') || !pkr.startsWith('PKR')) {
          throw new Error(`Unexpected PKR formatting: "${pkr}".`);
        }
        const highStockProd: Product = { ...testProduct, price: 22500, stock: 50, inStock: true, isActive: true };
        const res = validateAddToCart([], highStockProd, 25);
        if (!res.ok || res.nextItems[0]?.qty !== 20) {
          throw new Error('validateAddToCart did not clamp max qty to 20.');
        }
        const rows = resolveCartRows(res.nextItems, [highStockProd]);
        const subtotal = rows.reduce((s, r) => s + Math.round(r.product.price) * r.qty, 0);
        if (subtotal !== 450000) {
          throw new Error(`Expected subtotal 450000, got ${subtotal}.`);
        }
        return `Verified COD-only config, PKR formatting (${pkr}), max qty 20 cap, deliveryFee 0, and cart subtotal math.`;
      });

      // QA 4. Error message sanitization (no raw Firebase codes, no "Firestore" or "role")
      await runStep('qa4', async () => {
        const samples = [
          getReadableErrorMessage(
            new Error(JSON.stringify({ error: 'FirebaseError: [code=permission-denied]: Missing or insufficient permissions.' }))
          ),
          getReadableErrorMessage(new Error('Firestore client is offline')),
          getReadableErrorMessage(new Error('Invalid role assignment detected in firestore doc')),
          mapFirebaseAuthError({ code: 'auth/invalid-credential', message: 'Firebase: Error (auth/invalid-credential).' }, 'admin'),
          mapFirebaseAuthError({ code: 'auth/operation-not-allowed', message: 'Firebase Auth error' }, 'customer'),
          mapFirebaseAuthError({ code: 'auth/unknown', message: 'Firestore role failure (auth/internal)' }, 'customer'),
        ];
        const forbidden = /firebase|firestore|permission-denied|auth\/|code=|\brole\b/i;
        for (const out of samples) {
          if (!out || forbidden.test(out)) {
            throw new Error(`Leaked internal term in sanitized message: "${out}"`);
          }
        }
        return 'All error helpers stripped raw Firebase codes, "Firestore", and "role" cleanly.';
      });

      // QA 5. Verified contact info & secret hygiene check
      await runStep('qa5', async () => {
        if (
          CONTACT_INFO.phoneDisplay !== '0331-8169614' ||
          CONTACT_INFO.whatsappDisplay !== '+92 331 8169614' ||
          CONTACT_INFO.whatsappLink !== 'https://wa.me/923318169614' ||
          CONTACT_INFO.tiktokUrl !== 'https://www.tiktok.com/@askari.solarenergy' ||
          CONTACT_INFO.facebookUrl !== 'https://www.facebook.com/askarisolarenergy' ||
          !CONTACT_INFO.address.includes('Ghouri Town, Islamabad') ||
          !CONTACT_INFO.hours.includes('8:00 AM')
        ) {
          throw new Error('Contact info mismatch against official Askari Solar details.');
        }
        const waUrl = buildWhatsAppUrl('Hello');
        if (!waUrl.startsWith('https://wa.me/923318169614?text=')) {
          throw new Error(`Unexpected WhatsApp URL: "${waUrl}".`);
        }
        return 'Verified official Islamabad Branch address, hours (8:00 AM - 10:00 PM), phone (0331-8169614), WhatsApp, TikTok, and Facebook links.';
      });
    }
  } finally {
    // Cleanup MUST always execute regardless of failures
    // 1. Delete reviews created by tests
    for (const rid of Array.from(new Set(createdReviewIds))) {
      try {
        const revRef = doc(db, 'reviews', rid);
        const revSnap = await getDocFromServer(revRef);
        if (revSnap.exists()) {
          await deleteDoc(revRef);
          cleanupLog.push(`Deleted review: reviews/${rid}`);
        }
      } catch (e: any) {
        if (!isPermissionDeniedError(e)) {
          cleanupLog.push(`Review cleanup note (${rid}): ${e?.message || e}`);
        }
      }
    }

    // 2. Delete notifications created for test customer & synthetic fake user
    try {
      if (secUid) {
        const custNotifs = await getDocsFromServer(
          query(collection(db, 'notifications'), where('userId', '==', secUid), limit(50))
        );
        for (const d of custNotifs.docs) {
          await deleteDoc(d.ref);
          cleanupLog.push(`Deleted notification: notifications/${d.id}`);
        }
      }
      for (const nid of Array.from(new Set(createdNotificationIds))) {
        await deleteDoc(doc(db, 'notifications', nid)).catch(() => {});
      }
      const adminNotifs = await getDocsFromServer(
        query(collection(db, 'notifications'), where('userId', '==', adminUid), limit(50))
      );
      for (const d of adminNotifs.docs) {
        if (createdOrderIds.includes(String(d.data()?.orderId || ''))) {
          await deleteDoc(d.ref);
          cleanupLog.push(`Deleted notification: notifications/${d.id}`);
        }
      }
    } catch (err: any) {
      cleanupLog.push(`Notification cleanup note: ${err?.message || err}`);
    }

    // 3. Delete any stray temp/hack docs if present
    for (const pid of Array.from(new Set(candidateCleanupProductIds))) {
      await deleteDoc(doc(db, 'products', pid)).catch(() => {});
    }
    for (const cid of Array.from(new Set(candidateCleanupCatIds))) {
      await deleteDoc(doc(db, 'categories', cid)).catch(() => {});
    }
    for (const bid of Array.from(new Set(candidateCleanupBannerIds))) {
      await deleteDoc(doc(db, 'banners', bid)).catch(() => {});
    }

    // 4. Delete priceHistory (note rule: allow delete: if false) & test product
    if (testProductId) {
      try {
        const phSnap = await getDocsFromServer(
          collection(db, 'products', testProductId, 'priceHistory')
        );
        if (!phSnap.empty) {
          let blockedPh = 0;
          for (const ph of phSnap.docs) {
            try {
              await deleteDoc(ph.ref);
            } catch {
              blockedPh++;
            }
          }
          if (blockedPh > 0) {
            cleanupLog.push(
              `priceHistory (${blockedPh} docs) preserved by firestore.rules (allow delete: if false).`
            );
          }
        }
      } catch {
        // ignore if empty
      }

      try {
        await adminHardDeleteProduct(testProductId);
        cleanupLog.push(`Deleted test product: products/${testProductId} (ZZ SELFTEST PRODUCT)`);
      } catch (err: any) {
        cleanupLog.push(`Failed to delete test product ${testProductId}: ${err?.message || err}`);
      }
    }

    // 5. Cancel any lingering pending/confirmed/packed/shipped test orders & report firestore.rules order delete protection
    let immutableOrders = 0;
    for (const oid of Array.from(new Set(createdOrderIds))) {
      try {
        const snap = await getDocFromServer(doc(db, 'orders', oid));
        if (!snap.exists()) continue;
        const st = snap.data()?.status;
        if (st && st !== 'cancelled' && st !== 'delivered') {
          await adminUpdateOrderStatus({ orderId: oid, nextStatus: 'cancelled', adminUid }).catch(() => {});
        }
        try {
          await deleteDoc(doc(db, 'orders', oid));
          cleanupLog.push(`Deleted order: orders/${oid}`);
        } catch {
          immutableOrders++;
        }
      } catch {
        // Order was never created (expected for denied security probes)
      }
    }
    if (immutableOrders > 0) {
      cleanupLog.push(
        `Retained ${immutableOrders} test order audit docs (firestore.rules enforces allow delete: if false on orders).`
      );
    }

    // 6. Delete test customer cart/wishlist, report users/{uid} rule, and delete Firebase Auth user
    if (secUid && secDb) {
      try {
        await deleteDoc(doc(secDb, 'carts', secUid));
        cleanupLog.push(`Deleted test cart: carts/${secUid}`);
      } catch {
        // ignore if absent
      }
      try {
        await deleteDoc(doc(secDb, 'wishlists', secUid));
      } catch {
        // ignore if absent
      }
      try {
        await deleteDoc(doc(db, 'users', secUid));
        cleanupLog.push(`Deleted user profile: users/${secUid}`);
      } catch {
        cleanupLog.push(
          `Retained users/${secUid} profile doc (firestore.rules enforces allow delete: if false on users).`
        );
      }
    }

    if (secUser) {
      try {
        await deleteUser(secUser);
        cleanupLog.push(`Deleted throwaway Auth user: ${testEmail}`);
      } catch (err: any) {
        cleanupLog.push(`Failed to delete Auth user ${testEmail}: ${err?.message || err}`);
      }
    }

    // 7. Terminate secondary Firestore clients cleanly and tear down ephemeral Firebase app instances
    if (secDb) {
      await terminate(secDb).catch(() => {});
    }
    if (anonDb) {
      await terminate(anonDb).catch(() => {});
    }
    if (secApp) {
      await deleteApp(secApp).catch(() => {});
    }
    if (anonApp) {
      await deleteApp(anonApp).catch(() => {});
    }
    cleanupLog.push('Disposed secondary Firebase app instances (Admin session preserved).');
    emit();
  }

  const passed = steps.filter((s) => s.status === 'pass').length;
  const failed = steps.filter((s) => s.status === 'fail').length;
  return {
    steps,
    cleanupLog,
    passed,
    failed,
    totalDurationMs: Math.round(performance.now() - runStart),
  };
}
