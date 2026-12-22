import React, { useState, useEffect, useCallback } from 'react';
import {
  Search,
  Bell,
  Heart,
  ChevronRight,
  Sparkles,
  Tag,
  ShieldCheck,
  PhoneCall,
} from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion, type PanInfo } from 'motion/react';
import { Banner, Category, Product, UserProfile } from '../../types';
import { BrandLogo } from '../../components/ui/BrandLogo';
import { ProductCard } from '../../components/ui/ProductCard';
import { EmptyState, ProductCardSkeleton } from '../../components/ui/FeedbackStates';
import { getThumbnailUrl } from '../../lib/assets';
import { DURATION, EASE_OUT, FadeImage } from '../../lib/motion';

interface HomeScreenProps {
  profile: UserProfile | null;
  banners: Banner[];
  categories: Category[];
  products: Product[];
  loading: boolean;
  wishlistIds: string[];
  unreadNotifications: number;
  onOpenSearch: () => void;
  onOpenNotifications: () => void;
  onOpenWishlist: () => void;
  onSelectCategory: (categoryId: string) => void;
  onSelectProduct: (product: Product) => void;
  onToggleWishlist: (e: React.MouseEvent, productId: string) => void;
  onQuickAdd: (e: React.MouseEvent, product: Product) => void;
  onBannerAction: (link: string) => void;
  onOpenContact: () => void;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({
  profile,
  banners,
  categories,
  products,
  loading,
  wishlistIds,
  unreadNotifications,
  onOpenSearch,
  onOpenNotifications,
  onOpenWishlist,
  onSelectCategory,
  onSelectProduct,
  onToggleWishlist,
  onQuickAdd,
  onBannerAction,
  onOpenContact,
}) => {
  const reduced = useReducedMotion();
  const [bannerIdx, setBannerIdx] = useState(0);
  const [bannerDir, setBannerDir] = useState<1 | -1>(1);
  const [bannerPaused, setBannerPaused] = useState(false);

  useEffect(() => {
    if (banners.length <= 1 || bannerPaused || reduced) return;
    const timer = setInterval(() => {
      setBannerDir(1);
      setBannerIdx((prev) => (prev + 1) % banners.length);
    }, 4000);
    return () => clearInterval(timer);
  }, [banners.length, bannerPaused, reduced]);

  const goToBanner = useCallback(
    (nextIdx: number) => {
      if (banners.length <= 1) return;
      const wrapped = (nextIdx + banners.length) % banners.length;
      setBannerDir(nextIdx >= bannerIdx ? 1 : -1);
      setBannerIdx(wrapped);
    },
    [banners.length, bannerIdx]
  );

  const handleBannerDragEnd = (_: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    setBannerPaused(false);
    if (banners.length <= 1) return;
    if (info.offset.x < -40 || info.velocity.x < -300) {
      goToBanner(bannerIdx + 1);
    } else if (info.offset.x > 40 || info.velocity.x > 300) {
      goToBanner(bannerIdx - 1);
    }
  };

  const activeBanner = banners[bannerIdx] || banners[0];
  const activeProducts = products.filter((p) => p.isActive && p.inStock && p.stock > 0);
  const featuredList = activeProducts.filter((p) => p.isFeatured);
  const featured = (featuredList.length > 0 ? featuredList : activeProducts).slice(0, 8);
  const deals = activeProducts.filter((p) => p.discountPercent > 0).slice(0, 8);
  const newest = activeProducts.slice(0, 8);

  const firstName = profile?.name?.split(' ')[0] || 'Guest';

  return (
    <div className="flex-1 bg-[#F4F8F5] pb-6">
      {/* Mobile-only Dark Green Header (tablet/desktop uses CustomerShell top nav bar) */}
      <div className="md:hidden bg-[#0B3D2E] text-white px-4 pt-3.5 pt-safe pb-5 rounded-b-[24px] shadow-sm space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <BrandLogo variant="light" size="sm" />

          <div className="flex items-center gap-1.5">
            <motion.button
              type="button"
              whileTap={reduced ? undefined : { scale: 0.92 }}
              onClick={onOpenWishlist}
              aria-label="Open Wishlist"
              className="relative min-w-[44px] min-h-[44px] rounded-xl bg-white/10 flex items-center justify-center transition-colors cursor-pointer"
            >
              <Heart className="w-5 h-5 text-white" />
              {wishlistIds.length > 0 && (
                <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-[#FFC93C]" />
              )}
            </motion.button>
            <motion.button
              type="button"
              whileTap={reduced ? undefined : { scale: 0.92 }}
              onClick={onOpenNotifications}
              aria-label="Open Notifications"
              className="relative min-w-[44px] min-h-[44px] rounded-xl bg-white/10 flex items-center justify-center transition-colors cursor-pointer"
            >
              <Bell className="w-5 h-5 text-white" />
              {unreadNotifications > 0 && (
                <span className="absolute top-0.5 right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#FFC93C] text-[#0B3D2E] text-[10px] font-bold flex items-center justify-center tabular-nums">
                  {unreadNotifications > 9 ? '9+' : unreadNotifications}
                </span>
              )}
            </motion.button>
          </div>
        </div>

        <div>
          <p className="text-xs text-white/75">Assalam-o-Alaikum, {firstName}</p>
          <h1 className="font-display text-base font-bold text-white leading-snug">
            Find Clean Solar Energy Solutions
          </h1>
        </div>

        <motion.button
          type="button"
          whileTap={reduced ? undefined : { scale: 0.985 }}
          onClick={onOpenSearch}
          className="w-full min-h-[44px] rounded-xl bg-white text-[#6B7C74] px-3.5 flex items-center gap-2.5 text-xs font-medium shadow-xs transition-colors cursor-pointer text-left"
        >
          <Search className="w-4 h-4 text-[#0B3D2E] shrink-0" />
          <span className="truncate">Search panels, Inverex, Jinko, batteries...</span>
        </motion.button>
      </div>

      <div className="px-4 md:px-0 pt-4 md:pt-0 space-y-6 md:space-y-8">
        {/* Banner Carousel with Swipe, 4s Auto-Play, Pause on Touch/Hover & GPU Progress Bar */}
        {activeBanner && (
          <div
            onMouseEnter={() => setBannerPaused(true)}
            onMouseLeave={() => setBannerPaused(false)}
            onTouchStart={() => setBannerPaused(true)}
            onTouchEnd={() => setBannerPaused(false)}
            className="relative rounded-[18px] md:rounded-[24px] overflow-hidden shadow-md bg-[#0B3D2E] h-[176px] sm:h-[210px] md:h-[260px] lg:h-[320px] select-none"
          >
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={activeBanner.id || bannerIdx}
                drag={banners.length > 1 && !reduced ? 'x' : false}
                dragConstraints={{ left: 0, right: 0 }}
                dragElastic={0.18}
                onDragStart={() => setBannerPaused(true)}
                onDragEnd={handleBannerDragEnd}
                initial={
                  reduced
                    ? { opacity: 0 }
                    : { opacity: 0.35, x: bannerDir > 0 ? 28 : -28 }
                }
                animate={{ opacity: 1, x: 0 }}
                exit={
                  reduced
                    ? { opacity: 0 }
                    : { opacity: 0.25, x: bannerDir > 0 ? -24 : 24 }
                }
                transition={{ duration: DURATION.normal, ease: EASE_OUT }}
                className="absolute inset-0"
              >
                <FadeImage
                  src={getThumbnailUrl(activeBanner.imageUrl, 1200)}
                  alt={activeBanner.title}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-r from-[#0B3D2E]/95 via-[#0B3D2E]/75 to-[#0B3D2E]/20" />
                <div className="absolute inset-0 p-4 sm:p-6 md:p-8 lg:p-10 flex flex-col justify-between">
                  <div className="max-w-[240px] sm:max-w-md lg:max-w-lg space-y-1.5 md:space-y-2">
                    <span className="inline-block text-[10px] md:text-xs font-semibold text-[#FFC93C] tracking-wide uppercase">
                      Assalam-o-Alaikum, {firstName} · Askari Solar Official
                    </span>
                    <h2 className="font-display text-base sm:text-xl md:text-2xl lg:text-3xl font-bold text-white leading-snug line-clamp-2">
                      {activeBanner.title}
                    </h2>
                    {activeBanner.subtitle && (
                      <p className="text-[11px] sm:text-xs md:text-sm text-white/85 line-clamp-2">
                        {activeBanner.subtitle}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-4">
                    <motion.button
                      type="button"
                      whileTap={reduced ? undefined : { scale: 0.96 }}
                      onClick={() => onBannerAction(activeBanner.link)}
                      className="min-h-[44px] md:min-h-[42px] px-4 md:px-5 rounded-xl bg-[#FFC93C] text-[#0B3D2E] text-xs md:text-sm font-bold inline-flex items-center gap-1.5 md:hover:bg-[#F5BE2E] transition-colors cursor-pointer"
                    >
                      <span>Shop Now</span>
                      <ChevronRight className="w-4 h-4" />
                    </motion.button>

                    {banners.length > 1 && (
                      <div className="flex items-center gap-1.5">
                        {banners.map((b, i) => (
                          <button
                            key={b.id}
                            type="button"
                            aria-label={`Banner ${i + 1}`}
                            onClick={() => goToBanner(i)}
                            className="min-w-[24px] min-h-[24px] flex items-center justify-center cursor-pointer"
                          >
                            <span
                              className={`block h-2 rounded-full transition-transform duration-200 ${
                                i === bannerIdx
                                  ? 'w-5 scale-x-110 bg-[#FFC93C]'
                                  : 'w-2 bg-white/45'
                              }`}
                            />
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </motion.div>
            </AnimatePresence>

            {/* GPU scaleX 4s auto-play progress indicator */}
            {banners.length > 1 && !bannerPaused && !reduced && (
              <motion.div
                key={`progress-${bannerIdx}`}
                initial={{ scaleX: 0 }}
                animate={{ scaleX: 1 }}
                transition={{ duration: 4, ease: 'linear' }}
                style={{ originX: 0 }}
                aria-hidden="true"
                className="absolute bottom-0 inset-x-0 h-[3px] bg-[#FFC93C]/85 z-10 pointer-events-none"
              />
            )}
          </div>
        )}

        {/* Categories Row with Snap Scroll & Press Scale */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-sm md:text-base font-bold text-[#12221B]">
              Shop by Category
            </h2>
            <button
              type="button"
              onClick={() => onSelectCategory('all')}
              className="min-h-[44px] md:min-h-0 px-1 text-xs md:text-sm font-semibold text-[#10B981] md:hover:underline flex items-center gap-0.5 cursor-pointer"
            >
              <span>All Products</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className="flex gap-2.5 overflow-x-auto no-scrollbar snap-x snap-mandatory pb-1 md:grid md:grid-cols-6 md:gap-4 md:overflow-visible">
            {categories.map((cat) => (
              <motion.button
                key={cat.id}
                type="button"
                whileTap={reduced ? undefined : { scale: 0.95 }}
                transition={{ duration: DURATION.tap, ease: EASE_OUT }}
                onClick={() => onSelectCategory(cat.id)}
                className="snap-start shrink-0 w-[80px] md:w-auto flex flex-col items-center gap-1.5 md:gap-2 cursor-pointer group md:bg-white md:rounded-2xl md:p-3 md:border md:border-[#EAF2ED] md:hover:border-[#10B981] md:transition-colors"
              >
                <div className="w-16 h-16 md:w-20 md:h-20 rounded-2xl bg-white border border-[#DCE7E0] md:border-0 md:bg-[#F8FAF9] p-2 shadow-2xs md:shadow-none md:group-hover:scale-105 transition-transform flex items-center justify-center overflow-hidden">
                  <FadeImage
                    src={getThumbnailUrl(cat.icon, 200)}
                    alt={cat.name}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-contain"
                  />
                </div>
                <span className="text-[11px] md:text-xs font-medium text-[#12221B] text-center leading-tight line-clamp-1">
                  {cat.name}
                </span>
              </motion.button>
            ))}
          </div>
        </section>

        {/* Featured Solar Products (2 cols phone, 3 cols tablet, 4 cols desktop) */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-[#F59E0B]" />
              <h2 className="font-display text-sm md:text-base font-bold text-[#12221B]">
                Featured Products
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onSelectCategory('all')}
              className="min-h-[44px] md:min-h-0 px-1 text-xs md:text-sm font-semibold text-[#10B981] md:hover:underline flex items-center gap-0.5 cursor-pointer"
            >
              <span>View All</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {loading ? (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 md:gap-4">
              <ProductCardSkeleton />
              <ProductCardSkeleton />
              <div className="hidden md:block">
                <ProductCardSkeleton />
              </div>
              <div className="hidden lg:block">
                <ProductCardSkeleton />
              </div>
            </div>
          ) : featured.length === 0 ? (
            <EmptyState
              icon={<Sparkles className="w-7 h-7" />}
              title="No solar products available"
              description="All items are currently hidden or out of stock. Check back soon or contact Askari Solar."
              actionLabel="Contact Askari Solar"
              onAction={onOpenContact}
            />
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 md:gap-4">
              {featured.map((prod, idx) => (
                <ProductCard
                  key={prod.id}
                  product={prod}
                  index={idx}
                  isWishlisted={wishlistIds.includes(prod.id)}
                  onToggleWishlist={onToggleWishlist}
                  onClick={onSelectProduct}
                  onQuickAdd={onQuickAdd}
                />
              ))}
            </div>
          )}
        </section>

        {/* Discount Deals */}
        {!loading && deals.length > 0 && (
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <Tag className="w-4 h-4 text-[#DC2626]" />
                <h2 className="font-display text-sm md:text-base font-bold text-[#12221B]">
                  Discount Deals
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onSelectCategory('all')}
                className="min-h-[44px] md:min-h-0 px-1 text-xs md:text-sm font-semibold text-[#10B981] md:hover:underline flex items-center gap-0.5 cursor-pointer"
              >
                <span>See Deals</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <div className="flex gap-3 overflow-x-auto no-scrollbar snap-x snap-mandatory pb-1 md:grid md:grid-cols-3 lg:grid-cols-4 md:gap-4 md:overflow-visible">
              {deals.map((prod, idx) => (
                <div key={prod.id} className="snap-start w-[172px] md:w-auto shrink-0">
                  <ProductCard
                    product={prod}
                    index={idx}
                    isWishlisted={wishlistIds.includes(prod.id)}
                    onToggleWishlist={onToggleWishlist}
                    onClick={onSelectProduct}
                    onQuickAdd={onQuickAdd}
                  />
                </div>
              ))}
            </div>
          </section>
        )}

        {/* New Arrivals */}
        {!loading && newest.length > 0 && (
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-[#10B981]" />
                <h2 className="font-display text-sm md:text-base font-bold text-[#12221B]">
                  Latest Arrivals
                </h2>
              </div>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 md:gap-4">
              {newest.slice(0, 8).map((prod, idx) => (
                <ProductCard
                  key={prod.id}
                  product={prod}
                  index={idx}
                  isWishlisted={wishlistIds.includes(prod.id)}
                  onToggleWishlist={onToggleWishlist}
                  onClick={onSelectProduct}
                  onQuickAdd={onQuickAdd}
                />
              ))}
            </div>
          </section>
        )}

        {/* Expert Advice / Contact Askari Card */}
        <div className="bg-gradient-to-r from-[#0B3D2E] to-[#135A45] rounded-[18px] md:rounded-[22px] p-4 sm:p-6 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h3 className="font-display text-sm md:text-lg font-bold">
              Need Solar System Advice?
            </h3>
            <p className="text-xs md:text-sm text-white/85 max-w-xl">
              Talk to Askari Solar engineers for custom 3kW–20kW quotes and official warranty support across Pakistan.
            </p>
          </div>
          <motion.button
            type="button"
            whileTap={reduced ? undefined : { scale: 0.96 }}
            onClick={onOpenContact}
            className="shrink-0 min-h-[44px] px-4 rounded-xl bg-[#FFC93C] text-[#0B3D2E] text-xs md:text-sm font-bold inline-flex items-center justify-center gap-1.5 md:hover:bg-[#F5BE2E] transition-colors cursor-pointer"
          >
            <PhoneCall className="w-4 h-4" />
            <span>Contact Askari</span>
          </motion.button>
        </div>
      </div>
    </div>
  );
};
