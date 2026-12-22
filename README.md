# Askari Solar Energy App

Mobile-first e-commerce & order management application for **Askari Solar Energy (Pakistan)** built with React, TypeScript, Tailwind CSS, Firebase Authentication, and Cloud Firestore (Spark free plan · Cash on Delivery only).

## Features
- **One App, Two Roles**: `Customer` and `Admin` portal toggle on login (`Admin` cannot sign up; role is set manually in Firestore Console).
- **Customer Journey**: Splash & 3-slide Onboarding, Home (search, banner carousel, categories, featured, discount deals), Categories grid, Product List (search, brand/capacity/price/in-stock filters, sort, `limit(20)` pagination), Product Detail (specs, warranty, delivered-only reviews, Call/WhatsApp), Wishlist, Cart (always resolves latest PKR prices), COD Checkout (transaction with item snapshots & `AS-XXXXXX` order number), Realtime Orders & Tracking Timeline, Realtime In-App Notifications, Saved Addresses, Profile, Contact Askari.
- **Admin Flow (in-app, protected by `AdminGuard` + Firestore Rules)**: Dashboard (Today orders, Pending count, Low Stock alerts, COD revenue, 1-tap catalog seed), Orders Management (status filters, COD call verification, total check, Confirm deducts stock once via `stockDeducted` guard, Cancel restores stock, Payment Collected toggle), Products CRUD (step-wise form, Quick Price Edit, `priceHistory` audit log, `isActive` hide/unhide, `inStock`, Hard Delete with confirm, Cloudinary unsigned upload + URL/gallery), Banners, Categories, Customers (read-only).

## Run with Docker

1. Copy the example environment file and verify your values:
   ```bash
   cp .env.example .env
   ```
2. Ensure `firebase-applet-config.json` in the project root contains your Firebase Web App config (copied into the Docker image automatically; `VITE_FIREBASE_*` variables in `.env` are optional overrides only when set).
3. Build and start the container:
   ```bash
   docker compose up --build
   ```
