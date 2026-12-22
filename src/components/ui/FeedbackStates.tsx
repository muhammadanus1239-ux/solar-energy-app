import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { Button } from './Button';
import { FadeIn } from '../../lib/motion';

export const ProductCardSkeleton: React.FC = () => (
  <div className="bg-white rounded-[16px] border border-[#EAF2ED] overflow-hidden">
    <div className="aspect-[4/3] bg-[#EAF2ED] skeleton-shimmer" />
    <div className="p-3 space-y-2">
      <div className="h-2.5 w-14 bg-[#EAF2ED] rounded skeleton-shimmer" />
      <div className="h-3.5 w-full bg-[#EAF2ED] rounded skeleton-shimmer" />
      <div className="h-3.5 w-2/3 bg-[#EAF2ED] rounded skeleton-shimmer" />
      <div className="h-4 w-24 bg-[#EAF2ED] rounded mt-2 skeleton-shimmer" />
    </div>
  </div>
);

export const ListRowSkeleton: React.FC = () => (
  <div className="bg-white rounded-[16px] p-4 border border-[#EAF2ED] space-y-2.5">
    <div className="flex justify-between">
      <div className="h-4 w-28 bg-[#EAF2ED] rounded skeleton-shimmer" />
      <div className="h-5 w-20 bg-[#EAF2ED] rounded-full skeleton-shimmer" />
    </div>
    <div className="h-3 w-40 bg-[#EAF2ED] rounded skeleton-shimmer" />
    <div className="h-4 w-24 bg-[#EAF2ED] rounded skeleton-shimmer" />
  </div>
);

export const ProductDetailSkeleton: React.FC = () => (
  <div className="flex-1 bg-[#F4F8F5] p-4 md:p-0">
    <div className="lg:grid lg:grid-cols-12 lg:gap-8 items-start">
      <div className="lg:col-span-6 bg-white rounded-[20px] border border-[#EAF2ED] overflow-hidden">
        <div className="aspect-[4/3] bg-[#EAF2ED] skeleton-shimmer" />
      </div>
      <div className="lg:col-span-6 mt-4 lg:mt-0 space-y-4">
        <div className="bg-white rounded-[20px] p-5 border border-[#EAF2ED] space-y-3">
          <div className="h-4 w-28 bg-[#EAF2ED] rounded skeleton-shimmer" />
          <div className="h-6 w-3/4 bg-[#EAF2ED] rounded skeleton-shimmer" />
          <div className="h-7 w-40 bg-[#EAF2ED] rounded skeleton-shimmer" />
          <div className="h-4 w-full bg-[#EAF2ED] rounded skeleton-shimmer" />
          <div className="h-4 w-5/6 bg-[#EAF2ED] rounded skeleton-shimmer" />
          <div className="h-12 w-full bg-[#EAF2ED] rounded-xl mt-2 skeleton-shimmer" />
        </div>
      </div>
    </div>
  </div>
);

export const TableRowSkeleton: React.FC<{ rows?: number }> = ({ rows = 5 }) => (
  <div className="bg-white rounded-[16px] border border-[#EAF2ED] overflow-hidden divide-y divide-[#EAF2ED]">
    {Array.from({ length: rows }).map((_, i) => (
      <div key={i} className="p-4 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 flex-1">
          <div className="w-10 h-10 rounded-xl bg-[#EAF2ED] skeleton-shimmer shrink-0" />
          <div className="space-y-1.5 flex-1 max-w-xs">
            <div className="h-3.5 w-3/4 bg-[#EAF2ED] rounded skeleton-shimmer" />
            <div className="h-2.5 w-1/2 bg-[#EAF2ED] rounded skeleton-shimmer" />
          </div>
        </div>
        <div className="h-4 w-20 bg-[#EAF2ED] rounded skeleton-shimmer" />
        <div className="h-6 w-20 bg-[#EAF2ED] rounded-full skeleton-shimmer" />
      </div>
    ))}
  </div>
);

interface EmptyStateProps {
  icon: React.ReactNode;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon,
  title,
  description,
  actionLabel,
  onAction,
}) => (
  <FadeIn className="flex flex-col items-center justify-center text-center px-6 py-12 bg-white rounded-[16px] border border-[#EAF2ED]">
    <div className="w-14 h-14 rounded-2xl bg-[#EAF2ED] text-[#0B3D2E] flex items-center justify-center mb-3">
      {icon}
    </div>
    <h3 className="text-base font-semibold text-[#12221B]">{title}</h3>
    <p className="text-xs text-[#6B7C74] mt-1 max-w-[260px] leading-relaxed">
      {description}
    </p>
    {actionLabel && onAction && (
      <div className="mt-4">
        <Button size="sm" onClick={onAction}>
          {actionLabel}
        </Button>
      </div>
    )}
  </FadeIn>
);

interface ErrorRetryProps {
  message: string;
  onRetry?: () => void;
}

export const ErrorRetry: React.FC<ErrorRetryProps> = ({ message, onRetry }) => (
  <FadeIn className="flex flex-col items-center justify-center text-center px-6 py-10 bg-white rounded-[16px] border border-[#FECACA]">
    <div className="w-12 h-12 rounded-2xl bg-[#FEE2E2] text-[#DC2626] flex items-center justify-center mb-3">
      <AlertTriangle className="w-6 h-6" />
    </div>
    <p className="text-sm font-semibold text-[#12221B]">Something went wrong</p>
    <p className="text-xs text-[#6B7C74] mt-1 max-w-[260px]">{message}</p>
    {onRetry && (
      <div className="mt-4">
        <Button size="sm" variant="outline" onClick={onRetry}>
          <RefreshCw className="w-3.5 h-3.5" />
          Retry
        </Button>
      </div>
    )}
  </FadeIn>
);
