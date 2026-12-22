# Askari Solar Energy — QA & Verification Report

## PASSED

- **Part A — Build Health & Leftover Audit**:
  - `npx tsc --noEmit --noUnusedLocals --noUnusedParameters` exited with `0` errors.
  - `npx eslint firestore.rules` (`@firebase/eslint-plugin-security-rules`) exited with `0` errors.
  - `npm run build` (Vite production bundle) succeeded cleanly (`dist/index.html`, CSS, JS emitted).
  - Leftover scan across `src/`: `0` `TODO`/`FIXME`, `0` `console.log`, `0` `window.alert`/`window.open`, `0` dummy `onClick={() => {}}` handlers, `0` hardcoded secrets, and `0` unused routes.
- **Part B — Firestore Rules vs App Payload Audit (`firestore.rules` untouched)**:
  - `users/{uid}` create (`AuthContext.tsx`): exact key set (`name`, `email`, `phone`, `role`, `photoUrl`, `isActive`, `createdAt`), `role: 'customer'`, `isActive: true`, `createdAt: serverTimestamp()`.
  - `users/{uid}` update (`AuthContext.tsx`): only `{ name, phone }` sent via `updateDoc`, matching `affectedKeys().hasOnly(['name', 'phone', 'photoUrl'])`.
  - `users/{uid}/addresses/{addressId}`: exact 7 keys (`label`, `fullName`, `phone`, `city`, `area`, `street`, `isDefault`) within exact character bounds.
  - `carts/{uid}` & `wishlists/{uid}`: exact keys + `serverTimestamp()`, cart capped at 8 items (qty `1..20`), wishlist deduplicated and capped at `100`.
  - `orders/{orderId}` create: exact keys, `items` `1..8`, `qty` int `1..20`, `price` int > 0 matching live product doc, `subtotal == sum(price * qty)`, `deliveryFee == 0`, `total == subtotal + deliveryFee`, `payment: { method: 'cod', status: 'pending' }`, `status: 'pending'`, `stockDeducted: false`, `serverTimestamp()`.
  - `orders/{orderId}` customer cancel: updates only `{ status: 'cancelled', statusHistory, updatedAt }`, `statusHistory.length <= 25`, allowed only for `pending` owner orders.
  - `notifications/{id}`: admin create matches exact schema; customer read updates only `{ read: true }`.
  - `reviews/{reviewId}`: document ID enforced as `${orderId}_${productId}`, exact 7 fields with integer `rating` `1..5` and `serverTimestamp()`.
  - `products/{productId}`, `priceHistory`, `categories`, `banners`, `meta/orderCounter`: all seed records (`5` categories, `3` banners, `22` products validated programmatically via `tsx`) and admin mutations conform to field types, integer coercion, and length/list bounds.
- **Part C — Flow Logic Traces**:
  - **Signup & Roles**: Customer signup/Google login always creates `role: 'customer'`; `AuthScreen` disables signup on Admin tab; Firestore rules reject client-side `role` promotion.
  - **Cart & COD Checkout**: Live prices fetched via `fetchLatestProductsByIds` before order creation; price changes refresh cart and halt with `"Price updated, please review"`; paginated catalog items `#21+` hydrated automatically into `App.tsx` state.
  - **Customer Cancel**: Only `pending` orders show Cancel button and pass `cancelCustomerPendingOrder` + Firestore rules.
  - **Admin Confirm / Cancel / Stock**: `adminUpdateOrderStatus` aggregates quantities per `productId`, executes all `tx.get` reads before any `tx.update`, aborts with insufficient-stock message without confirming if stock is short, prevents duplicate stock deduction on repeated clicks, and restores stock once on post-confirm cancellation (`stock >= 0`).
  - **Admin Price Edit & Snapshots**: `adminSaveProduct` and `adminQuickUpdatePrice` log old/new integer prices to `products/{id}/priceHistory`; existing `orders` preserve item snapshot prices (`AdminOrderDetailScreen` flags price differences).
  - **Hidden & Out-of-Stock Filtering**: `!p.isActive || !p.inStock || p.stock <= 0` products are excluded from `HomeScreen`, `CategoriesScreen` counts, `ProductListScreen`, `WishlistScreen`, banner product navigation, and blocked from cart/order submission.
  - **Reviews**: Restricted to `delivered` orders with `orderId_productId`, surfaces `"You already reviewed this product"` on existing review (including server lookup via `hasProductReviewForOrder`), and computes live aggregate rating cleanly.
  - **AdminGuard & Account Switching**: `AdminGuard` blocks non-admin access; switching accounts or logging out resets active tabs/subscreens and clears in-memory signed-in cart state.
  - **Offline / Loading / Empty / Error States**: Verified across Home, Categories, Product List, Wishlist, Cart, Orders, Order Detail, Notifications, Saved Addresses, Admin Products, Admin Orders, Admin Order Detail, and Admin More subviews.

## FIXED

