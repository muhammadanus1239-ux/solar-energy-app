import React from 'react';
import {
  Home,
  LayoutGrid,
  ShoppingCart,
  ClipboardList,
  User,
  LayoutDashboard,
  Package,
  SlidersHorizontal,
} from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { DURATION, EASE_OUT, SOFT_SPRING } from '../../lib/motion';

export type CustomerTab = 'home' | 'categories' | 'cart' | 'orders' | 'profile';
export type AdminTab = 'dashboard' | 'products' | 'orders' | 'more';

interface CustomerBottomNavProps {
  activeTab: CustomerTab;
  cartCount: number;
  cartBounceTick?: number;
  onChange: (tab: CustomerTab) => void;
}

export const CustomerBottomNav: React.FC<CustomerBottomNavProps> = ({
  activeTab,
  cartCount,
  cartBounceTick = 0,
  onChange,
}) => {
  const reduced = useReducedMotion();

  const items: { id: CustomerTab; label: string; icon: React.ReactNode; badge?: number }[] = [
    { id: 'home', label: 'Home', icon: <Home className="w-5 h-5" /> },
    { id: 'categories', label: 'Categories', icon: <LayoutGrid className="w-5 h-5" /> },
    {
      id: 'cart',
      label: 'Cart',
      icon: <ShoppingCart className="w-5 h-5" />,
      badge: cartCount,
    },
    { id: 'orders', label: 'Orders', icon: <ClipboardList className="w-5 h-5" /> },
    { id: 'profile', label: 'Profile', icon: <User className="w-5 h-5" /> },
  ];

  return (
    <nav
      aria-label="Customer bottom navigation"
      className="md:hidden sticky bottom-0 inset-x-0 bg-white border-t border-[#DCE7E0] grid grid-cols-5 items-center shrink-0 px-1 pb-safe z-30 shadow-[0_-4px_16px_rgba(11,61,46,0.06)]"
    >
      {items.map((item) => {
        const active = activeTab === item.id;
        const isCart = item.id === 'cart';

        return (
          <motion.button
            key={item.id}
            type="button"
            whileTap={reduced ? undefined : { scale: 0.93 }}
            transition={{ duration: DURATION.tap, ease: EASE_OUT }}
            onClick={() => onChange(item.id)}
            className={`relative h-16 min-h-[44px] flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer ${
              active ? 'text-[#0B3D2E]' : 'text-[#6B7C74]'
            }`}
          >
            {/* Animated yellow active pill indicator */}
            {active && (
              <motion.span
                layoutId={reduced ? undefined : 'customer-bottom-tab-indicator'}
                transition={SOFT_SPRING}
                aria-hidden="true"
                className="absolute top-0 inset-x-3 h-[3px] rounded-b-full bg-[#FFC93C]"
              />
            )}

            <motion.div
              data-cart-target={isCart ? 'mobile' : undefined}
              key={isCart && cartBounceTick > 0 ? `cart-bounce-${cartBounceTick}` : item.id}
              initial={
                isCart && cartBounceTick > 0 && !reduced
                  ? { scale: 0.85 }
                  : false
              }
              animate={
                isCart && cartBounceTick > 0 && !reduced
                  ? { scale: [0.9, 1.24, 1] }
                  : active && !reduced
                  ? { scale: [1, 1.14, 1], y: -1 }
                  : { scale: 1, y: 0 }
              }
              transition={{ duration: 0.28, ease: EASE_OUT }}
              className={`relative ${active ? 'text-[#10B981]' : ''}`}
            >
              {item.icon}
              <AnimatePresence mode="popLayout" initial={false}>
                {typeof item.badge === 'number' && item.badge > 0 && (
                  <motion.span
                    key={item.badge}
                    initial={reduced ? { opacity: 0 } : { scale: 0.6, opacity: 0 }}
                    animate={reduced ? { opacity: 1 } : { scale: [1.28, 1], opacity: 1 }}
                    exit={{ scale: 0.6, opacity: 0 }}
                    transition={{ duration: 0.22, ease: EASE_OUT }}
                    className="absolute -top-1.5 -right-2 min-w-[16px] h-4 px-1 rounded-full bg-[#DC2626] text-white text-[10px] font-bold flex items-center justify-center tabular-nums shadow-2xs"
                  >
                    {item.badge > 99 ? '99+' : item.badge}
                  </motion.span>
                )}
              </AnimatePresence>
            </motion.div>
            <span className={`text-[11px] whitespace-nowrap ${active ? 'font-semibold' : 'font-medium'}`}>
              {item.label}
            </span>
          </motion.button>
        );
      })}
    </nav>
  );
};

interface AdminBottomNavProps {
  activeTab: AdminTab;
  pendingCount: number;
  onChange: (tab: AdminTab) => void;
}

export const AdminBottomNav: React.FC<AdminBottomNavProps> = ({
  activeTab,
  pendingCount,
  onChange,
}) => {
  const reduced = useReducedMotion();

  const items: { id: AdminTab; label: string; icon: React.ReactNode; badge?: number }[] = [
    { id: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard className="w-5 h-5" /> },
    { id: 'products', label: 'Products', icon: <Package className="w-5 h-5" /> },
    {
      id: 'orders',
      label: 'Orders',
      icon: <ClipboardList className="w-5 h-5" />,
      badge: pendingCount,
    },
    { id: 'more', label: 'More', icon: <SlidersHorizontal className="w-5 h-5" /> },
  ];

  return (
    <nav
      aria-label="Admin bottom navigation"
      className="md:hidden sticky bottom-0 inset-x-0 bg-white border-t border-[#DCE7E0] grid grid-cols-4 items-center shrink-0 px-1 pb-safe z-30 shadow-[0_-4px_16px_rgba(11,61,46,0.06)]"
    >
      {items.map((item) => {
        const active = activeTab === item.id;
        return (
          <motion.button
            key={item.id}
            type="button"
            whileTap={reduced ? undefined : { scale: 0.94 }}
            transition={{ duration: DURATION.tap, ease: EASE_OUT }}
            onClick={() => onChange(item.id)}
            className={`relative h-16 min-h-[44px] flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer ${
              active ? 'text-[#0B3D2E]' : 'text-[#6B7C74]'
            }`}
          >
            {active && (
              <motion.span
                layoutId={reduced ? undefined : 'admin-bottom-tab-indicator'}
                transition={SOFT_SPRING}
                aria-hidden="true"
                className="absolute top-0 inset-x-4 h-[3px] rounded-b-full bg-[#FFC93C]"
              />
            )}
            <motion.div
              animate={active && !reduced ? { scale: [1, 1.12, 1] } : { scale: 1 }}
              transition={{ duration: 0.22, ease: EASE_OUT }}
              className="relative"
            >
              {item.icon}
              {typeof item.badge === 'number' && item.badge > 0 && (
                <span className="absolute -top-1.5 -right-2 min-w-[16px] h-4 px-1 rounded-full bg-[#F59E0B] text-[#12221B] text-[10px] font-bold flex items-center justify-center tabular-nums">
                  {item.badge > 99 ? '99+' : item.badge}
                </span>
              )}
            </motion.div>
            <span className={`text-[11px] whitespace-nowrap ${active ? 'font-bold' : 'font-medium'}`}>
              {item.label}
            </span>
          </motion.button>
        );
      })}
    </nav>
  );
};
