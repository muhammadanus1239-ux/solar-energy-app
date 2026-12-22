import React from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { PhoneCall, ClipboardList, Home, MessageCircle } from 'lucide-react';
import { Order } from '../../types';
import { Button } from '../../components/ui/Button';
import { formatPKR } from '../../lib/format';
import { DURATION, EASE_OUT } from '../../lib/motion';
import { CONTACT_INFO, buildWhatsAppUrl } from '../../config/contact';

interface OrderSuccessScreenProps {
  order: Order;
  onTrackOrder: (order: Order) => void;
  onContinueShopping: () => void;
}

const CONFETTI_RAYS = [
  { angle: 0, color: '#FFC93C', dist: 52 },
  { angle: 45, color: '#10B981', dist: 46 },
  { angle: 90, color: '#FFC93C', dist: 54 },
  { angle: 135, color: '#10B981', dist: 46 },
  { angle: 180, color: '#FFC93C', dist: 52 },
  { angle: 225, color: '#10B981', dist: 46 },
  { angle: 270, color: '#FFC93C', dist: 54 },
  { angle: 315, color: '#10B981', dist: 46 },
];

export const OrderSuccessScreen: React.FC<OrderSuccessScreenProps> = ({
  order,
  onTrackOrder,
  onContinueShopping,
}) => {
  const reduced = useReducedMotion();
  const whatsappHelpUrl = buildWhatsAppUrl(
    `Assalam o Alaikum, I placed order ${order.orderNumber} (${formatPKR(order.total)}) and need help.`
  );

  return (
    <div className="flex-1 flex flex-col items-center justify-center bg-[#F4F8F5] px-5 py-10 text-center">
      <div className="w-full max-w-md md:rounded-[24px] md:border md:border-[#DCE7E0] md:shadow-sm p-0 md:p-8 flex flex-col items-center gap-6 bg-transparent md:bg-white">
        <motion.div
          initial={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.94 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: DURATION.normal, ease: EASE_OUT }}
          className="w-full space-y-5"
        >
          {/* Animated Draw-on Checkmark + Lightweight Sunshine Burst (< 1.3s) */}
          <div className="relative w-24 h-24 mx-auto flex items-center justify-center">
            {!reduced &&
              CONFETTI_RAYS.map((ray) => {
                const rad = (ray.angle * Math.PI) / 180;
                const tx = Math.cos(rad) * ray.dist;
                const ty = Math.sin(rad) * ray.dist;
                return (
                  <motion.span
                    key={ray.angle}
                    aria-hidden="true"
                    initial={{ x: 0, y: 0, scale: 0, opacity: 1 }}
                    animate={{ x: tx, y: ty, scale: [0, 1.15, 0.4], opacity: [1, 1, 0] }}
                    transition={{
                      duration: 1.05,
                      delay: 0.25,
                      ease: EASE_OUT,
                    }}
                    style={{ backgroundColor: ray.color }}
                    className="absolute w-2.5 h-2.5 rounded-full pointer-events-none"
                  />
                );
              })}

            <motion.div
              initial={reduced ? { opacity: 0 } : { scale: 0.7, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ duration: 0.3, ease: EASE_OUT }}
              className="w-20 h-20 rounded-full bg-[#DCFCE7] text-[#10B981] flex items-center justify-center shadow-sm relative z-10"
            >
              <svg
                className="w-11 h-11"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <motion.circle
                  cx="12"
                  cy="12"
                  r="9.5"
                  initial={reduced ? { pathLength: 1 } : { pathLength: 0 }}
                  animate={{ pathLength: 1 }}
                  transition={{ duration: 0.45, ease: EASE_OUT }}
                />
                <motion.path
                  d="M8.2 12.5l2.6 2.6 5.2-5.6"
                  initial={reduced ? { pathLength: 1 } : { pathLength: 0 }}
                  animate={{ pathLength: 1 }}
                  transition={{ duration: 0.36, delay: reduced ? 0 : 0.24, ease: EASE_OUT }}
                />
              </svg>
            </motion.div>
          </div>

          <div className="space-y-1.5">
            <span className="text-xs font-semibold text-[#10B981]">
              Order Placed Successfully
            </span>
            <h1 className="font-display text-2xl font-bold text-[#0B3D2E]">
              {order.orderNumber}
            </h1>
            <p className="text-xs md:text-sm text-[#6B7C74]">
              Cash on Delivery · Total{' '}
              <strong className="text-[#12221B] tabular-nums">
                {formatPKR(order.total)}
              </strong>
            </p>
          </div>

          <div className="bg-white md:bg-[#F4F8F5] rounded-[16px] p-4 border border-[#DCE7E0] space-y-2 text-left">
            <div className="flex items-center gap-2 text-xs font-bold text-[#0B3D2E]">
              <PhoneCall className="w-4 h-4 text-[#10B981] shrink-0" />
              <span>Askari team will call you to confirm your order</span>
            </div>
            <p className="text-xs text-[#6B7C74] leading-relaxed">
              Our {CONTACT_INFO.companyName} team will call you on{' '}
              <strong className="text-[#12221B]">{order.customer.phone}</strong> shortly
              to confirm your delivery schedule, or you can message us anytime at{' '}
              <strong className="text-[#12221B] tabular-nums">{CONTACT_INFO.phoneDisplay}</strong>.
            </p>
          </div>
        </motion.div>

        <div className="w-full space-y-2.5">
          <Button fullWidth onClick={() => onTrackOrder(order)}>
            <ClipboardList className="w-4 h-4" />
            <span>Track Order</span>
          </Button>
          <a
            href={whatsappHelpUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full min-h-[44px] rounded-[12px] bg-[#DCFCE7] border border-[#BBF7D0] text-[#15803D] text-xs md:text-sm font-semibold inline-flex items-center justify-center gap-2 md:hover:bg-[#BBF7D0] transition-colors px-4"
          >
            <MessageCircle className="w-4 h-4 shrink-0" />
            <span>WhatsApp Help ({CONTACT_INFO.whatsappDisplay})</span>
          </a>
          <Button variant="outline" fullWidth onClick={onContinueShopping}>
            <Home className="w-4 h-4" />
            <span>Continue Shopping</span>
          </Button>
        </div>
      </div>
    </div>
  );
};
