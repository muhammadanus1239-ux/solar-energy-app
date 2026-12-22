import React, { useState } from 'react';
import {
  WifiOff,
  Search,
  Heart,
  Bell,
  Home,
  LayoutGrid,
  ShoppingCart,
  ClipboardList,
  User,
  LayoutDashboard,
  Package,
  Image as ImageIcon,
  Users,
  FlaskConical,
  LogOut,
} from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { BrandLogo } from '../ui/BrandLogo';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { PWAInstallButton } from '../ui/PWAInstallButton';
import { AdminTab, CustomerBottomNav, AdminBottomNav, CustomerTab } from './BottomNav';
import { UserProfile } from '../../types';
import { EASE_OUT, SOFT_SPRING } from '../../lib/motion';

export type AdminDesktopSection =
  | 'dashboard'
  | 'products'
  | 'orders'
  | 'banners'
  | 'categories'
  | 'customers'
  | 'selftest'
  | 'more';

interface OfflineBannerProps {
  isOffline: boolean;
}

const OfflineBanner: React.FC<OfflineBannerProps> = ({ isOffline }) => {
  if (!isOffline) return null;
  return (
    <div className="bg-[#DC2626] text-white text-xs font-medium px-3 py-2 pt-safe flex items-center justify-center gap-2 shrink-0 z-50">
      <WifiOff className="w-4 h-4 shrink-0" />
      <span>You are offline. Showing cached data. Ordering disabled.</span>
    </div>
  );
};

interface AuthShellProps {
  children: React.ReactNode;
  isOffline?: boolean;
  darkBg?: boolean;
}

export const AuthShell: React.FC<AuthShellProps> = ({
  children,
  isOffline = false,
  darkBg = true,
}) => {
  return (
    <div
      className={`min-h-screen w-full flex flex-col ${
        darkBg ? 'bg-[#0B3D2E]' : 'bg-[#F4F8F5]'
      }`}
    >
      <OfflineBanner isOffline={isOffline} />
      <div className="flex-1 flex flex-col min-w-0">{children}</div>
    </div>
  );
};

interface CustomerShellProps {
  children: React.ReactNode;
  isOffline: boolean;
  activeTab: CustomerTab;
  showBottomNav: boolean;
  cartCount: number;
  cartBounceTick?: number;
  wishlistCount: number;
  unreadNotifications: number;
  onSelectTab: (tab: CustomerTab) => void;
  onOpenWishlist: () => void;
  onOpenNotifications: () => void;
  onSearchSubmit: (query: string) => void;
}

