import { CheckSquare, MessageSquare, Paperclip } from 'lucide-react';
import { PRIORITY_META, type Task, type TeamMember } from '../types';
import { formatShortDate, getDeadlineState } from '../lib/dateUtils';
import { Avatar } from './Avatar';

interface TaskCardProps {
  task: Task;
  assignee?: TeamMember;
  onSelect: (taskId: string) => void;
  draggable?: boolean;
  onDragStart?: (e: React.DragEvent, taskId: string) => void;
  compact?: boolean;
}

export function TaskCard({
  task,
  assignee,
  onSelect,
  draggable = false,
  onDragStart,
  compact = false,
}: TaskCardProps) {
  const priority = PRIORITY_META[task.priority];
  const deadline = getDeadlineState(task.dueDate, task.status);
  const doneSubs = task.subtasks.filter((s) => s.completed).length;
  const totalSubs = task.subtasks.length;

  return (
    <div
      role="button"
      tabIndex={0}
      draggable={draggable}
      onDragStart={onDragStart ? (e) => onDragStart(e, task.id) : undefined}
      onClick={() => onSelect(task.id)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect(task.id);
        }
      }}
      className={`group rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-blue-400/70 dark:hover:border-blue-600/70 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 ${
        compact ? 'p-3' : 'p-3.5'
      }`}
    >
      {/* Top quiet unboxed metadata line */}
      <div className="flex items-center justify-between gap-2 text-xs mb-1.5">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
            {task.key}
          </span>
          <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
            ·
          </span>
          <span className={`font-medium shrink-0 ${priority.textClass}`}>
            {priority.label}
          </span>
        </div>
        {assignee && <Avatar member={assignee} size="xs" />}
      </div>

      {/* Task title */}
      <p className="text-[13.5px] font-medium leading-snug text-slate-900 dark:text-slate-100 group-hover:text-blue-700 dark:group-hover:text-blue-400 transition-colors line-clamp-2">
        {task.title}
      </p>

      {/* Tags as plain typographic metadata */}
      {!compact && task.tags.length > 0 && (
        <p className="mt-1.5 text-[11.5px] text-slate-500 dark:text-slate-400 truncate">
          {task.tags.slice(0, 3).join(' · ')}
        </p>
      )}

      {/* Subtask progress bar */}
      {totalSubs > 0 && (
        <div className="mt-2.5 h-1 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
          <div
            className="h-full bg-blue-600 dark:bg-blue-500 transition-all duration-200"
            style={{ width: `${Math.round((doneSubs / totalSubs) * 100)}%` }}
          />
        </div>
      )}

      {/* Footer row */}
      <div className="mt-2.5 flex items-center justify-between gap-2 text-[11.5px] tabular-nums">
        <span
          className={
            deadline === 'overdue'
              ? 'font-medium text-red-700 dark:text-red-400'
              : deadline === 'due_soon'
              ? 'font-medium text-amber-700 dark:text-amber-400'
              : 'text-slate-500 dark:text-slate-400'
          }
        >
          {deadline === 'overdue'
            ? `Overdue · ${formatShortDate(task.dueDate)}`
            : deadline === 'due_soon'
            ? `Due ${formatShortDate(task.dueDate)}`
            : formatShortDate(task.dueDate)}
        </span>

        <div className="flex items-center gap-2.5 text-slate-500 dark:text-slate-400 shrink-0">
          {totalSubs > 0 && (
            <span className="inline-flex items-center gap-1" title="Subtasks completed">
              <CheckSquare className="w-3.5 h-3.5" />
              {doneSubs}/{totalSubs}
            </span>
          )}
          {task.comments.length > 0 && (
            <span className="inline-flex items-center gap-1" title="Comments">
              <MessageSquare className="w-3.5 h-3.5" />
              {task.comments.length}
            </span>
          )}
          {task.attachments.length > 0 && (
            <span className="inline-flex items-center gap-1" title="Attachments">
              <Paperclip className="w-3.5 h-3.5" />
              {task.attachments.length}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
