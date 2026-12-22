import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { QueryDocumentSnapshot, DocumentData } from 'firebase/firestore';
import { ClipboardList } from 'lucide-react';
import { AnimatePresence, MotionConfig, motion, useReducedMotion } from 'motion/react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import {
  AdminDesktopSection,
  AdminShell,
  AuthShell,
  CustomerShell,
} from './components/layout/ResponsiveShell';
import { AdminTab, CustomerTab } from './components/layout/BottomNav';
import { AdminGuard } from './components/AdminGuard';
import { ToastBanner, ToastMessage } from './components/ui/ToastBanner';
import { EmptyState, ErrorRetry } from './components/ui/FeedbackStates';
import {
  CartFlightItem,
  CartFlightOverlay,
  findVisibleCartTargetRect,
} from './components/ui/CartFlightOverlay';
import { getProductImage } from './lib/assets';
import {
  hideNativeSplash,
  initCapacitorNative,
  registerAndroidBackButton,
  subscribeNativeNetwork,
} from './lib/capacitor';
import { getReadableErrorMessage } from './lib/format';
import { getDirectionSlideVariants } from './lib/motion';
import { validateAddToCart } from './lib/storeLogic';

// Auth & Onboarding
import { SplashScreen, OnboardingScreen } from './screens/auth/SplashAndOnboarding';
import { AuthScreen } from './screens/auth/AuthScreen';

// Customer Screens
import { HomeScreen } from './screens/customer/HomeScreen';
import { CategoriesScreen } from './screens/customer/CategoriesScreen';
import { ProductListScreen } from './screens/customer/ProductListScreen';
import { ProductDetailScreen } from './screens/customer/ProductDetailScreen';
import { WishlistScreen } from './screens/customer/WishlistScreen';
import { CartScreen } from './screens/customer/CartScreen';
import { CheckoutScreen } from './screens/customer/CheckoutScreen';
import { OrderSuccessScreen } from './screens/customer/OrderSuccessScreen';
import { OrdersScreen } from './screens/customer/OrdersScreen';
import { OrderDetailScreen } from './screens/customer/OrderDetailScreen';
import { NotificationsScreen } from './screens/customer/NotificationsScreen';
import { ProfileScreen } from './screens/customer/ProfileScreen';
import { SavedAddressesScreen } from './screens/customer/SavedAddressesScreen';
import { ContactScreen } from './screens/customer/ContactScreen';

// Admin Screens (code-split so customer bundle stays lean)
import type { MoreSubView } from './screens/admin/AdminMoreScreen';
const AdminDashboardScreen = lazy(() =>
  import('./screens/admin/AdminDashboardScreen').then((m) => ({
    default: m.AdminDashboardScreen,
  }))
);
const AdminProductsScreen = lazy(() =>
  import('./screens/admin/AdminProductsScreen').then((m) => ({
    default: m.AdminProductsScreen,
  }))
);
const AdminProductFormScreen = lazy(() =>
  import('./screens/admin/AdminProductFormScreen').then((m) => ({
    default: m.AdminProductFormScreen,
  }))
);
const AdminOrdersScreen = lazy(() =>
  import('./screens/admin/AdminOrdersScreen').then((m) => ({
    default: m.AdminOrdersScreen,
  }))
);
const AdminOrderDetailScreen = lazy(() =>
  import('./screens/admin/AdminOrderDetailScreen').then((m) => ({
    default: m.AdminOrderDetailScreen,
  }))
);
const AdminMoreScreen = lazy(() =>
  import('./screens/admin/AdminMoreScreen').then((m) => ({
    default: m.AdminMoreScreen,
  }))
);

import {
  AppNotification,
  Banner,
  CartItem,
  Category,
  Order,
  Product,
  UserAddress,
} from './types';
import {
  cancelCustomerPendingOrder,
  fetchAllProductsForCatalog,
  fetchBanners,
  fetchCartItems,
  fetchCategories,
  fetchLatestProductsByIds,
  fetchProductById,
  fetchProductsPage,
  fetchUserAddresses,
  fetchWishlistIds,
  markAllNotificationsRead,
  markNotificationRead,
  saveCartItems,
  saveWishlistIds,
  subscribeAdminOrders,
  subscribeCustomerOrders,
  subscribeNotifications,
} from './lib/firestore';

type CustomerSubScreen =
  | { type: 'tabs' }
  | {
      type: 'productList';
      categoryId?: string;
      searchQuery?: string;
      autoFocusSearch?: boolean;
    }
  | { type: 'productDetail'; product: Product }
  | { type: 'wishlist' }
  | { type: 'checkout' }
  | { type: 'orderSuccess'; order: Order }
  | { type: 'orderDetail'; orderId: string }
  | { type: 'notifications' }
  | { type: 'addresses' }
  | { type: 'contact' };

type AdminSubScreen =
  | { type: 'tabs' }
  | { type: 'productForm'; product: Product | null }
  | { type: 'orderDetail'; orderId: string };

const ONBOARDING_KEY = 'askari_onboarding_done';
const GUEST_CART_KEY = 'askari_guest_cart';

