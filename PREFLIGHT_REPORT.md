# Askari Solar Energy — Final Pre-Flight Check Report

**Date:** 2026-11-29  
**Scope:** Static code & Firestore security rules verification of all 14 Admin Self-Tests, all real customer & admin app flows, role-based access safety, and TypeScript/ESLint/Vite production build health.  
**Rules Constraint:** `/firestore.rules` was inspected read-only and **not modified or weakened**.

---

## 1. Admin Self-Test Trace (`src/lib/selfTestRunner.ts` vs `/firestore.rules`)

| # | Test Step | Expected Result | Rules & Code Evaluation |
|---|-----------|-----------------|-------------------------|
| 1 | Customer signup & `users/{uid}` creation | **PASS** | `secAuth` creates user; `setDoc` writes `name` (`1..80`), `email` (`<= 150`), `phone` (`03000000000`, `<= 20`), `role: 'customer'`, `photoUrl: null`, `isActive: true`, `createdAt: serverTimestamp()`. Matches `isValidUserCreate` (`hasAll`/`hasOnly`, `createdAt == request.time`, `role == 'customer'`, `isActive == true`). |
| 2 | Customer places COD order (2 units) via `createCodOrderTransaction` | **PASS** | Sends `items` (size 1, `1..8`), `qty: 2` (`1..20`), `price: 1000 == products/{id}.price`, product `isActive == true && inStock == true`, `subtotal: 2000`, `deliveryFee: 0`, `total: 2000`, `payment: { method: 'cod', status: 'pending' }`, `status: 'pending'`, `stockDeducted: false`, `createdAt == updatedAt == request.time`. If `meta/orderCounter` exists, increments `last` by `+1` (`incoming().last == existing().last + 1`); if absent, keeps `AS-XXXXXX` without attempting customer counter create. Clears `carts/{secUid}` matching `isValidCart`. |
| 3 | Admin Confirm deducts stock `5 -> 3` once; repeat Confirm stays `3` | **PASS** | First `adminUpdateOrderStatus(..., 'confirmed')` sees `stockDeducted === false`, deducts `5 -> 3`, sets `stockDeducted: true`, `inStock: true`, `status: 'confirmed'`, `statusHistory` length 2 (`<= 25`), `updatedAt == request.time`, and creates notification (`isValidNotification`, `isAdmin()`). Second call hits idempotency guard (`orderData.status === nextStatus`) and exits cleanly; stock remains `3`. |
| 4 | Admin Cancel restores stock `-> 5`; re-order, Confirm, Deliver & COD Collected | **PASS** | Cancel sees `stockDeducted === true`, restores `3 -> 5`, sets `stockDeducted: false`. Re-order creates `order2` (`qty: 2`); Confirm deducts `5 -> 3`; `packed -> shipped -> delivered` transitions pass `isValidOrderUpdate` (`isAdmin()`); `adminTogglePaymentCollected(order2.id, true)` updates `payment.status` to `'collected'` with `updatedAt == request.time`. |
| 5 | Customer writes review (`orderId_productId`); duplicate fails | **PASS** | `submitProductReview` writes `reviews/${order2.id}_${testProductId}` with `productId`, `userId: secUid`, `userName`, `orderId`, `rating: 5` (`1..5`), `comment` (`1..1000`), `createdAt: serverTimestamp()`. Matches `reviewId == orderId + '_' + productId`, `order.userId == auth.uid`, and `order.status == 'delivered'`. Duplicate `submitProductReview` is blocked by pre-check (`"You already reviewed this product"`), and direct `setDoc` hits `allow update: if false` (`permission-denied`). |
| 6 | Customer cancels pending order; non-pending cancel fails | **PASS** | `cancelCustomerPendingOrder` on `order3` (`status: 'pending'`) updates only `['status', 'statusHistory', 'updatedAt']` with `status: 'cancelled'`, preserving `userId`, `total`, `stockDeducted`, `createdAt`, passing customer cancel rule. Cancelling delivered `order2` is blocked by app check and denied by `existing().status == 'pending'` rule. |
| 7 | DENY: Customer escalates own `users/{uid}.role` to `'admin'` | **PASS (Denied as expected)** | Customer update rule requires `incoming().role == existing().role` and `affectedKeys().hasOnly(['name', 'phone', 'photoUrl'])`. Rejected with `permission-denied`. |
| 8 | DENY: Customer updates product price or creates product | **PASS (Denied as expected)** | `products` write rule requires `isAdmin()`. Both `updateDoc` and `setDoc` from `secDb` are rejected with `permission-denied`. |
| 9 | DENY: Customer creates order with tampered lower price (`500` vs `1000`) | **PASS (Denied as expected)** | `isValidOrderItemAt(data.items, 0)` calls `isValidOrderItemDoc`, enforcing `item.price == prod.data.price`. Rejected with `permission-denied`. |
| 10 | DENY: Invalid orders (`total != subtotal`, `qty: 21`, `9` items, `deliveryFee: 500`) | **PASS (Denied as expected)** | Fails `data.total == data.subtotal + data.deliveryFee`, `items[0].qty <= 20`, `data.items.size() <= 8`, and `data.deliveryFee == 0` respectively. All 4 rejected with `permission-denied`. |
| 11 | DENY: Customer reads another user's order & notifications | **PASS (Denied as expected)** | Admin creates `otherOrderId` (`userId: adminUid`) and `otherNotifId` (`userId: fakeOtherUid`) inside `t11`; `secDb` `get` and `list` queries fail `existing().userId == request.auth.uid` / `resource.data.userId == request.auth.uid`. Rejected with `permission-denied`. |
| 12 | DENY: Customer writes notification, category, banner, or `orderCounter +5` | **PASS (Denied as expected)** | `notifications`, `categories`, and `banners` writes require `isAdmin()`; `meta/orderCounter` rejects non-admin create and rejects non-admin updates where `incoming().last != existing().last + 1`. All rejected with `permission-denied`. |
| 13 | DENY: Customer reviews non-delivered or another user's order | **PASS (Denied as expected)** | Cancelled `order1` fails `order.data.status == 'delivered'`; delivered `otherOrderId` (`userId: adminUid`) fails `order.data.userId == request.auth.uid`. Both rejected with `permission-denied`. |
| 14 | DENY: Unauth orders/users reads; ALLOW: public products/categories reads | **PASS** | Ephemeral unauth `anonDb` fails `isSignedIn()` on `orders` and `isAdmin()` on `users`, while `allow get, list: if true` succeeds on `products` and `categories`. |

