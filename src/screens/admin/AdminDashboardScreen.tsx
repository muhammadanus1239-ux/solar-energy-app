import React, { useMemo, useState } from 'react';
import {
  ShoppingBag,
  Clock,
  AlertTriangle,
  Banknote,
  ChevronRight,
  Database,
} from 'lucide-react';
import { Order, Product } from '../../types';
import { AdminHeader } from '../../components/admin/AdminHeader';
import { StatusPill } from '../../components/ui/StatusPill';
import { Button } from '../../components/ui/Button';
import { formatPKR, formatTimestamp, getReadableErrorMessage } from '../../lib/format';
import { seedInitialDataToFirestore } from '../../lib/firestore';
import { OFFICIAL_PRODUCT_IDS, SEED_PRODUCTS } from '../../lib/seedData';
import { computeAdminDashboardStats } from '../../lib/storeLogic';
import { AnimatedNumber, DURATION, EASE_OUT } from '../../lib/motion';
import { motion, useReducedMotion } from 'motion/react';

interface AdminDashboardScreenProps {
  orders: Order[];
  products: Product[];
  catalogFromSeedFallback: boolean;
  onOpenOrder: (order: Order) => void;
  onOpenAllOrders: () => void;
  onEditProduct: (product: Product) => void;
  onRefreshCatalog: () => Promise<void>;
  onNotify: (type: 'success' | 'error' | 'info', text: string) => void;
}

