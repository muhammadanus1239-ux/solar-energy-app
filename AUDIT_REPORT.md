# Askari Solar Energy — Audit & Official Catalog Replacement Report

**Date:** 2026-12-08  
**Scope:** Official 51-product PDF catalog replacement (`solar-market-estimate-dec-2026_560f9b85.pdf`) + Full App Audit & Fix Pass (`AUDIT -> FIX -> RE-CHECK`) without modifying `firestore.rules`.

---

## 1. Files Inspected & Modified

- **Catalog & Data Layer:** `src/lib/seedData.ts`, `src/lib/firestore.ts`, `src/lib/firebase.ts`, `src/lib/storeLogic.ts`, `src/lib/format.ts`, `src/lib/assets.ts`, `firestore.indexes.json` (created)
- **App Shell & State:** `src/App.tsx`, `src/context/AuthContext.tsx`, `src/components/AdminGuard.tsx`, `src/components/ErrorBoundary.tsx`, `src/components/ui/ToastBanner.tsx`, `src/components/ui/ProductCard.tsx`
- **Customer Screens:** `src/screens/customer/HomeScreen.tsx`, `src/screens/customer/ProductListScreen.tsx`, `src/screens/customer/ProductDetailScreen.tsx`, `src/screens/customer/WishlistScreen.tsx`, `src/screens/customer/CheckoutScreen.tsx`, `src/screens/customer/OrderDetailScreen.tsx`
- **Admin & Verification:** `src/screens/admin/AdminDashboardScreen.tsx`, `src/screens/admin/AdminMoreScreen.tsx`, `src/screens/admin/AdminProductFormScreen.tsx`, `src/lib/selfTestRunner.ts`
- **Rules Checked (Unmodified):** `firestore.rules`

---

## 2. Rules vs Code Mismatches & Security Guardrails (`firestore.rules` Unchanged)

- **`firestore.rules` was NOT edited and no security rules were weakened.**
- **Media URL Validation (XSS/Scheme Injection Prevention):** Added `isSafeMediaUrl(url)` in `src/lib/firestore.ts` rejecting `javascript:` / `data:` URIs and enforcing safe `https://`, `http://`, or relative `/...` local asset URLs before Firestore writes in `adminSaveProduct`, `adminSaveCategory`, `adminSaveBanner`, as well as UI handlers in `AdminMoreScreen.tsx` and `AdminProductFormScreen.tsx`.
- **Upload MIME & Size Validation:** Added explicit `file.type.startsWith('image/')` and `10 MB` size limits in `AdminProductFormScreen.tsx` with `inputEl.value = ''` cleared in `finally` so re-selecting a corrected file always fires `onChange`.
- **Legacy Non-PDF Firestore Product Deactivation:** Updated `seedInitialDataToFirestore()` in `src/lib/firestore.ts` to batch writes (chunked at 400 operations) across all 51 official PDF items (`oldPrice: 0`, `discountPercent: 0` explicitly cleared on sync) and automatically set `{ isActive: false, inStock: false, stock: 0 }` on any existing Firestore `products` document whose ID is not in `OFFICIAL_PRODUCT_IDS` (fixing stale/dummy products cleanly without violating soft-hide practices).
- **Dashboard Catalog Drift Detection:** Updated `AdminDashboardScreen.tsx` to detect missing official PDF products, price/oldPrice/status drift against `SEED_PRODUCTS`, or active/in-stock legacy non-PDF items, surfacing a one-click `Sync 51 Products to Firestore` action.

---

## 3. Other Bugs & Code Quality Issues Fixed (By Severity)

### Critical (2)
1. **Duplicate / Unbounded Hydrated Catalog Leak (`src/App.tsx`):** Removed a duplicate `hydratedCartIdsRef` hydration effect that appended resolved cart items directly into `products`, which could leak hidden/unavailable items into catalog-derived lists. Unified cart + wishlist ID hydration through `fetchLatestProductsByIds` into `cartExtraProducts` and passed `cartProducts` to `CartScreen`, `CheckoutScreen`, `WishlistScreen`, and `ProductDetailScreen`.
2. **Checkout Double-Submit & Async Address Race (`src/screens/customer/CheckoutScreen.tsx`):** Added synchronous `submittingRef` guard in `handlePlaceOrder` to eliminate duplicate COD order creation on rapid taps, plus `userSelectedAddressRef` and an async default-address sync effect when saved addresses finish loading after mount.