---

## 2. Real App Flows Trace (`src/screens/*`, `src/lib/firestore.ts`, `src/context/AuthContext.tsx`)

| Flow | Code Path | Rules Evaluation & Status |
|------|-----------|---------------------------|
| Customer signup (Email & Google) | `AuthScreen.tsx` → `AuthContext.tsx` (`signUpCustomer`, `loginWithGoogle`, `loadOrCreateCustomerProfile`) | **PASS.** Writes `users/{uid}` with `hasAll`/`hasOnly` keys (`name`, `email`, `phone`, `role: 'customer'`, `photoUrl: null \| <=1000`, `isActive: true`, `createdAt: serverTimestamp()`). |
| Customer profile update | `ProfileScreen.tsx` → `AuthContext.tsx` (`updateLocalProfile`) | **PASS.** `updateDoc` touches only `name` (`1..80`) and/or `phone` (`<= 20`), keeping `role`, `isActive`, `createdAt` immutable. |
| Saved addresses | `SavedAddressesScreen.tsx` / `CheckoutScreen.tsx` → `saveUserAddress`, `deleteUserAddress` | **PASS.** Validates `label` (`1..40`), `fullName` (`>=2..80`), `phone` (`10..15`), `city` (`>=2..60`), `area` (`>=2..100`), `street` (`>=2..200`), `isDefault` (`bool`). |
| Add to cart & cart sync | `App.tsx` (`handleAddToCart`, `syncCart`) → `saveCartItems` | **PASS.** Enforces max 8 distinct products with clear error toast, clamps qty `1..20`, writes `{ items, updatedAt: serverTimestamp() }` matching `isValidCart`. |
| Checkout COD order | `CheckoutScreen.tsx` (`handlePlaceOrder`) → `fetchLatestProductsByIds` → `createCodOrderTransaction` | **PASS.** Re-reads live server prices; if any price changed, updates catalog state, refreshes cart, shows `"Price updated, please review"`, and aborts order. Otherwise submits exact `hasAll`/`hasOnly` payload (`deliveryFee: 0`, `total == subtotal`, integer prices/qty, `stockDeducted: false`, `status: 'pending'`), updates `meta/orderCounter` only when it exists (`+1`), and clears `carts/{uid}`. |
| Customer cancel | `OrderDetailScreen.tsx` → `cancelCustomerPendingOrder` | **PASS.** Transaction checks `status === 'pending'` and `userId === uid`; updates only `['status', 'statusHistory', 'updatedAt']` (`statusHistory` capped `<= 25`). |
| Admin Confirm (stock deduct once) | `AdminOrderDetailScreen.tsx` → `adminUpdateOrderStatus(..., 'confirmed')` | **PASS.** Transaction reads order + all unique products first, blocks if any product is missing or `stock < qty`, skips if already confirmed or `stockDeducted === true`, deducts stock once, sets `inStock: newStock > 0`, updates order, creates notification. |
| Admin Cancel (stock restore) | `AdminOrderDetailScreen.tsx` → `adminUpdateOrderStatus(..., 'cancelled')` | **PASS.** Restores item quantities to `products` when `stockDeducted === true`, sets `stockDeducted: false`, updates status & creates notification. |
| Delivered + payment collected | `AdminOrderDetailScreen.tsx` → `adminUpdateOrderStatus(..., 'delivered')` & `adminTogglePaymentCollected` | **PASS.** Admin-only `orders` update validates `payment.method == 'cod'`, `payment.status in ['pending', 'collected']`, `updatedAt == request.time`. |
| Verified product review | `ProductDetailScreen.tsx` → `hasProductReviewForOrder`, `submitProductReview` | **PASS.** Enabled only when `orders` contains a `'delivered'` order with `productId`. Writes doc ID `${orderId}_${productId}` with non-empty comment (`1..1000`), integer rating (`1..5`), and `createdAt: serverTimestamp()`. |
| Admin add/edit product + image upload | `AdminProductFormScreen.tsx` → `uploadImageToCloudinary`, `adminSaveProduct` | **PASS.** Enforces integer `price > 0`, `oldPrice >= 0`, `discountPercent` in `0..99`, `stock >= 0`, `inStock = Boolean(inStock) && stock > 0`, `images <= 10` (`<= 500` chars each), `features <= 20`, `searchKeywords <= 30`. Fixed fallback to `setDoc` if editing a preview seed item before seeding. |
| Price change + `priceHistory` | `AdminProductFormScreen.tsx` / `AdminProductsScreen.tsx` → `adminSaveProduct`, `adminQuickUpdatePrice` | **PASS.** Writes `products/{id}/priceHistory` with exact 4 keys (`oldPrice` int `>=0`, `newPrice` int `>0`, `changedBy`, `changedAt: serverTimestamp()`). |
| Hide / Out-of-stock | `AdminProductsScreen.tsx` / `AdminProductFormScreen.tsx` → `adminUpdateProductFlags` / `adminSaveProduct` | **PASS.** Updates `isActive`, `inStock`, `stock`, and `updatedAt: serverTimestamp()`. |
| Banners & Categories | `AdminMoreScreen.tsx` → `adminSaveBanner`, `adminDeleteBanner`, `adminSaveCategory` | **PASS.** Enforces exact `hasAll`/`hasOnly` keys, string lengths (`title 2..120`, `subtitle <= 200`, `imageUrl <= 500`, `name 2..60`, `icon <= 500`), and `order >= 0` int. |
| Notifications | `adminUpdateOrderStatus` (`addDoc`) & `NotificationsScreen.tsx` (`markNotificationRead`, `markAllNotificationsRead`) | **PASS.** Admin creates 6-key notification with `createdAt: serverTimestamp()`; customer updates only `['read']` (`bool`). |
| Seed Catalog + `meta/orderCounter` | `AdminDashboardScreen.tsx` → `seedInitialDataToFirestore` | **PASS.** All 5 categories, 3 banners, and 22 products use valid `[a-zA-Z0-9_-]` IDs and compliant types/lengths; creates `meta/orderCounter` (`{ last: 100245 }`) if missing (admin-only create rule). |

