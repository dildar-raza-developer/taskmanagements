import { useMemo, useState } from 'react';
import { PRIORITY_META, type Task, type TeamMember } from '../types';
import { formatShortDate } from '../lib/dateUtils';
import { Avatar } from './Avatar';

interface MatrixViewProps {
  tasks: Task[];
  users: TeamMember[];
  onSelectTask: (taskId: string) => void;
  onReprioritize: (taskId: string, urgency: number, impact: number) => Promise<void>;
}

type QuadrantKey = 'do_first' | 'schedule' | 'delegate' | 'defer';

interface QuadrantDef {
  key: QuadrantKey;
  title: string;
  subtitle: string;
  targetUrgency: number;
  targetImpact: number;
  accentText: string;
  match: (t: Task) => boolean;
}

const QUADRANTS: QuadrantDef[] = [
  {
    key: 'do_first',
    title: 'Do first',
    subtitle: 'High urgency · High impact',
    targetUrgency: 5,
    targetImpact: 5,
    accentText: 'text-red-700 dark:text-red-400',
    match: (t) => t.urgency >= 4 && t.impact >= 4,
  },
  {
    key: 'schedule',
    title: 'Schedule',
    subtitle: 'Lower urgency · High impact',
    targetUrgency: 2,
    targetImpact: 5,
    accentText: 'text-blue-700 dark:text-blue-400',
    match: (t) => t.urgency < 4 && t.impact >= 4,
  },
  {
    key: 'delegate',
    title: 'Delegate / fast-track',
    subtitle: 'High urgency · Lower impact',
    targetUrgency: 4,
    targetImpact: 2,
    accentText: 'text-amber-700 dark:text-amber-400',
    match: (t) => t.urgency >= 4 && t.impact < 4,
  },
  {
    key: 'defer',
    title: 'Defer / backlog',
    subtitle: 'Lower urgency · Lower impact',
    targetUrgency: 2,
    targetImpact: 2,
    accentText: 'text-slate-600 dark:text-slate-400',
    match: (t) => t.urgency < 4 && t.impact < 4,
  },
];

export function MatrixView({ tasks, users, onSelectTask, onReprioritize }: MatrixViewProps) {
  const userMap = useMemo(() => new Map(users.map((u) => [u.id, u])), [users]);
  const [hoverQuad, setHoverQuad] = useState<QuadrantKey | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);

  const openTasks = useMemo(() => tasks.filter((t) => t.status !== 'done'), [tasks]);

  const handleDrop = async (e: React.DragEvent, quad: QuadrantDef) => {
    e.preventDefault();
    const id = e.dataTransfer.getData('text/plain') || dragId;
    setHoverQuad(null);
    setDragId(null);
    if (!id) return;
    await onReprioritize(id, quad.targetUrgency, quad.targetImpact);
  };

  return (
    <div className="space-y-3">
      <p className="text-xs text-slate-500 dark:text-slate-400">
        Drag any open task between quadrants to update its urgency and impact scores. Completed tasks are excluded.
      </p>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {QUADRANTS.map((quad) => {
          const items = openTasks.filter(quad.match);
          const isOver = hoverQuad === quad.key;

          return (
            <div
              key={quad.key}
              onDragOver={(e) => {
                e.preventDefault();
                setHoverQuad(quad.key);
              }}
              onDragLeave={() => setHoverQuad((prev) => (prev === quad.key ? null : prev))}
              onDrop={(e) => handleDrop(e, quad)}
              className={`rounded-xl border p-4 min-h-[270px] transition-colors flex flex-col ${
                isOver
                  ? 'border-blue-500 bg-blue-50/40 dark:bg-blue-950/25'
                  : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'
              }`}
            >
              <div className="flex items-baseline justify-between gap-2 pb-3 mb-3 border-b border-slate-100 dark:border-slate-800">
                <div>
                  <h3 className={`text-sm font-semibold ${quad.accentText}`}>{quad.title}</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">{quad.subtitle}</p>
                </div>
                <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                  {items.length}
                </span>
              </div>

              <div className="space-y-2 flex-1">
                {items.map((task) => {
                  const assignee = userMap.get(task.assigneeId);
                  return (
                    <div
                      key={task.id}
                      role="button"
                      tabIndex={0}
                      draggable
                      onDragStart={(e) => {
                        setDragId(task.id);
                        e.dataTransfer.setData('text/plain', task.id);
                      }}
                      onClick={() => onSelectTask(task.id)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onSelectTask(task.id);
                        }
                      }}
                      className="flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg border border-slate-200 dark:border-slate-800 hover:border-blue-400 cursor-grab active:cursor-grabbing bg-slate-50/60 dark:bg-slate-950/50 transition-colors"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                          <span className="font-mono">{task.key}</span>
                          <span>·</span>
                          <span className={PRIORITY_META[task.priority].textClass}>
                            {PRIORITY_META[task.priority].label}
                          </span>
                          <span>·</span>
                          <span>U{task.urgency} / I{task.impact}</span>
                        </div>
                        <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                          {task.title}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-xs tabular-nums text-slate-500 dark:text-slate-400">
                          {formatShortDate(task.dueDate)}
                        </span>
                        <Avatar member={assignee} size="xs" />
                      </div>
                    </div>
                  );
                })}
                {items.length === 0 && (
                  <div className="h-24 flex items-center justify-center rounded-lg border border-dashed border-slate-200 dark:border-slate-800 text-xs text-slate-400">
                    Drop tasks here to reprioritize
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
