export const ASSETS = {
  heroSolarHome: '/src/assets/images/hero_solar_home_1795877544465.jpg',
  solarPanel: '/src/assets/images/product_solar_panel_1795877546335.jpg',
  hybridInverter: '/src/assets/images/product_hybrid_inverter_1795877547061.jpg',
  solarBattery: '/src/assets/images/product_solar_battery_1795877546753.jpg',
  solarKit: '/src/assets/images/product_solar_kit_1795877547976.jpg',
  solarAccessories: '/src/assets/images/product_solar_accessories_1795877548622.jpg',
} as const;

export type ProductImageSource =
  | string
  | {
      images?: unknown;
      image?: unknown;
      imageUrl?: unknown;
    }
  | null
  | undefined;

export function getThumbnailUrl(url: string | null | undefined, width = 400): string {
  const clean = typeof url === 'string' ? url.trim() : '';
  if (!clean) return ASSETS.solarPanel;

  // Apply Cloudinary thumbnail transformation safely when URL is an untransformed Cloudinary image URL
  if (
    clean.includes('res.cloudinary.com') &&
    clean.includes('/image/upload/') &&
    !clean.includes('w_')
  ) {
    const afterUpload = clean.split('/image/upload/')[1] || '';
    const firstSegment = afterUpload.split('/')[0] || '';
    const alreadyHasTransforms =
      firstSegment.includes(',') ||
      /^(q_|f_|c_|h_|dpr_|e_|ar_)/.test(firstSegment);
    if (!alreadyHasTransforms) {
      return clean.replace('/image/upload/', `/image/upload/w_${width},q_auto,f_auto/`);
    }
  }
  return clean;
}

export function getRawProductImageUrl(source: ProductImageSource): string {
  if (!source) return '';
  if (typeof source === 'string') return source.trim();

  if (Array.isArray(source.images)) {
    const firstValid = source.images.find(
      (entry): entry is string => typeof entry === 'string' && entry.trim().length > 0
    );
    if (firstValid) return firstValid.trim();
  }

  if (typeof source.image === 'string' && source.image.trim().length > 0) {
    return source.image.trim();
  }

  if (typeof source.imageUrl === 'string' && source.imageUrl.trim().length > 0) {
    return source.imageUrl.trim();
  }

  return '';
}

/**
 * Unified image resolver for Products, Cart rows, Checkout summary, Wishlist,
 * Orders, Order Detail, and Admin tables. Always returns a non-empty URL string
 * (either the transformed product image or the built-in solar placeholder).
 */
export function getProductImage(source: ProductImageSource, width = 400): string {
  const raw = getRawProductImageUrl(source);
  return getThumbnailUrl(raw, width);
}
