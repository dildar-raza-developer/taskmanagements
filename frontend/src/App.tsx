import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  Bell,
  CalendarDays,
  GanttChartSquare,
  Grid2x2,
  KanbanSquare,
  LayoutDashboard,
  ListTodo,
  Menu,
  Moon,
  Plus,
  Search,
  Sun,
  Users,
  X,
} from 'lucide-react';
import {
  ALL_PRIORITIES,
  ALL_STATUSES,
  AVAILABLE_TAGS,
  PRIORITY_META,
  STATUS_META,
  type ActiveView,
  type NotificationItem,
  type ReportsSummary,
  type Task,
  type TaskPriority,
  type TaskStatus,
  type TeamMember,
} from './types';
import {
  bulkUpdateTasks,
  createSession,
  createTask,
  deleteTask,
  downloadCsvReport,
  enableLocalMode,
  fetchWorkspace,
  markAllNotificationsRead,
  markNotificationRead,
  resetBackendDetection,
  updateTask,
  type CreateTaskPayload,
} from './lib/api';
import { Avatar } from './components/Avatar';
import { CalendarView } from './components/CalendarView';
import { GanttView } from './components/GanttView';
import { KanbanView } from './components/KanbanView';
import { ListView } from './components/ListView';
import { MatrixView } from './components/MatrixView';
import { NewTaskModal } from './components/NewTaskModal';
import { NotificationsPanel } from './components/NotificationsPanel';
import { OverviewView } from './components/OverviewView';
import { ReportsView } from './components/ReportsView';
import { TaskDrawer } from './components/TaskDrawer';
import { TeamView } from './components/TeamView';

const NAV_ITEMS: { id: ActiveView; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'list', label: 'List', icon: ListTodo },
  { id: 'kanban', label: 'Kanban', icon: KanbanSquare },
  { id: 'calendar', label: 'Calendar', icon: CalendarDays },
  { id: 'gantt', label: 'Timeline', icon: GanttChartSquare },
  { id: 'matrix', label: 'Priority Matrix', icon: Grid2x2 },
  { id: 'reports', label: 'Reports', icon: BarChart3 },
  { id: 'team', label: 'Team', icon: Users },
];

const SHOW_FILTER_VIEWS = new Set<ActiveView>(['list', 'kanban', 'calendar', 'gantt', 'matrix']);

