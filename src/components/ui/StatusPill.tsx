import React from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { OrderStatus } from '../../types';
import { DURATION, EASE_OUT } from '../../lib/motion';

const STATUS_MAP: Record<
  OrderStatus,
  { label: string; bg: string; text: string; dot: string }
> = {
  pending: {
    label: 'Pending',
    bg: 'bg-[#FEF3C7]',
    text: 'text-[#B45309]',
    dot: 'bg-[#F59E0B]',
  },
  confirmed: {
    label: 'Confirmed',
    bg: 'bg-[#DBEAFE]',
    text: 'text-[#1D4ED8]',
    dot: 'bg-[#3B82F6]',
  },
  packed: {
    label: 'Packed',
    bg: 'bg-[#E0E7FF]',
    text: 'text-[#4338CA]',
    dot: 'bg-[#6366F1]',
  },
  shipped: {
    label: 'Shipped',
    bg: 'bg-[#D1FAE5]',
    text: 'text-[#047857]',
    dot: 'bg-[#10B981]',
  },
  delivered: {
    label: 'Delivered',
    bg: 'bg-[#DCFCE7]',
    text: 'text-[#15803D]',
    dot: 'bg-[#16A34A]',
  },
  cancelled: {
    label: 'Cancelled',
    bg: 'bg-[#FEE2E2]',
    text: 'text-[#B91C1C]',
    dot: 'bg-[#DC2626]',
  },
};

export const StatusPill: React.FC<{ status: OrderStatus; className?: string }> = ({
  status,
  className = '',
}) => {
  const reduced = useReducedMotion();
  const cfg = STATUS_MAP[status] || STATUS_MAP.pending;
  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.span
        key={status}
        initial={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.94 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: DURATION.fast, ease: EASE_OUT }}
        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors duration-200 ${cfg.bg} ${cfg.text} ${className}`}
      >
        <span className={`w-1.5 h-1.5 rounded-full ${cfg.dot}`} aria-hidden="true" />
        {cfg.label}
      </motion.span>
    </AnimatePresence>
  );
};
