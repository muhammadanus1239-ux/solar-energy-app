import React, { useEffect, useRef, useState } from 'react';
import { Check, Heart, Star } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Product } from '../../types';
import { formatPKR } from '../../lib/format';
import { ProductImage } from './ProductImage';
import { DURATION, EASE_OUT, SHAKE_KEYFRAMES } from '../../lib/motion';

interface ProductCardProps {
  product: Product;
  index?: number;
  isWishlisted?: boolean;
  onToggleWishlist?: (e: React.MouseEvent, productId: string) => void;
  onClick: (product: Product) => void;
  onQuickAdd?: (e: React.MouseEvent, product: Product) => boolean | Promise<boolean> | void;
}

const BURST_ANGLES = [0, 60, 120, 180, 240, 300];

export const ProductCard: React.FC<ProductCardProps> = ({
  product,
  index = 0,
  isWishlisted = false,
  onToggleWishlist,
  onClick,
  onQuickAdd,
}) => {
  const reduced = useReducedMotion();
  const isOutOfStock = !product.inStock || product.stock <= 0;

  const [addedPop, setAddedPop] = useState(false);
  const [heartBurstTick, setHeartBurstTick] = useState(0);
  const [shakeTick, setShakeTick] = useState(0);
  const prevWishRef = useRef(isWishlisted);

  useEffect(() => {
    if (!prevWishRef.current && isWishlisted && !reduced) {
      setHeartBurstTick((t) => t + 1);
    }
    prevWishRef.current = isWishlisted;
  }, [isWishlisted, reduced]);

  useEffect(() => {
    if (!addedPop) return;
    const t = setTimeout(() => setAddedPop(false), 1200);
    return () => clearTimeout(t);
  }, [addedPop]);

  // Stagger only first 10 cards for 60fps on low-end phones
  const entranceDelay = !reduced && index < 10 ? index * 0.032 : 0;

  return (
    <motion.div
      initial={reduced ? { opacity: 0 } : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{
        duration: reduced ? 0.16 : DURATION.normal,
        delay: entranceDelay,
        ease: EASE_OUT,
      }}
      whileHover={reduced ? undefined : { y: -3 }}
      whileTap={reduced ? undefined : { scale: 0.985 }}
      onClick={() => onClick(product)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onClick(product);
        }
      }}
      className="group bg-white rounded-[16px] shadow-[0_2px_10px_rgba(11,61,46,0.06)] border border-[#EAF2ED] overflow-hidden flex flex-col cursor-pointer transition-[box-shadow,border-color] duration-200 md:hover:shadow-md md:hover:border-[#10B981]/50"
    >
      <div className="relative aspect-[4/3] bg-[#F8FAF9] overflow-hidden">
        <ProductImage
          source={product}
          alt={product.name}
          width={400}
          fit="cover"
          className="w-full h-full"
          imgClassName="md:group-hover:scale-[1.03] transition-transform duration-200"
          iconClassName="w-8 h-8"
        />

        {product.discountPercent > 0 && !isOutOfStock && (
          <span className="absolute top-2 left-2 bg-[#FFC93C] text-[#0B3D2E] text-[10px] font-bold px-2 py-0.5 rounded-md shadow-xs">
            -{product.discountPercent}%
          </span>
        )}

        {isOutOfStock && (
          <span className="absolute top-2 left-2 bg-[#DC2626] text-white text-[10px] font-semibold px-2 py-0.5 rounded-md">
            Out of Stock
          </span>
        )}

        {onToggleWishlist && (
          <motion.button
            type="button"
            whileTap={reduced ? undefined : { scale: 0.85 }}
            onClick={(e) => {
              e.stopPropagation();
              onToggleWishlist(e, product.id);
            }}
            aria-label={isWishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
            className="absolute top-1.5 right-1.5 w-11 h-11 md:w-9 md:h-9 rounded-full bg-white/90 backdrop-blur-xs flex items-center justify-center shadow-xs md:hover:bg-white cursor-pointer"
          >
            {/* Tiny radial burst particles on wishlist add */}
            <AnimatePresence>
              {heartBurstTick > 0 && !reduced && (
                <span key={heartBurstTick} aria-hidden="true" className="absolute inset-0 pointer-events-none flex items-center justify-center">
                  {BURST_ANGLES.map((deg) => {
                    const rad = (deg * Math.PI) / 180;
                    const tx = Math.cos(rad) * 14;
                    const ty = Math.sin(rad) * 14;
                    return (
                      <motion.span
                        key={deg}
                        initial={{ x: 0, y: 0, scale: 1, opacity: 1 }}
                        animate={{ x: tx, y: ty, scale: 0.2, opacity: 0 }}
                        transition={{ duration: 0.38, ease: EASE_OUT }}
                        className="absolute w-1.5 h-1.5 rounded-full bg-[#DC2626]"
                      />
                    );
                  })}
                </span>
              )}
            </AnimatePresence>

            <motion.span
              animate={
                isWishlisted && !reduced
                  ? { scale: [1, 1.32, 0.94, 1] }
                  : { scale: 1 }
              }
              transition={{ duration: 0.28, ease: EASE_OUT }}
              className="inline-flex items-center justify-center"
            >
              <Heart
                className={`w-4 h-4 transition-colors duration-150 ${
                  isWishlisted ? 'fill-[#DC2626] text-[#DC2626]' : 'text-[#6B7C74]'
                }`}
              />
            </motion.span>
          </motion.button>
        )}
      </div>

      <div className="p-3 sm:p-3.5 flex flex-col flex-1 justify-between gap-2">
        <div>
          <p className="text-[11px] font-medium text-[#6B7C74] truncate">
            {product.brand}
          </p>
          <h3 className="text-[13px] sm:text-sm font-semibold text-[#12221B] leading-snug line-clamp-2 mt-0.5 min-h-[2.25rem]">
            {product.name}
          </h3>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center gap-1 text-[11px] text-[#6B7C74]">
            <Star className="w-3.5 h-3.5 fill-[#FFC93C] text-[#FFC93C] shrink-0" />
            <span className="font-semibold text-[#12221B] tabular-nums">
              {product.ratingAvg ? product.ratingAvg.toFixed(1) : '5.0'}
            </span>
            <span className="tabular-nums">({product.ratingCount || 0})</span>
          </div>

          <div className="flex items-end justify-between gap-1.5">
            <div className="min-w-0">
              <div className="text-[14px] sm:text-[15px] font-bold text-[#0B3D2E] tabular-nums truncate">
                {formatPKR(product.price)}
              </div>
              {product.oldPrice && product.oldPrice > product.price ? (
                <div className="text-[11px] text-[#6B7C74] line-through tabular-nums truncate">
                  {formatPKR(product.oldPrice)}
                </div>
              ) : (
                <div className="h-[16px]" />
              )}
            </div>

            {onQuickAdd && !isOutOfStock && (
              <motion.button
                type="button"
                whileTap={reduced ? undefined : { scale: 0.94 }}
                animate={
                  shakeTick > 0 && !reduced
                    ? { x: SHAKE_KEYFRAMES }
                    : { x: 0 }
                }
                transition={{ duration: DURATION.tap, ease: EASE_OUT }}
                onClick={async (e) => {
                  e.stopPropagation();
                  if (isOutOfStock) {
                    setShakeTick((t) => t + 1);
                    return;
                  }
                  const res = await onQuickAdd(e, product);
                  if (res === false) {
                    setShakeTick((t) => t + 1);
                    return;
                  }
                  setAddedPop(true);
                }}
                aria-label={`Add ${product.name} to cart`}
                className={`min-h-[44px] md:min-h-[34px] px-2.5 rounded-lg text-[11px] font-semibold transition-colors duration-150 cursor-pointer shrink-0 inline-flex items-center gap-1 ${
                  addedPop
                    ? 'bg-[#10B981] text-white'
                    : 'bg-[#EAF2ED] text-[#0B3D2E] md:hover:bg-[#10B981] md:hover:text-white'
                }`}
              >
                <AnimatePresence mode="wait" initial={false}>
                  {addedPop ? (
                    <motion.span
                      key="added"
                      initial={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.8 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.14 }}
                      className="inline-flex items-center gap-1"
                    >
                      <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                      <span>Added</span>
                    </motion.span>
                  ) : (
                    <motion.span
                      key="add"
                      initial={{ opacity: 0.8 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.1 }}
                    >
                      + Add
                    </motion.span>
                  )}
                </AnimatePresence>
              </motion.button>
            )}
          </div>
        </div>
      </div>
    </motion.div>
  );
};