export default function App() {
  const [loading, setLoading] = useState(true);
  const [bootError, setBootError] = useState<string | null>(null);
  const [currentUser, setCurrentUser] = useState<TeamMember | null>(null);
  const [users, setUsers] = useState<TeamMember[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [reports, setReports] = useState<ReportsSummary | null>(null);

  const [activeView, setActiveView] = useState<ActiveView>('overview');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [darkMode, setDarkMode] = useState(false);

  // Filters
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<TaskStatus | 'all'>('all');
  const [priorityFilter, setPriorityFilter] = useState<TaskPriority | 'all'>('all');
  const [assigneeFilter, setAssigneeFilter] = useState<string>('all');
  const [tagFilter, setTagFilter] = useState<string>('all');
  const [onlyMine, setOnlyMine] = useState(false);

  // Overlays
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [newTaskOpen, setNewTaskOpen] = useState(false);
  const [newTaskInitialStatus, setNewTaskInitialStatus] = useState<TaskStatus>('todo');
  const [newTaskInitialDueDate, setNewTaskInitialDueDate] = useState<string | undefined>(undefined);
  const [alertsOpen, setAlertsOpen] = useState(false);
  const [toast, setToast] = useState<{ message: string; tone: 'success' | 'error' } | null>(null);

  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const showToast = useCallback((message: string, tone: 'success' | 'error' = 'success') => {
    setToast({ message, tone });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(id);
  }, [toast]);

  // Sync dark mode class on <html>
  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
  }, [darkMode]);

  // Keyboard shortcut: "/" focuses search
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isEditing =
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable);
      if (!isEditing && e.key === '/' && SHOW_FILTER_VIEWS.has(activeView)) {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (e.key === 'Escape') {
        setSelectedTaskId(null);
        setAlertsOpen(false);
        setNewTaskOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeView]);

  const loadWorkspace = useCallback(async (userId?: string) => {
    try {
      setBootError(null);
      if (userId) {
        await createSession(userId);
      }
      const snapshot = await fetchWorkspace();
      setCurrentUser(snapshot.currentUser);
      setUsers(snapshot.users);
      setTasks(snapshot.tasks);
      setNotifications(snapshot.notifications);
      setReports(snapshot.reports);
    } catch (err) {
      setBootError(err instanceof Error ? err.message : 'Unable to reach Tasky server');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadWorkspace('u-maya');
  }, [loadWorkspace]);

  const refreshReportsOnly = useCallback(async () => {
    try {
      const snapshot = await fetchWorkspace();
      setReports(snapshot.reports);
      setNotifications(snapshot.notifications);
    } catch {
      // silent refresh failure
    }
  }, []);

  const handleSwitchUser = async (userId: string) => {
    const target = users.find((u) => u.id === userId);
    await loadWorkspace(userId);
    setOnlyMine(false);
    if (target) {
      showToast(`Signed in as ${target.name} (${target.role})`);
    }
  };

  const handleCreateTask = async (payload: CreateTaskPayload) => {
    const res = await createTask(payload);
    setTasks((prev) => [res.task, ...prev]);
    setReports(res.reports);
    setNotifications(res.notifications);
    showToast(`Created ${res.task.key}`);
  };

  const handleUpdateTask = async (taskId: string, patch: Partial<Task>) => {
    try {
      const res = await updateTask(taskId, patch);
      setTasks((prev) => prev.map((t) => (t.id === res.task.id ? res.task : t)));
      setReports(res.reports);
      setNotifications(res.notifications);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Update failed', 'error');
      throw err;
    }
  };

  const handleDeleteTask = async (taskId: string) => {
    try {
      const res = await deleteTask(taskId);
      setTasks((prev) => prev.filter((t) => t.id !== res.deletedId));
      setReports(res.reports);
      setNotifications(res.notifications);
      if (selectedTaskId === taskId) setSelectedTaskId(null);
      showToast('Task deleted');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not delete task', 'error');
    }
  };

  const handleBulkUpdate = async (payload: {
    taskIds: string[];
    status?: TaskStatus;
    priority?: TaskPriority;
    assigneeId?: string;
  }) => {
    try {
      const res = await bulkUpdateTasks(payload);
      const updatedMap = new Map(res.tasks.map((t) => [t.id, t]));
      setTasks((prev) => prev.map((t) => updatedMap.get(t.id) || t));
      setReports(res.reports);
      setNotifications(res.notifications);
      showToast(`Updated ${res.tasks.length} tasks`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Bulk update failed', 'error');
    }
  };

  const handleTaskMutated = useCallback(
    (updated: Task, nextNotifications?: unknown) => {
      setTasks((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
      if (Array.isArray(nextNotifications)) {
        setNotifications(nextNotifications as NotificationItem[]);
      }
      refreshReportsOnly();
    },
    [refreshReportsOnly]
  );

  const handleExportCsv = async () => {
    try {
      await downloadCsvReport();
      showToast('Report exported as CSV');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Export failed', 'error');
    }
  };

  const filteredTasks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tasks.filter((t) => {
      if (onlyMine && currentUser && t.assigneeId !== currentUser.id) return false;
      if (statusFilter !== 'all' && t.status !== statusFilter) return false;
      if (priorityFilter !== 'all' && t.priority !== priorityFilter) return false;
      if (assigneeFilter !== 'all' && t.assigneeId !== assigneeFilter) return false;
      if (tagFilter !== 'all' && !t.tags.includes(tagFilter)) return false;
      if (q) {
        const hay = `${t.key} ${t.title} ${t.description} ${t.tags.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [tasks, search, statusFilter, priorityFilter, assigneeFilter, tagFilter, onlyMine, currentUser]);

  const unreadCount = useMemo(() => {
    if (!currentUser) return 0;
    return notifications.filter(
      (n) => (n.recipientId === 'all' || n.recipientId === currentUser.id) && !n.readBy.includes(currentUser.id)
    ).length;
  }, [notifications, currentUser]);

  const selectedTask = useMemo(
    () => tasks.find((t) => t.id === selectedTaskId) || null,
    [tasks, selectedTaskId]
  );

  const resetFilters = () => {
    setSearch('');
    setStatusFilter('all');
    setPriorityFilter('all');
    setAssigneeFilter('all');
    setTagFilter('all');
    setOnlyMine(false);
  };

  const openNewTask = (status: TaskStatus = 'todo', dueDate?: string) => {
    setNewTaskInitialStatus(status);
    setNewTaskInitialDueDate(dueDate);
    setNewTaskOpen(true);
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f7f8fa] dark:bg-[#0b0f17] text-slate-600 dark:text-slate-300">
        <p className="text-sm font-medium">Loading Tasky workspace...</p>
      </div>
    );
  }

  if (bootError || !currentUser || !reports) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#f7f8fa] dark:bg-[#0b0f17] p-6 text-center">
        <h1 className="text-xl font-semibold text-slate-900 dark:text-slate-100">Could not load Tasky</h1>
        <p className="mt-2 max-w-md text-sm text-slate-500 dark:text-slate-400">
          {bootError || 'Server unavailable'}
        </p>
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              resetBackendDetection();
              setLoading(true);
              loadWorkspace('u-maya');
            }}
            className="px-4 py-2 rounded-lg bg-blue-700 text-white text-sm font-medium hover:bg-blue-800"
          >
            Retry
          </button>
          <button
            type="button"
            onClick={() => {
              enableLocalMode();
              setLoading(true);
              loadWorkspace('u-maya');
            }}
            className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            Open in browser mode
          </button>
        </div>
      </div>
    );
  }

  const activeNavLabel = NAV_ITEMS.find((i) => i.id === activeView)?.label || 'Overview';

  return (
    <div className="min-h-screen flex bg-[#f7f8fa] dark:bg-[#0b0f17] text-slate-900 dark:text-slate-100">
      {/* Mobile backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-950/40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed lg:sticky top-0 left-0 z-40 h-screen w-[252px] shrink-0 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 flex flex-col transition-transform duration-200 lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="h-14 px-5 flex items-center justify-between border-b border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={() => setActiveView('overview')}
            className="text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Tasky
          </button>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close sidebar"
            className="lg:hidden p-1.5 rounded-md text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-0.5" aria-label="Workspace views">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveView(item.id);
                  setSidebarOpen(false);
                }}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-800 dark:text-blue-300'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                <span className="inline-flex items-center gap-2.5">
                  <Icon className="w-4 h-4 shrink-0" />
                  {item.label}
                </span>
                {item.id === 'list' && (
                  <span className="text-xs font-mono tabular-nums text-slate-400">
                    {tasks.length}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Active role & team member switcher */}
        <div className="p-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
          <div className="px-2 pt-1">
            <label htmlFor="member-switcher" className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1.5">
              Active account
            </label>
            <div className="flex items-center gap-2.5">
              <Avatar member={currentUser} size="md" />
              <div className="min-w-0 flex-1">
                <select
                  id="member-switcher"
                  value={currentUser.id}
                  onChange={(e) => handleSwitchUser(e.target.value)}
                  className="w-full text-xs font-semibold text-slate-900 dark:text-slate-100 bg-transparent border border-slate-200 dark:border-slate-700 rounded-md px-2 py-1 focus:border-blue-600"
                >
                  {users.map((u) => (
                    <option key={u.id} value={u.id} className="text-slate-900 bg-white">
                      {u.name} · {u.role === 'manager' ? 'Manager' : 'Employee'}
                    </option>
                  ))}
                </select>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 truncate">
                  {currentUser.title}
                </p>
              </div>
            </div>
          </div>
        </div>
      </aside>

      {/* Main workspace column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top bar */}
        <header className="sticky top-0 z-20 h-14 bg-white/95 dark:bg-slate-900/95 backdrop-blur border-b border-slate-200 dark:border-slate-800 px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation"
              className="lg:hidden p-2 -ml-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Menu className="w-5 h-5" />
            </button>
            <span className="text-sm text-slate-500 dark:text-slate-400 hidden sm:inline whitespace-nowrap">
              Workspace
            </span>
            <span className="text-slate-300 dark:text-slate-600 hidden sm:inline">/</span>
            <span className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate whitespace-nowrap">
              {activeNavLabel}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setDarkMode((v) => !v)}
              aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
              className="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => setAlertsOpen(true)}
              aria-label={`Deadline alerts (${unreadCount} unread)`}
              className="relative p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-red-600 text-white text-[10px] font-semibold tabular-nums flex items-center justify-center">
                  {unreadCount}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => openNewTask()}
              className="px-3.5 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-xs sm:text-sm font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              New task
            </button>
          </div>
        </header>

        {/* Contextual filter toolbar for task views */}
        {SHOW_FILTER_VIEWS.has(activeView) && (
          <div className="border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 px-4 sm:px-6 py-2.5 flex flex-wrap items-center gap-2.5">
            <div className="relative flex-1 min-w-[200px] max-w-xs">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                ref={searchInputRef}
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search tasks... (/)"
                className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white dark:focus:bg-slate-950 focus:outline-none"
              />
            </div>

            <button
              type="button"
              onClick={() => setOnlyMine((v) => !v)}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
                onlyMine
                  ? 'bg-blue-700 text-white border-blue-700'
                  : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              My tasks
            </button>

            <select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as TaskStatus | 'all')}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs text-slate-700 dark:text-slate-200"
            >
              <option value="all">All statuses</option>
              {ALL_STATUSES.map((s) => (
                <option key={s} value={s}>{STATUS_META[s].label}</option>
              ))}
            </select>

            <select
              aria-label="Filter by priority"
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value as TaskPriority | 'all')}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs text-slate-700 dark:text-slate-200"
            >
              <option value="all">All priorities</option>
              {ALL_PRIORITIES.map((p) => (
                <option key={p} value={p}>{PRIORITY_META[p].label}</option>
              ))}
            </select>

            <select
              aria-label="Filter by assignee"
              value={assigneeFilter}
              onChange={(e) => setAssigneeFilter(e.target.value)}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs text-slate-700 dark:text-slate-200"
            >
              <option value="all">All assignees</option>
              {users.map((u) => (
                <option key={u.id} value={u.id}>{u.name}</option>
              ))}
            </select>

            <select
              aria-label="Filter by category"
              value={tagFilter}
              onChange={(e) => setTagFilter(e.target.value)}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs text-slate-700 dark:text-slate-200"
            >
              <option value="all">All tags</option>
              {AVAILABLE_TAGS.map((tag) => (
                <option key={tag} value={tag}>{tag}</option>
              ))}
            </select>

            {(search || statusFilter !== 'all' || priorityFilter !== 'all' || assigneeFilter !== 'all' || tagFilter !== 'all' || onlyMine) && (
              <button
                type="button"
                onClick={resetFilters}
                className="text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0"
              >
                Reset
              </button>
            )}

            <span className="ml-auto text-xs tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap">
              {filteredTasks.length} of {tasks.length} tasks
            </span>
          </div>
        )}

        {/* Active View Content */}
        <main className="flex-1 p-4 sm:p-6 max-w-[1600px] w-full mx-auto">
          {activeView === 'overview' && (
            <OverviewView
              currentUser={currentUser}
              users={users}
              tasks={tasks}
              reports={reports}
              onSelectTask={setSelectedTaskId}
              onNavigate={setActiveView}
              onApproveTask={async (id) => {
                await handleUpdateTask(id, { status: 'done' });
                showToast('Task approved and marked Done');
              }}
              onOpenNewTask={() => openNewTask()}
            />
          )}

          {activeView === 'list' && (
            <ListView
              tasks={filteredTasks}
              users={users}
              currentUser={currentUser}
              onSelectTask={setSelectedTaskId}
              onQuickUpdate={(id, patch) => handleUpdateTask(id, patch)}
              onBulkUpdate={handleBulkUpdate}
              onDeleteTask={handleDeleteTask}
              onResetFilters={resetFilters}
              onOpenNewTask={() => openNewTask()}
            />
          )}

          {activeView === 'kanban' && (
            <KanbanView
              tasks={filteredTasks}
              users={users}
              currentUser={currentUser}
              onSelectTask={setSelectedTaskId}
              onMoveStatus={async (id, newStatus) => {
                await handleUpdateTask(id, { status: newStatus });
                showToast(`Moved to ${STATUS_META[newStatus].label}`);
              }}
              onOpenNewTaskForStatus={(status) => openNewTask(status)}
            />
          )}

          {activeView === 'calendar' && (
            <CalendarView
              tasks={filteredTasks}
              users={users}
              onSelectTask={setSelectedTaskId}
              onCreateOnDate={(dueDate) => openNewTask('todo', dueDate)}
            />
          )}

          {activeView === 'gantt' && (
            <GanttView
              tasks={filteredTasks}
              users={users}
              currentUser={currentUser}
              onSelectTask={setSelectedTaskId}
              onShiftDueDate={async (id, newStartDate, newDueDate) => {
                await handleUpdateTask(id, { startDate: newStartDate, dueDate: newDueDate });
              }}
            />
          )}

          {activeView === 'matrix' && (
            <MatrixView
              tasks={filteredTasks}
              users={users}
              onSelectTask={setSelectedTaskId}
              onReprioritize={async (id, urgency, impact) => {
                await handleUpdateTask(id, { urgency, impact });
                showToast(`Updated priority score (U${urgency} / I${impact})`);
              }}
            />
          )}

          {activeView === 'reports' && (
            <ReportsView
              reports={reports}
              users={users}
              onExportCsv={handleExportCsv}
              onFilterByMember={(userId) => {
                setAssigneeFilter(userId);
                setOnlyMine(false);
                setActiveView('list');
              }}
            />
          )}

          {activeView === 'team' && (
            <TeamView
              users={users}
              currentUser={currentUser}
              reports={reports}
              onFilterByMember={(userId) => {
                setAssigneeFilter(userId);
                setOnlyMine(false);
                setActiveView('list');
              }}
              onSwitchUser={handleSwitchUser}
            />
          )}
        </main>
      </div>

      {/* Overlays */}
      <TaskDrawer
        task={selectedTask}
        users={users}
        currentUser={currentUser}
        onClose={() => setSelectedTaskId(null)}
        onUpdateTask={handleUpdateTask}
        onDeleteTask={handleDeleteTask}
        onTaskMutated={handleTaskMutated}
        onNotify={showToast}
      />

      <NewTaskModal
        key={`${newTaskOpen}-${newTaskInitialStatus}-${newTaskInitialDueDate || ''}`}
        open={newTaskOpen}
        onClose={() => setNewTaskOpen(false)}
        currentUser={currentUser}
        users={users}
        initialStatus={newTaskInitialStatus}
        initialDueDate={newTaskInitialDueDate}
        onSubmit={handleCreateTask}
      />

      <NotificationsPanel
        open={alertsOpen}
        onClose={() => setAlertsOpen(false)}
        notifications={notifications}
        currentUser={currentUser}
        onMarkRead={async (id) => {
          const res = await markNotificationRead(id);
          setNotifications(res.notifications);
        }}
        onMarkAllRead={async () => {
          const res = await markAllNotificationsRead();
          setNotifications(res.notifications);
        }}
        onOpenTask={setSelectedTaskId}
      />

      {/* Toast notification */}
      {toast && (
        <div
          role="status"
          className={`fixed bottom-5 right-5 z-[60] px-4 py-2.5 rounded-lg border shadow-lg text-sm font-medium transition-opacity ${
            toast.tone === 'error'
              ? 'bg-red-700 border-red-800 text-white'
              : 'bg-slate-900 dark:bg-slate-100 border-slate-800 dark:border-slate-200 text-white dark:text-slate-900'
          }`}
        >
          {toast.message}
        </div>
      )}
    </div>
  );
}
