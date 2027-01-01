import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { STATUS_META, type Task, type TeamMember } from '../types';
import { addDays, diffDays, formatShortDate, getTodayStr } from '../lib/dateUtils';
import { Avatar } from './Avatar';

interface GanttViewProps {
  tasks: Task[];
  users: TeamMember[];
  currentUser: TeamMember;
  onSelectTask: (taskId: string) => void;
  onShiftDueDate: (taskId: string, newStartDate: string, newDueDate: string) => Promise<void>;
}

export function GanttView({
  tasks,
  users,
  currentUser,
  onSelectTask,
  onShiftDueDate,
}: GanttViewProps) {
  const isManager = currentUser.role === 'manager';
  const userMap = useMemo(() => new Map(users.map((u) => [u.id, u])), [users]);
  const today = getTodayStr();
  const [windowStart, setWindowStart] = useState(() => addDays(today, -10));
  const [zoom, setZoom] = useState<'week' | 'month'>('month');
  const totalDays = zoom === 'week' ? 21 : 35;
  const colWidth = zoom === 'week' ? 48 : 34;

  const days = useMemo(() => {
    const arr: { dateStr: string; dayNum: number; weekday: string; isWeekend: boolean; isToday: boolean }[] = [];
    for (let i = 0; i < totalDays; i++) {
      const dateStr = addDays(windowStart, i);
      const [y, m, d] = dateStr.split('-').map(Number);
      const dt = new Date(y, m - 1, d, 12, 0, 0);
      const wd = dt.getDay();
      arr.push({
        dateStr,
        dayNum: d,
        weekday: dt.toLocaleDateString('en-US', { weekday: 'narrow' }),
        isWeekend: wd === 0 || wd === 6,
        isToday: dateStr === today,
      });
    }
    return arr;
  }, [windowStart, totalDays, today]);

  const sortedTasks = useMemo(
    () => [...tasks].sort((a, b) => a.startDate.localeCompare(b.startDate) || a.dueDate.localeCompare(b.dueDate)),
    [tasks]
  );

  const todayIndex = diffDays(windowStart, today);

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
        <div className="flex items-center gap-3">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Timeline schedule
          </h2>
          <span className="text-xs tabular-nums text-slate-500 dark:text-slate-400">
            {formatShortDate(windowStart)} – {formatShortDate(addDays(windowStart, totalDays - 1))}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => setZoom('week')}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${
                zoom === 'week'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              3 Weeks
            </button>
            <button
              type="button"
              onClick={() => setZoom('month')}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${
                zoom === 'month'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              5 Weeks
            </button>
          </div>

          <button
            type="button"
            onClick={() => setWindowStart(addDays(today, -10))}
            className="px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            Today
          </button>
          <button
            type="button"
            onClick={() => setWindowStart((d) => addDays(d, -7))}
            aria-label="Shift timeline earlier"
            className="p-1.5 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setWindowStart((d) => addDays(d, 7))}
            aria-label="Shift timeline later"
            className="p-1.5 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Scrollable timeline matrix */}
      <div className="overflow-x-auto">
        <div style={{ minWidth: `${300 + totalDays * colWidth}px` }}>
          {/* Header row */}
          <div className="flex border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50">
            <div className="sticky left-0 z-20 w-[300px] shrink-0 px-4 py-2.5 text-xs font-medium text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-950 border-r border-slate-200 dark:border-slate-800">
              Task & owner
            </div>
            <div className="flex">
              {days.map((d) => (
                <div
                  key={d.dateStr}
                  style={{ width: `${colWidth}px` }}
                  className={`shrink-0 text-center py-2 text-[11px] tabular-nums border-r border-slate-100 dark:border-slate-800/70 ${
                    d.isToday
                      ? 'bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-400 font-semibold'
                      : d.isWeekend
                      ? 'bg-slate-100/70 dark:bg-slate-900/80 text-slate-400'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  <div>{d.weekday}</div>
                  <div>{d.dayNum}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Task rows */}
          <div className="divide-y divide-slate-100 dark:divide-slate-800 relative">
            {sortedTasks.map((task) => {
              const assignee = userMap.get(task.assigneeId);
              const startOffset = diffDays(windowStart, task.startDate);
              const duration = Math.max(1, diffDays(task.startDate, task.dueDate) + 1);
              const barLeft = startOffset * colWidth;
              const barWidth = Math.max(colWidth * 0.9, duration * colWidth);
              const totalSubs = task.subtasks.length;
              const doneSubs = task.subtasks.filter((s) => s.completed).length;
              const progressPct =
                task.status === 'done'
                  ? 100
                  : totalSubs > 0
                  ? Math.round((doneSubs / totalSubs) * 100)
                  : task.status === 'in_progress'
                  ? 45
                  : task.status === 'in_review'
                  ? 85
                  : 0;
              const canShift = isManager || task.assigneeId === currentUser.id;
              const isOverdue = task.status !== 'done' && task.dueDate < today;
              const barColor = isOverdue ? '#DC2626' : STATUS_META[task.status].color;

              return (
                <div key={task.id} className="flex h-12 hover:bg-slate-50/60 dark:hover:bg-slate-800/30">
                  <div className="sticky left-0 z-10 w-[300px] shrink-0 px-4 flex items-center justify-between gap-2 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800">
                    <button
                      type="button"
                      onClick={() => onSelectTask(task.id)}
                      className="flex items-center gap-2.5 min-w-0 text-left group"
                    >
                      <Avatar member={assignee} size="xs" />
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-slate-900 dark:text-slate-100 truncate group-hover:text-blue-700 dark:group-hover:text-blue-400">
                          {task.title}
                        </p>
                        <p className="text-[11px] font-mono tabular-nums text-slate-400">
                          {task.key} · {formatShortDate(task.startDate)}–{formatShortDate(task.dueDate)}
                        </p>
                      </div>
                    </button>
                    {canShift && (
                      <div className="flex items-center gap-0.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => onShiftDueDate(task.id, addDays(task.startDate, -1), addDays(task.dueDate, -1))}
                          title="Shift 1 day earlier"
                          className="p-1 rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          <ChevronLeft className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onShiftDueDate(task.id, addDays(task.startDate, 1), addDays(task.dueDate, 1))}
                          title="Shift 1 day later"
                          className="p-1 rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="relative flex-1 overflow-hidden">
                    {/* Background day grid */}
                    <div className="flex h-full">
                      {days.map((d) => (
                        <div
                          key={d.dateStr}
                          style={{ width: `${colWidth}px` }}
                          className={`shrink-0 border-r border-slate-100 dark:border-slate-800/60 h-full ${
                            d.isWeekend ? 'bg-slate-50/70 dark:bg-slate-950/35' : ''
                          }`}
                        />
                      ))}
                    </div>

                    {/* Today vertical guide line */}
                    {todayIndex >= 0 && todayIndex < totalDays && (
                      <div
                        className="absolute top-0 bottom-0 w-px bg-blue-600/70 pointer-events-none"
                        style={{ left: `${todayIndex * colWidth + colWidth / 2}px` }}
                      />
                    )}

                    {/* Task span bar */}
                    <button
                      type="button"
                      onClick={() => onSelectTask(task.id)}
                      style={{
                        left: `${barLeft}px`,
                        width: `${barWidth}px`,
                        backgroundColor: `${barColor}22`,
                        borderColor: `${barColor}70`,
                      }}
                      className="absolute top-2.5 h-7 rounded-md border overflow-hidden text-left transition-transform hover:scale-[1.01] focus-visible:outline-2 focus-visible:outline-blue-600"
                      title={`${task.key}: ${task.title} (${formatShortDate(task.startDate)} to ${formatShortDate(task.dueDate)}, ${progressPct}%)`}
                    >
                      <div
                        className="absolute inset-y-0 left-0 opacity-30"
                        style={{ width: `${progressPct}%`, backgroundColor: barColor }}
                      />
                      <span
                        className="relative z-10 px-2 text-[11px] font-medium leading-7 block truncate"
                        style={{ color: barColor }}
                      >
                        {task.key} · {progressPct}%
                      </span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