4. Open [http://localhost:8080](http://localhost:8080) in your browser.

## Run without Docker

1. Make sure **Node.js 20** (or newer) is installed.
2. Copy the environment template:
   ```bash
   cp .env.example .env
   ```
3. Install dependencies and start the Vite dev server:
   ```bash
   npm install
   npm run dev
   ```
4. Open [http://localhost:3000](http://localhost:3000) in your browser.

## Set up your own Firebase project

1. **Create a Firebase Project & Web App**:
   - In the [Firebase Console](https://console.firebase.google.com/), create a project and register a **Web App**.
   - Replace `firebase-applet-config.json` in the project root with your Web App's `projectId`, `appId`, `apiKey`, `authDomain`, `firestoreDatabaseId` (use `"(default)"` for the standard Firestore database), `storageBucket`, and `messagingSenderId`.
2. **Enable Authentication**:
   - Open **Authentication → Sign-in method** and enable **Email/Password** (and optionally **Google**).
3. **Create Cloud Firestore**:
   - Open **Firestore Database → Create database** (Spark free plan is fully supported).
4. **Deploy Security Rules (`firestore.rules`)**:
   - Deploy `firestore.rules` via Firebase CLI:
     ```bash
     firebase deploy --only firestore:rules
     ```
   - Recommended composite indexes for production:
     - `products`: `isActive` (ASC) + `categoryId` (ASC) + `createdAt` (DESC)
     - `orders`: `userId` (ASC) + `createdAt` (DESC)
     - `orders`: `status` (ASC) + `createdAt` (DESC)
     - `reviews`: `productId` (ASC) + `createdAt` (DESC)
     - `notifications`: `userId` (ASC) + `createdAt` (DESC)
5. **Create the First Admin Account**:
   - Create the staff user in **Firebase Console → Authentication → Users** (or sign up once as a customer).
   - Open **Firestore Database → `users` collection → `{uid}` document**.
   - Set `"role": "admin"` and `"isActive": true` (if creating the doc manually, include `name`, `email`, `phone`, `role: "admin"`, `photoUrl: null`, `isActive: true`, `createdAt`).
6. **Seed the Catalog from the Admin Dashboard**:
   - Log in via the **Admin** toggle in the app and tap **"Seed Catalog to Firestore"** on the Dashboard to create `meta/orderCounter`, 5 categories, 22 PKR solar products, and 3 home banners.

## Optional Cloudinary Image Upload
Configure in `.env` (already pre-listed in `.env.example` without secrets):
```env
VITE_CLOUDINARY_CLOUD_NAME=qwjfn5rg
VITE_CLOUDINARY_UPLOAD_PRESET=askari_products
```
If omitted, Admin can still paste image URLs or pick from the built-in solar product photography assets.

## Admin Self-Test Suite (Admin → More → Self-Test)
Runs **27 live E2E & security checks** against Firebase using an isolated secondary Firebase app instance (`selftest+<timestamp>@askari.test`) and a dedicated temporary product (`ZZ SELFTEST PRODUCT`), keeping the Admin session intact and cleaning up test artifacts in a `finally` block:
- **Core Flow (Tests 1–6)**: Customer signup, COD order creation, idempotent Admin Confirm stock deduction, Admin Cancel stock restore + Deliver & COD Collected, delivered-only review (`orderId_productId`) & duplicate block, customer pending cancel vs delivered cancel block.
- **Rule Probes (Tests 7–14)**: Customer role escalation block, customer product write block, lower-price order tamper block, invalid order payload blocks (total mismatch, qty > 20, > 8 items, deliveryFee > 0), cross-user order/notification read blocks, notification/category/banner/`meta/orderCounter` write blocks, non-delivered/other-user review blocks, unauthenticated read boundaries.
- **Delivery (Test 15)**: Status pipeline (`Confirmed -> Packed -> Shipped -> Delivered` + `collected`), customer order stream & private notifications per step, and Dashboard COD Collected total inclusion.
- **Price (Test 16)**: Cart + `adminQuickUpdatePrice`, Checkout price re-check & rules rejection on old price, new-price order success, snapshot preservation on earlier orders, and `priceHistory` audit entry.
- **Hide/Stock (Tests 17–20)**: Hidden product excluded from customer catalog/search & rules-blocked, Out-of-Stock (`inStock: false` and `stock: 0`) UI/Add-to-Cart/rules enforcement, insufficient stock Confirm refusal, and concurrent double-Confirm single-deduction safety.
- **Reviews (Test 21)**: Delivered review submission, duplicate block, and live product rating/count recalculation.
- **Catalog (Tests 22–23, 26)**: Admin Product CRUD + invalid price rejections (`0`, `-100`, `99.5`, string) in app & rules; Admin Banners & Categories CRUD + customer write/delete denial; Customer catalog filter/sort suite (brand, capacity, price ranges, in-stock, category, multi-word search, AND combos, 5 sort modes, hidden exclusion, Clear all).
- **Image (Test 24)**: Unsigned Cloudinary upload of a generated 1×1 canvas PNG via `VITE_CLOUDINARY_*`, `https://` URL return & image load check.
- **Access (Test 25)**: Customer cross-user/admin/priceHistory/cart/wishlist/address/notification read denials and `AdminGuard` role checks for customer, guest (`null`), and disabled profiles.

## Removing the Admin Self-Test Screen Before Public Release
The **Admin → More → Self-Test** tool runs live E2E and security checks against Firebase. Before public release:
1. Delete `src/screens/admin/AdminSelfTestScreen.tsx` and `src/lib/selfTestRunner.ts`.
2. Remove the `selftest` menu entry and `AdminSelfTestScreen` import/render from `src/screens/admin/AdminMoreScreen.tsx`.
3. Optionally remove the `targetDb: Firestore = db` parameter from `src/lib/firestore.ts`.
