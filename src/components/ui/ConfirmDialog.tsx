import React from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Button } from './Button';
import { modalBackdropVariants, modalPanelVariants } from '../../lib/motion';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: 'danger' | 'primary';
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  open,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  variant = 'danger',
  loading = false,
  onConfirm,
  onCancel,
}) => {
  const reduced = useReducedMotion();

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          variants={modalBackdropVariants}
          initial="hidden"
          animate="visible"
          exit="exit"
          onClick={() => {
            if (!loading) onCancel();
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-[2px] p-4 pb-safe"
        >
          <motion.div
            variants={
              reduced
                ? {
                    hidden: { opacity: 0 },
                    visible: { opacity: 1, transition: { duration: 0.16 } },
                    exit: { opacity: 0, transition: { duration: 0.12 } },
                  }
                : modalPanelVariants
            }
            initial="hidden"
            animate="visible"
            exit="exit"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[380px] max-h-[90dvh] overflow-y-auto bg-white rounded-[20px] p-4 sm:p-5 shadow-xl space-y-4 border border-[#EAF2ED]"
          >
            <div className="space-y-1.5">
              <h3 className="text-base font-bold text-[#12221B]">{title}</h3>
              <p className="text-xs sm:text-sm text-[#6B7C74] leading-relaxed">{description}</p>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <Button
                variant="outline"
                size="sm"
                fullWidth
                onClick={onCancel}
                disabled={loading}
              >
                {cancelLabel}
              </Button>
              <Button
                variant={variant === 'danger' ? 'danger' : 'primary'}
                size="sm"
                fullWidth
                loading={loading}
                onClick={onConfirm}
              >
                {confirmLabel}
              </Button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
