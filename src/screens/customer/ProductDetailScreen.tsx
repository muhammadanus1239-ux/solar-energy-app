import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Heart,
  Share2,
  Star,
  CheckCircle2,
  ShieldCheck,
  Phone,
  MessageCircle,
  Minus,
  Plus,
  ShoppingCart,
} from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Order, Product, Review, UserProfile } from '../../types';
import { Button } from '../../components/ui/Button';
import { CONTACT_INFO, buildWhatsAppUrl } from '../../config/contact';
import { formatPKR, formatTimestamp, getReadableErrorMessage } from '../../lib/format';
import { getProductImage } from '../../lib/assets';
import { ProductImage } from '../../components/ui/ProductImage';
import {
  fetchProductReviews,
  hasProductReviewForOrder,
  submitProductReview,
} from '../../lib/firestore';
import {
  calculateProductRatingStats,
  getCustomerProductAvailability,
} from '../../lib/storeLogic';
import { DURATION, EASE_OUT } from '../../lib/motion';

interface ProductDetailScreenProps {
  product: Product;
  profile: UserProfile | null;
  orders: Order[];
  isWishlisted: boolean;
  onBack: () => void;
  onToggleWishlist: (productId: string) => void;
  onAddToCart: (product: Product, qty: number, sourceEl?: HTMLElement | null) => boolean | Promise<boolean> | void;
  onNotify: (type: 'success' | 'error' | 'info', text: string) => void;
}

const BURST_ANGLES = [0, 60, 120, 180, 240, 300];