export const CustomerShell: React.FC<CustomerShellProps> = ({
  children,
  isOffline,
  activeTab,
  showBottomNav,
  cartCount,
  cartBounceTick = 0,
  wishlistCount,
  unreadNotifications,
  onSelectTab,
  onOpenWishlist,
  onOpenNotifications,
  onSearchSubmit,
}) => {
  const [navSearch, setNavSearch] = useState('');
  const reduced = useReducedMotion();

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    onSearchSubmit(navSearch.trim());
  };

  const navLinks: { id: CustomerTab; label: string; icon: React.ReactNode; badge?: number }[] = [
    { id: 'home', label: 'Home', icon: <Home className="w-4 h-4" /> },
    { id: 'categories', label: 'Categories', icon: <LayoutGrid className="w-4 h-4" /> },
    { id: 'cart', label: 'Cart', icon: <ShoppingCart className="w-4 h-4" />, badge: cartCount },
    { id: 'orders', label: 'Orders', icon: <ClipboardList className="w-4 h-4" /> },
    { id: 'profile', label: 'Profile', icon: <User className="w-4 h-4" /> },
  ];

  return (
    <div className="min-h-screen w-full bg-[#F4F8F5] flex flex-col">
      <OfflineBanner isOffline={isOffline} />

      {/* Tablet & Desktop Top Navigation Bar */}
      <header className="hidden md:block sticky top-0 z-40 bg-[#0B3D2E] text-white border-b border-white/10 shadow-sm">
        <div className="max-w-[1200px] mx-auto px-4 md:px-6 lg:px-8 h-16 flex items-center justify-between gap-3 lg:gap-6">
          <button
            type="button"
            onClick={() => onSelectTab('home')}
            className="shrink-0 cursor-pointer rounded-xl p-1 -ml-1 hover:bg-white/5 transition-colors"
            aria-label="Askari Solar Home"
          >
            <BrandLogo variant="light" size="sm" />
          </button>

          <form
            onSubmit={handleSearch}
            className="flex-1 max-w-[220px] lg:max-w-[340px] min-w-0 transition-transform duration-200 focus-within:scale-[1.015]"
          >
            <div className="relative flex items-center">
              <Search className="w-4 h-4 text-[#6B7C74] absolute left-3 pointer-events-none" />
              <input
                type="search"
                value={navSearch}
                onChange={(e) => setNavSearch(e.target.value)}
                placeholder="Search panels, Inverex..."
                aria-label="Search solar products"
                className="w-full h-10 pl-9 pr-3 rounded-xl bg-white text-xs lg:text-sm text-[#12221B] placeholder:text-[#6B7C74] focus:outline-none focus:ring-2 focus:ring-[#FFC93C] transition-shadow duration-200"
              />
            </div>
          </form>

          <nav aria-label="Primary navigation" className="flex items-center gap-0.5 lg:gap-1.5 shrink-0">
            {navLinks.map((item) => {
              const isActive = showBottomNav && activeTab === item.id;
              const isCart = item.id === 'cart';

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  className={`relative h-10 px-2.5 lg:px-3 rounded-xl text-xs lg:text-sm font-medium inline-flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer ${
                    isActive
                      ? 'text-[#FFC93C] font-semibold'
                      : 'text-white/85 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId={reduced ? undefined : 'customer-desktop-tab-pill'}
                      transition={SOFT_SPRING}
                      aria-hidden="true"
                      className="absolute inset-0 rounded-xl bg-white/15 -z-0"
                    />
                  )}
                  <motion.span
                    data-cart-target={isCart ? 'desktop' : undefined}
                    key={isCart && cartBounceTick > 0 ? `desk-cart-${cartBounceTick}` : item.id}
                    animate={
                      isCart && cartBounceTick > 0 && !reduced
                        ? { scale: [0.9, 1.28, 1] }
                        : { scale: 1 }
                    }
                    transition={{ duration: 0.28, ease: EASE_OUT }}
                    className="relative z-10 inline-flex items-center"
                  >
                    {item.icon}
                  </motion.span>
                  <span className="relative z-10">{item.label}</span>
                  <AnimatePresence mode="popLayout" initial={false}>
                    {typeof item.badge === 'number' && item.badge > 0 && (
                      <motion.span
                        key={item.badge}
                        initial={reduced ? { opacity: 0 } : { scale: 0.6, opacity: 0 }}
                        animate={reduced ? { opacity: 1 } : { scale: [1.3, 1], opacity: 1 }}
                        exit={{ scale: 0.6, opacity: 0 }}
                        transition={{ duration: 0.22, ease: EASE_OUT }}
                        className="relative z-10 min-w-[18px] h-[18px] px-1 rounded-full bg-[#FFC93C] text-[#0B3D2E] text-[10px] font-bold flex items-center justify-center tabular-nums"
                      >
                        {item.badge > 99 ? '99+' : item.badge}
                      </motion.span>
                    )}
                  </AnimatePresence>
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-1.5 shrink-0">
            <PWAInstallButton variant="header" />
            <button
              type="button"
              onClick={onOpenWishlist}
              aria-label="Open Wishlist"
              title="Wishlist"
              className="relative w-10 h-10 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors cursor-pointer"
            >
              <Heart className="w-4.5 h-4.5 text-white" />
              {wishlistCount > 0 && (
                <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#FFC93C]" />
              )}
            </button>
            <button
              type="button"
              onClick={onOpenNotifications}
              aria-label="Open Notifications"
              title="Notifications"
              className="relative w-10 h-10 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors cursor-pointer"
            >
              <Bell className="w-4.5 h-4.5 text-white" />
              {unreadNotifications > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#FFC93C] text-[#0B3D2E] text-[10px] font-bold flex items-center justify-center tabular-nums">
                  {unreadNotifications > 9 ? '9+' : unreadNotifications}
                </span>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Main Responsive Container */}
      <main className="flex-1 flex flex-col min-w-0 w-full md:max-w-[1200px] md:mx-auto md:px-6 lg:px-8 md:py-6">
        {children}
      </main>

      {/* Mobile Bottom Tab Bar (< 768px) */}
      {showBottomNav && (
        <CustomerBottomNav
          activeTab={activeTab}
          cartCount={cartCount}
          cartBounceTick={cartBounceTick}
          onChange={onSelectTab}
        />
      )}
    </div>
  );
};

interface AdminShellProps {
  children: React.ReactNode;
  profile: UserProfile;
  isOffline: boolean;
  activeTab: AdminTab;
  activeSection: AdminDesktopSection;
  sectionTitle: string;
  pendingCount: number;
  showBottomNav: boolean;
  onSelectMobileTab: (tab: AdminTab) => void;
  onSelectDesktopSection: (section: AdminDesktopSection) => void;
  onLogout: () => Promise<void>;
}

export const AdminShell: React.FC<AdminShellProps> = ({
  children,
  profile,
  isOffline,
  activeTab,
  activeSection,
  sectionTitle,
  pendingCount,
  showBottomNav,
  onSelectMobileTab,
  onSelectDesktopSection,
  onLogout,
}) => {
  const [confirmLogout, setConfirmLogout] = useState(false);

  const sidebarItems: {
    id: AdminDesktopSection;
    label: string;
    icon: React.ReactNode;
    badge?: number;
  }[] = [
    { id: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard className="w-4.5 h-4.5" /> },
    { id: 'products', label: 'Products', icon: <Package className="w-4.5 h-4.5" /> },
    {
      id: 'orders',
      label: 'Orders',
      icon: <ClipboardList className="w-4.5 h-4.5" />,
      badge: pendingCount,
    },
    { id: 'banners', label: 'Banners', icon: <ImageIcon className="w-4.5 h-4.5" /> },
    { id: 'categories', label: 'Categories', icon: <LayoutGrid className="w-4.5 h-4.5" /> },
    { id: 'customers', label: 'Customers', icon: <Users className="w-4.5 h-4.5" /> },
    ...(profile.role === 'admin'
      ? [{ id: 'selftest' as const, label: 'Self-Test', icon: <FlaskConical className="w-4.5 h-4.5" /> }]
      : []),
  ];

  return (
    <div className="min-h-screen w-full bg-[#F4F8F5] flex flex-col">
      <OfflineBanner isOffline={isOffline} />

      <div className="flex-1 flex flex-col md:flex-row min-w-0">
        {/* Tablet & Desktop Left Sidebar */}
        <aside className="hidden md:flex md:flex-col w-[224px] lg:w-[252px] shrink-0 bg-[#0B3D2E] text-white sticky top-0 h-screen border-r border-[#082E22]">
          <div className="px-4 h-16 flex items-center justify-between border-b border-white/10 shrink-0">
            <BrandLogo variant="light" size="sm" />
            <span className="px-2 py-0.5 rounded bg-[#FFC93C] text-[#0B3D2E] text-[10px] font-extrabold tracking-wider">
              ADMIN
            </span>
          </div>

          <nav aria-label="Admin sidebar navigation" className="flex-1 overflow-y-auto p-3 space-y-1">
            {sidebarItems.map((item) => {
              const isActive = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectDesktopSection(item.id)}
                  className={`w-full h-11 px-3 rounded-xl flex items-center justify-between text-sm transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-[#10B981] text-white font-semibold shadow-xs'
                      : 'text-white/80 hover:bg-white/10 hover:text-white font-medium'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    {item.icon}
                    <span className="truncate">{item.label}</span>
                  </span>
                  {typeof item.badge === 'number' && item.badge > 0 && (
                    <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-[#FFC93C] text-[#0B3D2E] text-[10px] font-bold flex items-center justify-center tabular-nums">
                      {item.badge > 99 ? '99+' : item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          <div className="p-3 border-t border-white/10 shrink-0">
            <button
              type="button"
              onClick={() => setConfirmLogout(true)}
              className="w-full h-11 px-3 rounded-xl flex items-center gap-2.5 text-sm font-medium text-[#FCA5A5] hover:bg-white/10 transition-colors cursor-pointer"
            >
              <LogOut className="w-4.5 h-4.5 shrink-0" />
              <span>Logout</span>
            </button>
          </div>
        </aside>

        {/* Main Admin Workspace */}
        <div className="flex-1 min-w-0 flex flex-col">
          {/* Tablet & Desktop Top Bar */}
          <header className="hidden md:flex items-center justify-between h-16 bg-white border-b border-[#DCE7E0] px-6 sticky top-0 z-30 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <h2 className="font-display text-base font-bold text-[#12221B] truncate">
                {sectionTitle}
              </h2>
              <span className="px-2 py-0.5 rounded bg-[#FFC93C] text-[#0B3D2E] text-[10px] font-extrabold tracking-wider shrink-0">
                ADMIN
              </span>
            </div>

            <div className="flex items-center gap-3 min-w-0">
              <div className="text-right min-w-0">
                <p className="text-xs font-semibold text-[#12221B] truncate max-w-[220px]">
                  {profile.name}
                </p>
                <p className="text-[11px] text-[#6B7C74] truncate max-w-[220px]">
                  {profile.email}
                </p>
              </div>
              <div className="w-9 h-9 rounded-full bg-[#0B3D2E] text-[#FFC93C] font-display text-sm font-bold flex items-center justify-center shrink-0">
                {profile.name.charAt(0).toUpperCase()}
              </div>
            </div>
          </header>

          <main className="flex-1 min-w-0 w-full max-w-[1200px] mx-auto md:px-6 lg:px-8 md:py-6 flex flex-col">
            {children}
          </main>

          {/* Phone Bottom Navigation */}
          {showBottomNav && (
            <AdminBottomNav
              activeTab={activeTab}
              pendingCount={pendingCount}
              onChange={onSelectMobileTab}
            />
          )}
        </div>
      </div>

      <ConfirmDialog
        open={confirmLogout}
        title="Logout from Admin?"
        description="Sign out of your Askari Solar admin session?"
        confirmLabel="Logout"
        onConfirm={async () => {
          setConfirmLogout(false);
          await onLogout();
        }}
        onCancel={() => setConfirmLogout(false)}
      />
    </div>
  );
};
