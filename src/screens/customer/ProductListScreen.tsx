import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Search,
  SlidersHorizontal,
  X,
  PackageSearch,
  Check,
} from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Category, Product } from '../../types';
import { ProductCard } from '../../components/ui/ProductCard';
import {
  EmptyState,
  ErrorRetry,
  ProductCardSkeleton,
} from '../../components/ui/FeedbackStates';
import { Button } from '../../components/ui/Button';
import {
  extractCustomerFilterBrands,
  extractCustomerFilterCapacities,
  filterAndSortCustomerProducts,
  PriceRange,
  SortOption,
} from '../../lib/storeLogic';
import { bottomSheetVariants, DURATION, EASE_OUT, modalBackdropVariants } from '../../lib/motion';

interface FilterControlsPanelProps {
  priceRange: PriceRange;
  onChangePriceRange: (val: PriceRange) => void;
  selectedBrand: string;
  onChangeBrand: (val: string) => void;
  brands: string[];
  selectedCapacity: string;
  onChangeCapacity: (val: string) => void;
  capacities: string[];
  inStockOnly: boolean;
  onChangeInStockOnly: (val: boolean) => void;
}

const FilterControlsPanel: React.FC<FilterControlsPanelProps> = ({
  priceRange,
  onChangePriceRange,
  selectedBrand,
  onChangeBrand,
  brands,
  selectedCapacity,
  onChangeCapacity,
  capacities,
  inStockOnly,
  onChangeInStockOnly,
}) => (
  <div className="space-y-5">
    {/* Availability */}
    <div className="space-y-2">
      <p className="text-xs font-semibold text-[#12221B]">Availability</p>
      <button
        type="button"
        role="switch"
        aria-checked={inStockOnly}
        onClick={() => onChangeInStockOnly(!inStockOnly)}
        className={`w-full min-h-[44px] md:min-h-[40px] px-3 py-2 rounded-xl border flex items-center justify-between gap-2 text-left cursor-pointer transition-colors ${
          inStockOnly
            ? 'bg-[#EAF2ED] border-[#10B981] text-[#0B3D2E]'
            : 'bg-white border-[#DCE7E0] text-[#12221B] md:hover:border-[#10B981]'
        }`}
      >
        <div>
          <span className="block text-xs font-semibold">In-Stock Only</span>
          <span className="block text-[10px] text-[#6B7C74]">Hide out-of-stock items</span>
        </div>
        <span
          className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
            inStockOnly
              ? 'bg-[#10B981] border-[#10B981] text-white'
              : 'bg-white border-[#DCE7E0]'
          }`}
        >
          {inStockOnly && <Check className="w-3.5 h-3.5" />}
        </span>
      </button>
    </div>

    {/* Price Range */}
    <div className="space-y-2">
      <p className="text-xs font-semibold text-[#12221B]">Price Range (PKR)</p>
      <div className="grid grid-cols-2 md:grid-cols-1 gap-2">
        {[
          { id: 'all', label: 'Any Price' },
          { id: 'under-50k', label: 'Under 50,000' },
          { id: '50k-250k', label: '50,000 – 250,000' },
          { id: 'above-250k', label: 'Above 250,000' },
        ].map((opt) => (
          <button
            key={opt.id}
            type="button"
            onClick={() => onChangePriceRange(opt.id as PriceRange)}
            className={`min-h-[44px] md:min-h-[38px] px-3 rounded-xl text-xs font-medium border text-left cursor-pointer transition-colors ${
              priceRange === opt.id
                ? 'bg-[#0B3D2E] text-white border-[#0B3D2E]'
                : 'bg-white text-[#12221B] border-[#DCE7E0] md:hover:border-[#10B981]'
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>
    </div>

    {/* Brand */}
    <div className="space-y-2">
      <p className="text-xs font-semibold text-[#12221B]">Brand</p>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => onChangeBrand('all')}
          className={`min-h-[40px] md:min-h-[32px] px-3 py-1.5 rounded-lg text-xs font-medium border cursor-pointer transition-colors ${
            selectedBrand === 'all'
              ? 'bg-[#10B981] text-white border-[#10B981]'
              : 'bg-white text-[#12221B] border-[#DCE7E0] md:hover:border-[#10B981]'
          }`}
        >
          All Brands
        </button>
        {brands.map((b) => {
          const isSelected = selectedBrand.trim().toLowerCase() === b.trim().toLowerCase();
          return (
            <button
              key={b}
              type="button"
              onClick={() => onChangeBrand(b)}
              className={`min-h-[40px] md:min-h-[32px] px-3 py-1.5 rounded-lg text-xs font-medium border cursor-pointer transition-colors ${
                isSelected
                  ? 'bg-[#10B981] text-white border-[#10B981]'
                  : 'bg-white text-[#12221B] border-[#DCE7E0] md:hover:border-[#10B981]'
              }`}
            >
              {b}
            </button>
          );
        })}
      </div>
    </div>

    {/* Capacity */}
    <div className="space-y-2">
      <p className="text-xs font-semibold text-[#12221B]">Capacity / Rating</p>
      <div className="flex flex-wrap gap-2">
        {capacities.map((cap) => {
          const isSelected = selectedCapacity.trim().toLowerCase() === cap.trim().toLowerCase();
          return (
            <button
              key={cap}
              type="button"
              onClick={() => onChangeCapacity(cap)}
              className={`min-h-[40px] md:min-h-[32px] px-3 py-1.5 rounded-lg text-xs font-medium border cursor-pointer transition-colors ${
                isSelected
                  ? 'bg-[#10B981] text-white border-[#10B981]'
                  : 'bg-white text-[#12221B] border-[#DCE7E0] md:hover:border-[#10B981]'
              }`}
            >
              {cap === 'all' ? 'Any Capacity' : cap}
            </button>
          );
        })}
      </div>
    </div>
  </div>
);

