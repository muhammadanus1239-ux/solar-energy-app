import React from 'react';
import { ArrowLeft, Heart } from 'lucide-react';
import { Product } from '../../types';
import { ProductCard } from '../../components/ui/ProductCard';
import {
  EmptyState,
  ErrorRetry,
  ProductCardSkeleton,
} from '../../components/ui/FeedbackStates';

interface WishlistScreenProps {
  products: Product[];
  wishlistIds: string[];
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  onBack: () => void;
  onSelectProduct: (product: Product) => void;
  onToggleWishlist: (e: React.MouseEvent, productId: string) => void;
  onQuickAdd: (e: React.MouseEvent, product: Product) => boolean | Promise<boolean> | void;
  onBrowseShop: () => void;
}

export const WishlistScreen: React.FC<WishlistScreenProps> = ({
  products,
  wishlistIds,
  loading = false,
  error = null,
  onRetry,
  onBack,
  onSelectProduct,
  onToggleWishlist,
  onQuickAdd,
  onBrowseShop,
}) => {
  const savedProducts = products.filter(
    (p) => wishlistIds.includes(p.id) && p.isActive
  );

  return (
    <div className="flex-1 flex flex-col bg-[#F4F8F5]">
      <div className="bg-white border-b border-[#DCE7E0] md:border md:rounded-[16px] px-3 h-14 flex items-center gap-2 shrink-0 sticky top-0 md:static z-20">
        <button
          type="button"
          onClick={onBack}
          aria-label="Go back"
          className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-[#12221B] md:hover:bg-[#F4F8F5] cursor-pointer"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div>
          <h1 className="font-display text-base md:text-lg font-bold text-[#12221B]">Wishlist</h1>
          <p className="text-[11px] text-[#6B7C74] tabular-nums">
            {savedProducts.length} saved item{savedProducts.length === 1 ? '' : 's'}
          </p>
        </div>
      </div>

      <div className="p-4 md:px-0 md:py-5">
        {loading ? (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 md:gap-4">
            <ProductCardSkeleton />
            <ProductCardSkeleton />
            <ProductCardSkeleton />
            <ProductCardSkeleton />
          </div>
        ) : error ? (
          <div className="max-w-lg mx-auto">
            <ErrorRetry message={error} onRetry={onRetry} />
          </div>
        ) : savedProducts.length === 0 ? (
          <div className="max-w-lg mx-auto">
            <EmptyState
              icon={<Heart className="w-7 h-7" />}
              title="Your wishlist is empty"
              description="Save solar panels, inverters, or complete kits to compare and order later."
              actionLabel="Explore Solar Store"
              onAction={onBrowseShop}
            />
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 md:gap-4">
            {savedProducts.map((prod, idx) => (
              <ProductCard
                key={prod.id}
                product={prod}
                index={idx}
                isWishlisted
                onToggleWishlist={onToggleWishlist}
                onClick={onSelectProduct}
                onQuickAdd={onQuickAdd}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
