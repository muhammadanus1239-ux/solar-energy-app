import React from 'react';
import { Sun } from 'lucide-react';

interface BrandLogoProps {
  variant?: 'light' | 'dark';
  size?: 'sm' | 'md' | 'lg';
}

export const BrandLogo: React.FC<BrandLogoProps> = ({
  variant = 'dark',
  size = 'md',
}) => {
  const iconSizes = {
    sm: 'w-7 h-7',
    md: 'w-9 h-9',
    lg: 'w-14 h-14',
  };
  const titleSizes = {
    sm: 'text-sm',
    md: 'text-base',
    lg: 'text-xl',
  };

  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <div
        className={`${iconSizes[size]} rounded-xl bg-gradient-to-br from-[#FFC93C] to-[#F59E0B] flex items-center justify-center shadow-xs shrink-0`}
      >
        <Sun
          className={`${
            size === 'lg' ? 'w-8 h-8' : size === 'md' ? 'w-5 h-5' : 'w-4 h-4'
          } text-[#0B3D2E] stroke-[2.25]`}
        />
      </div>
      <div className="leading-tight">
        <div
          className={`font-display font-bold tracking-tight ${titleSizes[size]} ${
            variant === 'light' ? 'text-white' : 'text-[#0B3D2E]'
          }`}
        >
          Askari
        </div>
        <div
          className={`text-[11px] font-semibold -mt-0.5 ${
            variant === 'light' ? 'text-[#FFC93C]' : 'text-[#10B981]'
          }`}
        >
          Solar Energy
        </div>
      </div>
    </div>
  );
};
