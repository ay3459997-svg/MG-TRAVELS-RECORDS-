import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  Check,
  Info,
  RotateCcw,
} from 'lucide-react';
import { AppDatabase, AppNotification, AppSection } from '../../types/models';
import { computeNotifications } from '../../utils/calculations';

interface NotificationsViewProps {
  db: AppDatabase;
  onNavigate: (section: AppSection, targetId?: string) => void;
  onDismiss: (id: string) => void;
  onRestoreAll: () => void;
}

export const NotificationsView: React.FC<NotificationsViewProps> = ({
  db,
  onNavigate,
  onDismiss,
  onRestoreAll,
}) => {
  const [catFilter, setCatFilter] = useState<'All' | AppNotification['category']>('All');
  const notifications = useMemo(() => computeNotifications(db), [db]);

  const filtered = useMemo(() => {
    if (catFilter === 'All') return notifications;
    return notifications.filter((n) => n.category === catFilter);
  }, [notifications, catFilter]);

  const categories: Array<'All' | AppNotification['category']> = [
    'All',
    'Upcoming Booking',
    'Pending Payment',
    'Driver Assignment',
    'Vehicle Expiry',
    'Insurance Renewal',
    'Maintenance',
    'Backup Status',
  ];

  return (
    <div className="space-y-5">
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCatFilter(cat)}
              className={`min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap ${
                catFilter === cat
                  ? 'bg-blue-600 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {db.dismissedNotificationIds.length > 0 ? (
          <button
            type="button"
            onClick={onRestoreAll}
            className="min-h-[36px] px-3 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Restore Dismissed ({db.dismissedNotificationIds.length})</span>
          </button>
        ) : null}
      </div>

      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden divide-y divide-slate-100 dark:divide-slate-800">
        {filtered.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <Bell className="w-8 h-8 text-slate-300 mx-auto" />
            <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
              No active notifications in this category.
            </p>
          </div>
        ) : (
          filtered.map((n) => (
            <div
              key={n.id}
              className="p-4 flex flex-wrap items-center justify-between gap-4 hover:bg-slate-50 dark:hover:bg-slate-800/40"
            >
              <div className="flex items-start gap-3 min-w-0 flex-1">
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                    n.severity === 'urgent'
                      ? 'bg-red-50 text-red-600 dark:bg-red-950/50 dark:text-red-400'
                      : n.severity === 'warning'
                        ? 'bg-amber-50 text-amber-600 dark:bg-amber-950/50 dark:text-amber-400'
                        : 'bg-blue-50 text-blue-600 dark:bg-blue-950/50 dark:text-blue-400'
                  }`}
                >
                  {n.severity === 'info' ? (
                    <Info className="w-4 h-4" />
                  ) : (
                    <AlertTriangle className="w-4 h-4" />
                  )}
                </div>
                <div className="min-w-0">
                  <div className="text-xs text-slate-400">
                    {n.category} · {n.dateLabel}
                  </div>
                  <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {n.title}
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {n.description}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => onNavigate(n.targetSection, n.targetId)}
                  className="min-h-[36px] px-3 rounded-xl bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-400 text-xs font-semibold inline-flex items-center gap-1"
                >
                  <span>Open</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onDismiss(n.id)}
                  title="Mark as read"
                  className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-xl text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-slate-800"
                >
                  <Check className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