### Medium (8)
3. **Auth Listener Churn on Profile Edits (`src/App.tsx`):** Changed `loadWishlist`, `loadAddresses`, and the real-time `orders` / `notifications` listener `useEffect` dependencies from the full `[profile]` object reference to primitive fields (`profile?.uid`, `profile?.role`, `profile?.isActive`) so editing profile name/phone does not tear down and re-subscribe Firestore listeners.
4. **False Positive Add-to-Cart Micro-Feedback (`src/App.tsx`, `src/components/ui/ProductCard.tsx`, `src/screens/customer/ProductDetailScreen.tsx`):** Updated `handleAddToCart` to return `Promise<boolean>` so `ProductCard` and `ProductDetailScreen` only play the green checkmark confirmation on success and trigger the shake feedback when cart addition is rejected (e.g., max 8 items or out of stock).
5. **ProductDetail Stale Local State Across Navigation (`src/screens/customer/ProductDetailScreen.tsx`, `src/App.tsx`):** Reset `activeImg`, `qty`, `showReviewForm`, `reviewRating`, `reviewComment`, and `addedSuccess` whenever `product.id` changes, and resolved `ProductDetailScreen`'s `product` prop against `cartProducts` so refreshed stock/prices update immediately.
6. **Wishlist Hiding Out-of-Stock Saved Items (`src/screens/customer/WishlistScreen.tsx`):** Relaxed wishlist filtering to `wishlistIds.includes(p.id) && p.isActive` while keeping page-2+ saved items hydrated via `cartProducts`.
7. **Unbounded Main Bundle Size (`src/App.tsx`, `src/screens/admin/AdminMoreScreen.tsx`):** Code-split all 6 Admin screens (`AdminDashboardScreen`, `AdminProductsScreen`, `AdminProductFormScreen`, `AdminOrdersScreen`, `AdminOrderDetailScreen`, `AdminMoreScreen`) with `React.lazy` + `<Suspense>` (and lazy-loaded `AdminSelfTestScreen` inside `AdminMoreScreen`).
8. **Outdated E2E Self-Test Assertions (`src/lib/selfTestRunner.ts`):** Updated `t26` to validate all 51 official PDF items (count, unique IDs, exact sample PKR prices, zero fake `oldPrice`/`discountPercent`, category-matched `ASSETS` images, and full filter/sort matrix) and updated the suite subtitle in `AdminMoreScreen.tsx` to `"Run 27 E2E & security rule checks"`.

### Minor (6)
9. **Mixed-Language Error/Guard Strings (`src/components/AdminGuard.tsx`, `src/context/AuthContext.tsx`, `src/lib/firebase.ts`):** Replaced leftover mixed Roman-Urdu UI strings with consistent English copy.
10. **Raw JSON Error Display in ErrorBoundary (`src/components/ErrorBoundary.tsx`):** Routed caught errors through `getReadableErrorMessage()` so raw serialized `FirestoreErrorInfo` objects never appear in UI.
11. **Zero Delivery Fee Formatting Consistency (`src/screens/customer/OrderDetailScreen.tsx`):** Standardized zero delivery fee display to `'PKR 0 (Free)'`.
12. **Touch Targets & Form Accessibility (`src/components/ui/ToastBanner.tsx`, `src/components/ui/ProductCard.tsx`, `src/screens/customer/ProductDetailScreen.tsx`, `src/screens/customer/CheckoutScreen.tsx`, `src/screens/admin/AdminProductFormScreen.tsx`):** Expanded mobile close/quick-add/star touch targets to `44x44px`, added `aria-label`s, `htmlFor`/`id` label bindings, and stable row keys on product spec editors.
13. **Dynamic Document Title (`src/App.tsx`):** Updated `document.title` dynamically across auth, customer, and admin views.
14. **Clean Code Verification:** Verified zero `TODO`/`FIXME`, zero `console.log` statements, and zero leftover dummy contact phone numbers outside form placeholders and throwaway self-test records.

---

## 4. Firestore Query & Index Check

Created `/firestore.indexes.json` covering all 7 composite index queries used in `src/lib/firestore.ts`:
1. `products`: `(isActive ASC, createdAt DESC)`
2. `products`: `(categoryId ASC, createdAt DESC)`
3. `products`: `(isActive ASC, categoryId ASC, createdAt DESC)`
4. `orders`: `(userId ASC, createdAt DESC)`
5. `orders`: `(status ASC, createdAt DESC)`
6. `notifications`: `(userId ASC, createdAt DESC)`
7. `reviews`: `(productId ASC, createdAt DESC)`

---

## 5. Checks Run & Official PDF Catalog Verification

- **Official 51-Product PDF Verification (`npx tsx`):** Verified all 51 products (`p-longi-550`..`p-acc-l2-stand` + `x-01`..`x-29`) match `/public/assets/aistudio/solar-market-estimate-dec-2026_560f9b85.pdf` on ID, category (`12 panels`, `17 inverters`, `15 batteries`, `3 kits`, `4 accessories`), brand, warranty (`Shop se confirm karein` on `x-01`..`x-29`), exact integer PKR price, zero fake `oldPrice`/`discountPercent`, active/in-stock flags, and category-matched `ASSETS` images.
- **Filter, Sort, Cart & Price-Drift Checks (`npx tsx`):** Verified `filterAndSortCustomerProducts`, `extractCustomerFilterBrands`, `extractCustomerFilterCapacities`, `resolveCartRows`, and `verifyCheckoutCartWithLatest` across all 51 products.
- **Strict TypeScript Check:** `npx tsc --noEmit --noUnusedLocals --noUnusedParameters` exited with `0` errors.
- **ESLint:** `npx eslint .` exited with `0` errors and `0` warnings.
- **Production Build & Lint:** Verified cleanly via `compile_applet` (`vite build`) and `lint_applet`.

> **Admin Action Required for Live Firestore:** Open the Admin Dashboard after deploying or logging in as admin and click **Sync 51 Products to Firestore** (or use **More -> Sync Official 51-Product Catalog**) so the live Firestore database updates all 51 PDF prices/items and marks any legacy dummy product documents as unavailable/out of stock.
