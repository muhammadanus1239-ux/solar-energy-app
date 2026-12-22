import React, { useMemo, useState } from 'react';
import {
  ShoppingCart,
  Trash2,
  Minus,
  Plus,
  AlertTriangle,
  ArrowRight,
  Truck,
} from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { CartItem, Product } from '../../types';
import { Button } from '../../components/ui/Button';
import { EmptyState, ListRowSkeleton } from '../../components/ui/FeedbackStates';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { ProductImage } from '../../components/ui/ProductImage';
import { calculateDeliveryFee, formatPKR } from '../../lib/format';
import { resolveCartRows } from '../../lib/storeLogic';
import { PAYMENT_CONFIG } from '../../theme/colors';
import { AnimatedNumber, DURATION, EASE_OUT } from '../../lib/motion';

interface CartScreenProps {
  cartItems: CartItem[];
  products: Product[];
  loadingProducts?: boolean;
  isOffline: boolean;
  onUpdateQty: (productId: string, qty: number) => void;
  onRemoveItem: (productId: string) => void;
  onClearCart: () => void;
  onSelectProduct: (product: Product) => void;
  onCheckout: () => void;
  onBrowseShop: () => void;
}

export const CartScreen: React.FC<CartScreenProps> = ({
  cartItems,
  products,
  loadingProducts = false,
  isOffline,
  onUpdateQty,
  onRemoveItem,
  onClearCart,
  onSelectProduct,
  onCheckout,
  onBrowseShop,
}) => {
  const reduced = useReducedMotion();
  const [confirmClear, setConfirmClear] = useState(false);

  const resolvedItems = useMemo(
    () => resolveCartRows(cartItems, products),
    [cartItems, products]
  );

  const hasUnavailableItem = resolvedItems.some(
    ({ isOutOfStock, exceedsStock }) => isOutOfStock || exceedsStock
  );

  const subtotal = resolvedItems.reduce(
    (sum, { product, qty }) => sum + Math.round(product.price) * qty,
    0
  );
  const deliveryFee = calculateDeliveryFee(subtotal);
  const total = subtotal + deliveryFee;

  const isResolvingInitial =
    loadingProducts && cartItems.length > 0 && resolvedItems.length === 0;

  return (
    <div className="flex-1 flex flex-col bg-[#F4F8F5]">
      {/* Header */}
      <div className="bg-white border-b border-[#DCE7E0] md:border md:rounded-[16px] px-4 h-14 flex items-center justify-between shrink-0 sticky top-0 md:static z-20">
        <div className="flex items-center gap-2">
          <h1 className="font-display text-lg font-bold text-[#12221B]">My Cart</h1>
          {resolvedItems.length > 0 && (
            <span className="text-xs font-semibold text-[#6B7C74] tabular-nums">
              ({resolvedItems.length} item{resolvedItems.length === 1 ? '' : 's'})
            </span>
          )}
        </div>
        {resolvedItems.length > 0 && (
          <button
            type="button"
            onClick={() => setConfirmClear(true)}
            aria-label="Clear cart"
            className="min-w-[44px] min-h-[44px] px-2 rounded-xl flex items-center justify-center gap-1.5 text-[#DC2626] md:hover:bg-[#FEE2E2]/50 cursor-pointer text-xs font-semibold"
          >
            <Trash2 className="w-4.5 h-4.5" />
            <span className="hidden md:inline">Clear Cart</span>
          </button>
        )}
      </div>

      <div className="p-4 md:px-0 md:py-5">
        {isResolvingInitial ? (
          <div className="space-y-3 max-w-2xl">
            <ListRowSkeleton />
            <ListRowSkeleton />
          </div>
        ) : resolvedItems.length === 0 ? (
          <div className="max-w-lg mx-auto">
            <EmptyState
              icon={<ShoppingCart className="w-7 h-7" />}
              title="Your cart is empty"
              description="Add solar panels, inverters, batteries, or complete kits to place a Cash on Delivery order."
              actionLabel="Browse Products"
              onAction={onBrowseShop}
            />
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-6 items-start">
            {/* Left Column: Notices + Cart Items */}
            <div className="lg:col-span-8 space-y-3 min-w-0">
              {resolvedItems.length >= 8 && (
                <div className="bg-[#EAF2ED] border border-[#DCE7E0] rounded-2xl p-3 flex items-start gap-2.5 text-xs text-[#0B3D2E]">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#10B981]" />
                  <span>
                    Cart limit: maximum <strong>8 different products</strong> per order reached.
                  </span>
                </div>
              )}

              {hasUnavailableItem && (
                <div className="bg-[#FEF3C7] border border-[#FDE68A] rounded-2xl p-3 flex items-start gap-2.5 text-xs text-[#92400E]">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#F59E0B]" />
                  <span>
                    Some items in your cart are unavailable, out of stock, or exceed available quantity. Remove or adjust them before checkout.
                  </span>
                </div>
              )}

              <div className="space-y-3">
                <AnimatePresence initial={false}>
                  {resolvedItems.map(
                    ({ product, qty, isHidden, isOutOfStock, exceedsStock }) => {
                      return (
                        <motion.div
                          key={product.id}
                          layout={reduced ? false : 'position'}
                          initial={reduced ? { opacity: 0 } : { opacity: 0, y: 8 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={
                            reduced
                              ? { opacity: 0 }
                              : { opacity: 0, x: -24, scale: 0.96 }
                          }
                          transition={{ duration: DURATION.fast, ease: EASE_OUT }}
                          className={`bg-white rounded-[16px] p-3 md:p-4 border shadow-2xs flex gap-3 md:gap-4 ${
                            isOutOfStock || exceedsStock
                              ? 'border-[#FECACA]'
                              : 'border-[#EAF2ED]'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => onSelectProduct(product)}
                            aria-label={`View ${product.name}`}
                            className="w-[72px] h-[72px] sm:w-20 sm:h-20 md:w-24 md:h-24 rounded-xl bg-[#F8FAF9] border border-[#EAF2ED] overflow-hidden shrink-0 cursor-pointer block"
                          >
                            <ProductImage
                              source={product}
                              alt={product.name}
                              width={300}
                              fit="cover"
                              eager
                              className="w-full h-full"
                            />
                          </button>

                          <div className="flex-1 min-w-0 flex flex-col justify-between gap-2">
                            <div className="flex items-start justify-between gap-2">
                              <button
                                type="button"
                                onClick={() => onSelectProduct(product)}
                                className="text-left cursor-pointer min-w-0"
                              >
                                <h2 className="text-xs md:text-sm font-semibold text-[#12221B] line-clamp-2 leading-snug md:hover:text-[#0B3D2E]">
                                  {product.name}
                                </h2>
                                <p className="text-[13px] md:text-sm font-bold text-[#0B3D2E] tabular-nums mt-0.5">
                                  {formatPKR(product.price)}
                                </p>
                              </button>

                              <motion.button
                                type="button"
                                whileTap={reduced ? undefined : { scale: 0.88 }}
                                onClick={() => onRemoveItem(product.id)}
                                aria-label={`Remove ${product.name}`}
                                className="min-w-[44px] min-h-[44px] md:min-w-[36px] md:min-h-[36px] -mr-2 -mt-2 md:m-0 rounded-lg text-[#6B7C74] md:hover:text-[#DC2626] md:hover:bg-[#FEE2E2]/40 flex items-center justify-center cursor-pointer shrink-0"
                              >
                                <Trash2 className="w-4 h-4" />
                              </motion.button>
                            </div>

                            {isOutOfStock ? (
                              <div className="flex items-center justify-between pt-1">
                                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold bg-[#FEE2E2] text-[#DC2626]">
                                  {isHidden ? 'Unavailable' : 'Out of Stock'}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => onRemoveItem(product.id)}
                                  className="min-h-[36px] px-2 text-xs font-semibold text-[#DC2626] underline cursor-pointer"
                                >
                                  Remove
                                </button>
                              </div>
                            ) : (
                              <div className="flex items-center justify-between pt-1 gap-2">
                                <div className="inline-flex items-center gap-1 bg-[#F4F8F5] rounded-xl p-1 border border-[#DCE7E0]">
                                  <motion.button
                                    type="button"
                                    whileTap={reduced ? undefined : { scale: 0.9 }}
                                    onClick={() => {
                                      if (qty <= 1) onRemoveItem(product.id);
                                      else onUpdateQty(product.id, qty - 1);
                                    }}
                                    aria-label="Decrease quantity"
                                    className="w-9 h-9 md:w-8 md:h-8 rounded-lg bg-white flex items-center justify-center text-[#12221B] md:hover:bg-[#EAF2ED] cursor-pointer"
                                  >
                                    <Minus className="w-3.5 h-3.5" />
                                  </motion.button>
                                  <div className="w-7 flex items-center justify-center overflow-hidden">
                                    <AnimatePresence mode="popLayout" initial={false}>
                                      <motion.span
                                        key={qty}
                                        initial={
                                          reduced ? { opacity: 0 } : { opacity: 0, y: -7 }
                                        }
                                        animate={{ opacity: 1, y: 0 }}
                                        exit={
                                          reduced ? { opacity: 0 } : { opacity: 0, y: 7 }
                                        }
                                        transition={{ duration: 0.14, ease: EASE_OUT }}
                                        className="text-center text-xs md:text-sm font-bold tabular-nums"
                                      >
                                        {qty}
                                      </motion.span>
                                    </AnimatePresence>
                                  </div>
                                  <motion.button
                                    type="button"
                                    whileTap={reduced ? undefined : { scale: 0.9 }}
                                    disabled={qty >= Math.min(20, product.stock)}
                                    onClick={() =>
                                      onUpdateQty(
                                        product.id,
                                        Math.min(20, product.stock, qty + 1)
                                      )
                                    }
                                    aria-label="Increase quantity"
                                    className="w-9 h-9 md:w-8 md:h-8 rounded-lg bg-white flex items-center justify-center text-[#12221B] md:hover:bg-[#EAF2ED] disabled:opacity-40 cursor-pointer"
                                  >
                                    <Plus className="w-3.5 h-3.5" />
                                  </motion.button>
                                </div>

                                <span className="text-xs md:text-sm font-bold text-[#12221B] tabular-nums">
                                  <AnimatedNumber
                                    value={product.price * qty}
                                    format={formatPKR}
                                  />
                                </span>
                              </div>
                            )}

                            {exceedsStock && (
                              <p className="text-[11px] font-medium text-[#DC2626]">
                                Only {product.stock} left in stock
                              </p>
                            )}
                            {!exceedsStock && !isOutOfStock && qty >= 20 && (
                              <p className="text-[11px] font-medium text-[#6B7C74]">
                                Max 20 units per product per order
                              </p>
                            )}
                          </div>
                        </motion.div>
                      );
                    }
                  )}
                </AnimatePresence>
              </div>
            </div>

            {/* Right Column: Delivery Progress + Order Summary */}
            <div className="lg:col-span-4 space-y-3 lg:sticky lg:top-24">
              <div className="bg-[#EAF2ED] rounded-2xl p-3.5 flex items-center gap-2.5 text-xs text-[#0B3D2E]">
                <Truck className="w-4 h-4 text-[#10B981] shrink-0" />
                {deliveryFee === 0 ? (
                  <span className="font-medium">
                    You unlocked <strong>Free Delivery</strong> across Pakistan!
                  </span>
                ) : (
                  <span>
                    Add{' '}
                    <strong>
                      {formatPKR(PAYMENT_CONFIG.freeDeliveryThresholdPkr - subtotal)}
                    </strong>{' '}
                    more for Free Delivery.
                  </span>
                )}
              </div>

              <div className="bg-white rounded-[16px] p-4 md:p-5 border border-[#EAF2ED] space-y-3 shadow-2xs">
                <h2 className="font-display text-sm md:text-base font-bold text-[#12221B]">
                  Order Summary
                </h2>

                <div className="space-y-2 text-xs md:text-sm">
                  <div className="flex justify-between text-[#6B7C74]">
                    <span>Subtotal</span>
                    <AnimatedNumber
                      value={subtotal}
                      format={formatPKR}
                      className="font-semibold text-[#12221B]"
                    />
                  </div>
                  <div className="flex justify-between text-[#6B7C74]">
                    <span>Delivery Charges</span>
                    <span className="font-semibold text-[#12221B] tabular-nums">
                      {deliveryFee === 0 ? 'PKR 0 (Free)' : formatPKR(deliveryFee)}
                    </span>
                  </div>
                  <div className="pt-2.5 border-t border-[#EAF2ED] flex justify-between text-sm md:text-base font-bold text-[#0B3D2E]">
                    <span>Total (COD)</span>
                    <AnimatedNumber value={total} format={formatPKR} />
                  </div>
                </div>

                <div className="pt-1">
                  <Button
                    fullWidth
                    disabled={hasUnavailableItem || isOffline}
                    onClick={onCheckout}
                  >
                    <span>Proceed to Checkout</span>
                    <ArrowRight className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      <ConfirmDialog
        open={confirmClear}
        title="Clear Cart?"
        description="Are you sure you want to remove all solar items from your cart?"
        confirmLabel="Clear All"
        onConfirm={() => {
          onClearCart();
          setConfirmClear(false);
        }}
        onCancel={() => setConfirmClear(false)}
      />
    </div>
  );
};
