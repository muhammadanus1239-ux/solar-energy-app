import React, { useEffect, useState } from 'react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { DURATION, EASE_OUT } from '../../lib/motion';

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  text: string;
}

interface ToastBannerProps {
  toast: ToastMessage | null;
  onDismiss: () => void;
}

export const ToastBanner: React.FC<ToastBannerProps> = ({ toast, onDismiss }) => {
  const reduced = useReducedMotion();
  const [isDesktop, setIsDesktop] = useState(
    typeof window !== 'undefined' ? window.innerWidth >= 768 : false
  );

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(min-width: 768px)');
    setIsDesktop(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setIsDesktop(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(onDismiss, 3200);
    return () => clearTimeout(t);
  }, [toast, onDismiss]);

  const styles = {
    success: 'bg-[#0B3D2E] text-white border-[#10B981]/30',
    error: 'bg-[#DC2626] text-white border-white/20',
    info: 'bg-[#12221B] text-white border-white/10',
  };

  const icons = {
    success: <CheckCircle2 className="w-4 h-4 text-[#FFC93C] shrink-0" />,
    error: <AlertCircle className="w-4 h-4 text-white shrink-0" />,
    info: <Info className="w-4 h-4 text-[#FFC93C] shrink-0" />,
  };

  const slideOffset = reduced ? 0 : isDesktop ? -20 : 20;

  return (
    <div className="fixed bottom-20 md:bottom-auto md:top-20 inset-x-0 z-[60] flex justify-center px-3 pb-safe md:pb-0 pointer-events-none">
      <AnimatePresence mode="wait">
        {toast && (
          <motion.div
            key={toast.id}
            role="status"
            initial={{ opacity: 0, y: slideOffset, scale: reduced ? 1 : 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: slideOffset * 0.7 }}
            transition={{ duration: DURATION.fast, ease: EASE_OUT }}
            className={`pointer-events-auto w-full max-w-[420px] flex items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-xl border shadow-lg text-xs font-medium ${styles[toast.type]}`}
          >
            <div className="flex items-center gap-2 min-w-0">
              {icons[toast.type]}
              <span className="line-clamp-2">{toast.text}</span>
            </div>
            <button
              type="button"
              onClick={onDismiss}
              aria-label="Close notification"
              className="min-w-[44px] min-h-[44px] md:min-w-[36px] md:min-h-[36px] flex items-center justify-center rounded-md md:hover:bg-white/10 cursor-pointer shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
