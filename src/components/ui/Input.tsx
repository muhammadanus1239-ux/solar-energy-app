import React, { useEffect, useRef, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { SHAKE_KEYFRAMES } from '../../lib/motion';

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  leftIcon?: React.ReactNode;
  isPassword?: boolean;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ label, error, leftIcon, isPassword, className = '', type, ...props }, ref) => {
    const [showPassword, setShowPassword] = useState(false);
    const [shakeOnError, setShakeOnError] = useState(false);
    const prevErrorRef = useRef<string | undefined>(undefined);
    const reduced = useReducedMotion();

    const resolvedType = isPassword ? (showPassword ? 'text' : 'password') : type || 'text';

    useEffect(() => {
      if (error && error !== prevErrorRef.current && !reduced) {
        setShakeOnError(true);
        const t = setTimeout(() => setShakeOnError(false), 320);
        prevErrorRef.current = error;
        return () => clearTimeout(t);
      }
      prevErrorRef.current = error;
    }, [error, reduced]);

    return (
      <div className="w-full space-y-1.5">
        {label && (
          <label className="block text-xs font-medium text-[#12221B]">
            {label}
          </label>
        )}
        <motion.div
          animate={shakeOnError && !reduced ? { x: SHAKE_KEYFRAMES } : { x: 0 }}
          transition={{ duration: 0.28, ease: 'easeOut' }}
          className="relative flex items-center"
        >
          {leftIcon && (
            // [2] Darker icon color for WCAG AA contrast on white inputs
            <span className="absolute left-3.5 text-[#475E54] pointer-events-none flex items-center">
              {leftIcon}
            </span>
          )}
          <input
            ref={ref}
            type={resolvedType}
            // [2] Darker placeholder text for sunlight readability (WCAG AA)
            className={`w-full h-12 rounded-[12px] bg-white text-sm text-[#12221B] placeholder:text-[#4B5E55] border transition-colors duration-150 focus:outline-none ${
              leftIcon ? 'pl-10' : 'pl-3.5'
            } ${isPassword ? 'pr-12' : 'pr-3.5'} ${
              error
                ? 'border-[#DC2626] focus:border-[#DC2626] focus:ring-2 focus:ring-[#DC2626]/15'
                : 'border-[#DCE7E0] focus:border-[#10B981] focus:ring-2 focus:ring-[#10B981]/15'
            } ${className}`}
            {...props}
          />
          {isPassword && (
            // [6] Password eye icon toggles show/hide with 44px touch target
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              aria-pressed={showPassword}
              className="absolute right-1 w-11 h-11 flex items-center justify-center text-[#475E54] hover:text-[#12221B] rounded-lg cursor-pointer"
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          )}
        </motion.div>
        {error && (
          <p className="text-xs text-[#DC2626] font-medium" role="alert">
            {error}
          </p>
        )}
      </div>
    );
  }
);

Input.displayName = 'Input';
