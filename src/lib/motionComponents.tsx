import React, { useEffect, useRef, useState } from 'react';
import {
  motion,
  useReducedMotion,
  type HTMLMotionProps,
  type Transition,
  type Variants,
} from 'motion/react';

export const DURATION = {
  tap: 0.14,
  fast: 0.2,
  normal: 0.26,
  slow: 0.32,
  successDraw: 0.45,
} as const;

export const EASE_OUT: [number, number, number, number] = [0.16, 1, 0.3, 1];

export const SOFT_SPRING: Transition = {
  type: 'spring',
  stiffness: 420,
  damping: 30,
  mass: 0.8,
};

export const TWEEN_FAST: Transition = {
  duration: DURATION.fast,
  ease: EASE_OUT,
};

export const TWEEN_NORMAL: Transition = {
  duration: DURATION.normal,
  ease: EASE_OUT,
};

export const fadeSlideUp: Variants = {
  hidden: { opacity: 0, y: 10 },
  visible: (index: number = 0) => ({
    opacity: 1,
    y: 0,
    transition: {
      duration: DURATION.normal,
      ease: EASE_OUT,
      delay: Math.min(index, 9) * 0.032,
    },
  }),
};

export const modalBackdropVariants: Variants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { duration: DURATION.fast, ease: 'easeOut' } },
  exit: { opacity: 0, transition: { duration: 0.16, ease: 'easeIn' } },
};

export const modalPanelVariants: Variants = {
  hidden: { opacity: 0, scale: 0.96, y: 6 },
  visible: {
    opacity: 1,
    scale: 1,
    y: 0,
    transition: { duration: DURATION.fast, ease: EASE_OUT },
  },
  exit: {
    opacity: 0,
    scale: 0.96,
    y: 4,
    transition: { duration: 0.15, ease: 'easeIn' },
  },
};

export const bottomSheetVariants: Variants = {
  hidden: { opacity: 0, y: '100%' },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: DURATION.normal, ease: EASE_OUT },
  },
  exit: {
    opacity: 0,
    y: '100%',
    transition: { duration: 0.2, ease: 'easeIn' },
  },
};

export const SHAKE_KEYFRAMES = [0, -6, 6, -4, 4, 0];

export function getDirectionSlideVariants(direction: 1 | -1 | 0): Variants {
  if (direction === 0) {
    return {
      initial: { opacity: 0, y: 6 },
      animate: { opacity: 1, y: 0, transition: { duration: DURATION.fast, ease: EASE_OUT } },
      exit: { opacity: 0, transition: { duration: 0.12 } },
    };
  }
  const offset = direction > 0 ? 18 : -18;
  return {
    initial: { opacity: 0, x: offset },
    animate: { opacity: 1, x: 0, transition: { duration: DURATION.normal, ease: EASE_OUT } },
    exit: { opacity: 0, x: -offset * 0.5, transition: { duration: 0.14, ease: 'easeIn' } },
  };
}

interface AnimatedButtonProps extends Omit<HTMLMotionProps<'button'>, 'children'> {
  children: React.ReactNode;
  shakeKey?: number;
}

export const AnimatedButton: React.FC<AnimatedButtonProps> = ({
  children,
  shakeKey = 0,
  disabled,
  className = '',
  type = 'button',
  ...props
}) => {
  const reduced = useReducedMotion();
  const [shaking, setShaking] = useState(false);

  useEffect(() => {
    if (shakeKey <= 0 || reduced) return;
    setShaking(true);
    const t = setTimeout(() => setShaking(false), 320);
    return () => clearTimeout(t);
  }, [shakeKey, reduced]);

  return (
    <motion.button
      type={type}
      disabled={disabled}
      whileTap={reduced || disabled ? undefined : { scale: 0.96 }}
      animate={shaking && !reduced ? { x: SHAKE_KEYFRAMES } : { x: 0 }}
      transition={
        shaking
          ? { duration: 0.28, ease: 'easeOut' }
          : { duration: DURATION.tap, ease: EASE_OUT }
      }
      className={className}
      {...props}
    >
      {children}
    </motion.button>
  );
};