interface ProductListScreenProps {
  products: Product[];
  categories: Category[];
  loading: boolean;
  error?: string | null;
  onRetry?: () => void;
  initialCategoryId?: string;
  initialSearchQuery?: string;
  autoFocusSearch?: boolean;
  wishlistIds: string[];
  hasMore?: boolean;
  loadingMore?: boolean;
  onLoadMore?: () => void;
  onBack: () => void;
  onSelectProduct: (product: Product) => void;
  onToggleWishlist: (e: React.MouseEvent, productId: string) => void;
  onQuickAdd: (e: React.MouseEvent, product: Product) => void;
}

export const ProductListScreen: React.FC<ProductListScreenProps> = ({
  products,
  categories,
  loading,
  error = null,
  onRetry,
  initialCategoryId = 'all',
  initialSearchQuery = '',
  autoFocusSearch = false,
  wishlistIds,
  hasMore = false,
  loadingMore = false,
  onLoadMore,
  onBack,
  onSelectProduct,
  onToggleWishlist,
  onQuickAdd,
}) => {
  const reduced = useReducedMotion();
  const [searchQuery, setSearchQuery] = useState(initialSearchQuery);
  const [selectedCategory, setSelectedCategory] = useState<string>(initialCategoryId);
  const [selectedBrand, setSelectedBrand] = useState<string>('all');
  const [selectedCapacity, setSelectedCapacity] = useState<string>('all');
  const [priceRange, setPriceRange] = useState<PriceRange>('all');
  const [inStockOnly, setInStockOnly] = useState<boolean>(false);
  const [sortBy, setSortBy] = useState<SortOption>('featured');
  const [showFilters, setShowFilters] = useState(false);

  // Draft state for phone bottom sheet so Apply cleanly commits and backdrop/close discards
  const [draftBrand, setDraftBrand] = useState<string>('all');
  const [draftCapacity, setDraftCapacity] = useState<string>('all');
  const [draftPriceRange, setDraftPriceRange] = useState<PriceRange>('all');
  const [draftInStockOnly, setDraftInStockOnly] = useState<boolean>(false);

  useEffect(() => {
    setSelectedCategory(initialCategoryId);
  }, [initialCategoryId]);

  useEffect(() => {
    setSearchQuery(initialSearchQuery);
  }, [initialSearchQuery]);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(min-width: 768px)');
    const onChange = (e: MediaQueryListEvent) => {
      if (e.matches) setShowFilters(false);
    };
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const brands = useMemo(() => extractCustomerFilterBrands(products), [products]);

  const capacityOptions = useMemo(
    () => ['all', ...extractCustomerFilterCapacities(products)],
    [products]
  );

  const filteredProducts = useMemo(
    () =>
      filterAndSortCustomerProducts({
        products,
        categories,
        searchQuery,
        selectedCategory,
        selectedBrand,
        selectedCapacity,
        priceRange,
        inStockOnly,
        sortBy,
      }),
    [
      products,
      categories,
      searchQuery,
      selectedCategory,
      selectedBrand,
      selectedCapacity,
      priceRange,
      inStockOnly,
      sortBy,
    ]
  );

  const draftPreviewCount = useMemo(
    () =>
      showFilters
        ? filterAndSortCustomerProducts({
            products,
            categories,
            searchQuery,
            selectedCategory,
            selectedBrand: draftBrand,
            selectedCapacity: draftCapacity,
            priceRange: draftPriceRange,
            inStockOnly: draftInStockOnly,
            sortBy,
          }).length
        : filteredProducts.length,
    [
      showFilters,
      products,
      categories,
      searchQuery,
      selectedCategory,
      draftBrand,
      draftCapacity,
      draftPriceRange,
      draftInStockOnly,
      sortBy,
      filteredProducts.length,
    ]
  );

  const activeFilterCount =
    (selectedBrand !== 'all' ? 1 : 0) +
    (selectedCapacity !== 'all' ? 1 : 0) +
    (priceRange !== 'all' ? 1 : 0) +
    (inStockOnly ? 1 : 0);

  const hasAnyActiveFilter =
    activeFilterCount > 0 ||
    selectedCategory !== 'all' ||
    searchQuery.trim().length > 0 ||
    sortBy !== 'featured';

  const openFilterSheet = () => {
    setDraftBrand(selectedBrand);
    setDraftCapacity(selectedCapacity);
    setDraftPriceRange(priceRange);
    setDraftInStockOnly(inStockOnly);
    setShowFilters(true);
  };

  const applyFilterSheet = () => {
    setSelectedBrand(draftBrand);
    setSelectedCapacity(draftCapacity);
    setPriceRange(draftPriceRange);
    setInStockOnly(draftInStockOnly);
    setShowFilters(false);
  };

  const resetFilters = () => {
    setSearchQuery('');
    setSelectedCategory('all');
    setSelectedBrand('all');
    setSelectedCapacity('all');
    setPriceRange('all');
    setInStockOnly(false);
    setSortBy('featured');
    setDraftBrand('all');
    setDraftCapacity('all');
    setDraftPriceRange('all');
    setDraftInStockOnly(false);
  };

  return (
    <div className="flex-1 flex flex-col bg-[#F4F8F5] relative">
      {/* Top Search Header */}
      <div className="sticky top-0 md:static z-20 bg-white md:rounded-[18px] border-b md:border border-[#DCE7E0] md:border-[#EAF2ED] px-3 sm:px-4 py-3 pt-safe md:pt-3 md:mb-6 space-y-3 shrink-0">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onBack}
            aria-label="Go back"
            className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-[#12221B] md:hover:bg-[#F4F8F5] shrink-0 cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>

          <div className="relative flex-1 min-w-0 transition-transform duration-200 focus-within:scale-[1.015]">
            <Search className="w-4 h-4 text-[#6B7C74] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              autoFocus={autoFocusSearch}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search panels, inverters, brands..."
              className="w-full h-11 md:h-10 pl-9 pr-9 rounded-xl bg-[#F4F8F5] border border-[#DCE7E0] text-xs md:text-sm text-[#12221B] placeholder:text-[#6B7C74] focus:outline-none focus:border-[#10B981] focus:ring-2 focus:ring-[#10B981]/15 transition-[border-color,box-shadow] duration-200"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="absolute right-1.5 top-1/2 -translate-y-1/2 min-w-[36px] min-h-[36px] flex items-center justify-center text-[#6B7C74] md:hover:text-[#12221B] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={openFilterSheet}
            aria-label="Filter products"
            className="md:hidden relative min-h-[44px] px-3.5 rounded-xl bg-[#EAF2ED] text-[#0B3D2E] text-xs font-semibold flex items-center gap-1.5 shrink-0 cursor-pointer"
          >
            <SlidersHorizontal className="w-4 h-4" />
            <span>Filter</span>
            {activeFilterCount > 0 && (
              <span className="w-4 h-4 rounded-full bg-[#10B981] text-white text-[10px] font-bold flex items-center justify-center">
                {activeFilterCount}
              </span>
            )}
          </button>
        </div>

        {/* Category Tabs + Result Count + Clear all + Sort */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
            <button
              type="button"
              onClick={() => setSelectedCategory('all')}
              className={`min-h-[40px] md:min-h-[34px] px-3.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                selectedCategory === 'all'
                  ? 'bg-[#0B3D2E] text-white'
                  : 'bg-[#F4F8F5] text-[#6B7C74] md:hover:text-[#12221B]'
              }`}
            >
              All
            </button>
            {categories.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setSelectedCategory(c.id)}
                className={`min-h-[40px] md:min-h-[34px] px-3.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                  selectedCategory === c.id
                    ? 'bg-[#0B3D2E] text-white'
                    : 'bg-[#F4F8F5] text-[#6B7C74] md:hover:text-[#12221B]'
                }`}
              >
                {c.name}
              </button>
            ))}
          </div>

          <div className="flex items-center justify-between lg:justify-end gap-2.5 text-xs text-[#6B7C74] shrink-0">
            <div className="flex items-center gap-2">
              <span className="tabular-nums font-medium">
                {filteredProducts.length} product{filteredProducts.length === 1 ? '' : 's'}
              </span>
              {loadingMore && (
                <span className="text-[11px] text-[#10B981] font-medium">Updating...</span>
              )}
              {hasAnyActiveFilter && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="text-xs font-semibold text-[#10B981] md:hover:underline cursor-pointer"
                >
                  Clear all
                </button>
              )}
            </div>

            <select
              aria-label="Sort products"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              className="min-h-[40px] md:min-h-[34px] rounded-lg bg-[#F4F8F5] px-2.5 font-semibold text-[#0B3D2E] border border-[#DCE7E0] focus:outline-none cursor-pointer"
            >
              <option value="featured">Sort: Featured</option>
              <option value="price-asc">Price: Low to High</option>
              <option value="price-desc">Price: High to Low</option>
              <option value="rating">Top Rated</option>
              <option value="discount">Best Discount</option>
            </select>
          </div>
        </div>
      </div>

      {/* Tablet & Desktop 2-column (Sidebar + Grid), Phone Grid */}
      <div className="flex-1 p-4 md:p-0 md:grid md:grid-cols-12 md:gap-5 lg:gap-6 items-start">
        {/* Tablet & Desktop Left Filter Sidebar */}
        <aside className="hidden md:block md:col-span-4 lg:col-span-3 sticky top-24 bg-white rounded-[18px] border border-[#EAF2ED] p-4 lg:p-5 space-y-5">
          <div className="flex items-center justify-between border-b border-[#EAF2ED] pb-3">
            <h2 className="font-display text-sm font-bold text-[#12221B]">
              Filters {activeFilterCount > 0 ? `(${activeFilterCount})` : ''}
            </h2>
            {hasAnyActiveFilter && (
              <button
                type="button"
                onClick={resetFilters}
                className="text-xs font-semibold text-[#10B981] md:hover:underline cursor-pointer"
              >
                Clear all
              </button>
            )}
          </div>
          <FilterControlsPanel
            priceRange={priceRange}
            onChangePriceRange={setPriceRange}
            selectedBrand={selectedBrand}
            onChangeBrand={setSelectedBrand}
            brands={brands}
            selectedCapacity={selectedCapacity}
            onChangeCapacity={setSelectedCapacity}
            capacities={capacityOptions}
            inStockOnly={inStockOnly}
            onChangeInStockOnly={setInStockOnly}
          />
        </aside>

        {/* Product Grid */}
        <div className="md:col-span-8 lg:col-span-9 space-y-4">
          {loading ? (
            <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 md:gap-4">
              <ProductCardSkeleton />
              <ProductCardSkeleton />
              <ProductCardSkeleton />
              <ProductCardSkeleton />
            </div>
          ) : error ? (
            <ErrorRetry message={error} onRetry={onRetry} />
          ) : filteredProducts.length === 0 ? (
            <EmptyState
              icon={<PackageSearch className="w-7 h-7" />}
              title="No solar products found"
              description="Try adjusting your search keywords, brand, capacity, price, or stock filter."
              actionLabel="Clear all"
              onAction={resetFilters}
            />
          ) : (
            <>
              <motion.div
                key={`${selectedCategory}-${selectedBrand}-${selectedCapacity}-${priceRange}-${inStockOnly}-${sortBy}`}
                initial={{ opacity: 0.65 }}
                animate={{ opacity: 1 }}
                transition={{ duration: DURATION.fast, ease: EASE_OUT }}
                className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 md:gap-4"
              >
                {filteredProducts.map((prod, idx) => (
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
              </motion.div>

              {hasMore && onLoadMore && (
                <div className="pt-2 flex justify-center">
                  <Button
                    variant="outline"
                    className="w-full md:w-auto md:min-w-[240px]"
                    loading={loadingMore}
                    onClick={onLoadMore}
                  >
                    Load More Products
                  </Button>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Filter Bottom Sheet (Phone Only < 768px) */}
      <AnimatePresence>
        {showFilters && (
          <motion.div
            role="dialog"
            aria-modal="true"
            variants={modalBackdropVariants}
            initial="hidden"
            animate="visible"
            exit="exit"
            onClick={() => setShowFilters(false)}
            className="fixed inset-0 z-50 md:hidden bg-black/50 backdrop-blur-[2px] flex items-end justify-center"
          >
            <motion.div
              variants={
                reduced
                  ? {
                      hidden: { opacity: 0 },
                      visible: { opacity: 1, transition: { duration: 0.16 } },
                      exit: { opacity: 0, transition: { duration: 0.12 } },
                    }
                  : bottomSheetVariants
              }
              initial="hidden"
              animate="visible"
              exit="exit"
              onClick={(e) => e.stopPropagation()}
              className="w-full bg-white rounded-t-[24px] p-5 pb-safe max-h-[85dvh] flex flex-col gap-4 shadow-2xl"
            >
              <div className="flex items-center justify-between">
                <h2 className="font-display text-base font-bold text-[#12221B]">
                  Filter Solar Products
                </h2>
                <button
                  type="button"
                  onClick={() => setShowFilters(false)}
                  aria-label="Close filters"
                  className="min-w-[44px] min-h-[44px] rounded-full bg-[#F4F8F5] flex items-center justify-center text-[#12221B] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="overflow-y-auto no-scrollbar pr-1">
                <FilterControlsPanel
                  priceRange={draftPriceRange}
                  onChangePriceRange={setDraftPriceRange}
                  selectedBrand={draftBrand}
                  onChangeBrand={setDraftBrand}
                  brands={brands}
                  selectedCapacity={draftCapacity}
                  onChangeCapacity={setDraftCapacity}
                  capacities={capacityOptions}
                  inStockOnly={draftInStockOnly}
                  onChangeInStockOnly={setDraftInStockOnly}
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-[#EAF2ED]">
                <Button variant="outline" size="sm" onClick={resetFilters}>
                  Clear all
                </Button>
                <Button size="sm" onClick={applyFilterSheet}>
                  Apply ({draftPreviewCount})
                </Button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

