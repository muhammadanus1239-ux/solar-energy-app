import React, { useMemo, useState } from 'react';
import { ClipboardList, ChevronRight } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { Order, OrderStatus } from '../../types';
import { StatusPill } from '../../components/ui/StatusPill';
import {
  EmptyState,
  ErrorRetry,
  ListRowSkeleton,
} from '../../components/ui/FeedbackStates';
import { formatPKR, formatTimestamp } from '../../lib/format';
import { ProductImage } from '../../components/ui/ProductImage';
import { DURATION, EASE_OUT } from '../../lib/motion';

interface OrdersScreenProps {
  orders: Order[];
  loading: boolean;
  error?: string | null;
  onRetry?: () => void;
  onSelectOrder: (order: Order) => void;
  onBrowseShop: () => void;
}

type OrderFilterTab = 'all' | 'active' | 'delivered' | 'cancelled';

export const OrdersScreen: React.FC<OrdersScreenProps> = ({
  orders,
  loading,
  error = null,
  onRetry,
  onSelectOrder,
  onBrowseShop,
}) => {
  const reduced = useReducedMotion();
  const [filter, setFilter] = useState<OrderFilterTab>('all');

  const filtered = useMemo(() => {
    const activeStatuses: OrderStatus[] = ['pending', 'confirmed', 'packed', 'shipped'];
    if (filter === 'active') return orders.filter((o) => activeStatuses.includes(o.status));
    if (filter === 'delivered') return orders.filter((o) => o.status === 'delivered');
    if (filter === 'cancelled') return orders.filter((o) => o.status === 'cancelled');
    return orders;
  }, [orders, filter]);

  const tabs: { id: OrderFilterTab; label: string }[] = [
    { id: 'all', label: `All (${orders.length})` },
    { id: 'active', label: 'Active' },
    { id: 'delivered', label: 'Delivered' },
    { id: 'cancelled', label: 'Cancelled' },
  ];

  return (
    <div className="flex-1 flex flex-col bg-[#F4F8F5]">
      <div className="bg-white border-b border-[#DCE7E0] md:border md:rounded-[16px] px-4 pt-3 pb-3 flex flex-col md:flex-row md:items-center md:justify-between gap-2.5 shrink-0 sticky top-0 md:static z-20">
        <h1 className="font-display text-lg font-bold text-[#12221B]">My Orders</h1>

        <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setFilter(t.id)}
              className={`min-h-[40px] md:min-h-[36px] px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                filter === t.id
                  ? 'bg-[#0B3D2E] text-white'
                  : 'bg-[#F4F8F5] text-[#6B7C74] md:hover:text-[#12221B]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      <div className="p-4 md:px-0 md:py-5">
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 md:gap-4">
            <ListRowSkeleton />
            <ListRowSkeleton />
            <ListRowSkeleton />
          </div>
        ) : error ? (
          <div className="max-w-lg mx-auto">
            <ErrorRetry message={error} onRetry={onRetry} />
          </div>
        ) : filtered.length === 0 ? (
          <div className="max-w-lg mx-auto">
            {orders.length > 0 && filter !== 'all' ? (
              <EmptyState
                icon={<ClipboardList className="w-7 h-7" />}
                title={`No ${filter} orders`}
                description="Try switching to another filter tab to view your orders."
                actionLabel="Show All Orders"
                onAction={() => setFilter('all')}
              />
            ) : (
              <EmptyState
                icon={<ClipboardList className="w-7 h-7" />}
                title="No orders yet"
                description="Orders you place with Cash on Delivery will appear here for live tracking."
                actionLabel="Shop Solar Products"
                onAction={onBrowseShop}
              />
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 md:gap-4">
            {filtered.map((order, idx) => (
              <motion.button
                key={order.id}
                type="button"
                initial={reduced ? { opacity: 0 } : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: reduced ? 0.16 : DURATION.normal,
                  delay: !reduced && idx < 9 ? idx * 0.032 : 0,
                  ease: EASE_OUT,
                }}
                whileTap={reduced ? undefined : { scale: 0.985 }}
                onClick={() => onSelectOrder(order)}
                className="w-full text-left bg-white rounded-[16px] p-4 border border-[#EAF2ED] shadow-2xs md:hover:border-[#10B981] md:hover:shadow-sm transition-[border-color,box-shadow] space-y-3 cursor-pointer flex flex-col justify-between"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-bold text-[#0B3D2E] tabular-nums">
                        {order.orderNumber}
                      </p>
                      <p className="text-[11px] text-[#6B7C74]">
                        {formatTimestamp(order.createdAt)} · COD
                      </p>
                    </div>
                    <StatusPill status={order.status} />
                  </div>

                  <div className="flex items-center gap-2">
                    {order.items?.slice(0, 3).map((item, i) => (
                      <ProductImage
                        key={i}
                        source={item}
                        alt={item.name}
                        width={120}
                        fit="cover"
                        className="w-11 h-11 rounded-lg border border-[#EAF2ED] shrink-0"
                        iconClassName="w-4 h-4"
                      />
                    ))}
                    {(order.items?.length || 0) > 3 && (
                      <span className="text-[11px] font-semibold text-[#6B7C74]">
                        +{(order.items?.length || 0) - 3} more
                      </span>
                    )}
                  </div>
                </div>

                <div className="pt-2.5 border-t border-[#EAF2ED] flex items-center justify-between">
                  <span className="text-xs font-bold text-[#12221B] tabular-nums">
                    Total: {formatPKR(order.total)}
                  </span>
                  <span className="text-xs font-semibold text-[#10B981] inline-flex items-center gap-0.5">
                    Track Order
                    <ChevronRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </motion.button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
