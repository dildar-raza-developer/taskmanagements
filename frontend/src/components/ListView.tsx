import { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, CheckSquare, MessageSquare, Paperclip, Trash2 } from 'lucide-react';
import {
  ALL_PRIORITIES,
  ALL_STATUSES,
  PRIORITY_META,
  STATUS_META,
  type Task,
  type TaskPriority,
  type TaskStatus,
  type TeamMember,
} from '../types';
import { formatShortDate, getDeadlineState } from '../lib/dateUtils';
import { Avatar } from './Avatar';

interface ListViewProps {
  tasks: Task[];
  users: TeamMember[];
  currentUser: TeamMember;
  onSelectTask: (taskId: string) => void;
  onQuickUpdate: (taskId: string, patch: { status?: TaskStatus; priority?: TaskPriority; assigneeId?: string }) => Promise<void>;
  onBulkUpdate: (payload: { taskIds: string[]; status?: TaskStatus; priority?: TaskPriority; assigneeId?: string }) => Promise<void>;
  onDeleteTask: (taskId: string) => Promise<void>;
  onResetFilters: () => void;
  onOpenNewTask: () => void;
}

type SortKey = 'key' | 'title' | 'status' | 'priority' | 'dueDate' | 'assignee';

export function ListView({
  tasks,
  users,
  currentUser,
  onSelectTask,
  onQuickUpdate,
  onBulkUpdate,
  onDeleteTask,
  onResetFilters,
  onOpenNewTask,
}: ListViewProps) {
  const isManager = currentUser.role === 'manager';
  const userMap = useMemo(() => new Map(users.map((u) => [u.id, u])), [users]);
  const [sortKey, setSortKey] = useState<SortKey>('dueDate');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const sortedTasks = useMemo(() => {
    const copy = [...tasks];
    copy.sort((a, b) => {
      let cmp = 0;
      switch (sortKey) {
        case 'key':
          cmp = a.key.localeCompare(b.key);
          break;
        case 'title':
          cmp = a.title.localeCompare(b.title);
          break;
        case 'status':
          cmp = ALL_STATUSES.indexOf(a.status) - ALL_STATUSES.indexOf(b.status);
          break;
        case 'priority':
          cmp = PRIORITY_META[b.priority].rank - PRIORITY_META[a.priority].rank;
          break;
        case 'dueDate':
          cmp = a.dueDate.localeCompare(b.dueDate);
          break;
        case 'assignee': {
          const na = userMap.get(a.assigneeId)?.name || '';
          const nb = userMap.get(b.assigneeId)?.name || '';
          cmp = na.localeCompare(nb);
          break;
        }
      }
      return sortDir === 'asc' ? cmp : -cmp;
    });
    return copy;
  }, [tasks, sortKey, sortDir, userMap]);

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir('asc');
    }
  };

  const toggleSelectAll = () => {
    if (selectedIds.length === sortedTasks.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(sortedTasks.map((t) => t.id));
    }
  };

  const toggleOne = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const SortIndicator = ({ column }: { column: SortKey }) => {
    if (sortKey !== column) return null;
    return sortDir === 'asc' ? <ArrowUp className="w-3 h-3 inline ml-1" /> : <ArrowDown className="w-3 h-3 inline ml-1" />;
  };

  if (tasks.length === 0) {
    return (
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-12 text-center">
        <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">No tasks match your filters</h3>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Clear active filters or create a new task to get started.
        </p>
        <div className="mt-4 flex items-center justify-center gap-2.5">
          <button
            type="button"
            onClick={onResetFilters}
            className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            Reset filters
          </button>
          <button
            type="button"
            onClick={onOpenNewTask}
            className="px-4 py-2 rounded-lg bg-blue-700 text-white text-sm font-medium hover:bg-blue-800"
          >
            New task
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {/* Manager bulk actions bar */}
      {isManager && selectedIds.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 rounded-lg border border-blue-200 dark:border-blue-900 bg-blue-50 dark:bg-blue-950/40 text-xs">
          <span className="font-medium text-blue-900 dark:text-blue-200 tabular-nums">
            {selectedIds.length} task{selectedIds.length === 1 ? '' : 's'} selected
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Bulk set status"
              defaultValue=""
              onChange={async (e) => {
                const status = e.target.value as TaskStatus;
                if (!status) return;
                await onBulkUpdate({ taskIds: selectedIds, status });
                setSelectedIds([]);
                e.target.value = '';
              }}
              className="rounded-md border border-blue-200 dark:border-blue-800 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-slate-700 dark:text-slate-200"
            >
              <option value="">Set status...</option>
              {ALL_STATUSES.map((s) => (
                <option key={s} value={s}>{STATUS_META[s].label}</option>
              ))}
            </select>
            <select
              aria-label="Bulk set priority"
              defaultValue=""
              onChange={async (e) => {
                const priority = e.target.value as TaskPriority;
                if (!priority) return;
                await onBulkUpdate({ taskIds: selectedIds, priority });
                setSelectedIds([]);
                e.target.value = '';
              }}
              className="rounded-md border border-blue-200 dark:border-blue-800 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-slate-700 dark:text-slate-200"
            >
              <option value="">Set priority...</option>
              {ALL_PRIORITIES.map((p) => (
                <option key={p} value={p}>{PRIORITY_META[p].label}</option>
              ))}
            </select>
            <select
              aria-label="Bulk assign"
              defaultValue=""
              onChange={async (e) => {
                const assigneeId = e.target.value;
                if (!assigneeId) return;
                await onBulkUpdate({ taskIds: selectedIds, assigneeId });
                setSelectedIds([]);
                e.target.value = '';
              }}
              className="rounded-md border border-blue-200 dark:border-blue-800 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-slate-700 dark:text-slate-200"
            >
              <option value="">Assign to...</option>
              {users.map((u) => (
                <option key={u.id} value={u.id}>{u.name}</option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => setSelectedIds([])}
              className="px-2.5 py-1.5 text-blue-800 dark:text-blue-200 hover:underline"
            >
              Clear
            </button>
          </div>
        </div>
      )}

      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
        <table className="w-full text-left border-collapse min-w-[900px]">
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 text-xs font-medium text-slate-500 dark:text-slate-400">
              {isManager && (
                <th className="w-10 px-4 py-3">
                  <input
                    type="checkbox"
                    aria-label="Select all tasks"
                    checked={selectedIds.length === sortedTasks.length && sortedTasks.length > 0}
                    onChange={toggleSelectAll}
                    className="rounded accent-blue-700"
                  />
                </th>
              )}
              <th className="px-4 py-3 cursor-pointer whitespace-nowrap" onClick={() => toggleSort('key')}>
                ID <SortIndicator column="key" />
              </th>
              <th className="px-4 py-3 cursor-pointer" onClick={() => toggleSort('title')}>
                Task <SortIndicator column="title" />
              </th>
              <th className="px-4 py-3 cursor-pointer whitespace-nowrap" onClick={() => toggleSort('status')}>
                Status <SortIndicator column="status" />
              </th>
              <th className="px-4 py-3 cursor-pointer whitespace-nowrap" onClick={() => toggleSort('priority')}>
                Priority <SortIndicator column="priority" />
              </th>
              <th className="px-4 py-3 cursor-pointer whitespace-nowrap" onClick={() => toggleSort('assignee')}>
                Assignee <SortIndicator column="assignee" />
              </th>
              <th className="px-4 py-3 whitespace-nowrap">Subtasks</th>
              <th className="px-4 py-3 cursor-pointer whitespace-nowrap" onClick={() => toggleSort('dueDate')}>
                Due <SortIndicator column="dueDate" />
              </th>
              <th className="px-4 py-3 text-right whitespace-nowrap">Activity</th>
              {isManager && <th className="w-12 px-4 py-3" />}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
            {sortedTasks.map((task) => {
              const assignee = userMap.get(task.assigneeId);
              const deadline = getDeadlineState(task.dueDate, task.status);
              const doneSubs = task.subtasks.filter((s) => s.completed).length;
              const canEdit = isManager || task.assigneeId === currentUser.id || task.reporterId === currentUser.id;
              const statusOptions = isManager ? ALL_STATUSES : ALL_STATUSES.filter((s) => s !== 'done' || task.status === 'done');

              return (
                <tr
                  key={task.id}
                  className="hover:bg-slate-50/70 dark:hover:bg-slate-800/35 transition-colors"
                >
                  {isManager && (
                    <td className="px-4 py-2.5">
                      <input
                        type="checkbox"
                        aria-label={`Select ${task.key}`}
                        checked={selectedIds.includes(task.id)}
                        onChange={() => toggleOne(task.id)}
                        className="rounded accent-blue-700"
                      />
                    </td>
                  )}
                  <td className="px-4 py-2.5 font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap">
                    {task.key}
                  </td>
                  <td className="px-4 py-2.5 max-w-[340px]">
                    <button
                      type="button"
                      onClick={() => onSelectTask(task.id)}
                      className="text-left block w-full group"
                    >
                      <span className="font-medium text-slate-900 dark:text-slate-100 group-hover:text-blue-700 dark:group-hover:text-blue-400 truncate block">
                        {task.title}
                      </span>
                      <span className="text-[11.5px] text-slate-500 dark:text-slate-400 truncate block">
                        {task.tags.join(' · ')}
                      </span>
                    </button>
                  </td>
                  <td className="px-4 py-2.5 whitespace-nowrap">
                    <select
                      value={task.status}
                      disabled={!canEdit}
                      aria-label={`Status for ${task.key}`}
                      onChange={(e) => onQuickUpdate(task.id, { status: e.target.value as TaskStatus })}
                      className={`text-xs font-medium bg-transparent border border-transparent hover:border-slate-200 dark:hover:border-slate-700 rounded-md px-1.5 py-1 focus:border-blue-600 disabled:opacity-70 ${STATUS_META[task.status].textClass}`}
                    >
                      {statusOptions.map((s) => (
                        <option key={s} value={s} className="text-slate-900 bg-white">
                          {STATUS_META[s].label}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="px-4 py-2.5 whitespace-nowrap">
                    <select
                      value={task.priority}
                      disabled={!canEdit}
                      aria-label={`Priority for ${task.key}`}
                      onChange={(e) => onQuickUpdate(task.id, { priority: e.target.value as TaskPriority })}
                      className={`text-xs font-medium bg-transparent border border-transparent hover:border-slate-200 dark:hover:border-slate-700 rounded-md px-1.5 py-1 focus:border-blue-600 disabled:opacity-70 ${PRIORITY_META[task.priority].textClass}`}
                    >
                      {ALL_PRIORITIES.map((p) => (
                        <option key={p} value={p} className="text-slate-900 bg-white">
                          {PRIORITY_META[p].label}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="px-4 py-2.5 whitespace-nowrap">
                    <div className="flex items-center gap-2">
                      <Avatar member={assignee} size="xs" />
                      {isManager ? (
                        <select
                          value={task.assigneeId}
                          aria-label={`Assignee for ${task.key}`}
                          onChange={(e) => onQuickUpdate(task.id, { assigneeId: e.target.value })}
                          className="text-xs text-slate-700 dark:text-slate-200 bg-transparent border border-transparent hover:border-slate-200 dark:hover:border-slate-700 rounded-md px-1 py-1 focus:border-blue-600"
                        >
                          {users.map((u) => (
                            <option key={u.id} value={u.id} className="text-slate-900 bg-white">
                              {u.name}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <span className="text-xs text-slate-700 dark:text-slate-300">
                          {assignee?.name || 'Unassigned'}
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-2.5 whitespace-nowrap">
                    <div className="flex items-center gap-2 text-xs tabular-nums text-slate-500 dark:text-slate-400">
                      <CheckSquare className="w-3.5 h-3.5" />
                      <span>
                        {doneSubs}/{task.subtasks.length}
                      </span>
                    </div>
                  </td>
                  <td className="px-4 py-2.5 whitespace-nowrap text-xs tabular-nums">
                    <span
                      className={
                        deadline === 'overdue'
                          ? 'text-red-700 dark:text-red-400 font-medium'
                          : deadline === 'due_soon'
                          ? 'text-amber-700 dark:text-amber-400 font-medium'
                          : 'text-slate-600 dark:text-slate-400'
                      }
                    >
                      {formatShortDate(task.dueDate)}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 whitespace-nowrap text-right text-xs tabular-nums text-slate-500 dark:text-slate-400">
                    <div className="inline-flex items-center gap-2.5">
                      <span className="inline-flex items-center gap-1">
                        <MessageSquare className="w-3.5 h-3.5" />
                        {task.comments.length}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Paperclip className="w-3.5 h-3.5" />
                        {task.attachments.length}
                      </span>
                    </div>
                  </td>
                  {isManager && (
                    <td className="px-4 py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => onDeleteTask(task.id)}
                        aria-label={`Delete ${task.key}`}
                        className="p-1.5 rounded-md text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
