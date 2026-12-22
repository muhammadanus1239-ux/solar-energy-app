# Askari Solar Energy — Security Rules Specification

## 1. Data Invariants
1. **Strict Role Isolation**: Every self-registered user in `users/{uid}` MUST be created with `role == 'customer'` and `isActive == true`. Only an existing admin (`users/{auth.uid}.role == 'admin'`) or Firebase Console can assign `role == 'admin'`.
2. **PII Privacy**: `users/{uid}` and `users/{uid}/addresses/{addressId}` contain email, phone, and home addresses; `read` is strictly limited to the document owner (`request.auth.uid == uid`) or `isAdmin()`.
3. **Catalog Integrity**: Only `isAdmin()` can create, update, or delete `products`, `products/{id}/priceHistory`, `categories`, and `banners`. Public/customers have read-only access.
4. **Order Integrity & State Machine**:
   - Customers can create `orders/{orderId}` ONLY with `userId == request.auth.uid`, `status == 'pending'`, `payment.method == 'cod'`, `payment.status == 'pending'`, and `stockDeducted == false`.
   - Customers can update an order ONLY to transition `status` from `'pending'` to `'cancelled'`, keeping all other fields (`total`, `items`, `payment`, `userId`, `stockDeducted`) immutable.
   - Only `isAdmin()` can transition orders through `confirmed`, `packed`, `shipped`, `delivered`, `cancelled` or mark `payment.status == 'collected'`.
5. **Reviews**: Authenticated users can create `reviews/{reviewId}` ONLY with `userId == request.auth.uid` and `rating` between 1 and 5. Only `isAdmin()` can delete reviews.
6. **Notifications**: Customers can read and mark `read: true` ONLY on their own `notifications/{id}` (`userId == request.auth.uid`). Only `isAdmin()` can create notifications.

## 2. Adversarial "Dirty Dozen" Payloads (All Must Return PERMISSION_DENIED)
1. **Role Escalation on Signup**: `POST users/{uid}` with `{ role: "admin", ... }` by non-admin.
2. **Self-Promotion Update**: `PATCH users/{uid}` changing `role` from `"customer"` to `"admin"`.
3. **Shadow Field Injection**: `PATCH users/{uid}` adding `{ isVerifiedAdmin: true }`.
4. **PII Cross-Read**: Customer A reading `users/{customerB_uid}` or `users/{customerB_uid}/addresses/{addrId}`.
5. **Catalog Tampering**: Customer updating `products/{id}` price to `1` PKR.
6. **Fake Order Spoofing**: Customer A creating `orders/{id}` with `userId: customerB_uid`.
7. **Pre-Confirmed Order Bypass**: Customer creating `orders/{id}` with `status: "confirmed"` or `payment: { method: "cod", status: "collected" }`.
8. **Cancel Shipped Order**: Customer updating `orders/{id}` where `existing.status == "shipped"` to `"cancelled"`.
9. **Customer Total Tampering**: Customer updating `orders/{id}` `total` field while cancelling a pending order.
10. **Review Impersonation**: Customer A creating `reviews/{id}` with `userId: customerB_uid` or `rating: 99`.
11. **Fake Notification Injection**: Customer creating `notifications/{id}` for another user.
12. **Cart/Wishlist Cross-Write**: Customer A writing to `carts/{customerB_uid}` or `wishlists/{customerB_uid}`.
