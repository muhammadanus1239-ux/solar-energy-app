import React, { useEffect, useRef, useState } from 'react';
import { Sun } from 'lucide-react';
import { useReducedMotion } from 'motion/react';
import { getProductImage, getThumbnailUrl, ProductImageSource } from '../../lib/assets';

interface ProductImageProps {
  source?: ProductImageSource;
  src?: string;
  alt: string;
  width?: number;
  fit?: 'cover' | 'contain';
  eager?: boolean;
  className?: string;
  imgClassName?: string;
  iconClassName?: string;
}

/**
 * Unified product thumbnail/photo with:
 * - single shared image resolution (getProductImage)
 * - shimmer skeleton while loading
 * - immediate visibility for cached images (no stuck opacity-0)
 * - neutral Sun icon fallback on load error
 */
export const ProductImage: React.FC<ProductImageProps> = ({
  source,
  src,
  alt,
  width = 400,
  fit = 'cover',
  eager = false,
  className = '',
  imgClassName = '',
  iconClassName = 'w-6 h-6',
}) => {
  const reduced = useReducedMotion();
  const resolvedSrc = src !== undefined ? getThumbnailUrl(src, width) : getProductImage(source, width);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [errored, setErrored] = useState(false);

  useEffect(() => {
    setErrored(false);
    const img = imgRef.current;
    if (img && img.complete) {
      if (img.naturalWidth > 0) {
        setLoaded(true);
      } else {
        setErrored(true);
      }
    } else {
      setLoaded(false);
    }
  }, [resolvedSrc]);

  const showPlaceholder = errored || !resolvedSrc;

  return (
    <div className={`relative overflow-hidden bg-[#F8FAF9] ${className}`}>
      {!showPlaceholder && !loaded && (
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[#EAF2ED] skeleton-shimmer"
        />
      )}

      {showPlaceholder ? (
        <div
          role="img"
          aria-label={alt || 'Solar product'}
          className="w-full h-full flex items-center justify-center bg-[#EAF2ED] text-[#0B3D2E]"
        >
          <Sun className={iconClassName} />
        </div>
      ) : (
        <img
          ref={imgRef}
          src={resolvedSrc}
          alt={alt}
          loading={eager ? 'eager' : 'lazy'}
          referrerPolicy="no-referrer"
          onLoad={() => setLoaded(true)}
          onError={() => {
            setErrored(true);
            setLoaded(true);
          }}
          className={`w-full h-full ${
            fit === 'contain' ? 'object-contain' : 'object-cover'
          } ${reduced ? '' : 'transition-opacity duration-200 ease-out'} ${
            loaded || reduced ? 'opacity-100' : 'opacity-0'
          } ${imgClassName}`}
        />
      )}
    </div>
  );
};