function MainRouter() {
  const {
    profile,
    loading: authLoading,
    authNotice,
    clearAuthNotice,
    login,
    signUpCustomer,
    loginWithGoogle,
    forgotPassword,
    logout,
    updateLocalProfile,
  } = useAuth();

  const [splashDone, setSplashDone] = useState(false);
  const [onboardingDone, setOnboardingDone] = useState<boolean>(
    () => localStorage.getItem(ONBOARDING_KEY) === 'true'
  );
  const [guestMode, setGuestMode] = useState(false);
  const [isOffline, setIsOffline] = useState(!navigator.onLine);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  // Catalog state
  const [categories, setCategories] = useState<Category[]>([]);
  const [banners, setBanners] = useState<Banner[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [catalogFromSeedFallback, setCatalogFromSeedFallback] = useState(false);
  const [lastProductDoc, setLastProductDoc] =
    useState<QueryDocumentSnapshot<DocumentData> | null>(null);
  const [hasMoreProducts, setHasMoreProducts] = useState(false);
  const [loadingMoreProducts, setLoadingMoreProducts] = useState(false);
  const [fullCatalogLoaded, setFullCatalogLoaded] = useState(false);
  const [loadingFullCatalog, setLoadingFullCatalog] = useState(false);
  const [cartExtraProducts, setCartExtraProducts] = useState<Record<string, Product>>({});
  const [resolvingCartProducts, setResolvingCartProducts] = useState(false);
  const attemptedCartIdsRef = useRef<Set<string>>(new Set());

  // User data state
  const [wishlistIds, setWishlistIds] = useState<string[]>([]);
  const [wishlistLoading, setWishlistLoading] = useState(false);
  const [wishlistError, setWishlistError] = useState<string | null>(null);
  const [cartItems, setCartItems] = useState<CartItem[]>(() => {
    try {
      const raw = localStorage.getItem(GUEST_CART_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });
  const [addresses, setAddresses] = useState<UserAddress[]>([]);
  const [addressesLoading, setAddressesLoading] = useState(false);
  const [addressesError, setAddressesError] = useState<string | null>(null);
  const [customerOrders, setCustomerOrders] = useState<Order[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [ordersError, setOrdersError] = useState<string | null>(null);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [notificationsLoading, setNotificationsLoading] = useState(false);
  const [notificationsError, setNotificationsError] = useState<string | null>(null);
  const [customerStreamTick, setCustomerStreamTick] = useState(0);

  // Admin state
  const [adminOrders, setAdminOrders] = useState<Order[]>([]);
  const [adminOrdersLoading, setAdminOrdersLoading] = useState(false);
  const [adminOrdersError, setAdminOrdersError] = useState<string | null>(null);
  const [adminOrdersTick, setAdminOrdersTick] = useState(0);

  // Navigation state
  const reduced = useReducedMotion();
  const [customerTab, setCustomerTab] = useState<CustomerTab>('home');
  const [customerScreen, setCustomerScreen] = useState<CustomerSubScreen>({ type: 'tabs' });
  const [navDirection, setNavDirection] = useState<1 | -1 | 0>(0);
  const [adminTab, setAdminTab] = useState<AdminTab>('dashboard');
  const [adminScreen, setAdminScreen] = useState<AdminSubScreen>({ type: 'tabs' });
  const [adminMoreSubView, setAdminMoreSubView] = useState<MoreSubView>('menu');
  const [cartFlights, setCartFlights] = useState<CartFlightItem[]>([]);
  const [cartBounceTick, setCartBounceTick] = useState(0);
  const prevUidRef = useRef<string | null>(null);

  const notify = useCallback((type: 'success' | 'error' | 'info', text: string) => {
    setToast({ id: String(Date.now()), type, text });
  }, []);

  // Initialize Capacitor native shell (StatusBar, SplashScreen handoff)
  useEffect(() => {
    initCapacitorNative().finally(() => {
      hideNativeSplash();
    });
  }, []);

  // Online / Offline listener (Web + Capacitor Network plugin)
  useEffect(() => {
    const onOnline = () => setIsOffline(false);
    const onOffline = () => setIsOffline(true);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    const unsubNativeNetwork = subscribeNativeNetwork(setIsOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      unsubNativeNetwork();
    };
  }, []);

  // [3] Protect direct /admin URL access for logged-out users & non-admin customers
  useEffect(() => {
    if (authLoading || typeof window === 'undefined') return;
    if (window.location.pathname.startsWith('/admin')) {
      if (!profile) {
        setGuestMode(false);
      } else if (profile.role !== 'admin') {
        window.history.replaceState(null, '', '/');
        logout().then(() => setGuestMode(false)).catch(() => setGuestMode(false));
      }
    }
  }, [authLoading, profile, logout]);

  // Surface Auth notices
  useEffect(() => {
    if (authNotice) {
      notify('error', authNotice);
      clearAuthNotice();
    }
  }, [authNotice, notify, clearAuthNotice]);

  // Scroll to top when screen or tab changes
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [customerTab, customerScreen, adminTab, adminScreen, adminMoreSubView]);

  // Dynamic page title per screen
  useEffect(() => {
    const base = 'Askari Solar Energy';
    if (!splashDone) {
      document.title = base;
      return;
    }
    if (!onboardingDone) {
      document.title = `Welcome | ${base}`;
      return;
    }
    if (!profile && !guestMode) {
      document.title = `Sign In | ${base}`;
      return;
    }
    if (profile?.role === 'admin') {
      const adminLabel =
        adminScreen.type === 'productForm'
          ? adminScreen.product
            ? 'Edit Product'
            : 'Add Product'
          : adminScreen.type === 'orderDetail'
          ? 'Order Management'
          : adminTab === 'dashboard'
          ? 'Admin Dashboard'
          : adminTab === 'products'
          ? 'Admin Products'
          : adminTab === 'orders'
          ? 'Admin Orders'
          : 'Admin Tools';
      document.title = `${adminLabel} | ${base}`;
      return;
    }
    const customerLabel =
      customerScreen.type === 'productDetail'
        ? customerScreen.product.name
        : customerScreen.type === 'productList'
        ? 'Solar Catalog'
        : customerScreen.type === 'wishlist'
        ? 'Wishlist'
        : customerScreen.type === 'checkout'
        ? 'Checkout'
        : customerScreen.type === 'orderSuccess'
        ? 'Order Confirmed'
        : customerScreen.type === 'orderDetail'
        ? 'Order Details'
        : customerScreen.type === 'notifications'
        ? 'Notifications'
        : customerScreen.type === 'addresses'
        ? 'Saved Addresses'
        : customerScreen.type === 'contact'
        ? 'Contact Us'
        : customerTab === 'categories'
        ? 'Categories'
        : customerTab === 'cart'
        ? 'Your Cart'
        : customerTab === 'orders'
        ? 'My Orders'
        : customerTab === 'profile'
        ? 'Profile'
        : 'Solar Panels, Inverters & Batteries';
    document.title = `${customerLabel} | ${base}`;
  }, [
    splashDone,
    onboardingDone,
    profile,
    guestMode,
    adminTab,
    adminScreen,
    customerTab,
    customerScreen,
  ]);

  // Load Catalog (includeHidden when admin)
  const loadCatalog = useCallback(async () => {
    setCatalogLoading(true);
    setCatalogError(null);
    const isAdmin = profile?.role === 'admin';
    try {
      const [cats, bans, pageRes] = await Promise.all([
        fetchCategories(isAdmin),
        fetchBanners(isAdmin),
        isAdmin
          ? fetchAllProductsForCatalog(true).then((items) => ({
              items,
              lastDoc: null,
              hasMore: false,
              fromSeedFallback: items.length > 0 && typeof items[0].createdAt === 'string',
            }))
          : fetchProductsPage({ includeHidden: false, pageSize: 20 }),
      ]);
      setCategories(cats);
      setBanners(bans);
      setProducts(pageRes.items);
      setLastProductDoc(pageRes.lastDoc);
      setHasMoreProducts(pageRes.hasMore);
      setFullCatalogLoaded(isAdmin || !pageRes.hasMore);
      setCatalogFromSeedFallback(pageRes.fromSeedFallback);
    } catch (err: any) {
      setCatalogError(getReadableErrorMessage(err, 'Unable to load solar catalog.'));
    } finally {
      setCatalogLoading(false);
    }
  }, [profile?.role]);

  useEffect(() => {
    loadCatalog();
  }, [loadCatalog]);

  const ensureFullCatalogLoaded = useCallback(async () => {
    if (profile?.role === 'admin' || fullCatalogLoaded || loadingFullCatalog) return;
    setLoadingFullCatalog(true);
    try {
      const allActive = await fetchAllProductsForCatalog(false);
      setProducts(allActive);
      setLastProductDoc(null);
      setHasMoreProducts(false);
      setFullCatalogLoaded(true);
    } catch (err: any) {
      notify('error', getReadableErrorMessage(err, 'Could not load complete product catalog.'));
    } finally {
      setLoadingFullCatalog(false);
    }
  }, [profile?.role, fullCatalogLoaded, loadingFullCatalog, notify]);

  useEffect(() => {
    if (
      customerScreen.type === 'productList' &&
      !catalogLoading &&
      hasMoreProducts &&
      !fullCatalogLoaded &&
      !loadingFullCatalog
    ) {
      ensureFullCatalogLoaded();
    }
  }, [
    customerScreen.type,
    catalogLoading,
    hasMoreProducts,
    fullCatalogLoaded,
    loadingFullCatalog,
    ensureFullCatalogLoaded,
  ]);

  // Ensure every product in cartItems & wishlistIds (including page 2+ or hidden items) is resolved by ID
  useEffect(() => {
    const neededIds = Array.from(
      new Set([...cartItems.map((item) => item.productId), ...wishlistIds])
    );
    const missingIds = neededIds.filter(
      (id) =>
        Boolean(id) &&
        !products.some((p) => p.id === id) &&
        !cartExtraProducts[id] &&
        !attemptedCartIdsRef.current.has(id)
    );

    if (missingIds.length === 0) return;

    let cancelled = false;
    missingIds.forEach((id) => attemptedCartIdsRef.current.add(id));
    setResolvingCartProducts(true);

    fetchLatestProductsByIds(missingIds)
      .then((latestMap) => {
        if (cancelled) return;
        setCartExtraProducts((prev) => {
          const next = { ...prev };
          latestMap.forEach((prod, id) => {
            if (prod) next[id] = prod;
          });
          return next;
        });
      })
      .catch(() => {
        missingIds.forEach((id) => attemptedCartIdsRef.current.delete(id));
      })
      .finally(() => {
        if (!cancelled) setResolvingCartProducts(false);
      });

    return () => {
      cancelled = true;
    };
  }, [cartItems, wishlistIds, products, cartExtraProducts]);

  const cartProducts = useMemo(() => {
    const map = new Map<string, Product>();
    for (const p of products) map.set(p.id, p);
    for (const p of Object.values(cartExtraProducts)) {
      if (!map.has(p.id)) map.set(p.id, p);
    }
    return Array.from(map.values());
  }, [products, cartExtraProducts]);

  const handleLoadMoreProducts = async () => {
    if (!hasMoreProducts || loadingMoreProducts || !lastProductDoc) return;
    setLoadingMoreProducts(true);
    try {
      const next = await fetchProductsPage({
        includeHidden: false,
        lastDoc: lastProductDoc,
        pageSize: 20,
      });
      setProducts((prev) => {
        const ids = new Set(prev.map((p) => p.id));
        const merged = [...prev];
        next.items.forEach((item) => {
          if (!ids.has(item.id)) merged.push(item);
        });
        return merged;
      });
      setLastProductDoc(next.lastDoc);
      setHasMoreProducts(next.hasMore);
      if (!next.hasMore) setFullCatalogLoaded(true);
    } catch (err: any) {
      notify('error', getReadableErrorMessage(err, 'Could not load more products.'));
    } finally {
      setLoadingMoreProducts(false);
    }
  };

  // Reset navigation & clear signed-in cart when switching accounts or logging out
  useEffect(() => {
    const nextUid = profile?.uid || null;
    if (prevUidRef.current !== nextUid) {
      if (prevUidRef.current !== null) {
        setCustomerTab('home');
        setCustomerScreen({ type: 'tabs' });
        setAdminTab('dashboard');
        setAdminScreen({ type: 'tabs' });
        setAdminMoreSubView('menu');
        setCartItems([]);
      }
      prevUidRef.current = nextUid;
    }
  }, [profile?.uid]);

  const profileUid = profile?.uid;
  const profileRole = profile?.role;
  const profileIsActive = profile?.isActive;

  const loadWishlist = useCallback(async () => {
    if (!profileUid || profileRole !== 'customer') return;
    setWishlistLoading(true);
    setWishlistError(null);
    try {
      const ids = await fetchWishlistIds(profileUid);
      setWishlistIds(ids);
    } catch (err: any) {
      setWishlistError(getReadableErrorMessage(err, 'Could not load wishlist.'));
    } finally {
      setWishlistLoading(false);
    }
  }, [profileUid, profileRole]);

  const loadAddresses = useCallback(async () => {
    if (!profileUid || profileRole !== 'customer') return;
    setAddressesLoading(true);
    setAddressesError(null);
    try {
      const list = await fetchUserAddresses(profileUid);
      setAddresses(list);
    } catch (err: any) {
      setAddressesError(getReadableErrorMessage(err, 'Could not load saved addresses.'));
    } finally {
      setAddressesLoading(false);
    }
  }, [profileUid, profileRole]);

  // Load user-specific data & realtime listeners (Orders + Notifications ONLY per Schema §8)
  const ordersUnsubRef = useRef<(() => void) | null>(null);
  const notifsUnsubRef = useRef<(() => void) | null>(null);
  const adminOrdersUnsubRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    ordersUnsubRef.current?.();
    notifsUnsubRef.current?.();
    adminOrdersUnsubRef.current?.();
    ordersUnsubRef.current = null;
    notifsUnsubRef.current = null;
    adminOrdersUnsubRef.current = null;

    if (!profileUid || !profileRole || profileIsActive === false) {
      setCustomerOrders([]);
      setOrdersError(null);
      setAdminOrders([]);
      setAdminOrdersError(null);
      setNotifications([]);
      setNotificationsError(null);
      setAddresses([]);
      setAddressesError(null);
      setWishlistIds([]);
      setWishlistError(null);
      return;
    }

    if (profileRole === 'admin') {
      setCustomerOrders([]);
      setOrdersError(null);
      setNotifications([]);
      setNotificationsError(null);
      setAddresses([]);
      setAddressesError(null);
      setWishlistIds([]);
      setWishlistError(null);
      setAdminOrdersLoading(true);
      setAdminOrdersError(null);
      adminOrdersUnsubRef.current = subscribeAdminOrders(
        'all',
        (list) => {
          setAdminOrders(list);
          setAdminOrdersLoading(false);
          setAdminOrdersError(null);
        },
        (err) => {
          const msg = getReadableErrorMessage(err, 'Unable to load orders.');
          setAdminOrdersLoading(false);
          setAdminOrdersError(msg);
          notify('error', msg);
        }
      );
      return () => {
        adminOrdersUnsubRef.current?.();
      };
    }

    setAdminOrders([]);
    setAdminOrdersError(null);
    loadWishlist();

    fetchCartItems(profileUid)
      .then((remoteCart) => {
        let guestItems: CartItem[] = [];
        try {
          const guestRaw = localStorage.getItem(GUEST_CART_KEY);
          const parsed = guestRaw ? JSON.parse(guestRaw) : [];
          if (Array.isArray(parsed)) {
            guestItems = parsed.filter(
              (i): i is CartItem =>
                Boolean(i) &&
                typeof i.productId === 'string' &&
                i.productId.trim().length > 0 &&
                typeof i.qty === 'number' &&
                i.qty > 0
            );
          }
        } catch {
          guestItems = [];
        }
        if (guestItems.length > 0) {
          const map = new Map<string, number>();
          remoteCart.forEach((i) => map.set(i.productId, i.qty));
          guestItems.forEach((i) =>
            map.set(i.productId, Math.max(i.qty, map.get(i.productId) || 0))
          );
          const merged = Array.from(map.entries())
            .slice(0, 8)
            .map(([productId, qty]) => ({
              productId,
              qty: Math.min(20, Math.max(1, qty)),
            }));
          setCartItems(merged);
          saveCartItems(profileUid, merged).catch(() => {});
          localStorage.removeItem(GUEST_CART_KEY);
        } else {
          setCartItems(remoteCart.slice(0, 8));
        }
      })
      .catch((err) => {
        notify('error', getReadableErrorMessage(err, 'Could not load your saved cart.'));
      });

    loadAddresses();

    setOrdersLoading(true);
    setOrdersError(null);
    ordersUnsubRef.current = subscribeCustomerOrders(
      profileUid,
      (list) => {
        setCustomerOrders(list);
        setOrdersLoading(false);
        setOrdersError(null);
      },
      (err) => {
        const msg = getReadableErrorMessage(err, 'Unable to load your orders.');
        setOrdersLoading(false);
        setOrdersError(msg);
        notify('error', msg);
      }
    );

    setNotificationsLoading(true);
    setNotificationsError(null);
    notifsUnsubRef.current = subscribeNotifications(
      profileUid,
      (list) => {
        setNotifications(list);
        setNotificationsLoading(false);
        setNotificationsError(null);
      },
      (err) => {
        setNotificationsLoading(false);
        setNotificationsError(
          getReadableErrorMessage(err, 'Unable to load notifications.')
        );
      }
    );

    return () => {
      ordersUnsubRef.current?.();
      notifsUnsubRef.current?.();
    };
  }, [
    profileUid,
    profileRole,
    profileIsActive,
    notify,
    loadWishlist,
    loadAddresses,
    customerStreamTick,
    adminOrdersTick,
  ]);

  // Cart & Wishlist Actions
  const syncCart = async (next: CartItem[]) => {
    setCartItems(next);
    if (profile && profile.role === 'customer') {
      try {
        await saveCartItems(profile.uid, next);
      } catch (err: any) {
        notify('error', getReadableErrorMessage(err, 'Could not sync cart.'));
      }
    } else {
      localStorage.setItem(GUEST_CART_KEY, JSON.stringify(next));
    }
  };

  const handleAddToCart = async (
    product: Product,
    qty = 1,
    sourceEl?: HTMLElement | null
  ): Promise<boolean> => {
    const result = validateAddToCart(cartItems, product, qty);
    if (!result.ok) {
      notify(result.level, result.message);
      return false;
    }

    // Launch non-blocking fly-to-cart thumbnail & subtle haptic without delaying cart sync
    try {
      const prefersReduced =
        reduced ||
        (typeof window !== 'undefined' &&
          typeof window.matchMedia === 'function' &&
          window.matchMedia('(prefers-reduced-motion: reduce)').matches);

      if (!prefersReduced) {
        if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
          navigator.vibrate(18);
        }
        const sourceRect = sourceEl?.getBoundingClientRect();
        const targetRect = findVisibleCartTargetRect();
        if (sourceRect && targetRect && sourceRect.width > 0 && targetRect.width > 0) {
          const flightId = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
          setCartFlights((prev) => [
            ...prev.slice(-3),
            {
              id: flightId,
              imageUrl: getProductImage(product, 150),
              startX: sourceRect.left + sourceRect.width / 2,
              startY: sourceRect.top + sourceRect.height / 2,
              endX: targetRect.left + targetRect.width / 2,
              endY: targetRect.top + targetRect.height / 2,
            },
          ]);
        } else {
          setCartBounceTick((t) => t + 1);
        }
      }
    } catch {
      // Animations must never block or fail cart addition
    }

    await syncCart(result.nextItems);
    notify('success', result.message);
    return true;
  };

  const handleProductsRefreshed = useCallback((latestMap: Map<string, Product | null>) => {
    setProducts((prev) =>
      prev.map((p) => {
        if (!latestMap.has(p.id)) return p;
        const fresh = latestMap.get(p.id);
        return fresh ? fresh : { ...p, isActive: false, inStock: false, stock: 0 };
      })
    );
    setCartExtraProducts((prev) => {
      const next = { ...prev };
      let changed = false;
      for (const [id, fresh] of latestMap.entries()) {
        if (fresh) {
          next[id] = fresh;
          changed = true;
        } else if (next[id]) {
          next[id] = { ...next[id], isActive: false, inStock: false, stock: 0 };
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, []);

  const handleToggleWishlist = async (productId: string) => {
    if (!profile) {
      setGuestMode(false);
      notify('info', 'Please sign in to save products to your wishlist.');
      return;
    }
    const exists = wishlistIds.includes(productId);
    const next = exists
      ? wishlistIds.filter((id) => id !== productId)
      : [...wishlistIds, productId];
    setWishlistIds(next);
    try {
      await saveWishlistIds(profile.uid, next);
      notify('info', exists ? 'Removed from wishlist.' : 'Saved to wishlist.');
    } catch (err: any) {
      notify('error', getReadableErrorMessage(err, 'Could not update wishlist.'));
    }
  };

  // Navigation Helpers
  const goForwardCustomer = useCallback((next: CustomerSubScreen) => {
    setNavDirection(1);
    setCustomerScreen(next);
  }, []);

  const goBackCustomer = useCallback((nextTab?: CustomerTab) => {
    setNavDirection(-1);
    if (nextTab) setCustomerTab(nextTab);
    setCustomerScreen({ type: 'tabs' });
  }, []);

  // Android Hardware Back Button navigation
  const backStateRef = useRef({
    splashDone,
    onboardingDone,
    hasSession: Boolean(profile || guestMode),
    role: profile?.role,
    adminScreen,
    adminTab,
    adminMoreSubView,
    customerScreen,
    customerTab,
  });
  backStateRef.current = {
    splashDone,
    onboardingDone,
    hasSession: Boolean(profile || guestMode),
    role: profile?.role,
    adminScreen,
    adminTab,
    adminMoreSubView,
    customerScreen,
    customerTab,
  };

  useEffect(() => {
    return registerAndroidBackButton(
      () => {
        const s = backStateRef.current;
        if (!s.splashDone || !s.onboardingDone || !s.hasSession) {
          return false;
        }
        if (s.role === 'admin') {
          if (s.adminScreen.type !== 'tabs') {
            setAdminScreen({ type: 'tabs' });
            return true;
          }
          if (s.adminTab === 'more' && s.adminMoreSubView !== 'menu') {
            setAdminMoreSubView('menu');
            return true;
          }
          if (s.adminTab !== 'dashboard') {
            setAdminTab('dashboard');
            return true;
          }
          return false;
        }
        if (s.customerScreen.type !== 'tabs') {
          goBackCustomer();
          return true;
        }
        if (s.customerTab !== 'home') {
          setNavDirection(-1);
          setCustomerTab('home');
          return true;
        }
        return false;
      },
      () => notify('info', 'Press back again to exit')
    );
  }, [goBackCustomer, notify]);

  const handleBannerAction = async (link: string) => {
    if (!link || link === 'all') {
      goForwardCustomer({ type: 'productList', categoryId: 'all' });
      return;
    }
    const isCat = categories.some((c) => c.id === link);
    if (isCat) {
      goForwardCustomer({ type: 'productList', categoryId: link });
      return;
    }
    const prod = products.find((p) => p.id === link) || (await fetchProductById(link));
    if (prod && prod.isActive && prod.inStock && prod.stock > 0) {
      goForwardCustomer({ type: 'productDetail', product: prod });
    } else {
      goForwardCustomer({ type: 'productList', categoryId: 'all' });
    }
  };

  const handleOpenProductById = async (productId: string) => {
    const prod = products.find((p) => p.id === productId) || (await fetchProductById(productId));
    if (prod) {
      goForwardCustomer({ type: 'productDetail', product: prod });
    } else {
      notify('error', 'Product is no longer available.');
    }
  };

  const totalCartQty = cartItems.reduce((sum, i) => sum + i.qty, 0);
  const unreadNotifs = notifications.filter((n) => !n.read).length;
  const adminPendingCount = adminOrders.filter((o) => o.status === 'pending').length;

  // Render Root State
  if (!splashDone) {
    return (
      <AuthShell isOffline={isOffline} darkBg>
        <SplashScreen onDone={() => setSplashDone(true)} />
      </AuthShell>
    );
  }

  if (!onboardingDone) {
    return (
      <AuthShell isOffline={isOffline} darkBg={false}>
        <OnboardingScreen
          onComplete={() => {
            localStorage.setItem(ONBOARDING_KEY, 'true');
            setOnboardingDone(true);
          }}
        />
      </AuthShell>
    );
  }

  if (authLoading) {
    return (
      <AuthShell isOffline={isOffline} darkBg>
        <div className="flex-1 flex flex-col items-center justify-center bg-[#0B3D2E] text-white gap-3 p-6">
          <div className="w-8 h-8 rounded-full border-2 border-[#FFC93C] border-t-transparent animate-spin" />
          <p className="text-xs md:text-sm text-white/80">Checking account session...</p>
        </div>
      </AuthShell>
    );
  }

  // Auth Gate (unless guestMode is enabled for optional customer browsing)
  if (!profile && !guestMode) {
    const isAdminUrl =
      typeof window !== 'undefined' && window.location.pathname.startsWith('/admin');
    return (
      <AuthShell isOffline={isOffline} darkBg={false}>
        <ToastBanner toast={toast} onDismiss={() => setToast(null)} />
        <AuthScreen
          initialPortal={isAdminUrl ? 'admin' : 'customer'}
          onLogin={async (payload) => {
            const loggedIn = await login(payload);
            setGuestMode(false);
            if (payload.portal === 'admin' && loggedIn.role === 'admin') {
              setAdminTab('dashboard');
              setAdminScreen({ type: 'tabs' });
              setAdminMoreSubView('menu');
            } else if (payload.portal === 'customer' && loggedIn.role === 'admin') {
              await logout();
              throw new Error('Staff accounts must log in from the Admin tab.');
            } else {
              setCustomerTab('home');
              setCustomerScreen({ type: 'tabs' });
            }
          }}
          onSignUp={async (payload) => {
            await signUpCustomer(payload);
            setGuestMode(false);
            setCustomerTab('home');
            setCustomerScreen({ type: 'tabs' });
          }}
          onGoogleLogin={async () => {
            const loggedIn = await loginWithGoogle();
            if (loggedIn.role === 'admin') {
              await logout();
              throw new Error('Staff accounts must log in from the Admin tab.');
            }
            setGuestMode(false);
            setCustomerTab('home');
            setCustomerScreen({ type: 'tabs' });
          }}
          onForgotPassword={forgotPassword}
          onBrowseAsGuest={() => {
            setGuestMode(true);
            setCustomerTab('home');
            setCustomerScreen({ type: 'tabs' });
          }}
        />
      </AuthShell>
    );
  }

  // ==========================================
  // ADMIN ROLE FLOW (Protected by AdminGuard)
  // ==========================================
  if (profile?.role === 'admin') {
    const activeAdminOrder =
      adminScreen.type === 'orderDetail'
        ? adminOrders.find((o) => o.id === adminScreen.orderId)
        : null;

    const activeDesktopSection: AdminDesktopSection =
      adminScreen.type === 'productForm'
        ? 'products'
        : adminScreen.type === 'orderDetail'
        ? 'orders'
        : adminTab === 'more'
        ? adminMoreSubView !== 'menu'
          ? adminMoreSubView
          : 'more'
        : adminTab;

    const sectionTitle =
      adminScreen.type === 'productForm'
        ? adminScreen.product
          ? 'Edit Product'
          : 'Add Product'
        : adminScreen.type === 'orderDetail'
        ? 'Order Management'
        : activeDesktopSection === 'dashboard'
        ? 'Dashboard Overview'
        : activeDesktopSection === 'products'
        ? 'Products Catalog'
        : activeDesktopSection === 'orders'
        ? 'Orders Management'
        : activeDesktopSection === 'banners'
        ? 'Promotional Banners'
        : activeDesktopSection === 'categories'
        ? 'Product Categories'
        : activeDesktopSection === 'customers'
        ? 'Customers Directory'
        : activeDesktopSection === 'selftest'
        ? 'Firebase Self-Test Suite'
        : 'Admin Tools';

    return (
      <AdminShell
        profile={profile}
        isOffline={isOffline}
        activeTab={adminTab}
        activeSection={activeDesktopSection}
        sectionTitle={sectionTitle}
        pendingCount={adminPendingCount}
        showBottomNav={adminScreen.type === 'tabs'}
        onSelectMobileTab={(tab) => {
          setAdminTab(tab);
          setAdminScreen({ type: 'tabs' });
          if (tab === 'more') setAdminMoreSubView('menu');
        }}
        onSelectDesktopSection={(section) => {
          setAdminScreen({ type: 'tabs' });
          if (section === 'dashboard' || section === 'products' || section === 'orders') {
            setAdminTab(section);
          } else {
            setAdminTab('more');
            setAdminMoreSubView(section === 'more' ? 'menu' : section);
          }
        }}
        onLogout={async () => {
          await logout();
          setGuestMode(false);
        }}
      >
        <ToastBanner toast={toast} onDismiss={() => setToast(null)} />
        <AdminGuard
          onUnauthorized={async () => {
            await logout();
            setGuestMode(false);
          }}
        >
          <Suspense
            fallback={
              <div className="flex-1 flex flex-col items-center justify-center p-6 gap-2.5 bg-[#F4F8F5]">
                <div className="w-8 h-8 rounded-full border-2 border-[#10B981] border-t-transparent animate-spin" />
                <p className="text-xs text-[#6B7C74]">Loading admin workspace...</p>
              </div>
            }
          >
            <div className="flex-1 flex flex-col min-w-0">
              {adminScreen.type === 'productForm' ? (
                <AdminProductFormScreen
                  existingProduct={adminScreen.product}
                  categories={categories}
                  adminUid={profile.uid}
                  onBack={() => setAdminScreen({ type: 'tabs' })}
                  onSaved={loadCatalog}
                  onNotify={notify}
                />
              ) : adminScreen.type === 'orderDetail' ? (
                activeAdminOrder ? (
                  <AdminOrderDetailScreen
                    order={activeAdminOrder}
                    products={products}
                    adminUid={profile.uid}
                    onBack={() => setAdminScreen({ type: 'tabs' })}
                    onStockChanged={loadCatalog}
                    onNotify={notify}
                  />
                ) : (
                  <div className="flex-1 flex flex-col items-center justify-center p-4 bg-[#F4F8F5]">
                    <EmptyState
                      icon={<ClipboardList className="w-7 h-7" />}
                      title="Order not available"
                      description="This order may still be loading or is no longer in the latest feed."
                      actionLabel="Back to Orders"
                      onAction={() => setAdminScreen({ type: 'tabs' })}
                    />
                  </div>
                )
              ) : (
                <>
                  {adminTab === 'dashboard' && (
                    <AdminDashboardScreen
                      orders={adminOrders}
                      products={products}
                      catalogFromSeedFallback={catalogFromSeedFallback}
                      onOpenOrder={(order) =>
                        setAdminScreen({ type: 'orderDetail', orderId: order.id })
                      }
                      onOpenAllOrders={() => setAdminTab('orders')}
                      onEditProduct={(product) =>
                        setAdminScreen({ type: 'productForm', product })
                      }
                      onRefreshCatalog={loadCatalog}
                      onNotify={notify}
                    />
                  )}
                  {adminTab === 'products' && (
                    <AdminProductsScreen
                      products={products}
                      loading={catalogLoading}
                      error={catalogError}
                      onRetry={loadCatalog}
                      adminUid={profile.uid}
                      onAddProduct={() =>
                        setAdminScreen({ type: 'productForm', product: null })
                      }
                      onEditProduct={(product) =>
                        setAdminScreen({ type: 'productForm', product })
                      }
                      onRefreshCatalog={loadCatalog}
                      onNotify={notify}
                    />
                  )}
                  {adminTab === 'orders' && (
                    <AdminOrdersScreen
                      orders={adminOrders}
                      loading={adminOrdersLoading}
                      error={adminOrdersError}
                      onRetry={() => setAdminOrdersTick((t) => t + 1)}
                      onSelectOrder={(order) =>
                        setAdminScreen({ type: 'orderDetail', orderId: order.id })
                      }
                    />
                  )}
                  {adminTab === 'more' && (
                    <AdminMoreScreen
                      profile={profile}
                      banners={banners}
                      categories={categories}
                      activeSubView={adminMoreSubView}
                      onChangeSubView={setAdminMoreSubView}
                      onRefreshCatalog={loadCatalog}
                      onLogout={async () => {
                        await logout();
                        setGuestMode(false);
                      }}
                      onNotify={notify}
                    />
                  )}
                </>
              )}
            </div>
          </Suspense>
        </AdminGuard>
      </AdminShell>
    );
  }

  // ==========================================
  // CUSTOMER ROLE FLOW
  // ==========================================
  const activeCustomerOrder =
    customerScreen.type === 'orderDetail'
      ? customerOrders.find((o) => o.id === customerScreen.orderId)
      : null;

  const requireAuthThen = (action: () => void, message: string) => {
    if (!profile) {
      setGuestMode(false);
      notify('info', message);
      return;
    }
    action();
  };

  const customerScreenKey =
    customerScreen.type === 'tabs'
      ? `tab-${customerTab}`
      : customerScreen.type === 'productDetail'
      ? `detail-${customerScreen.product.id}`
      : customerScreen.type === 'orderDetail'
      ? `order-${customerScreen.orderId}`
      : `sub-${customerScreen.type}`;

  const screenVariants = getDirectionSlideVariants(reduced ? 0 : navDirection);

  return (
    <CustomerShell
      isOffline={isOffline}
      activeTab={customerTab}
      showBottomNav={customerScreen.type === 'tabs'}
      cartCount={totalCartQty}
      cartBounceTick={cartBounceTick}
      wishlistCount={wishlistIds.length}
      unreadNotifications={unreadNotifs}
      onSelectTab={(tab) => {
        setNavDirection(0);
        setCustomerTab(tab);
        setCustomerScreen({ type: 'tabs' });
      }}
      onOpenWishlist={() =>
        requireAuthThen(
          () => goForwardCustomer({ type: 'wishlist' }),
          'Please sign in to view your wishlist.'
        )
      }
      onOpenNotifications={() =>
        requireAuthThen(
          () => goForwardCustomer({ type: 'notifications' }),
          'Please sign in to view your order notifications.'
        )
      }
      onSearchSubmit={(query) =>
        goForwardCustomer({
          type: 'productList',
          categoryId: 'all',
          searchQuery: query,
        })
      }
    >
      <ToastBanner toast={toast} onDismiss={() => setToast(null)} />
      <CartFlightOverlay
        flights={cartFlights}
        onComplete={(id) => {
          setCartFlights((prev) => prev.filter((f) => f.id !== id));
          setCartBounceTick((t) => t + 1);
        }}
      />

      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={customerScreenKey}
          variants={screenVariants}
          initial="initial"
          animate="animate"
          exit="exit"
          className="flex-1 flex flex-col min-w-0"
        >
          {catalogError && customerScreen.type === 'tabs' && customerTab === 'home' ? (
            <div className="p-4">
              <ErrorRetry message={catalogError} onRetry={loadCatalog} />
            </div>
          ) : customerScreen.type === 'productList' ? (
            <ProductListScreen
              products={products}
              categories={categories}
              loading={catalogLoading}
              error={catalogError}
              onRetry={loadCatalog}
              initialCategoryId={customerScreen.categoryId}
              initialSearchQuery={customerScreen.searchQuery}
              autoFocusSearch={customerScreen.autoFocusSearch}
              wishlistIds={wishlistIds}
              hasMore={hasMoreProducts}
              loadingMore={loadingMoreProducts || loadingFullCatalog}
              onLoadMore={handleLoadMoreProducts}
              onBack={() => goBackCustomer()}
              onSelectProduct={(product) =>
                goForwardCustomer({ type: 'productDetail', product })
              }
              onToggleWishlist={(_, id) => handleToggleWishlist(id)}
              onQuickAdd={(e, prod) => handleAddToCart(prod, 1, e.currentTarget as HTMLElement)}
            />
          ) : customerScreen.type === 'productDetail' ? (
            <ProductDetailScreen
              product={
                cartProducts.find((p) => p.id === customerScreen.product.id) ||
                customerScreen.product
              }
              profile={profile}
              orders={customerOrders}
              isWishlisted={wishlistIds.includes(customerScreen.product.id)}
              onBack={() => goBackCustomer()}
              onToggleWishlist={handleToggleWishlist}
              onAddToCart={(prod, qty, sourceEl) => handleAddToCart(prod, qty, sourceEl)}
              onNotify={notify}
            />
          ) : customerScreen.type === 'wishlist' ? (
            <WishlistScreen
              products={cartProducts}
              wishlistIds={wishlistIds}
              loading={wishlistLoading}
              error={wishlistError}
              onRetry={loadWishlist}
              onBack={() => goBackCustomer()}
              onSelectProduct={(product) =>
                goForwardCustomer({ type: 'productDetail', product })
              }
              onToggleWishlist={(_, id) => handleToggleWishlist(id)}
              onQuickAdd={(e, prod) => handleAddToCart(prod, 1, e.currentTarget as HTMLElement)}
              onBrowseShop={() =>
                goForwardCustomer({ type: 'productList', categoryId: 'all' })
              }
            />
          ) : customerScreen.type === 'checkout' && profile ? (
            <CheckoutScreen
              profile={profile}
              cartItems={cartItems}
              products={cartProducts}
              addresses={addresses}
              isOffline={isOffline}
              onBack={() => goBackCustomer('cart')}
              onAddressSaved={(addr) => setAddresses((prev) => [...prev, addr])}
              onProductsRefreshed={handleProductsRefreshed}
              onRefreshCart={async () => {
                await syncCart([...cartItems]);
              }}
              onOrderCreated={(order) => {
                setCartItems([]);
                goForwardCustomer({ type: 'orderSuccess', order });
              }}
              onNotify={notify}
            />
          ) : customerScreen.type === 'orderSuccess' ? (
            <OrderSuccessScreen
              order={customerScreen.order}
              onTrackOrder={(order) =>
                goForwardCustomer({ type: 'orderDetail', orderId: order.id })
              }
              onContinueShopping={() => goBackCustomer('home')}
            />
          ) : customerScreen.type === 'orderDetail' ? (
            activeCustomerOrder ? (
              <OrderDetailScreen
                order={activeCustomerOrder}
                onBack={() => goBackCustomer('orders')}
                onCancelOrder={async (orderId) => {
                  if (!profile) return;
                  try {
                    await cancelCustomerPendingOrder(orderId, profile.uid);
                    notify('info', 'Order cancelled.');
                  } catch (err: any) {
                    notify('error', getReadableErrorMessage(err, 'Could not cancel order.'));
                  }
                }}
                onOpenProductById={handleOpenProductById}
              />
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center p-4 bg-[#F4F8F5]">
                <EmptyState
                  icon={<ClipboardList className="w-7 h-7" />}
                  title="Order not available"
                  description="This order may still be loading or belongs to another account."
                  actionLabel="Back to My Orders"
                  onAction={() => goBackCustomer('orders')}
                />
              </div>
            )
          ) : customerScreen.type === 'notifications' ? (
            <NotificationsScreen
              notifications={notifications}
              loading={notificationsLoading}
              error={notificationsError}
              onRetry={() => setCustomerStreamTick((t) => t + 1)}
              onBack={() => goBackCustomer()}
              onMarkRead={(id) => markNotificationRead(id).catch(() => {})}
              onMarkAllRead={() => markAllNotificationsRead(notifications).catch(() => {})}
              onOpenOrderById={(orderId) =>
                goForwardCustomer({ type: 'orderDetail', orderId })
              }
            />
          ) : customerScreen.type === 'addresses' && profile ? (
            <SavedAddressesScreen
              profile={profile}
              addresses={addresses}
              loading={addressesLoading}
              error={addressesError}
              onBack={() => goBackCustomer()}
              onRefresh={loadAddresses}
              onNotify={notify}
            />
          ) : customerScreen.type === 'contact' ? (
            <ContactScreen onBack={() => goBackCustomer()} />
          ) : (
            <>
              {customerTab === 'home' && (
                <HomeScreen
                  profile={profile}
                  banners={banners}
                  categories={categories}
                  products={products}
                  loading={catalogLoading}
                  wishlistIds={wishlistIds}
                  unreadNotifications={unreadNotifs}
                  onOpenSearch={() =>
                    goForwardCustomer({
                      type: 'productList',
                      categoryId: 'all',
                      autoFocusSearch: true,
                    })
                  }
                  onOpenNotifications={() =>
                    requireAuthThen(
                      () => goForwardCustomer({ type: 'notifications' }),
                      'Please sign in to view your order notifications.'
                    )
                  }
                  onOpenWishlist={() =>
                    requireAuthThen(
                      () => goForwardCustomer({ type: 'wishlist' }),
                      'Please sign in to view your wishlist.'
                    )
                  }
                  onSelectCategory={(catId) =>
                    goForwardCustomer({ type: 'productList', categoryId: catId })
                  }
                  onSelectProduct={(product) =>
                    goForwardCustomer({ type: 'productDetail', product })
                  }
                  onToggleWishlist={(_, id) => handleToggleWishlist(id)}
                  onQuickAdd={(e, prod) =>
                    handleAddToCart(prod, 1, e.currentTarget as HTMLElement)
                  }
                  onBannerAction={handleBannerAction}
                  onOpenContact={() => goForwardCustomer({ type: 'contact' })}
                />
              )}

              {customerTab === 'categories' && (
                <CategoriesScreen
                  categories={categories}
                  products={products}
                  loading={catalogLoading}
                  error={catalogError}
                  onRetry={loadCatalog}
                  onSelectCategory={(catId) =>
                    goForwardCustomer({ type: 'productList', categoryId: catId })
                  }
                  onOpenSearch={() =>
                    goForwardCustomer({
                      type: 'productList',
                      categoryId: 'all',
                      autoFocusSearch: true,
                    })
                  }
                  onOpenContact={() => goForwardCustomer({ type: 'contact' })}
                />
              )}

              {customerTab === 'cart' && (
                <CartScreen
                  cartItems={cartItems}
                  products={cartProducts}
                  loadingProducts={catalogLoading || resolvingCartProducts}
                  isOffline={isOffline}
                  onUpdateQty={(productId, qty) => {
                    const clamped = Math.min(20, Math.max(1, qty));
                    const next = cartItems.map((i) =>
                      i.productId === productId ? { ...i, qty: clamped } : i
                    );
                    syncCart(next);
                  }}
                  onRemoveItem={(productId) => {
                    const next = cartItems.filter((i) => i.productId !== productId);
                    syncCart(next);
                  }}
                  onClearCart={() => syncCart([])}
                  onSelectProduct={(product) =>
                    goForwardCustomer({ type: 'productDetail', product })
                  }
                  onCheckout={() =>
                    requireAuthThen(
                      () => goForwardCustomer({ type: 'checkout' }),
                      'Please sign in or create an account to place your COD order.'
                    )
                  }
                  onBrowseShop={() =>
                    goForwardCustomer({ type: 'productList', categoryId: 'all' })
                  }
                />
              )}

              {customerTab === 'orders' && (
                <OrdersScreen
                  orders={customerOrders}
                  loading={ordersLoading}
                  error={ordersError}
                  onRetry={() => setCustomerStreamTick((t) => t + 1)}
                  onSelectOrder={(order) =>
                    goForwardCustomer({ type: 'orderDetail', orderId: order.id })
                  }
                  onBrowseShop={() => {
                    if (!profile) {
                      setGuestMode(false);
                      notify('info', 'Sign in to view and track your orders.');
                    } else {
                      goForwardCustomer({ type: 'productList', categoryId: 'all' });
                    }
                  }}
                />
              )}

              {customerTab === 'profile' && (
                <ProfileScreen
                  profile={profile}
                  unreadNotifications={unreadNotifs}
                  wishlistCount={wishlistIds.length}
                  onOpenOrders={() => {
                    setNavDirection(0);
                    setCustomerTab('orders');
                  }}
                  onOpenAddresses={() =>
                    requireAuthThen(
                      () => goForwardCustomer({ type: 'addresses' }),
                      'Sign in to manage addresses.'
                    )
                  }
                  onOpenWishlist={() =>
                    requireAuthThen(
                      () => goForwardCustomer({ type: 'wishlist' }),
                      'Sign in to view wishlist.'
                    )
                  }
                  onOpenNotifications={() =>
                    requireAuthThen(
                      () => goForwardCustomer({ type: 'notifications' }),
                      'Sign in to view notifications.'
                    )
                  }
                  onOpenContact={() => goForwardCustomer({ type: 'contact' })}
                  onUpdateProfile={updateLocalProfile}
                  onLogout={async () => {
                    await logout();
                    setGuestMode(false);
                  }}
                  onGoToLogin={() => setGuestMode(false)}
                  onNotify={notify}
                />
              )}
            </>
          )}
        </motion.div>
      </AnimatePresence>
    </CustomerShell>
  );
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <ErrorBoundary>
        <AuthProvider>
          <MainRouter />
        </AuthProvider>
      </ErrorBoundary>
    </MotionConfig>
  );
}
