import React from 'react';
import { Search, ChevronRight, PhoneCall, LayoutGrid } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { Category, Product } from '../../types';
import { getThumbnailUrl } from '../../lib/assets';
import {
  EmptyState,
  ErrorRetry,
  ProductCardSkeleton,
} from '../../components/ui/FeedbackStates';
import { DURATION, EASE_OUT, FadeImage } from '../../lib/motion';

interface CategoriesScreenProps {
  categories: Category[];
  products: Product[];
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  onSelectCategory: (categoryId: string) => void;
  onOpenSearch: () => void;
  onOpenContact: () => void;
}

export const CategoriesScreen: React.FC<CategoriesScreenProps> = ({
  categories,
  products,
  loading = false,
  error = null,
  onRetry,
  onSelectCategory,
  onOpenSearch,
  onOpenContact,
}) => {
  const reduced = useReducedMotion();
  const activeProducts = products.filter(
    (p) => p.isActive && p.inStock && p.stock > 0
  );
  const getCount = (catId: string) =>
    activeProducts.filter((p) => p.categoryId === catId).length;

  return (
    <div className="flex-1 bg-[#F4F8F5] flex flex-col">
      {/* Top Bar (sticky on phone, clean section header on tablet/desktop) */}
      <div className="sticky top-0 z-20 md:static bg-white md:bg-transparent border-b border-[#DCE7E0] md:border-b-0 px-4 md:px-0 h-14 md:h-auto pt-safe md:pt-0 md:mb-5 flex items-center justify-between shrink-0">
        <div>
          <h1 className="font-display text-lg md:text-2xl font-bold text-[#12221B]">
            Categories
          </h1>
          <p className="hidden md:block text-xs text-[#6B7C74] mt-0.5">
            Explore solar panels, hybrid inverters, lithium batteries, and turnkey packages.
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenSearch}
          aria-label="Search products"
          className="md:hidden min-w-[44px] min-h-[44px] rounded-xl bg-[#F4F8F5] flex items-center justify-center text-[#0B3D2E] cursor-pointer"
        >
          <Search className="w-5 h-5" />
        </button>
      </div>

      <div className="p-4 md:p-0 space-y-5">
        {loading ? (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 md:gap-4">
            <ProductCardSkeleton />
            <ProductCardSkeleton />
            <ProductCardSkeleton />
            <ProductCardSkeleton />
          </div>
        ) : error ? (
          <ErrorRetry message={error} onRetry={onRetry} />
        ) : categories.length === 0 ? (
          <EmptyState
            icon={<LayoutGrid className="w-7 h-7" />}
            title="No categories found"
            description="Categories will appear here once configured in the store catalog."
            actionLabel="Browse All Products"
            onAction={() => onSelectCategory('all')}
          />
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 md:gap-4">
            {categories.map((cat, idx) => (
              <motion.button
                key={cat.id}
                type="button"
                initial={reduced ? { opacity: 0 } : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: reduced ? 0.16 : DURATION.normal,
                  delay: !reduced && idx < 10 ? idx * 0.032 : 0,
                  ease: EASE_OUT,
                }}
                whileTap={reduced ? undefined : { scale: 0.97 }}
                onClick={() => onSelectCategory(cat.id)}
                className="bg-white rounded-[16px] p-4 md:p-5 border border-[#EAF2ED] shadow-2xs md:hover:border-[#10B981] md:hover:-translate-y-0.5 md:hover:shadow-md transition-[box-shadow,border-color,transform] flex flex-col items-center text-center gap-3 cursor-pointer"
              >
                <div className="w-24 h-20 md:w-28 md:h-24 rounded-xl bg-[#F8FAF9] flex items-center justify-center p-2 overflow-hidden">
                  <FadeImage
                    src={getThumbnailUrl(cat.icon, 300)}
                    alt={cat.name}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-contain"
                  />
                </div>
                <div>
                  <h2 className="text-sm md:text-base font-semibold text-[#12221B]">
                    {cat.name}
                  </h2>
                  <p className="text-[11px] md:text-xs text-[#6B7C74] tabular-nums mt-0.5">
                    {getCount(cat.id)} products
                  </p>
                </div>
              </motion.button>
            ))}

            <motion.button
              type="button"
              initial={reduced ? { opacity: 0 } : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                duration: reduced ? 0.16 : DURATION.normal,
                delay: !reduced && categories.length < 10 ? categories.length * 0.032 : 0,
                ease: EASE_OUT,
              }}
              whileTap={reduced ? undefined : { scale: 0.97 }}
              onClick={() => onSelectCategory('all')}
              className="bg-[#EAF2ED] rounded-[16px] p-4 md:p-5 border border-[#DCE7E0] md:hover:border-[#10B981] md:hover:-translate-y-0.5 md:hover:shadow-md transition-[box-shadow,border-color,transform] flex flex-col items-center justify-center text-center gap-3 cursor-pointer"
            >
              <div className="w-14 h-14 rounded-2xl bg-[#0B3D2E] text-[#FFC93C] flex items-center justify-center">
                <ChevronRight className="w-6 h-6" />
              </div>
              <div>
                <h2 className="text-sm md:text-base font-semibold text-[#0B3D2E]">
                  Browse All
                </h2>
                <p className="text-[11px] md:text-xs text-[#6B7C74] tabular-nums mt-0.5">
                  {activeProducts.length} items
                </p>
              </div>
            </motion.button>
          </div>
        )}

        {/* Expert Advice Banner */}
        <div className="bg-gradient-to-r from-[#0B3D2E] to-[#135A45] rounded-[18px] md:rounded-[22px] p-4 sm:p-6 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h3 className="font-display text-base md:text-lg font-bold">Get Expert Advice</h3>
            <p className="text-xs md:text-sm text-white/85">
              Free load calculation & solar system recommendation for your home or business.
            </p>
          </div>
          <motion.button
            type="button"
            whileTap={reduced ? undefined : { scale: 0.96 }}
            onClick={onOpenContact}
            className="shrink-0 min-h-[44px] px-4 rounded-xl bg-[#FFC93C] text-[#0B3D2E] text-xs md:text-sm font-bold inline-flex items-center justify-center gap-1.5 md:hover:bg-[#F5BE2E] transition-colors cursor-pointer"
          >
            <PhoneCall className="w-4 h-4" />
            <span>Contact Us</span>
          </motion.button>
        </div>
      </div>
    </div>
  );
};