interface FadeInProps {
  children: React.ReactNode;
  delay?: number;
  y?: number;
  className?: string;
}

export const FadeIn: React.FC<FadeInProps> = ({
  children,
  delay = 0,
  y = 8,
  className = '',
}) => {
  const reduced = useReducedMotion();
  return (
    <motion.div
      initial={reduced ? { opacity: 0 } : { opacity: 0, y }}
      animate={reduced ? { opacity: 1 } : { opacity: 1, y: 0 }}
      transition={{ duration: DURATION.normal, delay, ease: EASE_OUT }}
      className={className}
    >
      {children}
    </motion.div>
  );
};

interface StaggerListProps {
  children: React.ReactNode;
  className?: string;
  staggerDelay?: number;
}

export const StaggerList: React.FC<StaggerListProps> = ({
  children,
  className = '',
  staggerDelay = 0.035,
}) => {
  const reduced = useReducedMotion();
  return (
    <motion.div
      initial="hidden"
      animate="visible"
      variants={{
        hidden: {},
        visible: {
          transition: reduced
            ? { staggerChildren: 0 }
            : { staggerChildren: staggerDelay },
        },
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
};

interface StaggerItemProps {
  children: React.ReactNode;
  index?: number;
  className?: string;
}

export const StaggerItem: React.FC<StaggerItemProps> = ({
  children,
  index = 0,
  className = '',
}) => {
  const reduced = useReducedMotion();
  // Cap stagger to the first 10 items so large lists stay 60fps on low-end phones
  const cappedDelay = index < 10 ? index * 0.032 : 0;

  return (
    <motion.div
      initial={reduced ? { opacity: 0 } : { opacity: 0, y: 10 }}
      animate={reduced ? { opacity: 1 } : { opacity: 1, y: 0 }}
      transition={{
        duration: reduced ? 0.16 : DURATION.normal,
        delay: reduced ? 0 : cappedDelay,
        ease: EASE_OUT,
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
};

interface AnimatedNumberProps {
  value: number;
  format?: (val: number) => string;
  durationMs?: number;
  className?: string;
}

export const AnimatedNumber: React.FC<AnimatedNumberProps> = ({
  value,
  format = (n) => String(Math.round(n)),
  durationMs = 280,
  className = '',
}) => {
  const reduced = useReducedMotion();
  const [display, setDisplay] = useState(value);
  const currentRef = useRef(value);

  useEffect(() => {
    const startVal = currentRef.current;
    if (reduced || startVal === value) {
      currentRef.current = value;
      setDisplay(value);
      return;
    }

    let rafId = 0;
    const startTime = performance.now();

    const step = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / durationMs);
      // Cubic ease-out
      const eased = 1 - Math.pow(1 - t, 3);
      const next = startVal + (value - startVal) * eased;
      currentRef.current = next;
      setDisplay(next);
      if (t < 1) {
        rafId = requestAnimationFrame(step);
      } else {
        currentRef.current = value;
        setDisplay(value);
      }
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [value, durationMs, reduced]);

  return <span className={`tabular-nums ${className}`}>{format(display)}</span>;
};

interface FadeImageProps extends React.ImgHTMLAttributes<HTMLImageElement> {
  src: string;
}

export const FadeImage: React.FC<FadeImageProps> = ({
  src,
  className = '',
  onLoad,
  onError,
  ...props
}) => {
  const reduced = useReducedMotion();
  const imgRef = useRef<HTMLImageElement | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const img = imgRef.current;
    if (img && img.complete && img.naturalWidth > 0) {
      setLoaded(true);
    } else {
      setLoaded(false);
    }
  }, [src]);

  return (
    <img
      ref={imgRef}
      src={src}
      onLoad={(e) => {
        setLoaded(true);
        onLoad?.(e);
      }}
      onError={(e) => {
        setLoaded(true);
        onError?.(e);
      }}
      className={`${
        reduced ? '' : 'transition-opacity duration-250 ease-out'
      } ${loaded || reduced ? 'opacity-100' : 'opacity-0'} ${className}`}
      {...props}
    />
  );
};
