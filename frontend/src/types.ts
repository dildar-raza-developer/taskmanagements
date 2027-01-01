export type UserRole = 'manager' | 'employee';

export type TaskStatus = 'backlog' | 'todo' | 'in_progress' | 'in_review' | 'done';

export type TaskPriority = 'urgent' | 'high' | 'medium' | 'low';

export interface TeamMember {
  id: string;
  name: string;
  title: string;
  email: string;
  role: UserRole;
  avatarUrl: string;
  department: string;
}

export interface Subtask {
  id: string;
  title: string;
  completed: boolean;
  assigneeId?: string;
  createdAt: string;
}

export interface Attachment {
  id: string;
  name: string;
  kind: 'file' | 'link';
  mimeType: string;
  sizeBytes: number;
  url: string;
  uploadedBy: string;
  createdAt: string;
}

export interface CommentItem {
  id: string;
  authorId: string;
  body: string;
  mentions: string[];
  createdAt: string;
}

export interface ActivityEntry {
  id: string;
  actorId: string;
  summary: string;
  createdAt: string;
}

export interface Task {
  id: string;
  key: string;
  title: string;
  description: string;
  status: TaskStatus;
  priority: TaskPriority;
  urgency: number; // 1..5
  impact: number; // 1..5
  tags: string[];
  assigneeId: string;
  reporterId: string;
  startDate: string; // YYYY-MM-DD
  dueDate: string; // YYYY-MM-DD
  estimatedHours: number;
  subtasks: Subtask[];
  attachments: Attachment[];
  comments: CommentItem[];
  activity: ActivityEntry[];
  createdAt: string;
  updatedAt: string;
  completedAt?: string;
}

export interface NotificationItem {
  id: string;
  type: 'overdue' | 'due_soon' | 'assigned' | 'mention' | 'review';
  taskId: string;
  taskKey: string;
  title: string;
  message: string;
  recipientId: string | 'all';
  readBy: string[];
  createdAt: string;
  severity: 'critical' | 'warning' | 'info';
}

export interface ReportsSummary {
  totalTasks: number;
  completedTasks: number;
  inProgressTasks: number;
  inReviewTasks: number;
  overdueTasks: number;
  dueSoonTasks: number;
  completionRate: number;
  onTimeRate: number;
  totalSubtasks: number;
  completedSubtasks: number;
  byStatus: { status: TaskStatus; label: string; count: number; color: string }[];
  byPriority: { priority: TaskPriority; label: string; count: number; color: string }[];
  byMember: {
    userId: string;
    name: string;
    role: UserRole;
    avatarUrl: string;
    assigned: number;
    completed: number;
    inProgress: number;
    overdue: number;
    hours: number;
  }[];
  weeklyTrend: { week: string; created: number; completed: number }[];
  byTag: { tag: string; count: number; completed: number }[];
}

export interface WorkspaceSnapshot {
  currentUser: TeamMember;
  users: TeamMember[];
  tasks: Task[];
  notifications: NotificationItem[];
  reports: ReportsSummary;
}

export type ActiveView =
  | 'overview'
  | 'list'
  | 'kanban'
  | 'calendar'
  | 'gantt'
  | 'matrix'
  | 'reports'
  | 'team';

export const STATUS_META: Record<
  TaskStatus,
  { label: string; short: string; color: string; dotClass: string; textClass: string; bgSoftClass: string }
> = {
  backlog: {
    label: 'Backlog',
    short: 'Backlog',
    color: '#64748B',
    dotClass: 'bg-slate-400',
    textClass: 'text-slate-600 dark:text-slate-400',
    bgSoftClass: 'bg-slate-100 dark:bg-slate-800/70',
  },
  todo: {
    label: 'To Do',
    short: 'To Do',
    color: '#475569',
    dotClass: 'bg-slate-600',
    textClass: 'text-slate-700 dark:text-slate-300',
    bgSoftClass: 'bg-slate-100 dark:bg-slate-800',
  },
  in_progress: {
    label: 'In Progress',
    short: 'Active',
    color: '#1D4ED8',
    dotClass: 'bg-blue-700',
    textClass: 'text-blue-700 dark:text-blue-400',
    bgSoftClass: 'bg-blue-50 dark:bg-blue-950/50',
  },
  in_review: {
    label: 'In Review',
    short: 'Review',
    color: '#D97706',
    dotClass: 'bg-amber-600',
    textClass: 'text-amber-700 dark:text-amber-400',
    bgSoftClass: 'bg-amber-50 dark:bg-amber-950/50',
  },
  done: {
    label: 'Done',
    short: 'Done',
    color: '#16A34A',
    dotClass: 'bg-emerald-600',
    textClass: 'text-emerald-700 dark:text-emerald-400',
    bgSoftClass: 'bg-emerald-50 dark:bg-emerald-950/50',
  },
};

export const PRIORITY_META: Record<
  TaskPriority,
  { label: string; rank: number; color: string; textClass: string }
> = {
  urgent: { label: 'Urgent', rank: 4, color: '#DC2626', textClass: 'text-red-700 dark:text-red-400' },
  high: { label: 'High', rank: 3, color: '#D97706', textClass: 'text-amber-700 dark:text-amber-400' },
  medium: { label: 'Medium', rank: 2, color: '#1D4ED8', textClass: 'text-blue-700 dark:text-blue-400' },
  low: { label: 'Low', rank: 1, color: '#64748B', textClass: 'text-slate-600 dark:text-slate-400' },
};

export const ALL_STATUSES: TaskStatus[] = ['backlog', 'todo', 'in_progress', 'in_review', 'done'];
export const ALL_PRIORITIES: TaskPriority[] = ['urgent', 'high', 'medium', 'low'];
export const AVAILABLE_TAGS = ['Engineering', 'Design', 'Product', 'QA', 'Operations', 'Security', 'Docs'];