- `/src/lib/format.ts`: Removed unused `PAYMENT_CONFIG` import (`TS6133`); added `getReadableErrorMessage` to translate JSON-wrapped Firestore permission/validation errors into clean UI messages.
- `/src/lib/firestore.ts`:
  - Added `DomainValidationError` so business validation errors preserve clear messages instead of raw JSON wrapping.
  - Fixed Firestore `runTransaction` read-before-write violation in `adminUpdateOrderStatus` by reading all distinct product docs before performing stock updates; added idempotent status guard, short-stock error abort on Confirm, single-restore on Cancel, and `statusHistory` <= 25 cap; wrapped non-critical notification creation cleanly.
  - Fixed `fetchProductReviews` fallback query (when composite index is absent) and added `hasProductReviewForOrder`.
  - Sanitized and clamped payloads against `firestore.rules` in `saveWishlistIds`, `saveUserAddress`, `createCodOrderTransaction`, `cancelCustomerPendingOrder`, `adminSaveProduct`, `adminQuickUpdatePrice`, `adminUpdateProductFlags`, `adminSaveCategory`, and `adminSaveBanner`.
- `/src/App.tsx`:
  - Removed unused `React` import (`TS6133`).
  - Added account-switch/logout navigation and cart reset, plus automatic hydration of cart product details beyond the initial 20-item catalog page.
  - Exposed loading, error, and retry states for Wishlist, Saved Addresses, Customer Orders, Notifications, Categories, Product List, Admin Products, and Admin Orders; added graceful fallback UI when an `orderDetail` subscreen has no matching order; guarded banner product deep-links against hidden/out-of-stock products; added `onStockChanged` refresh after Admin Confirm/Cancel.
- `/src/screens/customer/HomeScreen.tsx`, `CategoriesScreen.tsx`, `ProductListScreen.tsx`, `WishlistScreen.tsx`, `ProductDetailScreen.tsx`, `OrdersScreen.tsx`, `NotificationsScreen.tsx`, `SavedAddressesScreen.tsx`, `CheckoutScreen.tsx`, `ProfileScreen.tsx`:
  - Enforced hiding of inactive (`isActive: false`) and out-of-stock products across all customer lists, counts, and add-to-cart paths.
  - Removed redundant `inStockOnly` badge inflation in `ProductListScreen.tsx`.
  - Wired `hasProductReviewForOrder`, loading skeletons, error retry banners, empty states, minimum address field length checks, and `getReadableErrorMessage`.
- `/src/screens/admin/AdminDashboardScreen.tsx`, `AdminProductsScreen.tsx`, `AdminProductFormScreen.tsx`, `AdminOrdersScreen.tsx`, `AdminOrderDetailScreen.tsx`, `AdminMoreScreen.tsx`:
  - Added catalog/orders/customers loading skeletons, empty states, and error retry controls; enforced rule-compliant string/list bounds and integer price validation; wrapped banner/category toggles and deletes in `try/catch`; wired `onStockChanged` catalog refresh on order confirmation/cancellation.

## NEEDS MANUAL TEST

1. **Email/Password Signup & Google Sign-In (`Customer | Admin` Toggle)**:
   - Open Auth screen -> Sign Up as a new Customer -> verify `users/{uid}` is created in Firestore with `role: "customer"`.
   - Switch toggle to `Admin` and try signing in with that customer account -> verify `"Access denied. Ye account admin nahi hai."` appears and Admin screens remain inaccessible.
2. **Admin Seed Catalog & Live COD Order Flow**:
   - Sign in as an Admin (whose `users/{uid}.role == "admin"` in Firestore) -> click **Seed Catalog to Firestore** on Dashboard -> verify 5 categories, 22 products, 3 banners, and `meta/orderCounter` are created.
   - Sign in as a Customer -> add up to 8 different products -> try adding a 9th product -> verify cart limit message appears -> place a COD order -> verify sequential `AS-XXXXXX` order number and `stockDeducted: false`.
3. **Checkout Live Price Tamper & Change Detection**:
   - Place an item in Customer cart -> as Admin in another tab, change that product's price -> return to Customer Checkout and click **Place COD Order** -> verify order is blocked with `"Price updated, please review"` and cart shows updated price.
4. **Admin Confirm Stock Deduction, Short-Stock Rejection & Restore on Cancel**:
   - As Admin, confirm a pending order where stock >= requested qty -> verify product stock decreases once and `stockDeducted: true`.
   - Cancel that confirmed order -> verify stock is restored once and `stockDeducted: false`.
   - Place an order when stock is 2, lower product stock to 1 as Admin, then try confirming -> verify confirmation fails with `"Insufficient stock..."` error and order remains `pending`.
5. **Customer Pending Cancel & Delivered Review Flow**:
   - Place a COD order as Customer -> cancel it while `pending` -> verify status becomes `cancelled`; verify Cancel button does not appear once `confirmed`.
   - Advance an order to `delivered` as Admin -> open the product as that Customer -> submit a review -> verify review appears, and revisiting shows `"You already reviewed this product"`.
6. **Offline Banner & Real-Time Notifications**:
   - Toggle browser DevTools to **Offline** -> verify offline banner appears and checkout submission is blocked -> restore Online and verify Admin status update delivers a notification row to the Customer Notifications screen.
