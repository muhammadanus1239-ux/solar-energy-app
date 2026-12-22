import React from 'react';
import { ArrowLeft, Bell, CheckCheck } from 'lucide-react';
import { AppNotification } from '../../types';
import {
  EmptyState,
  ErrorRetry,
  ListRowSkeleton,
} from '../../components/ui/FeedbackStates';
import { formatDateTime } from '../../lib/format';

interface NotificationsScreenProps {
  notifications: AppNotification[];
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  onBack: () => void;
  onMarkRead: (id: string) => void;
  onMarkAllRead: () => void;
  onOpenOrderById: (orderId: string) => void;
}

export const NotificationsScreen: React.FC<NotificationsScreenProps> = ({
  notifications,
  loading = false,
  error = null,
  onRetry,
  onBack,
  onMarkRead,
  onMarkAllRead,
  onOpenOrderById,
}) => {
  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <div className="flex-1 flex flex-col bg-[#F4F8F5]">
      <div className="bg-white border-b border-[#DCE7E0] md:border md:rounded-[16px] px-3 h-14 flex items-center justify-between shrink-0 sticky top-0 md:static z-20">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onBack}
            aria-label="Go back"
            className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-[#12221B] md:hover:bg-[#F4F8F5] cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <h1 className="font-display text-base md:text-lg font-bold text-[#12221B]">
            Notifications
          </h1>
        </div>

        {unreadCount > 0 && (
          <button
            type="button"
            onClick={onMarkAllRead}
            className="min-h-[44px] inline-flex items-center gap-1.5 text-xs font-semibold text-[#10B981] md:hover:underline px-3 cursor-pointer"
          >
            <CheckCheck className="w-4 h-4" />
            <span>Mark all read</span>
          </button>
        )}
      </div>

      <div className="p-4 md:px-0 md:py-5 max-w-3xl w-full mx-auto space-y-2.5">
        {loading ? (
          <>
            <ListRowSkeleton />
            <ListRowSkeleton />
          </>
        ) : error ? (
          <ErrorRetry message={error} onRetry={onRetry} />
        ) : notifications.length === 0 ? (
          <EmptyState
            icon={<Bell className="w-7 h-7" />}
            title="No notifications yet"
            description="You will receive real-time alerts here whenever your order status changes."
          />
        ) : (
          notifications.map((n) => (
            <button
              key={n.id}
              type="button"
              onClick={() => {
                if (!n.read) onMarkRead(n.id);
                if (n.orderId) onOpenOrderById(n.orderId);
              }}
              className={`w-full text-left rounded-[16px] p-4 border transition-colors cursor-pointer space-y-1.5 ${
                n.read
                  ? 'bg-white border-[#EAF2ED] md:hover:border-[#DCE7E0]'
                  : 'bg-[#EAF2ED] border-[#10B981]/40 md:hover:border-[#10B981]'
              }`}
            >
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="text-xs md:text-sm font-bold text-[#0B3D2E]">{n.title}</span>
                <span className="text-[11px] text-[#6B7C74] tabular-nums">
                  {formatDateTime(n.createdAt)}
                </span>
              </div>
              <p className="text-xs md:text-sm text-[#12221B] leading-relaxed">{n.body}</p>
            </button>
          ))
        )}
      </div>
    </div>
  );
};
