import React from 'react';
import { ArrowLeft } from 'lucide-react';

interface AdminHeaderProps {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  rightSlot?: React.ReactNode;
}

export const AdminHeader: React.FC<AdminHeaderProps> = ({
  title,
  subtitle,
  onBack,
  rightSlot,
}) => {
  return (
    <div className="bg-[#0B3D2E] text-white px-4 py-3 pt-safe md:pt-3.5 md:py-3.5 md:bg-white md:text-[#12221B] md:rounded-[16px] md:border md:border-[#EAF2ED] md:mb-4 flex items-center justify-between gap-2 shrink-0">
      <div className="flex items-center gap-2.5 min-w-0">
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            aria-label="Go back"
            className="min-w-[44px] min-h-[44px] md:min-w-[38px] md:min-h-[38px] rounded-xl bg-white/10 md:bg-[#F4F8F5] md:hover:bg-[#EAF2ED] flex items-center justify-center shrink-0 cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5 md:w-4.5 md:h-4.5" />
          </button>
        )}
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h1 className="font-display text-base md:text-lg font-bold truncate">{title}</h1>
            <span className="md:hidden px-1.5 py-0.5 rounded bg-[#FFC93C] text-[#0B3D2E] text-[9px] font-extrabold tracking-wider shrink-0">
              ADMIN
            </span>
          </div>
          {subtitle && (
            <p className="text-[11px] md:text-xs text-white/75 md:text-[#6B7C74] truncate">
              {subtitle}
            </p>
          )}
        </div>
      </div>

      {rightSlot && <div className="shrink-0">{rightSlot}</div>}
    </div>
  );
};
