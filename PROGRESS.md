# Askari Solar Energy App — Build Progress

## Done
- Item 1: Setup, `src/theme/colors.ts` tokens, `PhoneFrame` (390px layout, centered phone frame on desktop), 5-tab customer & 4-tab admin bottom navigation, reusable components (`Button`, `Input`, `ProductCard`, `StatusPill`, `BrandLogo`, `FeedbackStates`, `ConfirmDialog`, `ToastBanner`).
- Item 2: `SplashScreen` (sunshine animation), `OnboardingScreen` (3 slides + Skip), `AuthScreen` (`Customer | Admin` toggle, Login/Sign Up/Forgot Password, React Hook Form + Zod validation, `03XXXXXXXXX` phone validation, Google login on Customer tab only).
- Item 3: Provisioned Firebase (`august-repeater-vg33w`), implemented `src/lib/firebase.ts`, `AuthContext.tsx` (`users/{uid}` role `'customer'`, role routing, Admin access denied check), and `AdminGuard.tsx`.
- Item 4: Implemented `src/lib/firestore.ts`, `src/lib/seedData.ts` (5 categories, 22 realistic PKR products, 3 banners), and `src/lib/cloudinary.ts`.
- Item 5: Built `HomeScreen`, `CategoriesScreen`, `ProductListScreen` (filters by price/brand/capacity/stock, sort, search, `limit(20)` pagination), and `ProductDetailScreen` (gallery, specs, warranty, delivered-only reviews, sticky Call/WhatsApp/Add to Cart).
- Item 6: Built `WishlistScreen` & `CartScreen` (resolves latest PKR prices, out-of-stock warnings, quantity steppers, free delivery calculation).
- Item 7: Built `CheckoutScreen` (COD only) + `createCodOrderTransaction` (snapshot items, `AS-XXXXXX` orderNumber, `statusHistory`, `stockDeducted: false`) + `OrderSuccessScreen`.
- Item 8: Built `OrdersScreen` & `OrderDetailScreen` (realtime order listener, vertical status timeline, customer cancels pending orders only).
- Item 9: Built `NotificationsScreen` (realtime Firestore listener, mark read, deep link to order).
- Item 10: Built `AdminDashboardScreen` (today orders, pending count, low stock alerts, COD collected revenue, 1-tap Firestore catalog seed).
- Item 11: Built `AdminOrdersScreen` & `AdminOrderDetailScreen` (status filters, COD verification call button, total verification check, Confirm deducts stock once via `stockDeducted` guard, Cancel restores stock, Payment Collected toggle).
- Item 12: Built `AdminProductsScreen` & `AdminProductFormScreen` (search, Active/Hidden/Out-of-stock filters, Quick Price Edit + `priceHistory` audit log, step-wise Add/Edit form, Cloudinary upload, Sunshine Yellow Save, Hard Delete with confirm).
- Item 13: Built `AdminMoreScreen` (Banners add/toggle/delete, Categories add/edit/toggle, Customers read-only directory, Logout).
- Item 14: Built `ProfileScreen`, `SavedAddressesScreen`, and `ContactScreen` (Call, WhatsApp, address, hours, Facebook link).
- Item 15: Loading skeletons, empty states, error retry, offline banner & disabled ordering, `limit(20)` pagination.
- Item 16: Finalized and ESLint-verified `firestore.rules`, deployed rules via `DeployRules`, created `firebase-blueprint.json`, `security_spec.md`, and `README.md`.
- Item 17: Completed self-audit of customer & admin journeys (fixed banner/category `id` field stripping before Firestore write) and verified clean TypeScript + Vite build.

## Current
- Complete (All 17 checklist items finished and verified).

## Next
- Enable Email/Password (and Google) in Firebase Console if not already enabled, and create the first Admin user in Firestore Console (`users/{uid}.role = "admin"`).

## KNOWN ISSUES
- None.

## ASSUMPTIONS
1. **Platform Adaptation**: Implemented as a mobile-first React + Vite + TypeScript + Tailwind web app (`390px` phone layout, centered phone frame on desktop, native bottom tab bar) per the user prompt, translating all screens/flows from the Expo React Native PDFs.
2. **Delivery Charges (PRD Open Item #1)**: Free delivery on orders >= PKR 50,000; standard PKR 1,500 flat fee below PKR 50,000 across major Pakistani cities.
3. **Reviews Rating Aggregation (TRD §5 vs Schema §5 Conflict)**: Schema §5 restricts `products/{id}` writes strictly to `isAdmin()`, while TRD §5 mentions updating `ratingAvg` on review creation. Following the Schema for data/rules, customer review submission writes to `reviews/{reviewId}` (enforced for delivered orders only in `firestore.rules`), and `ProductDetailScreen` computes the live average dynamically from `reviews` + product base ratings.
4. **Cloudinary Upload**: Supports unsigned Cloudinary uploads via `VITE_CLOUDINARY_CLOUD_NAME` & `VITE_CLOUDINARY_UPLOAD_PRESET`, plus direct image URLs and built-in solar product photography assets when Cloudinary env vars are empty.
