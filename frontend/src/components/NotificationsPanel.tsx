import { AlertTriangle, AtSign, CheckCheck, Clock, UserPlus, X } from 'lucide-react';
import type { NotificationItem, TeamMember } from '../types';
import { formatRelativeTime } from '../lib/dateUtils';

interface NotificationsPanelProps {
  open: boolean;
  onClose: () => void;
  notifications: NotificationItem[];
  currentUser: TeamMember;
  onMarkRead: (id: string) => Promise<void>;
  onMarkAllRead: () => Promise<void>;
  onOpenTask: (taskId: string) => void;
}

export function NotificationsPanel({
  open,
  onClose,
  notifications,
  currentUser,
  onMarkRead,
  onMarkAllRead,
  onOpenTask,
}: NotificationsPanelProps) {
  if (!open) return null;

  const visible = notifications.filter(
    (n) => n.recipientId === 'all' || n.recipientId === currentUser.id
  );
  const unreadCount = visible.filter((n) => !n.readBy.includes(currentUser.id)).length;

  const renderIcon = (type: NotificationItem['type']) => {
    switch (type) {
      case 'overdue':
        return <AlertTriangle className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />;
      case 'due_soon':
      case 'review':
        return <Clock className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />;
      case 'mention':
        return <AtSign className="w-4 h-4 text-blue-700 dark:text-blue-400 shrink-0 mt-0.5" />;
      default:
        return <UserPlus className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />;
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/30 backdrop-blur-[1px]">
      <div className="flex-1" onClick={onClose} aria-hidden="true" />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Alerts and notifications"
        className="w-full max-w-md bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 shadow-2xl h-full flex flex-col"
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Deadline alerts & inbox
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {unreadCount} unread for {currentUser.name}
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={onMarkAllRead}
                className="px-2.5 py-1.5 rounded-md text-xs font-medium text-blue-700 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/50 inline-flex items-center gap-1"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                Mark all read
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close alerts"
              className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
          {visible.length === 0 ? (
            <p className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
              You are completely caught up.
            </p>
          ) : (
            visible.map((n) => {
              const isRead = n.readBy.includes(currentUser.id);
              return (
                <button
                  key={n.id}
                  type="button"
                  onClick={async () => {
                    if (!isRead) await onMarkRead(n.id);
                    onOpenTask(n.taskId);
                    onClose();
                  }}
                  className={`w-full text-left px-5 py-3.5 flex items-start gap-3 transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/50 ${
                    isRead ? 'opacity-70' : 'bg-blue-50/35 dark:bg-blue-950/20'
                  }`}
                >
                  {renderIcon(n.type)}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-2 text-xs">
                      <span className="font-semibold text-slate-900 dark:text-slate-100">
                        {n.title}
                      </span>
                      <span className="text-slate-400 tabular-nums shrink-0">
                        {formatRelativeTime(n.createdAt)}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                      {n.message}
                    </p>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </aside>
    </div>
  );
}