export const ProductDetailScreen: React.FC<ProductDetailScreenProps> = ({
  product,
  profile,
  orders,
  isWishlisted,
  onBack,
  onToggleWishlist,
  onAddToCart,
  onNotify,
}) => {
  const reduced = useReducedMotion();
  const [activeImg, setActiveImg] = useState(0);
  const [qty, setQty] = useState(1);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loadingReviews, setLoadingReviews] = useState(true);
  const [showReviewForm, setShowReviewForm] = useState(false);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);
  const [serverReviewedFlag, setServerReviewedFlag] = useState(false);
  const [addedSuccess, setAddedSuccess] = useState(false);
  const [outOfStockShake, setOutOfStockShake] = useState(0);
  const [wishBurstTick, setWishBurstTick] = useState(0);

  const validImages = (product.images || []).filter(
    (img): img is string => typeof img === 'string' && img.trim().length > 0
  );
  const images = validImages.length ? validImages : [getProductImage(product, 900)];
  const availability = getCustomerProductAvailability(product);
  const { isOutOfStock } = availability;

  useEffect(() => {
    setActiveImg(0);
    setQty(1);
    setShowReviewForm(false);
    setReviewRating(5);
    setReviewComment('');
    setAddedSuccess(false);
  }, [product.id]);

  useEffect(() => {
    if (!addedSuccess) return;
    const t = setTimeout(() => setAddedSuccess(false), 1200);
    return () => clearTimeout(t);
  }, [addedSuccess]);

  // Reviews allowed ONLY after a delivered order containing this product
  const eligibleDeliveredOrder = useMemo(() => {
    if (!profile) return null;
    return (
      orders.find(
        (o) =>
          o.status === 'delivered' &&
          o.items?.some((item) => item.productId === product.id)
      ) || null
    );
  }, [orders, product.id, profile]);

  useEffect(() => {
    let mounted = true;
    setLoadingReviews(true);
    setServerReviewedFlag(false);
    Promise.all([
      fetchProductReviews(product.id),
      eligibleDeliveredOrder
        ? hasProductReviewForOrder(eligibleDeliveredOrder.id, product.id)
        : Promise.resolve(false),
    ])
      .then(([res, hasExisting]) => {
        if (!mounted) return;
        setReviews(res);
        setServerReviewedFlag(hasExisting);
      })
      .finally(() => {
        if (mounted) setLoadingReviews(false);
      });
    return () => {
      mounted = false;
    };
  }, [product.id, eligibleDeliveredOrder?.id]);

  const alreadyReviewed = useMemo(() => {
    if (!profile || !eligibleDeliveredOrder) return false;
    if (serverReviewedFlag) return true;
    const expectedReviewId = `${eligibleDeliveredOrder.id}_${product.id}`;
    return reviews.some(
      (r) =>
        r.id === expectedReviewId ||
        (r.userId === profile.uid && r.orderId === eligibleDeliveredOrder.id)
    );
  }, [reviews, profile, eligibleDeliveredOrder, product.id, serverReviewedFlag]);

  const ratingStats = useMemo(
    () => calculateProductRatingStats(product.ratingAvg, product.ratingCount, reviews),
    [reviews, product.ratingAvg, product.ratingCount]
  );
  const displayRatingAvg = ratingStats.avg;
  const displayRatingCount = ratingStats.count;

  const handleShare = async () => {
    try {
      if (navigator.share) {
        await navigator.share({
          title: product.name,
          text: `${product.name} — ${formatPKR(product.price)} at Askari Solar Energy`,
        });
      } else {
        await navigator.clipboard.writeText(`${product.name} — ${formatPKR(product.price)}`);
        onNotify('info', 'Product details copied to clipboard');
      }
    } catch {
      // user cancelled share
    }
  };

  const handleAddClick = async (e: React.MouseEvent<HTMLButtonElement>) => {
    if (isOutOfStock) {
      setOutOfStockShake((k) => k + 1);
      onNotify('error', 'This product is currently out of stock.');
      return;
    }
    const ok = await onAddToCart(product, qty, e.currentTarget);
    if (ok === false) {
      setOutOfStockShake((k) => k + 1);
      return;
    }
    setAddedSuccess(true);
  };

  const handleWishlistClick = () => {
    if (!isWishlisted && !reduced) {
      setWishBurstTick((t) => t + 1);
    }
    onToggleWishlist(product.id);
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || !eligibleDeliveredOrder) return;
    if (alreadyReviewed) {
      setShowReviewForm(false);
      onNotify('info', 'You already reviewed this product');
      return;
    }
    if (reviewComment.trim().length < 4) {
      onNotify('error', 'Please write a short review comment.');
      return;
    }
    setSubmittingReview(true);
    try {
      const created = await submitProductReview({
        productId: product.id,
        userId: profile.uid,
        userName: profile.name,
        orderId: eligibleDeliveredOrder.id,
        rating: reviewRating,
        comment: reviewComment,
      });
      setReviews((prev) => [created, ...prev]);
      setServerReviewedFlag(true);
      setShowReviewForm(false);
      setReviewComment('');
      onNotify('success', 'Thank you! Your review has been posted.');
    } catch (err: any) {
      const msg = getReadableErrorMessage(err, 'Could not submit review.');
      if (msg.includes('already reviewed')) {
        setServerReviewedFlag(true);
        setShowReviewForm(false);
      }
      onNotify('error', msg);
    } finally {
      setSubmittingReview(false);
    }
  };

  const whatsappUrl = buildWhatsAppUrl(
    `Assalam o Alaikum, I want to know about ${product.name} (${formatPKR(product.price)})`
  );

  return (
    <div className="flex-1 flex flex-col bg-[#F4F8F5] relative">
      {/* Top Sub-Header */}
      <div className="sticky top-0 md:static z-20 bg-white/95 md:bg-white md:rounded-[16px] backdrop-blur-xs border-b md:border border-[#EAF2ED] px-3 sm:px-4 h-14 pt-safe md:pt-0 md:mb-6 flex items-center justify-between shrink-0">
        <button
          type="button"
          onClick={onBack}
          aria-label="Go back"
          className="min-w-[44px] min-h-[44px] md:min-w-[38px] md:min-h-[38px] rounded-xl flex items-center gap-1.5 justify-center text-[#12221B] md:hover:bg-[#F4F8F5] px-2 cursor-pointer"
        >
          <ArrowLeft className="w-5 h-5" />
          <span className="hidden md:inline text-xs font-semibold">Back</span>
        </button>

        <span className="text-xs md:text-sm font-semibold text-[#6B7C74] truncate max-w-[180px] sm:max-w-md">
          {product.brand}
        </span>

        <div className="flex items-center gap-1">
          <motion.button
            type="button"
            whileTap={reduced ? undefined : { scale: 0.86 }}
            onClick={handleWishlistClick}
            aria-label="Toggle wishlist"
            className="relative min-w-[44px] min-h-[44px] md:min-w-[38px] md:min-h-[38px] rounded-xl flex items-center justify-center md:hover:bg-[#F4F8F5] cursor-pointer"
          >
            <AnimatePresence>
              {wishBurstTick > 0 && !reduced && (
                <span key={wishBurstTick} aria-hidden="true" className="absolute inset-0 pointer-events-none flex items-center justify-center">
                  {BURST_ANGLES.map((deg) => {
                    const rad = (deg * Math.PI) / 180;
                    return (
                      <motion.span
                        key={deg}
                        initial={{ x: 0, y: 0, scale: 1, opacity: 1 }}
                        animate={{
                          x: Math.cos(rad) * 14,
                          y: Math.sin(rad) * 14,
                          scale: 0.2,
                          opacity: 0,
                        }}
                        transition={{ duration: 0.38, ease: EASE_OUT }}
                        className="absolute w-1.5 h-1.5 rounded-full bg-[#DC2626]"
                      />
                    );
                  })}
                </span>
              )}
            </AnimatePresence>
            <motion.span
              animate={isWishlisted && !reduced ? { scale: [1, 1.32, 0.94, 1] } : { scale: 1 }}
              transition={{ duration: 0.28, ease: EASE_OUT }}
            >
              <Heart
                className={`w-5 h-5 transition-colors ${
                  isWishlisted ? 'fill-[#DC2626] text-[#DC2626]' : 'text-[#12221B]'
                }`}
              />
            </motion.span>
          </motion.button>
          <button
            type="button"
            onClick={handleShare}
            aria-label="Share product"
            className="min-w-[44px] min-h-[44px] md:min-w-[38px] md:min-h-[38px] rounded-xl flex items-center justify-center text-[#12221B] md:hover:bg-[#F4F8F5] cursor-pointer"
          >
            <Share2 className="w-4.5 h-4.5" />
          </button>
        </div>
      </div>

      {/* Main Content (Single column on phone/tablet, 2 columns on desktop) */}
      <div className="flex-1 pb-6 lg:pb-0">
        <div className="lg:grid lg:grid-cols-12 lg:gap-8 items-start">
          {/* Left Column: Image Gallery with fade-scale */}
          <motion.div
            initial={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: DURATION.normal, ease: EASE_OUT }}
            className="bg-white border-b lg:border border-[#EAF2ED] lg:rounded-[20px] lg:col-span-6 lg:sticky lg:top-24 overflow-hidden"
          >
            <div className="relative aspect-[4/3] bg-white overflow-hidden">
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={activeImg}
                  initial={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.98 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: DURATION.fast, ease: EASE_OUT }}
                  className="w-full h-full"
                >
                  <ProductImage
                    src={images[activeImg]}
                    alt={product.name}
                    width={900}
                    fit="contain"
                    eager
                    className="w-full h-full bg-white"
                    imgClassName="p-4 md:p-6"
                    iconClassName="w-10 h-10"
                  />
                </motion.div>
              </AnimatePresence>
              {product.discountPercent > 0 && !isOutOfStock && (
                <span className="absolute top-3 left-3 bg-[#FFC93C] text-[#0B3D2E] text-xs font-bold px-2.5 py-1 rounded-lg">
                  Save {product.discountPercent}%
                </span>
              )}
            </div>
            {images.length > 1 && (
              <div className="flex items-center justify-center gap-2 pb-4 px-4 overflow-x-auto no-scrollbar">
                {images.map((img, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setActiveImg(i)}
                    aria-label={`View image ${i + 1} of ${images.length}`}
                    className={`w-14 h-12 rounded-xl border overflow-hidden cursor-pointer shrink-0 transition-transform active:scale-95 ${
                      i === activeImg ? 'border-2 border-[#10B981]' : 'border-[#DCE7E0]'
                    }`}
                  >
                    <ProductImage
                      src={img}
                      alt=""
                      width={200}
                      fit="cover"
                      className="w-full h-full"
                      iconClassName="w-4 h-4"
                    />
                  </button>
                ))}
              </div>
            )}
          </motion.div>

          {/* Right Column: Price, Specs, Warranty, Desktop Purchase Bar */}
          <div className="p-4 md:px-0 md:pt-5 lg:pt-0 space-y-4 lg:col-span-6">
            {/* Title, Ratings, Stock, Price, Quantity, Desktop CTA */}
            <div className="bg-white rounded-[16px] md:rounded-[20px] p-4 sm:p-6 border border-[#EAF2ED] space-y-4">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-1.5 text-xs md:text-sm">
                  <Star className="w-4 h-4 fill-[#FFC93C] text-[#FFC93C]" />
                  <span className="font-bold text-[#12221B] tabular-nums">
                    {displayRatingAvg.toFixed(1)}
                  </span>
                  <span className="text-[#6B7C74] tabular-nums">
                    ({displayRatingCount} reviews)
                  </span>
                </div>

                {isOutOfStock ? (
                  <span className="text-[11px] font-bold text-[#DC2626] bg-[#FEE2E2] px-2.5 py-0.5 rounded-full">
                    {availability.statusLabel}
                  </span>
                ) : (
                  <span className="text-[11px] font-semibold text-[#15803D] bg-[#DCFCE7] px-2.5 py-0.5 rounded-full tabular-nums">
                    {availability.statusLabel}
                  </span>
                )}
              </div>

              <h1 className="font-display text-lg sm:text-xl lg:text-2xl font-bold text-[#12221B] leading-snug">
                {product.name}
              </h1>

              <div className="flex items-baseline gap-3">
                <span className="font-display text-xl sm:text-2xl font-bold text-[#0B3D2E] tabular-nums">
                  {formatPKR(product.price)}
                </span>
                {product.oldPrice && product.oldPrice > product.price && (
                  <span className="text-sm text-[#6B7C74] line-through tabular-nums">
                    {formatPKR(product.oldPrice)}
                  </span>
                )}
              </div>

              <p className="text-xs sm:text-sm text-[#6B7C74] leading-relaxed">
                {product.description}
              </p>

              {/* Quantity Stepper */}
              {!isOutOfStock && (
                <div className="pt-3 flex items-center justify-between border-t border-[#EAF2ED]">
                  <span className="text-xs sm:text-sm font-semibold text-[#12221B]">
                    Quantity
                  </span>
                  <div className="inline-flex items-center gap-2 bg-[#F4F8F5] rounded-xl p-1 border border-[#DCE7E0]">
                    <motion.button
                      type="button"
                      whileTap={reduced ? undefined : { scale: 0.9 }}
                      onClick={() => setQty((q) => Math.max(1, q - 1))}
                      aria-label="Decrease quantity"
                      className="min-w-[40px] min-h-[40px] md:min-w-[34px] md:min-h-[34px] rounded-lg bg-white flex items-center justify-center text-[#12221B] md:hover:bg-[#EAF2ED] cursor-pointer"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </motion.button>
                    <div className="w-8 flex items-center justify-center overflow-hidden">
                      <AnimatePresence mode="popLayout" initial={false}>
                        <motion.span
                          key={qty}
                          initial={reduced ? { opacity: 0 } : { opacity: 0, y: -8 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={reduced ? { opacity: 0 } : { opacity: 0, y: 8 }}
                          transition={{ duration: 0.14, ease: EASE_OUT }}
                          className="text-center text-sm font-bold text-[#12221B] tabular-nums"
                        >
                          {qty}
                        </motion.span>
                      </AnimatePresence>
                    </div>
                    <motion.button
                      type="button"
                      whileTap={reduced ? undefined : { scale: 0.9 }}
                      disabled={qty >= Math.min(20, product.stock)}
                      onClick={() => setQty((q) => Math.min(20, product.stock, q + 1))}
                      aria-label="Increase quantity"
                      className="min-w-[40px] min-h-[40px] md:min-w-[34px] md:min-h-[34px] rounded-lg bg-white flex items-center justify-center text-[#12221B] md:hover:bg-[#EAF2ED] disabled:opacity-40 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </motion.button>
                  </div>
                </div>
              )}

              {/* Desktop / Large Tablet Inline Purchase Bar */}
              <div className="hidden lg:flex items-center gap-2.5 pt-2">
                <a
                  href={CONTACT_INFO.phoneTel}
                  aria-label={`Call ${CONTACT_INFO.companyName} (${CONTACT_INFO.phoneDisplay})`}
                  title={`Call ${CONTACT_INFO.phoneDisplay}`}
                  className="w-12 h-12 rounded-xl bg-[#EAF2ED] text-[#0B3D2E] flex items-center justify-center shrink-0 md:hover:bg-[#DCE7E0] transition-colors"
                >
                  <Phone className="w-5 h-5" />
                </a>
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`WhatsApp ${CONTACT_INFO.companyName}`}
                  title={`WhatsApp ${CONTACT_INFO.whatsappDisplay}`}
                  className="w-12 h-12 rounded-xl bg-[#DCFCE7] text-[#15803D] flex items-center justify-center shrink-0 md:hover:bg-[#BBF7D0] transition-colors"
                >
                  <MessageCircle className="w-5 h-5" />
                </a>
                <Button
                  variant="accent"
                  fullWidth
                  aria-disabled={isOutOfStock}
                  shakeKey={outOfStockShake}
                  successState={addedSuccess}
                  successLabel="Added to Cart"
                  className={isOutOfStock ? 'opacity-60' : ''}
                  onClick={handleAddClick}
                >
                  <ShoppingCart className="w-4 h-4" />
                  <span>{availability.ctaLabel}</span>
                </Button>
              </div>
            </div>

            {/* Key Features */}
            {product.features?.length > 0 && (
              <div className="bg-white rounded-[16px] p-4 sm:p-5 border border-[#EAF2ED] space-y-2.5">
                <h2 className="font-display text-sm font-bold text-[#12221B]">
                  Key Features
                </h2>
                <ul className="space-y-2">
                  {product.features.map((feat, i) => (
                    <li key={i} className="flex items-start gap-2 text-xs sm:text-sm text-[#12221B]">
                      <CheckCircle2 className="w-4 h-4 text-[#10B981] shrink-0 mt-0.5" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Specs Table */}
            {Object.keys(product.specs || {}).length > 0 && (
              <div className="bg-white rounded-[16px] p-4 sm:p-5 border border-[#EAF2ED] space-y-2.5">
                <h2 className="font-display text-sm font-bold text-[#12221B]">
                  Technical Specifications
                </h2>
                <div className="divide-y divide-[#EAF2ED]">
                  {Object.entries(product.specs).map(([key, val]) => (
                    <div
                      key={key}
                      className="py-2 flex items-center justify-between gap-4 text-xs sm:text-sm"
                    >
                      <span className="text-[#6B7C74]">{key}</span>
                      <span className="font-semibold text-[#12221B] text-right">{val}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Warranty */}
            <div className="bg-[#EAF2ED] rounded-[16px] p-4 sm:p-5 border border-[#DCE7E0] flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#0B3D2E] text-[#FFC93C] flex items-center justify-center shrink-0">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-xs sm:text-sm font-bold text-[#0B3D2E]">
                  Official Warranty
                </h2>
                <p className="text-xs sm:text-sm text-[#12221B] mt-0.5 leading-relaxed">
                  {product.warranty || 'Official company warranty included.'}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Reviews Section */}
        <div className="px-4 md:px-0 mt-4 lg:mt-8">
          <div className="bg-white rounded-[16px] md:rounded-[20px] p-4 sm:p-6 border border-[#EAF2ED] space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div>
                <h2 className="font-display text-sm md:text-base font-bold text-[#12221B]">
                  Customer Reviews
                </h2>
                <p className="text-[11px] md:text-xs text-[#6B7C74]">
                  Verified buyers after order delivery
                </p>
              </div>
              {eligibleDeliveredOrder && !alreadyReviewed && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setShowReviewForm((s) => !s)}
                >
                  Write Review
                </Button>
              )}
            </div>

            {!eligibleDeliveredOrder && (
              <p className="text-xs text-[#6B7C74] bg-[#F4F8F5] rounded-xl px-3 py-2">
                Reviews can be submitted once your order containing this item is marked Delivered.
              </p>
            )}

            {eligibleDeliveredOrder && alreadyReviewed && (
              <p className="text-xs font-medium text-[#15803D] bg-[#DCFCE7]/60 rounded-xl px-3 py-2">
                You already reviewed this product
              </p>
            )}

            {showReviewForm && (
              <form
                onSubmit={handleReviewSubmit}
                className="space-y-3 pt-2 border-t border-[#EAF2ED] max-w-xl"
              >
                <div className="flex items-center gap-1.5" role="group" aria-label="Rating">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setReviewRating(star)}
                      aria-label={`Rate ${star} star${star === 1 ? '' : 's'}`}
                      className="min-w-[44px] min-h-[44px] flex items-center justify-center cursor-pointer"
                    >
                      <Star
                        className={`w-5 h-5 ${
                          star <= reviewRating
                            ? 'fill-[#FFC93C] text-[#FFC93C]'
                            : 'text-[#DCE7E0]'
                        }`}
                      />
                    </button>
                  ))}
                </div>
                <label htmlFor="product-review-comment" className="sr-only">
                  Your review comment
                </label>
                <textarea
                  id="product-review-comment"
                  rows={3}
                  value={reviewComment}
                  onChange={(e) => setReviewComment(e.target.value)}
                  placeholder="Share your experience with this solar product..."
                  className="w-full rounded-xl border border-[#DCE7E0] p-3 text-xs sm:text-sm focus:outline-none focus:border-[#10B981]"
                />
                <Button type="submit" size="sm" loading={submittingReview}>
                  Submit Review
                </Button>
              </form>
            )}

            {loadingReviews ? (
              <p className="text-xs text-[#6B7C74]">Loading reviews...</p>
            ) : reviews.length === 0 ? (
              <p className="text-xs text-[#6B7C74]">
                No customer reviews written yet. Overall rating {displayRatingAvg.toFixed(1)}/5.0.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
                {reviews.map((rev) => (
                  <div
                    key={rev.id}
                    className="p-3.5 rounded-xl bg-[#F4F8F5] border border-[#EAF2ED] space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#12221B]">
                        {rev.userName}
                      </span>
                      <span className="text-[11px] text-[#6B7C74] tabular-nums">
                        {formatTimestamp(rev.createdAt)}
                      </span>
                    </div>
                    <div className="flex items-center gap-0.5">
                      {Array.from({ length: rev.rating }).map((_, i) => (
                        <Star key={i} className="w-3.5 h-3.5 fill-[#FFC93C] text-[#FFC93C]" />
                      ))}
                    </div>
                    <p className="text-xs text-[#6B7C74] leading-relaxed">{rev.comment}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Sticky Bottom Action Bar on Phone & Tablet (< 1024px) */}
      <div className="lg:hidden sticky bottom-0 inset-x-0 bg-white border-t border-[#DCE7E0] px-3 py-2.5 pb-safe flex items-center gap-2 z-20 shadow-[0_-4px_16px_rgba(11,61,46,0.06)]">
        <a
          href={CONTACT_INFO.phoneTel}
          aria-label={`Call ${CONTACT_INFO.companyName} (${CONTACT_INFO.phoneDisplay})`}
          className="w-12 h-12 rounded-xl bg-[#EAF2ED] text-[#0B3D2E] flex items-center justify-center shrink-0 transition-colors"
        >
          <Phone className="w-5 h-5" />
        </a>
        <a
          href={whatsappUrl}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`WhatsApp ${CONTACT_INFO.companyName}`}
          className="w-12 h-12 rounded-xl bg-[#DCFCE7] text-[#15803D] flex items-center justify-center shrink-0 transition-colors"
        >
          <MessageCircle className="w-5 h-5" />
        </a>
        <Button
          variant="accent"
          fullWidth
          aria-disabled={isOutOfStock}
          shakeKey={outOfStockShake}
          successState={addedSuccess}
          successLabel="Added to Cart"
          className={isOutOfStock ? 'opacity-60' : ''}
          onClick={handleAddClick}
        >
          <ShoppingCart className="w-4 h-4" />
          <span>{availability.ctaLabel}</span>
        </Button>
      </div>
    </div>
  );
};
