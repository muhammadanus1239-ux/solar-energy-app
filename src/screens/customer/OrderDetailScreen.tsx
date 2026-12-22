import React, { useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Circle,
  MapPin,
  Banknote,
  PhoneCall,
  XCircle,
  Star,
  MessageCircle,
} from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { Order, OrderStatus } from '../../types';
import { StatusPill } from '../../components/ui/StatusPill';
import { Button } from '../../components/ui/Button';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { formatDateTime, formatPKR } from '../../lib/format';
import { ProductImage } from '../../components/ui/ProductImage';
import { CONTACT_INFO, buildWhatsAppUrl } from '../../config/contact';
import { DURATION, EASE_OUT } from '../../lib/motion';

interface OrderDetailScreenProps {
  order: Order;
  onBack: () => void;
  onCancelOrder: (orderId: string) => Promise<void>;
  onOpenProductById: (productId: string) => void;
}

const TRACKING_STEPS: { status: OrderStatus; title: string; subtitle: string }[] = [
  { status: 'pending', title: 'Order Placed', subtitle: 'Awaiting confirmation call' },
  { status: 'confirmed', title: 'Confirmed', subtitle: 'Verified & reserved in warehouse' },
  { status: 'packed', title: 'Packed', subtitle: 'Solar equipment packed securely' },
  { status: 'shipped', title: 'Shipped', subtitle: 'Out for delivery to your city' },
  { status: 'delivered', title: 'Delivered', subtitle: 'Delivered & COD collected' },
];

