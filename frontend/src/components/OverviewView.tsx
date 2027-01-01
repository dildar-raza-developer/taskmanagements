import { AlertTriangle, ArrowRight, CheckCircle2, Clock, Plus } from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  PRIORITY_META,
  STATUS_META,
  type ActiveView,
  type ReportsSummary,
  type Task,
  type TeamMember,
} from '../types';
import { formatShortDate, getDeadlineState, getTodayStr } from '../lib/dateUtils';
import { Avatar } from './Avatar';

interface OverviewViewProps {
  currentUser: TeamMember;
  users: TeamMember[];
  tasks: Task[];
  reports: ReportsSummary;
  onSelectTask: (taskId: string) => void;
  onNavigate: (view: ActiveView) => void;
  onApproveTask: (taskId: string) => Promise<void>;
  onOpenNewTask: () => void;
}

export function OverviewView({
  currentUser,
  users,
  tasks,
  reports,
  onSelectTask,
  onNavigate,
  onApproveTask,
  onOpenNewTask,
}: OverviewViewProps) {
  const isManager = currentUser.role === 'manager';
  const today = getTodayStr();
  const userMap = new Map(users.map((u) => [u.id, u]));

  const myTasks = tasks.filter((t) => t.assigneeId === currentUser.id && t.status !== 'done');
  const attentionTasks = tasks
    .filter((t) => t.status !== 'done' && (t.dueDate < today || getDeadlineState(t.dueDate, t.status) === 'due_soon'))
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
    .slice(0, 6);

  const reviewQueue = tasks.filter((t) => t.status === 'in_review');
  const focusList = isManager ? tasks.filter((t) => t.status === 'in_progress').slice(0, 5) : myTasks.slice(0, 6);
  const openCount = reports.totalTasks - reports.completedTasks;

  return (
    <div className="space-y-8">
      {/* Greeting row */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}
            {' · '}
            {isManager ? 'Manager workspace' : 'Employee focus'}
          </p>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-100 mt-1">
            Welcome back, {currentUser.name.split(' ')[0]}
          </h1>
        </div>
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('reports')}
            className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
          >
            View reports
          </button>
          <button
            type="button"
            onClick={onOpenNewTask}
            className="px-3.5 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            New task
          </button>
        </div>
      </div>

      {/* 4-column flat hairline KPI strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-900 divide-y lg:divide-y-0 lg:divide-x divide-slate-200 dark:divide-slate-800 overflow-hidden">
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Open tasks</p>
          <p className="mt-2 text-3xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">
            {isManager ? openCount : myTasks.length}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {reports.inProgressTasks} active · {reports.totalTasks} total
          </p>
        </div>

        <div className="p-5 border-l border-slate-200 dark:border-slate-800 lg:border-l-0">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Overdue</p>
          <p className={`mt-2 text-3xl font-semibold tabular-nums ${reports.overdueTasks > 0 ? 'text-red-700 dark:text-red-400' : 'text-slate-900 dark:text-slate-100'}`}>
            {reports.overdueTasks}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {reports.dueSoonTasks} due within 48h
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Awaiting review</p>
          <p className="mt-2 text-3xl font-semibold tabular-nums text-amber-700 dark:text-amber-400">
            {reviewQueue.length}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {isManager ? 'Ready for sign-off' : 'Pending manager approval'}
          </p>
        </div>

        <div className="p-5 border-l border-slate-200 dark:border-slate-800 lg:border-l-0">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Completion rate</p>
          <p className="mt-2 text-3xl font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
            {reports.completionRate}%
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {reports.completedSubtasks}/{reports.totalSubtasks} subtasks done
          </p>
        </div>
      </div>

      {/* Graphs row: Weekly throughput & Tasks by status */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-start justify-between gap-3 mb-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Weekly throughput
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Tasks created vs completed over the last 6 weeks
              </p>
            </div>
            <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400 shrink-0">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-slate-400" aria-hidden="true" />
                Created
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-blue-700" aria-hidden="true" />
                Completed
              </span>
            </div>
          </div>
          <div className="h-[220px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={reports.weeklyTrend} margin={{ top: 8, right: 12, left: -18, bottom: 0 }}>
                <defs>
                  <linearGradient id="overviewCreatedFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#94A3B8" stopOpacity={0.28} />
                    <stop offset="95%" stopColor="#94A3B8" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="overviewCompletedFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#1D4ED8" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#1D4ED8" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.22)" vertical={false} />
                <XAxis
                  dataKey="week"
                  tick={{ fontSize: 12, fill: '#64748B' }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 12, fill: '#64748B' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: '8px',
                    border: '1px solid #E2E8F0',
                    backgroundColor: '#FFFFFF',
                    color: '#0F172A',
                    fontSize: '12px',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="created"
                  name="Created"
                  stroke="#94A3B8"
                  strokeWidth={2}
                  fill="url(#overviewCreatedFill)"
                />
                <Area
                  type="monotone"
                  dataKey="completed"
                  name="Completed"
                  stroke="#1D4ED8"
                  strokeWidth={2}
                  fill="url(#overviewCompletedFill)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col">
          <div className="flex items-start justify-between gap-2 mb-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Tasks by status
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Live workflow breakdown
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('reports')}
              className="text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0"
            >
              Full report
            </button>
          </div>

          <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 items-center gap-4">
            <div className="relative h-[190px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={reports.byStatus.filter((s) => s.count > 0)}
                    dataKey="count"
                    nameKey="label"
                    cx="50%"
                    cy="50%"
                    innerRadius={52}
                    outerRadius={78}
                    paddingAngle={2}
                    stroke="none"
                  >
                    {reports.byStatus
                      .filter((s) => s.count > 0)
                      .map((entry) => (
                        <Cell key={entry.status} fill={entry.color} />
                      ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      borderRadius: '8px',
                      border: '1px solid #E2E8F0',
                      backgroundColor: '#FFFFFF',
                      color: '#0F172A',
                      fontSize: '12px',
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-2xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                  {reports.totalTasks}
                </span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">Total</span>
              </div>
            </div>

            <ul className="space-y-2.5 text-xs">
              {reports.byStatus.map((s) => {
                const pct = reports.totalTasks > 0 ? Math.round((s.count / reports.totalTasks) * 100) : 0;
                return (
                  <li key={s.status} className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 text-slate-700 dark:text-slate-300 truncate">
                      <span
                        className="w-2.5 h-2.5 rounded-sm shrink-0"
                        style={{ backgroundColor: s.color }}
                        aria-hidden="true"
                      />
                      {s.label}
                    </span>
                    <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
                      {s.count} · {pct}%
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      </div>

      {/* Main 2-column split */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left: Primary work queue */}
        <section className="xl:col-span-7 space-y-6">
          {/* Manager review approvals OR employee assigned queue */}
          {reviewQueue.length > 0 && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
              <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Review queue
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Tasks submitted for final completion check
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('kanban')}
                  className="text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                >
                  Open board
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {reviewQueue.map((task) => {
                  const assignee = userMap.get(task.assigneeId);
                  const doneSubs = task.subtasks.filter((s) => s.completed).length;
                  return (
                    <li
                      key={task.id}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-3.5 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <button
                        type="button"
                        onClick={() => onSelectTask(task.id)}
                        className="text-left min-w-0 flex-1"
                      >
                        <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                          <span className="font-mono tabular-nums">{task.key}</span>
                          <span aria-hidden="true">·</span>
                          <span>{assignee?.name || 'Unassigned'}</span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">
                            {doneSubs}/{task.subtasks.length} subtasks
                          </span>
                        </div>
                        <p className="mt-0.5 text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                          {task.title}
                        </p>
                      </button>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => onSelectTask(task.id)}
                          className="px-3 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          Inspect
                        </button>
                        {isManager && (
                          <button
                            type="button"
                            onClick={() => onApproveTask(task.id)}
                            className="px-3 py-1.5 rounded-md bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-medium inline-flex items-center gap-1"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Approve
                          </button>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          {/* Active focus list */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {isManager ? 'Active work in progress' : 'Your assigned tasks'}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Click any row to edit details, subtasks, files, or comments
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('list')}
                className="text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline inline-flex items-center gap-1 whitespace-nowrap shrink-0"
              >
                All tasks
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
            {focusList.length === 0 ? (
              <div className="px-5 py-10 text-center">
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  No open tasks assigned here right now.
                </p>
                <button
                  type="button"
                  onClick={onOpenNewTask}
                  className="mt-3 px-3.5 py-2 rounded-lg bg-blue-700 text-white text-xs font-medium"
                >
                  Create task
                </button>
              </div>
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {focusList.map((task) => {
                  const assignee = userMap.get(task.assigneeId);
                  const deadline = getDeadlineState(task.dueDate, task.status);
                  const doneSubs = task.subtasks.filter((s) => s.completed).length;
                  return (
                    <li key={task.id}>
                      <button
                        type="button"
                        onClick={() => onSelectTask(task.id)}
                        className="w-full flex items-center justify-between gap-4 px-5 py-3.5 text-left hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 text-xs">
                            <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                              {task.key}
                            </span>
                            <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">·</span>
                            <span className={`font-medium ${STATUS_META[task.status].textClass}`}>
                              {STATUS_META[task.status].label}
                            </span>
                            <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">·</span>
                            <span className={`font-medium ${PRIORITY_META[task.priority].textClass}`}>
                              {PRIORITY_META[task.priority].label}
                            </span>
                          </div>
                          <p className="mt-0.5 text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                            {task.title}
                          </p>
                        </div>
                        <div className="flex items-center gap-4 shrink-0">
                          <span className="hidden sm:inline text-xs tabular-nums text-slate-500 dark:text-slate-400">
                            {doneSubs}/{task.subtasks.length}
                          </span>
                          <span
                            className={`text-xs tabular-nums whitespace-nowrap ${
                              deadline === 'overdue'
                                ? 'font-medium text-red-700 dark:text-red-400'
                                : deadline === 'due_soon'
                                ? 'font-medium text-amber-700 dark:text-amber-400'
                                : 'text-slate-500 dark:text-slate-400'
                            }`}
                          >
                            {formatShortDate(task.dueDate)}
                          </span>
                          <Avatar member={assignee} size="sm" />
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </section>

        {/* Right: Deadline alerts & Team workload */}
        <section className="xl:col-span-5 space-y-6">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Deadline alerts
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('calendar')}
                className="text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0"
              >
                Calendar
              </button>
            </div>
            {attentionTasks.length === 0 ? (
              <p className="px-5 py-8 text-sm text-center text-slate-500 dark:text-slate-400">
                All active tasks are on schedule.
              </p>
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {attentionTasks.map((task) => {
                  const state = getDeadlineState(task.dueDate, task.status);
                  const assignee = userMap.get(task.assigneeId);
                  return (
                    <li key={task.id}>
                      <button
                        type="button"
                        onClick={() => onSelectTask(task.id)}
                        className="w-full flex items-start gap-3 px-5 py-3 text-left hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                      >
                        {state === 'overdue' ? (
                          <AlertTriangle className="w-4 h-4 text-red-600 dark:text-red-400 mt-0.5 shrink-0" />
                        ) : (
                          <Clock className="w-4 h-4 text-amber-600 dark:text-amber-400 mt-0.5 shrink-0" />
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                            {task.title}
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                            <span className={state === 'overdue' ? 'text-red-700 dark:text-red-400 font-medium' : 'text-amber-700 dark:text-amber-400 font-medium'}>
                              {state === 'overdue' ? 'Overdue' : 'Due soon'} · {formatShortDate(task.dueDate)}
                            </span>
                            {' · '}
                            {assignee?.name || 'Unassigned'}
                          </p>
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Team capacity
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('team')}
                className="text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0"
              >
                Directory
              </button>
            </div>
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {reports.byMember.map((m) => {
                const member = userMap.get(m.userId);
                const pct = m.assigned > 0 ? Math.round((m.completed / m.assigned) * 100) : 0;
                return (
                  <li key={m.userId} className="px-5 py-3 flex items-center gap-3">
                    <Avatar member={member} size="sm" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-medium text-slate-900 dark:text-slate-100 truncate">
                          {m.name}
                        </span>
                        <span className="tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
                          {m.completed}/{m.assigned} done · {m.hours}h open
                        </span>
                      </div>
                      <div className="mt-1.5 h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div
                          className={`h-full transition-all duration-200 ${m.overdue > 0 ? 'bg-amber-500' : 'bg-blue-700'}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        </section>
      </div>
    </div>
  );
}
