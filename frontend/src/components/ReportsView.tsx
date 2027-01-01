import { Download } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { ReportsSummary } from '../types';
import { Avatar } from './Avatar';
import type { TeamMember } from '../types';

interface ReportsViewProps {
  reports: ReportsSummary;
  users: TeamMember[];
  onExportCsv: () => Promise<void>;
  onFilterByMember: (userId: string) => void;
}

export function ReportsView({ reports, users, onExportCsv, onFilterByMember }: ReportsViewProps) {
  const userMap = new Map(users.map((u) => [u.id, u]));
  const subtaskRate =
    reports.totalSubtasks > 0 ? Math.round((reports.completedSubtasks / reports.totalSubtasks) * 100) : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-slate-900 dark:text-slate-100">
            Progress & delivery reports
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Live workspace metrics computed from tasks, subtasks, and due dates.
          </p>
        </div>
        <button
          type="button"
          onClick={onExportCsv}
          className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
        >
          <Download className="w-4 h-4" />
          Export CSV
        </button>
      </div>

      {/* KPI summary row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-900 divide-y lg:divide-y-0 lg:divide-x divide-slate-200 dark:divide-slate-800 overflow-hidden">
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Task completion</p>
          <p className="mt-2 text-3xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">
            {reports.completionRate}%
          </p>
          <p className="mt-1 text-xs tabular-nums text-slate-500 dark:text-slate-400">
            {reports.completedTasks} of {reports.totalTasks} tasks done
          </p>
        </div>

        <div className="p-5 border-l border-slate-200 dark:border-slate-800 lg:border-l-0">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">On-time delivery</p>
          <p className="mt-2 text-3xl font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
            {reports.onTimeRate}%
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Completed on or before due date
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Subtask checklist</p>
          <p className="mt-2 text-3xl font-semibold tabular-nums text-blue-700 dark:text-blue-400">
            {subtaskRate}%
          </p>
          <p className="mt-1 text-xs tabular-nums text-slate-500 dark:text-slate-400">
            {reports.completedSubtasks}/{reports.totalSubtasks} items finished
          </p>
        </div>

        <div className="p-5 border-l border-slate-200 dark:border-slate-800 lg:border-l-0">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">At-risk deadlines</p>
          <p className={`mt-2 text-3xl font-semibold tabular-nums ${reports.overdueTasks > 0 ? 'text-red-700 dark:text-red-400' : 'text-slate-900 dark:text-slate-100'}`}>
            {reports.overdueTasks}
          </p>
          <p className="mt-1 text-xs tabular-nums text-slate-500 dark:text-slate-400">
            {reports.dueSoonTasks} more due in 48 hours
          </p>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Tasks by status</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">Current workflow distribution</p>
          <div className="h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={reports.byStatus} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.22)" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <Tooltip
                  cursor={{ fill: 'rgba(148,163,184,0.1)' }}
                  contentStyle={{
                    borderRadius: '8px',
                    border: '1px solid #E2E8F0',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="count" name="Tasks" radius={[6, 6, 0, 0]} maxBarSize={44}>
                  {reports.byStatus.map((entry) => (
                    <Cell key={entry.status} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Weekly throughput</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">Tasks created vs completed (last 6 weeks)</p>
          <div className="h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={reports.weeklyTrend} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.22)" vertical={false} />
                <XAxis dataKey="week" tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <Tooltip
                  cursor={{ fill: 'rgba(148,163,184,0.1)' }}
                  contentStyle={{
                    borderRadius: '8px',
                    border: '1px solid #E2E8F0',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="created" name="Created" fill="#94A3B8" radius={[4, 4, 0, 0]} maxBarSize={26} />
                <Bar dataKey="completed" name="Completed" fill="#1D4ED8" radius={[4, 4, 0, 0]} maxBarSize={26} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Team breakdown table + Priority/Tag breakdown */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
          <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Workload by team member</h2>
          </div>
          <table className="w-full text-left border-collapse min-w-[560px]">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 text-xs font-medium text-slate-500 dark:text-slate-400">
                <th className="px-5 py-3">Member</th>
                <th className="px-4 py-3 text-right">Assigned</th>
                <th className="px-4 py-3 text-right">Active</th>
                <th className="px-4 py-3 text-right">Completed</th>
                <th className="px-4 py-3 text-right">Overdue</th>
                <th className="px-5 py-3 text-right">Open hrs</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
              {reports.byMember.map((m) => (
                <tr
                  key={m.userId}
                  onClick={() => onFilterByMember(m.userId)}
                  className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 cursor-pointer transition-colors"
                >
                  <td className="px-5 py-3">
                    <div className="flex items-center gap-2.5">
                      <Avatar member={userMap.get(m.userId)} size="sm" />
                      <div>
                        <p className="font-medium text-slate-900 dark:text-slate-100 text-sm">{m.name}</p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 capitalize">{m.role}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums text-slate-700 dark:text-slate-300">{m.assigned}</td>
                  <td className="px-4 py-3 text-right tabular-nums text-blue-700 dark:text-blue-400">{m.inProgress}</td>
                  <td className="px-4 py-3 text-right tabular-nums text-emerald-700 dark:text-emerald-400">{m.completed}</td>
                  <td className={`px-4 py-3 text-right tabular-nums ${m.overdue > 0 ? 'font-semibold text-red-700 dark:text-red-400' : 'text-slate-400'}`}>
                    {m.overdue}
                  </td>
                  <td className="px-5 py-3 text-right font-mono text-xs tabular-nums text-slate-600 dark:text-slate-400">
                    {m.hours}h
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="xl:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-5">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-3">By priority</h2>
            <ul className="space-y-2.5">
              {reports.byPriority.map((p) => {
                const pct = reports.totalTasks > 0 ? Math.round((p.count / reports.totalTasks) * 100) : 0;
                return (
                  <li key={p.priority}>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="font-medium text-slate-700 dark:text-slate-300">{p.label}</span>
                      <span className="tabular-nums text-slate-500 dark:text-slate-400">
                        {p.count} ({pct}%)
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full"
                        style={{ width: `${pct}%`, backgroundColor: p.color }}
                      />
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>

          <div className="pt-4 border-t border-slate-100 dark:border-slate-800">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-3">By category</h2>
            <ul className="space-y-2">
              {reports.byTag.slice(0, 6).map((t) => (
                <li key={t.tag} className="flex items-center justify-between text-xs">
                  <span className="text-slate-700 dark:text-slate-300">{t.tag}</span>
                  <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                    {t.completed}/{t.count} done
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
