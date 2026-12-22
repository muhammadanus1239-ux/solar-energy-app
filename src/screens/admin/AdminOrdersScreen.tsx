import React, { useMemo, useState } from 'react';
import { ClipboardList, Phone, ChevronRight } from 'lucide-react';
import { Order, OrderStatus } from '../../types';
import { AdminHeader } from '../../components/admin/AdminHeader';
import { StatusPill } from '../../components/ui/StatusPill';
import { EmptyState, ErrorRetry, ListRowSkeleton, TableRowSkeleton } from '../../components/ui/FeedbackStates';
import { formatDateTime, formatPKR } from '../../lib/format';
import { FadeIn } from '../../lib/motion';

interface AdminOrdersScreenProps {
  orders: Order[];
  loading: boolean;
  error?: string | null;
  onRetry?: () => void;
  onSelectOrder: (order: Order) => void;
}

const STATUS_TABS: { id: OrderStatus | 'all'; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'pending', label: 'Pending' },
  { id: 'confirmed', label: 'Confirmed' },
  { id: 'packed', label: 'Packed' },
  { id: 'shipped', label: 'Shipped' },
  { id: 'delivered', label: 'Delivered' },
  { id: 'cancelled', label: 'Cancelled' },
];

export const AdminOrdersScreen: React.FC<AdminOrdersScreenProps> = ({
  orders,
  loading,
  error = null,
  onRetry,
  onSelectOrder,
}) => {
  const [statusFilter, setStatusFilter] = useState<OrderStatus | 'all'>('all');

  const filtered = useMemo(() => {
    if (statusFilter === 'all') return orders;
    return orders.filter((o) => o.status === statusFilter);
  }, [orders, statusFilter]);

  return (
    <div className="flex-1 flex flex-col bg-[#F4F8F5]">
      <AdminHeader
        title="Orders Management"
        subtitle={`${orders.length} total orders`}
      />

      <div className="bg-white border-b border-[#DCE7E0] md:border md:rounded-[16px] px-3 py-2.5 flex gap-1.5 overflow-x-auto no-scrollbar shrink-0 sticky top-0 md:static z-20">
        {STATUS_TABS.map((tab) => {
          const count =
            tab.id === 'all'
              ? orders.length
              : orders.filter((o) => o.status === tab.id).length;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`min-h-[38px] md:min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                statusFilter === tab.id
                  ? 'bg-[#0B3D2E] text-white'
                  : 'bg-[#F4F8F5] text-[#6B7C74] md:hover:text-[#12221B]'
              }`}
            >
              {tab.label} ({count})
            </button>
          );
        })}
      </div>

      <div className="p-4 md:px-0 md:py-4 space-y-3">
        {loading ? (
          <>
            <div className="md:hidden space-y-3">
              <ListRowSkeleton />
              <ListRowSkeleton />
            </div>
            <div className="hidden md:block">
              <TableRowSkeleton rows={5} />
            </div>
          </>
        ) : error ? (
          <ErrorRetry message={error} onRetry={onRetry} />
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={<ClipboardList className="w-7 h-7" />}
            title="No orders in this status"
            description="Orders matching the selected filter will appear here in real time."
          />
        ) : (
          <>
            {/* Mobile Cards (< md) */}
            <div className="md:hidden space-y-3">
              {filtered.map((order) => (
                <button
                  key={order.id}
                  type="button"
                  onClick={() => onSelectOrder(order)}
                  className="w-full text-left bg-white rounded-[16px] p-4 border border-[#EAF2ED] transition-colors space-y-2.5 cursor-pointer"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-bold text-[#0B3D2E] tabular-nums">
                        {order.orderNumber}
                      </p>
                      <p className="text-[11px] text-[#6B7C74]">
                        {formatDateTime(order.createdAt)}
                      </p>
                    </div>
                    <StatusPill status={order.status} />
                  </div>

                  <div className="text-xs text-[#12221B] space-y-0.5">
                    <p className="font-semibold">{order.customer?.name}</p>
                    <p className="text-[11px] text-[#6B7C74] flex items-center gap-1">
                      <Phone className="w-3 h-3" />
                      <span>{order.customer?.phone}</span>
                      <span>·</span>
                      <span>{order.address?.city}</span>
                    </p>
                  </div>

                  <div className="pt-2 border-t border-[#EAF2ED] flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-[#0B3D2E] tabular-nums">
                        {formatPKR(order.total)}
                      </span>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          order.payment?.status === 'collected'
                            ? 'bg-[#DCFCE7] text-[#15803D]'
                            : 'bg-[#FEF3C7] text-[#B45309]'
                        }`}
                      >
                        COD: {order.payment?.status}
                      </span>
                    </div>

                    <span className="text-xs font-semibold text-[#10B981] inline-flex items-center gap-0.5">
                      Manage
                      <ChevronRight className="w-3.5 h-3.5" />
                    </span>
                  </div>
                </button>
              ))}
            </div>

            {/* Tablet & Desktop Table (md+) */}
            <FadeIn y={4} className="hidden md:block bg-white rounded-[16px] border border-[#EAF2ED] overflow-x-auto shadow-2xs">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#F4F8F5] border-b border-[#DCE7E0] text-[11px] font-bold uppercase tracking-wider text-[#6B7C74]">
                    <th className="py-3 px-4">Order #</th>
                    <th className="py-3 px-3">Date</th>
                    <th className="py-3 px-3">Customer</th>
                    <th className="py-3 px-3">City</th>
                    <th className="py-3 px-3">Items</th>
                    <th className="py-3 px-3">Total</th>
                    <th className="py-3 px-3">COD</th>
                    <th className="py-3 px-3">Status</th>
                    <th className="py-3 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EAF2ED] text-xs">
                  {filtered.map((order) => (
                    <tr
                      key={order.id}
                      onClick={() => onSelectOrder(order)}
                      className="md:hover:bg-[#F8FAF9] cursor-pointer transition-colors"
                    >
                      <td className="py-3 px-4 font-bold text-[#0B3D2E] tabular-nums whitespace-nowrap">
                        {order.orderNumber}
                      </td>
                      <td className="py-3 px-3 text-[#6B7C74] whitespace-nowrap">
                        {formatDateTime(order.createdAt)}
                      </td>
                      <td className="py-3 px-3">
                        <p className="font-semibold text-[#12221B]">{order.customer?.name}</p>
                        <p className="text-[11px] text-[#6B7C74] tabular-nums">
                          {order.customer?.phone}
                        </p>
                      </td>
                      <td className="py-3 px-3 text-[#12221B] whitespace-nowrap">
                        {order.address?.city}
                      </td>
                      <td className="py-3 px-3 text-[#6B7C74] tabular-nums whitespace-nowrap">
                        {order.items?.length || 0}
                      </td>
                      <td className="py-3 px-3 font-bold text-[#0B3D2E] tabular-nums whitespace-nowrap">
                        {formatPKR(order.total)}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                            order.payment?.status === 'collected'
                              ? 'bg-[#DCFCE7] text-[#15803D]'
                              : 'bg-[#FEF3C7] text-[#B45309]'
                          }`}
                        >
                          {order.payment?.status}
                        </span>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <StatusPill status={order.status} />
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <span className="text-xs font-semibold text-[#10B981] inline-flex items-center gap-0.5">
                          Manage
                          <ChevronRight className="w-3.5 h-3.5" />
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </FadeIn>
          </>
        )}
      </div>
    </div>
  );
};
