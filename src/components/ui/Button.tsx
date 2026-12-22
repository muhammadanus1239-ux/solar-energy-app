import React from 'react';
import { Check, Loader2 } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { AnimatedButton, DURATION, EASE_OUT } from '../../lib/motion';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'accent' | 'outline' | 'ghost' | 'danger';
  size?: 'md' | 'sm';
  loading?: boolean;
  fullWidth?: boolean;
  shakeKey?: number;
  successState?: boolean;
  successLabel?: string;
}

export const Button: React.FC<ButtonProps> = ({
  children,
  variant = 'primary',
  size = 'md',
  loading = false,
  fullWidth = false,
  shakeKey = 0,
  successState = false,
  successLabel,
  disabled,
  className = '',
  type = 'button',
  ...props
}) => {
  const reduced = useReducedMotion();

  const heightClass =
    size === 'md'
      ? 'min-h-[44px] h-12 px-5 text-sm'
      : 'min-h-[44px] md:min-h-[38px] md:h-10 px-4 text-xs';
  const widthClass = fullWidth ? 'w-full' : '';

  const variants: Record<NonNullable<ButtonProps['variant']>, string> = {
    primary: 'bg-[#10B981] text-white md:hover:bg-[#0EA472] shadow-sm',
    accent: 'bg-[#FFC93C] text-[#0B3D2E] md:hover:bg-[#F5BE2E] font-semibold shadow-sm',
    outline: 'bg-white text-[#0B3D2E] border border-[#DCE7E0] md:hover:bg-[#F4F8F5]',
    ghost: 'bg-transparent text-[#0B3D2E] md:hover:bg-[#EAF2ED]',
    danger: 'bg-[#DC2626] text-white md:hover:bg-[#B91C1C]',
  };

  const activeVariantClass = successState
    ? 'bg-[#10B981] text-white border-[#10B981] shadow-sm'
    : variants[variant];

  const {
    onDrag: _d,
    onDragStart: _ds,
    onDragEnd: _de,
    onAnimationStart: _as,
    ...safeButtonProps
  } = props;

  return (
    <AnimatedButton
      type={type}
      disabled={disabled || loading}
      shakeKey={shakeKey}
      className={`inline-flex items-center justify-center gap-2 rounded-[12px] font-medium whitespace-nowrap transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#10B981] focus-visible:ring-offset-1 disabled:opacity-50 disabled:pointer-events-none cursor-pointer ${heightClass} ${widthClass} ${activeVariantClass} ${className}`}
      {...safeButtonProps}
    >
      <AnimatePresence mode="wait" initial={false}>
        {successState ? (
          <motion.span
            key="success"
            initial={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.85 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: DURATION.tap, ease: EASE_OUT }}
            className="inline-flex items-center gap-1.5"
          >
            <Check className="w-4 h-4 stroke-[2.6]" />
            <span>{successLabel || 'Added'}</span>
          </motion.span>
        ) : (
          <motion.span
            key="default"
            initial={reduced ? { opacity: 0 } : { opacity: 0.7 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.12 }}
            className="inline-flex items-center justify-center gap-2"
          >
            {loading && <Loader2 className="w-4 h-4 animate-spin shrink-0" />}
            {children}
          </motion.span>
        )}
      </AnimatePresence>
    </AnimatedButton>
  );
};
