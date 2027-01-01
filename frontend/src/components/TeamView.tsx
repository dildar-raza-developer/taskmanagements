import { ArrowRight } from 'lucide-react';
import type { ReportsSummary, TeamMember } from '../types';
import { Avatar } from './Avatar';

interface TeamViewProps {
  users: TeamMember[];
  currentUser: TeamMember;
  reports: ReportsSummary;
  onFilterByMember: (userId: string) => void;
  onSwitchUser: (userId: string) => Promise<void>;
}

export function TeamView({ users, currentUser, reports, onFilterByMember, onSwitchUser }: TeamViewProps) {
  const statsMap = new Map(reports.byMember.map((m) => [m.userId, m]));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-slate-900 dark:text-slate-100">Team directory</h1>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
          View Manager and Employee task loads, or switch active perspective to test role permissions.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {users.map((member) => {
          const stats = statsMap.get(member.id);
          const isActive = member.id === currentUser.id;
          return (
            <div
              key={member.id}
              className={`rounded-xl border p-5 bg-white dark:bg-slate-900 flex flex-col justify-between transition-colors ${
                isActive
                  ? 'border-blue-600/80 dark:border-blue-500/70'
                  : 'border-slate-200 dark:border-slate-800'
              }`}
            >
              <div>
                <div className="flex items-start gap-3.5">
                  <Avatar member={member} size="lg" />
                  <div className="min-w-0 flex-1">
                    <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {member.name}
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{member.title}</p>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      <span className="font-medium text-slate-700 dark:text-slate-300 capitalize">
                        {member.role}
                      </span>
                      {' · '}
                      {member.department}
                    </p>
                  </div>
                </div>

                <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 grid grid-cols-3 gap-2 text-center">
                  <div>
                    <p className="text-lg font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                      {stats?.assigned ?? 0}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">Assigned</p>
                  </div>
                  <div>
                    <p className="text-lg font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                      {stats?.completed ?? 0}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">Done</p>
                  </div>
                  <div>
                    <p className={`text-lg font-semibold tabular-nums ${(stats?.overdue ?? 0) > 0 ? 'text-red-700 dark:text-red-400' : 'text-slate-400'}`}>
                      {stats?.overdue ?? 0}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">Overdue</p>
                  </div>
                </div>
              </div>

              <div className="mt-5 flex items-center justify-between gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => onFilterByMember(member.id)}
                  className="text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline inline-flex items-center gap-1"
                >
                  View tasks
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
                {isActive ? (
                  <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                    Active session
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => onSwitchUser(member.id)}
                    className="px-3 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    Switch to {member.name.split(' ')[0]}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