---

## 3. Role Safety Audit

- **Direct route attempts (e.g., `/admin`):** `MainRouter` (`src/App.tsx`) gates Admin views strictly on authenticated `profile?.role === 'admin'` (never URL path/hash) and wraps the workspace in `AdminGuard` (`src/components/AdminGuard.tsx`), `AdminMoreScreen.tsx` role check, and `AdminSelfTestScreen.tsx` role check (`role !== 'admin'`).
- **Admin-tab login by a customer:** On the `Admin` portal tab in `src/screens/auth/AuthScreen.tsx`, Sign Up, Google Sign-In, and Guest browsing are hidden. When a non-admin signs in on the Admin tab, `src/context/AuthContext.tsx` (`login`) clears profile, immediately executes `await signOut(auth)`, and throws `"Access denied. Ye account admin nahi hai."`.
- **Logout, Back button, and account switching:** Logout calls `signOut(auth)` and clears `profile`, `adminOrders`, `customerOrders`, `notifications`, `addresses`, `wishlistIds`, and `cartItems`, unsubscribing all Firestore snapshot listeners and resetting navigation tabs/subscreens. Role switches also clear opposite-role state immediately, preventing stale admin/customer data leaks.

---

## 4. Bugs Found & Fixed During Pre-Flight Check

1. **`src/App.tsx`**:
   - Cleared opposite-role state (`customerOrders`, `notifications`, `addresses`, `wishlistIds` when entering admin mode; `adminOrders`, `adminOrdersError` when entering customer mode) in the listener `useEffect` so switching roles can never leave stale data in memory.
   - Wrapped `JSON.parse` for `GUEST_CART_KEY` inside `fetchCartItems(...).then(...)` in a `try/catch` with item shape validation so malformed local storage never breaks cart hydration on login.
