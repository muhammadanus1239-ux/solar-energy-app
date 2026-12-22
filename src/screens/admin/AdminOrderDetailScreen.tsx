import React, { useEffect, useMemo, useState } from 'react';
import {
  Phone,
  MapPin,
  CheckCircle2,
  AlertTriangle,
  Banknote,
  PackageCheck,
} from 'lucide-react';
import { useReducedMotion } from 'motion/react';
import { Order, OrderStatus, Product } from '../../types';
import { AdminHeader } from '../../components/admin/AdminHeader';
import { StatusPill } from '../../components/ui/StatusPill';
import { Button } from '../../components/ui/Button';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import {
  calculateDeliveryFee,
  formatDateTime,
  formatPKR,
  getReadableErrorMessage,
} from '../../lib/format';
import {
  adminTogglePaymentCollected,
  adminUpdateOrderStatus,
} from '../../lib/firestore';
import { ProductImage } from '../../components/ui/ProductImage';

interface AdminOrderDetailScreenProps {
  order: Order;
  products: Product[];
  adminUid: string;
  onBack: () => void;
  onStockChanged?: () => Promise<void>;
  onNotify: (type: 'success' | 'error' | 'info', text: string) => void;
}

export const AdminOrderDetailScreen: React.FC<AdminOrderDetailScreenProps> = ({
  order,
  products,
  adminUid,
  onBack,
  onStockChanged,
  onNotify,
}) => {
  const reduced = useReducedMotion();
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [updatingPayment, setUpdatingPayment] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [statusFlashTick, setStatusFlashTick] = useState(0);

  useEffect(() => {
    if (statusFlashTick === 0) return;
    const t = setTimeout(() => setStatusFlashTick(0), 950);
    return () => clearTimeout(t);
  }, [statusFlashTick]);

  // Verify order total per PRD FR-17 & App Flow A6 ("total check before Confirm")
  const verification = useMemo(() => {
    const computedSubtotal = (order.items || []).reduce(
      (sum, i) => sum + Math.round(i.price) * i.qty,
      0
    );
    const expectedDelivery = calculateDeliveryFee(computedSubtotal);
    const expectedTotal = computedSubtotal + (order.deliveryFee ?? expectedDelivery);

    let catalogSubtotal = 0;
    let catalogPriceMismatch = false;
    for (const item of order.items || []) {
      const prod = products.find((p) => p.id === item.productId);
      if (prod) {
        catalogSubtotal += Math.round(prod.price) * item.qty;
        if (Math.round(prod.price) !== Math.round(item.price)) {
          catalogPriceMismatch = true;
        }
      } else {
        catalogSubtotal += Math.round(item.price) * item.qty;
      }
    }

    const mathMatches = expectedTotal === order.total;
    return {
      computedSubtotal,
      expectedTotal,
      mathMatches,
      catalogSubtotal,
      catalogPriceMismatch,
    };
  }, [order, products]);

  const handleStatusChange = async (nextStatus: OrderStatus) => {
    setUpdatingStatus(true);
    try {
      await adminUpdateOrderStatus({
        orderId: order.id,
        nextStatus,
        adminUid,
      });
      if ((nextStatus === 'confirmed' || nextStatus === 'cancelled') && onStockChanged) {
        onStockChanged().catch(() => {});
      }
      setStatusFlashTick((t) => t + 1);
      onNotify('success', `Order updated to ${nextStatus}.`);
    } catch (err: any) {
      onNotify('error', getReadableErrorMessage(err, 'Failed to update order status.'));
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handlePaymentToggle = async () => {
    setUpdatingPayment(true);
    try {
      const nextCollected = order.payment?.status !== 'collected';
      await adminTogglePaymentCollected(order.id, nextCollected);
      setStatusFlashTick((t) => t + 1);
      onNotify(
        'success',
        nextCollected ? 'Payment marked Collected.' : 'Payment reset to Pending.'
      );
    } catch (err: any) {
      onNotify('error', getReadableErrorMessage(err, 'Failed to update payment status.'));
    } finally {
      setUpdatingPayment(false);
    }
  };

  const nextActionMap: Partial<
    Record<OrderStatus, { next: OrderStatus; label: string; variant: 'primary' | 'accent' }>
  > = {
    pending: { next: 'confirmed', label: 'Confirm Order & Deduct Stock', variant: 'accent' },
    confirmed: { next: 'packed', label: 'Mark as Packed', variant: 'primary' },
    packed: { next: 'shipped', label: 'Mark as Shipped', variant: 'primary' },
    shipped: { next: 'delivered', label: 'Mark as Delivered', variant: 'primary' },
  };

  const primaryAction = nextActionMap[order.status];

  return (
    <div className="flex-1 flex flex-col bg-[#F4F8F5]">
      <AdminHeader
        title={order.orderNumber}
        subtitle={formatDateTime(order.createdAt)}
        onBack={onBack}
        rightSlot={<StatusPill status={order.status} />}
      />

      <div className="p-4 md:p-0">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-6 items-start">
          {/* Left Column: Customer Info + Order Items */}
          <div className="lg:col-span-7 space-y-4 min-w-0">
            {/* Customer Info + Direct Call (COD Verification) */}
            <div className="bg-white rounded-[16px] p-4 md:p-5 border border-[#EAF2ED] space-y-3 shadow-2xs">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold text-[#6B7C74]">Customer</p>
                  <h2 className="text-sm md:text-base font-bold text-[#12221B] truncate">
                    {order.customer?.name}
                  </h2>
                  <p className="text-xs text-[#6B7C74] truncate">{order.customer?.email}</p>
                </div>

                {order.customer?.phone && (
                  <a
                    href={`tel:${order.customer.phone}`}
                    className="min-h-[44px] md:min-h-[38px] px-3.5 rounded-xl bg-[#EAF2ED] md:hover:bg-[#DCE7E0] text-[#0B3D2E] text-xs font-bold inline-flex items-center gap-1.5 shrink-0 transition-colors"
                  >
                    <Phone className="w-3.5 h-3.5" />
                    <span>Call</span>
                  </a>
                )}
              </div>

              <div className="flex items-start gap-2 text-xs md:text-sm text-[#12221B] pt-2.5 border-t border-[#EAF2ED]">
                <MapPin className="w-4 h-4 text-[#10B981] shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold tabular-nums">{order.customer?.phone}</p>
                  <p className="text-[#6B7C74]">
                    {order.address?.street}, {order.address?.area}, {order.address?.city}
                  </p>
                  {order.notes && (
                    <p className="mt-1.5 text-xs bg-[#F4F8F5] px-3 py-2 rounded-lg text-[#12221B]">
                      Note: {order.notes}
                    </p>
                  )}
                </div>
              </div>
            </div>

            {/* Items */}
            <div className="bg-white rounded-[16px] p-4 md:p-5 border border-[#EAF2ED] space-y-3 shadow-2xs">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <h2 className="font-display text-sm md:text-base font-bold text-[#12221B]">
                  Order Items ({order.items?.length || 0})
                </h2>
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#6B7C74]">
                  <PackageCheck className="w-3.5 h-3.5 text-[#10B981]" />
                  {order.stockDeducted ? 'Stock Deducted' : 'Stock Not Deducted'}
                </span>
              </div>

              <div className="divide-y divide-[#EAF2ED]">
                {order.items?.map((item, i) => {
                  const prod = products.find((p) => p.id === item.productId);
                  const priceDiffers = Boolean(
                    prod && Math.round(prod.price) !== Math.round(item.price)
                  );

                  return (
                    <div
                      key={i}
                      className="py-2.5 first:pt-0 last:pb-0 flex items-center gap-3 text-xs md:text-sm"
                    >
                      <ProductImage
                        source={item}
                        alt={item.name}
                        width={120}
                        fit="cover"
                        className="w-11 h-11 rounded-lg border border-[#EAF2ED] shrink-0"
                        iconClassName="w-4 h-4"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <p className="font-semibold text-[#12221B] truncate">{item.name}</p>
                          {priceDiffers && (
                            <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-[#FEE2E2] text-[#DC2626] text-[10px] font-bold shrink-0">
                              Price mismatch
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-[#6B7C74] tabular-nums">
                          {item.qty} × {formatPKR(item.price)}
                          {priceDiffers && prod && (
                            <span className="ml-1.5 text-[#DC2626] font-semibold">
                              (Current: {formatPKR(prod.price)})
                            </span>
                          )}
                        </p>
                      </div>
                      <span className="font-bold text-[#0B3D2E] tabular-nums shrink-0">
                        {formatPKR(item.price * item.qty)}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right Column: Total Verification, COD Toggle & Status Actions */}
          <div className="lg:col-span-5 space-y-4 lg:sticky lg:top-24 min-w-0">
            {/* Total Verification Box */}
            <div
              className={`rounded-[16px] p-4 border text-xs space-y-1.5 ${
                verification.mathMatches
                  ? 'bg-[#DCFCE7]/60 border-[#BBF7D0] text-[#15803D]'
                  : 'bg-[#FEE2E2] border-[#FECACA] text-[#B91C1C]'
              }`}
            >
              <div className="flex items-center gap-2 font-bold text-sm">
                {verification.mathMatches ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                ) : (
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                )}
                <span>
                  {verification.mathMatches
                    ? 'Order Total Verified'
                    : 'Warning: Order Total Mismatch'}
                </span>
              </div>
              <p className="text-[11px] md:text-xs tabular-nums">
                Computed Total: <strong>{formatPKR(verification.expectedTotal)}</strong> ·
                Recorded Total: <strong>{formatPKR(order.total)}</strong>
              </p>
              {verification.catalogPriceMismatch && (
                <p className="text-[11px] text-[#92400E] bg-[#FEF3C7] px-2.5 py-1.5 rounded-lg">
                  Note: Product catalog price changed after this order was placed (Current catalog subtotal: {formatPKR(verification.catalogSubtotal)}).
                </p>
              )}
            </div>

            {/* COD Payment Collected Toggle */}
            <div className="relative overflow-hidden bg-white rounded-[16px] p-4 border border-[#EAF2ED] flex items-center justify-between gap-3 shadow-2xs">
              {statusFlashTick > 0 && !reduced && (
                <span
                  key={`pay-flash-${statusFlashTick}`}
                  aria-hidden="true"
                  className="absolute inset-0 bg-[#10B981]/15 pointer-events-none animate-emerald-flash"
                />
              )}
              <div className="flex items-center gap-2.5 min-w-0 relative z-10">
                <Banknote className="w-5 h-5 text-[#10B981] shrink-0" />
                <div className="min-w-0">
                  <p className="text-xs md:text-sm font-bold text-[#12221B]">
                    COD Payment Status
                  </p>
                  <p className="text-[11px] text-[#6B7C74]">
                    {order.payment?.status === 'collected'
                      ? 'Cash collected from customer'
                      : 'Pending collection on delivery'}
                  </p>
                </div>
              </div>

              <Button
                size="sm"
                variant={order.payment?.status === 'collected' ? 'primary' : 'outline'}
                loading={updatingPayment}
                onClick={handlePaymentToggle}
              >
                {order.payment?.status === 'collected' ? 'Collected' : 'Mark Collected'}
              </Button>
            </div>

            {/* Status Transition Actions */}
            {order.status !== 'delivered' && order.status !== 'cancelled' && (
              <div className="relative overflow-hidden bg-white rounded-[16px] p-4 border border-[#EAF2ED] space-y-2.5 shadow-2xs">
                {statusFlashTick > 0 && !reduced && (
                  <span
                    key={`status-flash-${statusFlashTick}`}
                    aria-hidden="true"
                    className="absolute inset-0 bg-[#10B981]/15 pointer-events-none animate-emerald-flash"
                  />
                )}
                {primaryAction?.next === 'confirmed' && verification.catalogPriceMismatch && (
                  <div className="bg-[#FEE2E2] border border-[#FECACA] text-[#B91C1C] rounded-xl p-3 text-xs flex items-start gap-2 font-medium">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#DC2626]" />
                    <span>
                      Price mismatch detected: one or more items in this order differ from current catalog prices. Review before confirming.
                    </span>
                  </div>
                )}
                {primaryAction && (
                  <Button
                    fullWidth
                    variant={primaryAction.variant}
                    loading={updatingStatus}
                    onClick={() => handleStatusChange(primaryAction.next)}
                  >
                    {primaryAction.label}
                  </Button>
                )}

                <Button
                  fullWidth
                  variant="danger"
                  disabled={updatingStatus}
                  onClick={() => setConfirmCancel(true)}
                >
                  {order.stockDeducted
                    ? 'Cancel Order & Restore Stock'
                    : 'Cancel Order'}
                </Button>
              </div>
            )}
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={confirmCancel}
        title="Cancel Customer Order?"
        description={
          order.stockDeducted
            ? `Cancelling ${order.orderNumber} will restore deducted item quantities back to product stock.`
            : `Are you sure you want to cancel ${order.orderNumber}?`
        }
        confirmLabel="Cancel Order"
        loading={updatingStatus}
        onConfirm={async () => {
          await handleStatusChange('cancelled');
          setConfirmCancel(false);
        }}
        onCancel={() => setConfirmCancel(false)}
      />
    </div>
  );
};
