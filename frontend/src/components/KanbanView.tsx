import { useMemo, useState } from 'react';
import { Plus } from 'lucide-react';
import { ALL_STATUSES, STATUS_META, type Task, type TaskStatus, type TeamMember } from '../types';
import { TaskCard } from './TaskCard';

interface KanbanViewProps {
  tasks: Task[];
  users: TeamMember[];
  currentUser: TeamMember;
  onSelectTask: (taskId: string) => void;
  onMoveStatus: (taskId: string, newStatus: TaskStatus) => Promise<void>;
  onOpenNewTaskForStatus: (status: TaskStatus) => void;
}

export function KanbanView({
  tasks,
  users,
  currentUser,
  onSelectTask,
  onMoveStatus,
  onOpenNewTaskForStatus,
}: KanbanViewProps) {
  const userMap = useMemo(() => new Map(users.map((u) => [u.id, u])), [users]);
  const [draggedTaskId, setDraggedTaskId] = useState<string | null>(null);
  const [hoverStatus, setHoverStatus] = useState<TaskStatus | null>(null);

  const grouped = useMemo(() => {
    const map: Record<TaskStatus, Task[]> = {
      backlog: [],
      todo: [],
      in_progress: [],
      in_review: [],
      done: [],
    };
    for (const task of tasks) {
      map[task.status].push(task);
    }
    return map;
  }, [tasks]);

  const handleDragStart = (e: React.DragEvent, taskId: string) => {
    setDraggedTaskId(taskId);
    e.dataTransfer.setData('text/plain', taskId);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDrop = async (e: React.DragEvent, status: TaskStatus) => {
    e.preventDefault();
    const id = e.dataTransfer.getData('text/plain') || draggedTaskId;
    setHoverStatus(null);
    setDraggedTaskId(null);
    if (!id) return;
    const existing = tasks.find((t) => t.id === id);
    if (!existing || existing.status === status) return;
    await onMoveStatus(id, status);
  };

  return (
    <div className="overflow-x-auto pb-4">
      <div className="grid grid-cols-5 gap-4 min-w-[1160px] items-start">
        {ALL_STATUSES.map((status) => {
          const meta = STATUS_META[status];
          const colTasks = grouped[status];
          const isOver = hoverStatus === status;
          const restrictDone = status === 'done' && currentUser.role !== 'manager';

          return (
            <div
              key={status}
              onDragOver={(e) => {
                e.preventDefault();
                setHoverStatus(status);
              }}
              onDragLeave={() => setHoverStatus((prev) => (prev === status ? null : prev))}
              onDrop={(e) => handleDrop(e, status)}
              className={`rounded-xl border transition-colors p-3 min-h-[520px] flex flex-col ${
                isOver
                  ? 'border-blue-500 bg-blue-50/40 dark:bg-blue-950/25'
                  : 'border-slate-200 dark:border-slate-800 bg-slate-100/60 dark:bg-slate-900/50'
              }`}
            >
              <div className="flex items-center justify-between gap-2 px-1 mb-3">
                <div className="flex items-center gap-2 min-w-0">
                  <span className={`text-sm font-semibold ${meta.textClass} truncate`}>
                    {meta.label}
                  </span>
                  <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                    {colTasks.length}
                  </span>
                </div>
                {!restrictDone && (
                  <button
                    type="button"
                    onClick={() => onOpenNewTaskForStatus(status)}
                    aria-label={`Add task to ${meta.label}`}
                    className="p-1 rounded-md text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-white dark:hover:bg-slate-800 transition-colors"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                )}
              </div>

              {restrictDone && (
                <p className="px-1 mb-2 text-[11px] text-slate-500 dark:text-slate-400">
                  Manager approval moves tasks here
                </p>
              )}

              <div className="space-y-2.5 flex-1">
                {colTasks.map((task) => (
                  <TaskCard
                    key={task.id}
                    task={task}
                    assignee={userMap.get(task.assigneeId)}
                    onSelect={onSelectTask}
                    draggable
                    onDragStart={handleDragStart}
                  />
                ))}
                {colTasks.length === 0 && (
                  <div className="rounded-lg border border-dashed border-slate-300 dark:border-slate-700 py-8 px-3 text-center text-xs text-slate-400 dark:text-slate-500">
                    Drop a task here
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
