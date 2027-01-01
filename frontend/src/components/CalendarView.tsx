import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { PRIORITY_META, type Task, type TeamMember } from '../types';
import { getTodayStr } from '../lib/dateUtils';
import { Avatar } from './Avatar';

interface CalendarViewProps {
  tasks: Task[];
  users: TeamMember[];
  onSelectTask: (taskId: string) => void;
  onCreateOnDate: (dueDate: string) => void;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function CalendarView({ tasks, users, onSelectTask, onCreateOnDate }: CalendarViewProps) {
  const userMap = useMemo(() => new Map(users.map((u) => [u.id, u])), [users]);
  const todayStr = getTodayStr();
  const [cursor, setCursor] = useState(() => {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  });

  const cells = useMemo(() => {
    const first = new Date(cursor.year, cursor.month, 1);
    const startWeekday = first.getDay();
    const daysInMonth = new Date(cursor.year, cursor.month + 1, 0).getDate();
    const prevMonthDays = new Date(cursor.year, cursor.month, 0).getDate();

    const list: { dateStr: string; day: number; inMonth: boolean }[] = [];
    for (let i = startWeekday - 1; i >= 0; i--) {
      const d = new Date(cursor.year, cursor.month - 1, prevMonthDays - i);
      list.push({
        dateStr: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`,
        day: prevMonthDays - i,
        inMonth: false,
      });
    }
    for (let day = 1; day <= daysInMonth; day++) {
      list.push({
        dateStr: `${cursor.year}-${String(cursor.month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
        day,
        inMonth: true,
      });
    }
    while (list.length % 7 !== 0) {
      const nextDay = list.length - startWeekday - daysInMonth + 1;
      const d = new Date(cursor.year, cursor.month + 1, nextDay);
      list.push({
        dateStr: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`,
        day: d.getDate(),
        inMonth: false,
      });
    }
    return list;
  }, [cursor]);

  const tasksByDue = useMemo(() => {
    const map = new Map<string, Task[]>();
    for (const task of tasks) {
      const arr = map.get(task.dueDate) || [];
      arr.push(task);
      map.set(task.dueDate, arr);
    }
    return map;
  }, [tasks]);

  const monthLabel = new Date(cursor.year, cursor.month, 1).toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });

  const shiftMonth = (delta: number) => {
    setCursor((prev) => {
      const d = new Date(prev.year, prev.month + delta, 1);
      return { year: d.getFullYear(), month: d.getMonth() };
    });
  };

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
      <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
        <div className="flex items-center gap-3">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">{monthLabel}</h2>
          <button
            type="button"
            onClick={() => {
              const now = new Date();
              setCursor({ year: now.getFullYear(), month: now.getMonth() });
            }}
            className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            Today
          </button>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => shiftMonth(-1)}
            aria-label="Previous month"
            className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => shiftMonth(1)}
            aria-label="Next month"
            className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-7 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50">
        {WEEKDAYS.map((day) => (
          <div key={day} className="px-3 py-2 text-xs font-medium text-slate-500 dark:text-slate-400">
            {day}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-7 divide-x divide-y divide-slate-200/80 dark:divide-slate-800">
        {cells.map((cell) => {
          const dayTasks = tasksByDue.get(cell.dateStr) || [];
          const isToday = cell.dateStr === todayStr;

          return (
            <div
              key={cell.dateStr}
              className={`min-h-[126px] p-2 group transition-colors ${
                cell.inMonth
                  ? 'bg-white dark:bg-slate-900'
                  : 'bg-slate-50/60 dark:bg-slate-950/40'
              }`}
            >
              <div className="flex items-center justify-between mb-1.5">
                <span
                  className={`text-xs tabular-nums font-medium inline-flex items-center justify-center ${
                    isToday
                      ? 'w-6 h-6 rounded-full bg-blue-700 text-white'
                      : cell.inMonth
                      ? 'text-slate-700 dark:text-slate-300'
                      : 'text-slate-400 dark:text-slate-600'
                  }`}
                >
                  {cell.day}
                </span>
                <button
                  type="button"
                  onClick={() => onCreateOnDate(cell.dateStr)}
                  aria-label={`Add task due ${cell.dateStr}`}
                  className="opacity-0 group-hover:opacity-100 focus:opacity-100 p-1 rounded text-slate-400 hover:text-blue-700 hover:bg-blue-50 dark:hover:bg-blue-950/40 transition-opacity"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="space-y-1">
                {dayTasks.map((task) => {
                  const assignee = userMap.get(task.assigneeId);
                  const isDone = task.status === 'done';
                  const isOverdue = !isDone && task.dueDate < todayStr;
                  return (
                    <button
                      key={task.id}
                      type="button"
                      onClick={() => onSelectTask(task.id)}
                      className={`w-full text-left rounded-md px-2 py-1 text-[11.5px] leading-tight border transition-colors flex items-center gap-1.5 ${
                        isDone
                          ? 'border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/70 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-300 line-through opacity-80'
                          : isOverdue
                          ? 'border-red-200 dark:border-red-900/60 bg-red-50/80 dark:bg-red-950/35 text-red-800 dark:text-red-300'
                          : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-800 dark:text-slate-200 hover:border-blue-400'
                      }`}
                    >
                      <span
                        className="w-1.5 h-1.5 rounded-full shrink-0"
                        style={{ backgroundColor: PRIORITY_META[task.priority].color }}
                        aria-hidden="true"
                      />
                      <span className="truncate flex-1">{task.title}</span>
                      {assignee && <Avatar member={assignee} size="xs" className="w-4 h-4 text-[8px]" />}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