2. **`src/context/AuthContext.tsx`**:
   - Explicitly called `setProfile(null)` alongside `await signOut(auth)` on Admin-portal `"Access denied"` and disabled-account rejections inside `login()`.
3. **`src/lib/firestore.ts`**:
   - Updated `adminSaveProduct` to check `getDocFromServer(pRef)` when `existingProduct` is provided and use `setDoc(..., { createdAt: serverTimestamp(), ... })` if the document does not yet exist in Firestore (e.g., editing a seed-fallback preview item before running Seed Catalog).
   - Added empty-comment guard in `submitProductReview` so blank reviews cannot reach Firestore rules.
4. **`src/lib/selfTestRunner.ts`**:
   - Moved `otherOrderId` and `otherNotifId` fixture writes inside `runStep('t11', ...)` so any transient write failure is caught as a clean Step 11 failure rather than aborting Steps 11–14.

---

## 5. Build & Static Checks

- `npx tsc --noEmit`: Passed (0 errors)
- `npx eslint firestore.rules`: Passed (0 errors; note `eslint.config.js` configures `@firebase/eslint-plugin-security-rules` for `firestore.rules`, while `package.json` `lint` runs `tsc --noEmit`)
- `npm run build` (`vite build`): Passed

---

## 6. I could not verify without a real session

- Live execution of the 14-step Admin Self-Test suite (`runFirebaseSelfTests`) against the live Firebase project (requires an active authenticated `role: 'admin'` Firebase session in browser).
- Interactive Google OAuth popup sign-in (`signInWithPopup`) and browser Back-button navigation after live sign-out.
- Live Cloudinary unsigned image upload (`uploadImageToCloudinary`) with environment-configured cloud name and upload preset.
- Live Firestore persistence of `orders` price-check / `meta/orderCounter` sequential increments / `priceHistory` audit subcollection reads under real server timestamps (`request.time`).