export const OrderDetailScreen: React.FC<OrderDetailScreenProps> = ({
  order,
  onBack,
  onCancelOrder,
  onOpenProductById,
}) => {
  const reduced = useReducedMotion();
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [cancelling, setCancelling] = useState(false);

  const isCancelled = order.status === 'cancelled';
  const currentStepIdx = TRACKING_STEPS.findIndex((s) => s.status === order.status);

  const getStepTime = (st: OrderStatus) => {
    const found = order.statusHistory?.find((h) => h.status === st);
    return found ? formatDateTime(found.at) : null;
  };

  return (
    <div className="flex-1 flex flex-col bg-[#F4F8F5]">
      <div className="bg-white border-b border-[#DCE7E0] md:border md:rounded-[16px] px-3 h-14 flex items-center justify-between shrink-0 sticky top-0 md:static z-20">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={onBack}
            aria-label="Go back"
            className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-[#12221B] md:hover:bg-[#F4F8F5] cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="min-w-0">
            <h1 className="font-display text-sm md:text-base font-bold text-[#0B3D2E] tabular-nums truncate">
              {order.orderNumber}
            </h1>
            <p className="text-[11px] text-[#6B7C74]">Order Tracking</p>
          </div>
        </div>
        <StatusPill status={order.status} />
      </div>

      <div className="p-4 md:px-0 md:py-5">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-6 items-start">
          {/* Left Column: Timeline + Items */}
          <div className="lg:col-span-7 space-y-4 min-w-0">
            {/* Status Timeline with Sequential Step Fill & Active Pulse */}
            <div className="bg-white rounded-[16px] p-4 md:p-5 border border-[#EAF2ED] space-y-3">
              <h2 className="font-display text-sm md:text-base font-bold text-[#12221B]">
                Tracking Timeline
              </h2>

              {isCancelled ? (
                <div className="flex items-start gap-3 bg-[#FEE2E2] rounded-xl p-3 text-xs text-[#B91C1C]">
                  <XCircle className="w-5 h-5 shrink-0" />
                  <div>
                    <p className="font-bold">Order Cancelled</p>
                    <p className="text-[11px] mt-0.5">
                      {getStepTime('cancelled') || formatDateTime(order.updatedAt)}
                    </p>
                  </div>
                </div>
              ) : (
                <div className="space-y-0">
                  {TRACKING_STEPS.map((step, idx) => {
                    const done = idx <= currentStepIdx;
                    const isCurrent = idx === currentStepIdx;
                    const lineFilled = idx < currentStepIdx;
                    const time = getStepTime(step.status);
                    const isLast = idx === TRACKING_STEPS.length - 1;

                    return (
                      <motion.div
                        key={step.status}
                        initial={reduced ? { opacity: 0 } : { opacity: 0, x: -6 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{
                          duration: DURATION.fast,
                          delay: reduced ? 0 : idx * 0.065,
                          ease: EASE_OUT,
                        }}
                        className="flex gap-3"
                      >
                        <div className="flex flex-col items-center">
                          <div className="relative flex items-center justify-center">
                            {isCurrent && !reduced && order.status !== 'delivered' && (
                              <motion.span
                                aria-hidden="true"
                                animate={{ scale: [1, 1.45, 1], opacity: [0.55, 0, 0.55] }}
                                transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
                                className="absolute inset-0 rounded-full bg-[#10B981]/35 pointer-events-none"
                              />
                            )}
                            {done ? (
                              <motion.span
                                initial={reduced ? false : { scale: 0.7 }}
                                animate={{ scale: 1 }}
                                transition={{
                                  duration: 0.24,
                                  delay: reduced ? 0 : idx * 0.065,
                                  ease: EASE_OUT,
                                }}
                                className="relative z-10 inline-flex"
                              >
                                <CheckCircle2 className="w-5 h-5 text-[#10B981] shrink-0" />
                              </motion.span>
                            ) : (
                              <Circle className="w-5 h-5 text-[#DCE7E0] shrink-0 relative z-10" />
                            )}
                          </div>
                          {!isLast && (
                            <div className="relative w-0.5 h-8 my-1 bg-[#DCE7E0] overflow-hidden rounded-full">
                              {lineFilled && (
                                <motion.div
                                  initial={reduced ? { scaleY: 1 } : { scaleY: 0 }}
                                  animate={{ scaleY: 1 }}
                                  transition={{
                                    duration: 0.25,
                                    delay: reduced ? 0 : idx * 0.065 + 0.05,
                                    ease: EASE_OUT,
                                  }}
                                  style={{ originY: 0 }}
                                  className="absolute inset-0 bg-[#10B981]"
                                />
                              )}
                            </div>
                          )}
                        </div>
                        <div className="pb-3 flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2 flex-wrap">
                            <span
                              className={`text-xs md:text-sm font-bold ${
                                done ? 'text-[#12221B]' : 'text-[#6B7C74]'
                              }`}
                            >
                              {step.title}
                            </span>
                            {time && (
                              <span className="text-[11px] text-[#6B7C74] tabular-nums">
                                {time}
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] md:text-xs text-[#6B7C74]">{step.subtitle}</p>
                        </div>
                      </motion.div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Items Snapshot */}
            <div className="bg-white rounded-[16px] p-4 md:p-5 border border-[#EAF2ED] space-y-3">
              <h2 className="font-display text-sm md:text-base font-bold text-[#12221B]">
                Order Items ({order.items?.length || 0})
              </h2>
              <div className="divide-y divide-[#EAF2ED]">
                {order.items?.map((item, i) => (
                  <div key={i} className="py-2.5 first:pt-0 last:pb-0 flex items-center gap-3">
                    <ProductImage
                      source={item}
                      alt={item.name}
                      width={150}
                      fit="cover"
                      className="w-12 h-12 rounded-xl border border-[#EAF2ED] shrink-0"
                      iconClassName="w-4.5 h-4.5"
                    />
                    <div className="flex-1 min-w-0">
                      <p className="text-xs md:text-sm font-semibold text-[#12221B] line-clamp-2">
                        {item.name}
                      </p>
                      <p className="text-[11px] text-[#6B7C74] tabular-nums">
                        Qty {item.qty} × {formatPKR(item.price)}
                      </p>
                      {order.status === 'delivered' && (
                        <button
                          type="button"
                          onClick={() => onOpenProductById(item.productId)}
                          className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-[#0B3D2E] md:hover:underline cursor-pointer"
                        >
                          <Star className="w-3.5 h-3.5 fill-[#FFC93C] text-[#FFC93C]" />
                          Rate & Review
                        </button>
                      )}
                    </div>
                    <span className="text-xs md:text-sm font-bold text-[#0B3D2E] tabular-nums shrink-0">
                      {formatPKR(item.price * item.qty)}
                    </span>
                  </div>
                ))}
              </div>

              <div className="border-t border-[#EAF2ED] pt-3 space-y-1.5 text-xs md:text-sm">
                <div className="flex justify-between text-[#6B7C74]">
                  <span>Subtotal</span>
                  <span className="tabular-nums">{formatPKR(order.subtotal)}</span>
                </div>
                <div className="flex justify-between text-[#6B7C74]">
                  <span>Delivery Fee</span>
                  <span className="tabular-nums">
                    {order.deliveryFee === 0 ? 'PKR 0 (Free)' : formatPKR(order.deliveryFee)}
                  </span>
                </div>
                <div className="flex justify-between font-bold text-[#0B3D2E] text-sm md:text-base pt-1">
                  <span>Total</span>
                  <span className="tabular-nums">{formatPKR(order.total)}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: Delivery, Payment & Actions */}
          <div className="lg:col-span-5 space-y-4 lg:sticky lg:top-24">
            <div className="bg-white rounded-[16px] p-4 md:p-5 border border-[#EAF2ED] space-y-3 text-xs md:text-sm">
              <div className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 text-[#10B981] shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold text-[#12221B]">{order.customer?.name}</p>
                  <p className="text-[#6B7C74]">{order.customer?.phone}</p>
                  <p className="text-[#12221B] mt-0.5">
                    {order.address?.street}, {order.address?.area}, {order.address?.city}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between pt-2.5 border-t border-[#EAF2ED] gap-2">
                <div className="flex items-center gap-2 text-[#12221B]">
                  <Banknote className="w-4 h-4 text-[#10B981]" />
                  <span className="font-semibold">Cash on Delivery</span>
                </div>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                    order.payment?.status === 'collected'
                      ? 'bg-[#DCFCE7] text-[#15803D]'
                      : 'bg-[#FEF3C7] text-[#B45309]'
                  }`}
                >
                  {order.payment?.status === 'collected' ? 'Paid / Collected' : 'Pay on Delivery'}
                </span>
              </div>
            </div>

            <div className="space-y-2.5">
              {order.status === 'pending' && (
                <Button
                  variant="danger"
                  fullWidth
                  onClick={() => setConfirmCancel(true)}
                >
                  Cancel Pending Order
                </Button>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <a
                  href={CONTACT_INFO.phoneTel}
                  className="w-full min-h-[44px] rounded-xl bg-white border border-[#DCE7E0] text-[#0B3D2E] text-xs md:text-sm font-semibold flex items-center justify-center gap-2 md:hover:bg-[#EAF2ED] transition-colors px-3"
                >
                  <PhoneCall className="w-4 h-4 shrink-0" />
                  <span className="truncate">Call {CONTACT_INFO.phoneDisplay}</span>
                </a>
                <a
                  href={buildWhatsAppUrl(
                    `Assalam o Alaikum, I need help with my order ${order.orderNumber} on ${CONTACT_INFO.companyName}.`
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full min-h-[44px] rounded-xl bg-[#DCFCE7] border border-[#BBF7D0] text-[#15803D] text-xs md:text-sm font-semibold flex items-center justify-center gap-2 md:hover:bg-[#BBF7D0] transition-colors px-3"
                >
                  <MessageCircle className="w-4 h-4 shrink-0" />
                  <span>WhatsApp Help</span>
                </a>
              </div>
            </div>
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={confirmCancel}
        title="Cancel Order?"
        description={`Are you sure you want to cancel order ${order.orderNumber}? Only pending orders can be cancelled.`}
        confirmLabel="Yes, Cancel Order"
        loading={cancelling}
        onConfirm={async () => {
          setCancelling(true);
          try {
            await onCancelOrder(order.id);
            setConfirmCancel(false);
          } finally {
            setCancelling(false);
          }
        }}
        onCancel={() => setConfirmCancel(false)}
      />
    </div>
  );
};