export const AdminDashboardScreen: React.FC<AdminDashboardScreenProps> = ({
  orders,
  products,
  catalogFromSeedFallback,
  onOpenOrder,
  onOpenAllOrders,
  onEditProduct,
  onRefreshCatalog,
  onNotify,
}) => {
  const reduced = useReducedMotion();
  const [seeding, setSeeding] = useState(false);

  const stats = useMemo(
    () => computeAdminDashboardStats(orders, products),
    [orders, products]
  );

  const catalogNeedsSync = useMemo(() => {
    if (catalogFromSeedFallback) return true;
    const byId = new Map(products.map((p) => [p.id, p]));
    for (const seed of SEED_PRODUCTS) {
      const live = byId.get(seed.id);
      if (!live) return true;
      if (live.price !== seed.price || !live.isActive || !live.inStock) return true;
      if ((live.oldPrice || 0) !== (seed.oldPrice || 0)) return true;
    }
    return products.some(
      (p) => !OFFICIAL_PRODUCT_IDS.has(p.id) && (p.isActive || p.inStock || p.stock > 0)
    );
  }, [catalogFromSeedFallback, products]);

  const handleSeed = async () => {
    setSeeding(true);
    try {
      const res = await seedInitialDataToFirestore();
      await onRefreshCatalog();
      const deactivatedNote =
        res.deactivated > 0 ? ` (${res.deactivated} legacy items marked unavailable)` : '';
      onNotify(
        'success',
        `Synced ${res.products} official products, ${res.categories} categories & ${res.banners} banners${deactivatedNote}.`
      );
    } catch (err: any) {
      onNotify('error', getReadableErrorMessage(err, 'Failed to sync catalog.'));
    } finally {
      setSeeding(false);
    }
  };

  return (
    <div className="flex-1 flex flex-col bg-[#F4F8F5]">
      <AdminHeader
        title="Askari Dashboard"
        subtitle="Operations & Inventory Overview"
      />

      <div className="p-4 md:p-0 space-y-4 md:space-y-6">
        {catalogNeedsSync && (
          <div className="bg-[#FEF3C7] border border-[#FDE68A] rounded-[16px] p-4 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <Database className="w-4.5 h-4.5 text-[#B45309] shrink-0 mt-0.5" />
              <div className="text-xs text-[#92400E]">
                <p className="font-bold">
                  {catalogFromSeedFallback
                    ? 'Initialize Firestore Catalog'
                    : 'Sync Official 51-Product Catalog'}
                </p>
                <p className="mt-0.5 text-[11px] md:text-xs">
                  {catalogFromSeedFallback
                    ? 'Firestore currently has 0 products. Sync all 51 verified PKR solar products, 5 categories & 3 banners now.'
                    : 'Push exact prices & images for all 51 verified catalog products and mark any legacy/dummy items unavailable.'}
                </p>
              </div>
            </div>
            <div className="md:w-auto shrink-0">
              <Button size="sm" variant="accent" fullWidth loading={seeding} onClick={handleSeed}>
                Sync 51 Products to Firestore
              </Button>
            </div>
          </div>
        )}

        {/* Summary Cards: 2 cols on mobile/tablet, 4 cols on desktop */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
          <div className="bg-white rounded-[16px] p-3.5 md:p-4 border border-[#EAF2ED] space-y-1.5 shadow-2xs">
            <div className="flex items-center justify-between text-[#6B7C74]">
              <span className="text-[11px] md:text-xs font-medium">Today's Orders</span>
              <ShoppingBag className="w-4 h-4 text-[#10B981]" />
            </div>
            <p className="font-display text-2xl md:text-3xl font-bold text-[#12221B] tabular-nums">
              <AnimatedNumber value={stats.todayCount} />
            </p>
          </div>

          <div className="bg-white rounded-[16px] p-3.5 md:p-4 border border-[#FDE68A] space-y-1.5 shadow-2xs">
            <div className="flex items-center justify-between text-[#B45309]">
              <span className="text-[11px] md:text-xs font-medium">Pending Orders</span>
              <Clock className="w-4 h-4 text-[#F59E0B]" />
            </div>
            <p className="font-display text-2xl md:text-3xl font-bold text-[#B45309] tabular-nums">
              <AnimatedNumber value={stats.pendingCount} />
            </p>
          </div>

          <div className="bg-white rounded-[16px] p-3.5 md:p-4 border border-[#FECACA] space-y-1.5 shadow-2xs">
            <div className="flex items-center justify-between text-[#B91C1C]">
              <span className="text-[11px] md:text-xs font-medium">Low Stock (&le;5)</span>
              <AlertTriangle className="w-4 h-4 text-[#DC2626]" />
            </div>
            <p className="font-display text-2xl md:text-3xl font-bold text-[#DC2626] tabular-nums">
              <AnimatedNumber value={stats.lowStockList.length} />
            </p>
          </div>

          <div className="bg-white rounded-[16px] p-3.5 md:p-4 border border-[#EAF2ED] space-y-1.5 shadow-2xs">
            <div className="flex items-center justify-between text-[#0B3D2E]">
              <span className="text-[11px] md:text-xs font-medium">COD Collected</span>
              <Banknote className="w-4 h-4 text-[#10B981]" />
            </div>
            <p className="font-display text-base md:text-xl font-bold text-[#0B3D2E] tabular-nums truncate">
              <AnimatedNumber value={stats.collectedRevenue} format={formatPKR} />
            </p>
          </div>
        </div>

        {/* Main Workspace Split on Desktop */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-6 items-start">
          {/* Recent Orders */}
          <section className="lg:col-span-7 space-y-2.5 min-w-0">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-sm md:text-base font-bold text-[#12221B]">
                Recent Orders
              </h2>
              <button
                type="button"
                onClick={onOpenAllOrders}
                className="min-h-[36px] text-xs font-semibold text-[#10B981] md:hover:underline flex items-center gap-0.5 cursor-pointer"
              >
                <span>All Orders</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {orders.length === 0 ? (
              <div className="bg-white rounded-[16px] p-6 border border-[#EAF2ED] text-center text-xs text-[#6B7C74]">
                No customer orders placed yet.
              </div>
            ) : (
              <div className="space-y-2.5">
                {orders.slice(0, 6).map((order, idx) => (
                  <motion.button
                    key={order.id}
                    type="button"
                    initial={reduced ? { opacity: 0 } : { opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{
                      duration: DURATION.fast,
                      delay: reduced ? 0 : idx * 0.025,
                      ease: EASE_OUT,
                    }}
                    whileTap={reduced ? undefined : { scale: 0.99 }}
                    onClick={() => onOpenOrder(order)}
                    className="w-full text-left bg-white rounded-[16px] p-3.5 md:p-4 border border-[#EAF2ED] md:hover:border-[#10B981] transition-colors space-y-1.5 cursor-pointer shadow-2xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs md:text-sm font-bold text-[#0B3D2E] tabular-nums">
                        {order.orderNumber}
                      </span>
                      <StatusPill status={order.status} />
                    </div>
                    <div className="flex items-center justify-between text-xs md:text-sm gap-2">
                      <span className="text-[#12221B] font-medium truncate">
                        {order.customer?.name} · {order.address?.city}
                      </span>
                      <span className="font-bold text-[#0B3D2E] tabular-nums shrink-0">
                        {formatPKR(order.total)}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#6B7C74]">
                      {formatTimestamp(order.createdAt)} · {order.items?.length || 0} items
                    </p>
                  </motion.button>
                ))}
              </div>
            )}
          </section>

          {/* Low Stock Alert List */}
          <section className="lg:col-span-5 space-y-2.5 min-w-0">
            <h2 className="font-display text-sm md:text-base font-bold text-[#12221B]">
              Low Stock Alerts
            </h2>
            {stats.lowStockList.length === 0 ? (
              <div className="bg-white rounded-[16px] p-6 border border-[#EAF2ED] text-center text-xs text-[#6B7C74]">
                All active products have healthy stock (&gt;5 units).
              </div>
            ) : (
              <div className="bg-white rounded-[16px] border border-[#EAF2ED] divide-y divide-[#EAF2ED] overflow-hidden shadow-2xs">
                {stats.lowStockList.slice(0, 8).map((prod) => (
                  <button
                    key={prod.id}
                    type="button"
                    onClick={() => onEditProduct(prod)}
                    className="w-full px-3.5 py-3 flex items-center justify-between gap-2 text-left md:hover:bg-[#F4F8F5] transition-colors cursor-pointer"
                  >
                    <div className="min-w-0">
                      <p className="text-xs md:text-sm font-semibold text-[#12221B] truncate">
                        {prod.name}
                      </p>
                      <p className="text-[11px] text-[#6B7C74] tabular-nums">
                        {formatPKR(prod.price)}
                      </p>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 tabular-nums ${
                        prod.stock <= 0
                          ? 'bg-[#FEE2E2] text-[#DC2626]'
                          : 'bg-[#FEF3C7] text-[#B45309]'
                      }`}
                    >
                      {prod.stock <= 0 ? 'Out of Stock' : `${prod.stock} left`}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
