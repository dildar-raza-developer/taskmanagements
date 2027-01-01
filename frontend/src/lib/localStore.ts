import type {
  Attachment,
  NotificationItem,
  ReportsSummary,
  Task,
  TaskPriority,
  TaskStatus,
  TeamMember,
  WorkspaceSnapshot,
} from '../types';
import { getTodayStr } from './dateUtils';

const STORAGE_KEY = 'tasky_workspace_v1';

interface LocalDatabase {
  nextTaskNumber: number;
  users: TeamMember[];
  tasks: Task[];
  notifications: NotificationItem[];
}

function isoDaysOffset(days: number, hour = 10): string {
  const base = new Date();
  base.setUTCHours(hour, 0, 0, 0);
  base.setUTCDate(base.getUTCDate() + days);
  return base.toISOString();
}

function dateOffset(days: number): string {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() + days);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function genId(prefix: string): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().slice(0, 12)
      : Math.random().toString(36).slice(2, 14);
  return `${prefix}-${rand}`;
}

function createSeedData(): LocalDatabase {
  const users: TeamMember[] = [
    {
      id: 'u-maya',
      name: 'Maya Patel',
      title: 'Engineering Manager',
      email: 'maya.patel@tasky.team',
      role: 'manager',
      avatarUrl: '/images/avatar_maya_patel_1798814780029.jpg',
      department: 'Engineering',
    },
    {
      id: 'u-jordan',
      name: 'Jordan Brooks',
      title: 'Senior Product Designer',
      email: 'jordan.brooks@tasky.team',
      role: 'employee',
      avatarUrl: '/images/avatar_jordan_brooks_1798814781136.jpg',
      department: 'Design',
    },
    {
      id: 'u-elena',
      name: 'Elena Kovacs',
      title: 'Frontend Engineer',
      email: 'elena.kovacs@tasky.team',
      role: 'employee',
      avatarUrl: '/images/avatar_elena_kovacs_1798814781856.jpg',
      department: 'Engineering',
    },
    {
      id: 'u-marcus',
      name: 'Marcus Chen',
      title: 'Backend Engineer',
      email: 'marcus.chen@tasky.team',
      role: 'employee',
      avatarUrl: '/images/avatar_marcus_chen_1798814781108.jpg',
      department: 'Engineering',
    },
    {
      id: 'u-priya',
      name: 'Priya Nair',
      title: 'QA & Release Lead',
      email: 'priya.nair@tasky.team',
      role: 'employee',
      avatarUrl: '/images/avatar_priya_nair_1798814781965.jpg',
      department: 'Quality',
    },
  ];

  const tasks: Task[] = [
    {
      id: 't-101',
      key: 'TSK-101',
      title: 'Finalize Q1 billing webhook retry architecture',
      description:
        'Design idempotent retry queues with exponential backoff and dead-letter alerting for subscription renewals. Coordinate payload versioning with customer support.',
      status: 'in_progress',
      priority: 'urgent',
      urgency: 5,
      impact: 5,
      tags: ['Engineering', 'Security'],
      assigneeId: 'u-marcus',
      reporterId: 'u-maya',
      startDate: dateOffset(-6),
      dueDate: dateOffset(-1),
      estimatedHours: 16,
      subtasks: [
        { id: 's-101-1', title: 'Document webhook signature headers', completed: true, assigneeId: 'u-marcus', createdAt: isoDaysOffset(-6) },
        { id: 's-101-2', title: 'Implement exponential backoff worker', completed: true, assigneeId: 'u-marcus', createdAt: isoDaysOffset(-5) },
        { id: 's-101-3', title: 'Add dead-letter inspection endpoint', completed: false, assigneeId: 'u-marcus', createdAt: isoDaysOffset(-3) },
        { id: 's-101-4', title: 'Verify staging replay metrics', completed: false, assigneeId: 'u-priya', createdAt: isoDaysOffset(-2) },
      ],
      attachments: [
        {
          id: 'a-101-1',
          name: 'Webhook Retry RFC',
          kind: 'link',
          mimeType: 'text/html',
          sizeBytes: 0,
          url: 'https://developer.mozilla.org/en-US/docs/Web/API/Fetch_API',
          uploadedBy: 'u-marcus',
          createdAt: isoDaysOffset(-5),
        },
      ],
      comments: [
        {
          id: 'c-101-1',
          authorId: 'u-maya',
          body: '@Marcus Chen please prioritize the dead-letter endpoint today — finance needs replay visibility before Friday close.',
          mentions: ['u-marcus'],
          createdAt: isoDaysOffset(-1, 14),
        },
        {
          id: 'c-101-2',
          authorId: 'u-marcus',
          body: 'On it. Backoff tests are green locally; pushing the inspection route for @Priya Nair this afternoon.',
          mentions: ['u-priya'],
          createdAt: isoDaysOffset(0, 8),
        },
      ],
      activity: [
        { id: 'act-101-1', actorId: 'u-maya', summary: 'Created task and assigned to Marcus Chen', createdAt: isoDaysOffset(-6) },
        { id: 'act-101-2', actorId: 'u-marcus', summary: 'Moved status from To Do to In Progress', createdAt: isoDaysOffset(-5) },
      ],
      createdAt: isoDaysOffset(-6),
      updatedAt: isoDaysOffset(0, 8),
    },
    {
      id: 't-102',
      key: 'TSK-102',
      title: 'Refresh mobile navigation hierarchy and touch targets',
      description:
        'Audit primary thumb-zone actions across small viewports. Ensure all controls meet 44px minimum target sizing with clear active states.',
      status: 'in_review',
      priority: 'high',
      urgency: 4,
      impact: 5,
      tags: ['Design', 'Product'],
      assigneeId: 'u-jordan',
      reporterId: 'u-maya',
      startDate: dateOffset(-5),
      dueDate: dateOffset(1),
      estimatedHours: 12,
      subtasks: [
        { id: 's-102-1', title: 'Audit existing tap targets at 375px', completed: true, assigneeId: 'u-jordan', createdAt: isoDaysOffset(-5) },
        { id: 's-102-2', title: 'Prototype compact drawer transitions', completed: true, assigneeId: 'u-jordan', createdAt: isoDaysOffset(-3) },
        { id: 's-102-3', title: 'Prepare dark mode contrast specs', completed: true, assigneeId: 'u-jordan', createdAt: isoDaysOffset(-1) },
      ],
      attachments: [
        {
          id: 'a-102-1',
          name: 'Mobile Nav Specification',
          kind: 'link',
          mimeType: 'text/html',
          sizeBytes: 0,
          url: 'https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html',
          uploadedBy: 'u-jordan',
          createdAt: isoDaysOffset(-2),
        },
      ],
      comments: [
        {
          id: 'c-102-1',
          authorId: 'u-jordan',
          body: 'All three subtasks are wrapped. Ready for @Maya Patel to review and approve.',
          mentions: ['u-maya'],
          createdAt: isoDaysOffset(0, 9),
        },
      ],
      activity: [
        { id: 'act-102-1', actorId: 'u-maya', summary: 'Created task and assigned to Jordan Brooks', createdAt: isoDaysOffset(-5) },
        { id: 'act-102-2', actorId: 'u-jordan', summary: 'Moved status from In Progress to In Review', createdAt: isoDaysOffset(0, 9) },
      ],
      createdAt: isoDaysOffset(-5),
      updatedAt: isoDaysOffset(0, 9),
    },
    {
      id: 't-103',
      key: 'TSK-103',
      title: 'Implement keyboard shortcuts for task triage',
      description:
        'Add fast keyboard actions inside List and Kanban views so managers and engineers can move status, change priority, and open task inspection without leaving the keyboard.',
      status: 'in_progress',
      priority: 'high',
      urgency: 3,
      impact: 5,
      tags: ['Engineering', 'Product'],
      assigneeId: 'u-elena',
      reporterId: 'u-maya',
      startDate: dateOffset(-3),
      dueDate: dateOffset(4),
      estimatedHours: 14,
      subtasks: [
        { id: 's-103-1', title: 'Add shortcut listener hook with input guard', completed: true, assigneeId: 'u-elena', createdAt: isoDaysOffset(-3) },
        { id: 's-103-2', title: 'Wire quick search focus shortcut (/)', completed: true, assigneeId: 'u-elena', createdAt: isoDaysOffset(-2) },
        { id: 's-103-3', title: 'Build printable shortcut reference popover', completed: false, assigneeId: 'u-elena', createdAt: isoDaysOffset(-1) },
      ],
      attachments: [],
      comments: [],
      activity: [
        { id: 'act-103-1', actorId: 'u-maya', summary: 'Assigned task to Elena Kovacs', createdAt: isoDaysOffset(-3) },
      ],
      createdAt: isoDaysOffset(-3),
      updatedAt: isoDaysOffset(-1, 16),
    },
    {
      id: 't-104',
      key: 'TSK-104',
      title: 'Run cross-browser regression suite for v3.2 release',
      description:
        'Execute end-to-end checks on Chrome, Safari, and Firefox covering CSV exports, drag-and-drop board transitions, file attachments, and role restrictions.',
      status: 'todo',
      priority: 'urgent',
      urgency: 5,
      impact: 4,
      tags: ['QA', 'Operations'],
      assigneeId: 'u-priya',
      reporterId: 'u-maya',
      startDate: dateOffset(-2),
      dueDate: dateOffset(-2),
      estimatedHours: 10,
      subtasks: [
        { id: 's-104-1', title: 'Verify Safari date-picker formatting', completed: true, assigneeId: 'u-priya', createdAt: isoDaysOffset(-2) },
        { id: 's-104-2', title: 'Test Employee vs Manager mutation guards', completed: false, assigneeId: 'u-priya', createdAt: isoDaysOffset(-1) },
        { id: 's-104-3', title: 'Sign off release readiness checklist', completed: false, assigneeId: 'u-maya', createdAt: isoDaysOffset(-1) },
      ],
      attachments: [],
      comments: [],
      activity: [
        { id: 'act-104-1', actorId: 'u-maya', summary: 'Escalated priority to Urgent', createdAt: isoDaysOffset(-1) },
      ],
      createdAt: isoDaysOffset(-4),
      updatedAt: isoDaysOffset(-1, 11),
    },
    {
      id: 't-105',
      key: 'TSK-105',
      title: 'Prepare monthly executive delivery report template',
      description:
        'Standardize KPI blocks showing completion rate, on-time delivery percentage, overdue escalations, and department capacity utilization for leadership reviews.',
      status: 'done',
      priority: 'medium',
      urgency: 2,
      impact: 4,
      tags: ['Product', 'Operations'],
      assigneeId: 'u-maya',
      reporterId: 'u-maya',
      startDate: dateOffset(-12),
      dueDate: dateOffset(-4),
      estimatedHours: 8,
      completedAt: isoDaysOffset(-5),
      subtasks: [
        { id: 's-105-1', title: 'Define on-time completion formula', completed: true, assigneeId: 'u-maya', createdAt: isoDaysOffset(-11) },
        { id: 's-105-2', title: 'Validate CSV column headers with Ops', completed: true, assigneeId: 'u-maya', createdAt: isoDaysOffset(-8) },
      ],
      attachments: [],
      comments: [],
      activity: [{ id: 'act-105-1', actorId: 'u-maya', summary: 'Marked task as Done', createdAt: isoDaysOffset(-5) }],
      createdAt: isoDaysOffset(-12),
      updatedAt: isoDaysOffset(-5),
    },
    {
      id: 't-106',
      key: 'TSK-106',
      title: 'Build CSV export formula-sanitization unit tests',
      description:
        'Cover edge cases where user-entered task titles start with formula characters (=, +, -, @) to keep spreadsheet exports safe.',
      status: 'done',
      priority: 'high',
      urgency: 3,
      impact: 4,
      tags: ['Security', 'QA'],
      assigneeId: 'u-priya',
      reporterId: 'u-maya',
      startDate: dateOffset(-9),
      dueDate: dateOffset(-3),
      estimatedHours: 6,
      completedAt: isoDaysOffset(-3),
      subtasks: [
        { id: 's-106-1', title: 'Write test fixtures for special characters', completed: true, assigneeId: 'u-priya', createdAt: isoDaysOffset(-8) },
        { id: 's-106-2', title: 'Verify Excel and Google Sheets import', completed: true, assigneeId: 'u-priya', createdAt: isoDaysOffset(-4) },
      ],
      attachments: [],
      comments: [],
      activity: [{ id: 'act-106-1', actorId: 'u-maya', summary: 'Approved and moved to Done', createdAt: isoDaysOffset(-3) }],
      createdAt: isoDaysOffset(-9),
      updatedAt: isoDaysOffset(-3),
    },
    {
      id: 't-107',
      key: 'TSK-107',
      title: 'Optimize Gantt timeline horizontal scroll on large boards',
      description:
        'Ensure task bars stay aligned with date columns when switching between Week and Month zoom levels.',
      status: 'in_progress',
      priority: 'medium',
      urgency: 3,
      impact: 3,
      tags: ['Engineering', 'Design'],
      assigneeId: 'u-elena',
      reporterId: 'u-jordan',
      startDate: dateOffset(-1),
      dueDate: dateOffset(6),
      estimatedHours: 10,
      subtasks: [
        { id: 's-107-1', title: 'Pin task name column during scroll', completed: true, assigneeId: 'u-elena', createdAt: isoDaysOffset(-1) },
        { id: 's-107-2', title: 'Highlight weekend bands subtly', completed: false, assigneeId: 'u-elena', createdAt: isoDaysOffset(0) },
      ],
      attachments: [],
      comments: [],
      activity: [{ id: 'act-107-1', actorId: 'u-elena', summary: 'Started implementation', createdAt: isoDaysOffset(-1) }],
      createdAt: isoDaysOffset(-2),
      updatedAt: isoDaysOffset(0),
    },
    {
      id: 't-108',
      key: 'TSK-108',
      title: 'Draft onboarding handbook for new engineering hires',
      description: 'Consolidate local dev setup, PR review standards, sprint ceremonies, and escalation contacts.',
      status: 'backlog',
      priority: 'low',
      urgency: 1,
      impact: 3,
      tags: ['Docs', 'Operations'],
      assigneeId: 'u-maya',
      reporterId: 'u-maya',
      startDate: dateOffset(5),
      dueDate: dateOffset(16),
      estimatedHours: 8,
      subtasks: [
        { id: 's-108-1', title: 'Gather updated repo bootstrap commands', completed: false, assigneeId: 'u-marcus', createdAt: isoDaysOffset(-2) },
        { id: 's-108-2', title: 'Link sprint calendar and standup guide', completed: false, assigneeId: 'u-maya', createdAt: isoDaysOffset(-2) },
      ],
      attachments: [],
      comments: [],
      activity: [{ id: 'act-108-1', actorId: 'u-maya', summary: 'Added task to Backlog', createdAt: isoDaysOffset(-2) }],
      createdAt: isoDaysOffset(-2),
      updatedAt: isoDaysOffset(-2),
    },
    {
      id: 't-109',
      key: 'TSK-109',
      title: 'Audit API rate limits and payload validation schemas',
      description: 'Tighten validation bounds on comment length, subtask count, and attachment file sizes.',
      status: 'in_review',
      priority: 'high',
      urgency: 4,
      impact: 4,
      tags: ['Security', 'Engineering'],
      assigneeId: 'u-marcus',
      reporterId: 'u-maya',
      startDate: dateOffset(-4),
      dueDate: dateOffset(2),
      estimatedHours: 9,
      subtasks: [
        { id: 's-109-1', title: 'Audit attachment MIME allowlist', completed: true, assigneeId: 'u-marcus', createdAt: isoDaysOffset(-3) },
        { id: 's-109-2', title: 'Verify 403 responses on employee delete attempts', completed: true, assigneeId: 'u-priya', createdAt: isoDaysOffset(-1) },
      ],
      attachments: [],
      comments: [],
      activity: [{ id: 'act-109-1', actorId: 'u-marcus', summary: 'Submitted task for Manager review', createdAt: isoDaysOffset(0, 7) }],
      createdAt: isoDaysOffset(-4),
      updatedAt: isoDaysOffset(0, 7),
    },
    {
      id: 't-110',
      key: 'TSK-110',
      title: 'Design empty states for Calendar and Priority Matrix',
      description: 'Create concise empty-state copy and primary actions when active filters yield zero matching tasks.',
      status: 'done',
      priority: 'low',
      urgency: 2,
      impact: 2,
      tags: ['Design', 'Product'],
      assigneeId: 'u-jordan',
      reporterId: 'u-jordan',
      startDate: dateOffset(-10),
      dueDate: dateOffset(-5),
      estimatedHours: 5,
      completedAt: isoDaysOffset(-6),
      subtasks: [
        { id: 's-110-1', title: 'Write concise CTA labels for filtered views', completed: true, assigneeId: 'u-jordan', createdAt: isoDaysOffset(-9) },
      ],
      attachments: [],
      comments: [],
      activity: [{ id: 'act-110-1', actorId: 'u-maya', summary: 'Approved empty-state designs', createdAt: isoDaysOffset(-6) }],
      createdAt: isoDaysOffset(-10),
      updatedAt: isoDaysOffset(-6),
    },
    {
      id: 't-111',
      key: 'TSK-111',
      title: 'Update quarterly customer advisory deck',
      description: 'Incorporate latest sprint velocity metrics, roadmap milestones, and customer feedback themes.',
      status: 'todo',
      priority: 'medium',
      urgency: 4,
      impact: 2,
      tags: ['Product', 'Docs'],
      assigneeId: 'u-jordan',
      reporterId: 'u-maya',
      startDate: dateOffset(0),
      dueDate: dateOffset(2),
      estimatedHours: 6,
      subtasks: [
        { id: 's-111-1', title: 'Pull completion trend chart snapshot', completed: false, assigneeId: 'u-jordan', createdAt: isoDaysOffset(-1) },
        { id: 's-111-2', title: 'Draft roadmap timeline slide', completed: false, assigneeId: 'u-maya', createdAt: isoDaysOffset(-1) },
      ],
      attachments: [],
      comments: [],
      activity: [{ id: 'act-111-1', actorId: 'u-maya', summary: 'Assigned task to Jordan Brooks', createdAt: isoDaysOffset(-1) }],
      createdAt: isoDaysOffset(-1),
      updatedAt: isoDaysOffset(-1),
    },
    {
      id: 't-112',
      key: 'TSK-112',
      title: 'Set up automated nightly database snapshot verification',
      description: 'Schedule integrity checks on exported backup files and confirm zero truncation errors.',
      status: 'todo',
      priority: 'medium',
      urgency: 2,
      impact: 5,
      tags: ['Engineering', 'Operations'],
      assigneeId: 'u-marcus',
      reporterId: 'u-maya',
      startDate: dateOffset(2),
      dueDate: dateOffset(10),
      estimatedHours: 11,
      subtasks: [
        { id: 's-112-1', title: 'Define checksum verification format', completed: false, assigneeId: 'u-marcus', createdAt: isoDaysOffset(-1) },
        { id: 's-112-2', title: 'Document restore drill steps', completed: false, assigneeId: 'u-priya', createdAt: isoDaysOffset(-1) },
      ],
      attachments: [],
      comments: [],
      activity: [{ id: 'act-112-1', actorId: 'u-maya', summary: 'Scheduled for next sprint week', createdAt: isoDaysOffset(-1) }],
      createdAt: isoDaysOffset(-1),
      updatedAt: isoDaysOffset(-1),
    },
    {
      id: 't-113',
      key: 'TSK-113',
      title: 'Polish Kanban card drag preview and drop indicators',
      description: 'Improve visual feedback while dragging cards between workflow columns.',
      status: 'done',
      priority: 'medium',
      urgency: 3,
      impact: 3,
      tags: ['Design', 'Engineering'],
      assigneeId: 'u-elena',
      reporterId: 'u-jordan',
      startDate: dateOffset(-8),
      dueDate: dateOffset(-2),
      estimatedHours: 7,
      completedAt: isoDaysOffset(-2),
      subtasks: [
        { id: 's-113-1', title: 'Test column highlight contrast in dark mode', completed: true, assigneeId: 'u-elena', createdAt: isoDaysOffset(-5) },
      ],
      attachments: [],
      comments: [],
      activity: [{ id: 'act-113-1', actorId: 'u-maya', summary: 'Marked task as Done', createdAt: isoDaysOffset(-2) }],
      createdAt: isoDaysOffset(-8),
      updatedAt: isoDaysOffset(-2),
    },
    {
      id: 't-114',
      key: 'TSK-114',
      title: 'Plan accessibility audit for Q1 reporting tables',
      description: 'Review keyboard navigation, aria labels, contrast ratios, and screen-reader announcements.',
      status: 'backlog',
      priority: 'low',
      urgency: 1,
      impact: 4,
      tags: ['QA', 'Design'],
      assigneeId: 'u-priya',
      reporterId: 'u-maya',
      startDate: dateOffset(7),
      dueDate: dateOffset(19),
      estimatedHours: 9,
      subtasks: [
        { id: 's-114-1', title: 'Check WCAG AA contrast for muted labels', completed: false, assigneeId: 'u-jordan', createdAt: isoDaysOffset(-1) },
      ],
      attachments: [],
      comments: [],
      activity: [{ id: 'act-114-1', actorId: 'u-maya', summary: 'Added task to Backlog', createdAt: isoDaysOffset(-1) }],
      createdAt: isoDaysOffset(-1),
      updatedAt: isoDaysOffset(-1),
    },
  ];

  const notifications: NotificationItem[] = [
    {
      id: 'n-1',
      type: 'overdue',
      taskId: 't-101',
      taskKey: 'TSK-101',
      title: 'Deadline missed',
      message: 'TSK-101 "Finalize Q1 billing webhook retry architecture" was due yesterday.',
      recipientId: 'all',
      readBy: [],
      createdAt: isoDaysOffset(0, 6),
      severity: 'critical',
    },
    {
      id: 'n-2',
      type: 'overdue',
      taskId: 't-104',
      taskKey: 'TSK-104',
      title: 'Overdue release QA',
      message: 'TSK-104 "Run cross-browser regression suite for v3.2 release" is 2 days overdue.',
      recipientId: 'all',
      readBy: [],
      createdAt: isoDaysOffset(-1, 9),
      severity: 'critical',
    },
    {
      id: 'n-3',
      type: 'review',
      taskId: 't-102',
      taskKey: 'TSK-102',
      title: 'Ready for manager review',
      message: 'Jordan Brooks moved TSK-102 to In Review with all subtasks completed.',
      recipientId: 'u-maya',
      readBy: [],
      createdAt: isoDaysOffset(0, 9),
      severity: 'warning',
    },
    {
      id: 'n-4',
      type: 'mention',
      taskId: 't-101',
      taskKey: 'TSK-101',
      title: 'Mentioned in comment',
      message: 'Marcus Chen mentioned @Priya Nair on TSK-101 regarding staging replay metrics.',
      recipientId: 'u-priya',
      readBy: [],
      createdAt: isoDaysOffset(0, 8),
      severity: 'info',
    },
    {
      id: 'n-5',
      type: 'due_soon',
      taskId: 't-109',
      taskKey: 'TSK-109',
      title: 'Due within 48 hours',
      message: 'TSK-109 "Audit API rate limits and payload validation schemas" is due in 2 days.',
      recipientId: 'all',
      readBy: ['u-maya'],
      createdAt: isoDaysOffset(0, 7),
      severity: 'warning',
    },
  ];

  return { nextTaskNumber: 115, users, tasks, notifications };
}

function loadDb(): LocalDatabase {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seed = createSeedData();
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(seed));
      return seed;
    }
    const parsed = JSON.parse(raw) as LocalDatabase;
    if (!parsed || !Array.isArray(parsed.tasks) || !Array.isArray(parsed.users)) {
      const seed = createSeedData();
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(seed));
      return seed;
    }
    return parsed;
  } catch {
    return createSeedData();
  }
}

function saveDb(db: LocalDatabase): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  } catch {
    // ignore storage quota errors
  }
}

function computeReports(db: LocalDatabase): ReportsSummary {
  const today = getTodayStr();
  const soon = dateOffset(2);

  const totalTasks = db.tasks.length;
  const completedTasks = db.tasks.filter((t) => t.status === 'done').length;
  const inProgressTasks = db.tasks.filter((t) => t.status === 'in_progress').length;
  const inReviewTasks = db.tasks.filter((t) => t.status === 'in_review').length;
  const overdueTasks = db.tasks.filter((t) => t.status !== 'done' && t.dueDate < today).length;
  const dueSoonTasks = db.tasks.filter(
    (t) => t.status !== 'done' && t.dueDate >= today && t.dueDate <= soon
  ).length;

  const doneTasks = db.tasks.filter((t) => t.status === 'done');
  const onTimeCount = doneTasks.filter((t) => (t.completedAt || t.updatedAt).slice(0, 10) <= t.dueDate).length;

  const completionRate = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;
  const onTimeRate = doneTasks.length > 0 ? Math.round((onTimeCount / doneTasks.length) * 100) : 100;

  let totalSubtasks = 0;
  let completedSubtasks = 0;
  for (const t of db.tasks) {
    totalSubtasks += t.subtasks.length;
    completedSubtasks += t.subtasks.filter((s) => s.completed).length;
  }

  const byStatus = (
    [
      { status: 'backlog', label: 'Backlog', color: '#94A3B8' },
      { status: 'todo', label: 'To Do', color: '#475569' },
      { status: 'in_progress', label: 'In Progress', color: '#1D4ED8' },
      { status: 'in_review', label: 'In Review', color: '#D97706' },
      { status: 'done', label: 'Done', color: '#16A34A' },
    ] as { status: TaskStatus; label: string; color: string }[]
  ).map((s) => ({ ...s, count: db.tasks.filter((t) => t.status === s.status).length }));

  const byPriority = (
    [
      { priority: 'urgent', label: 'Urgent', color: '#DC2626' },
      { priority: 'high', label: 'High', color: '#D97706' },
      { priority: 'medium', label: 'Medium', color: '#1D4ED8' },
      { priority: 'low', label: 'Low', color: '#64748B' },
    ] as { priority: TaskPriority; label: string; color: string }[]
  ).map((p) => ({ ...p, count: db.tasks.filter((t) => t.priority === p.priority).length }));

  const byMember = db.users.map((u) => {
    const owned = db.tasks.filter((t) => t.assigneeId === u.id);
    return {
      userId: u.id,
      name: u.name,
      role: u.role,
      avatarUrl: u.avatarUrl,
      assigned: owned.length,
      completed: owned.filter((t) => t.status === 'done').length,
      inProgress: owned.filter((t) => t.status === 'in_progress' || t.status === 'in_review').length,
      overdue: owned.filter((t) => t.status !== 'done' && t.dueDate < today).length,
      hours: owned.reduce((acc, t) => acc + (t.status !== 'done' ? t.estimatedHours : 0), 0),
    };
  });

  const weeklyTrend = [];
  for (let w = 5; w >= 0; w--) {
    const startStr = dateOffset(-(w * 7 + 6));
    const endStr = dateOffset(-(w * 7));
    const labelDate = new Date();
    labelDate.setDate(labelDate.getDate() - w * 7);
    weeklyTrend.push({
      week: labelDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
      created: db.tasks.filter((t) => t.createdAt.slice(0, 10) >= startStr && t.createdAt.slice(0, 10) <= endStr).length,
      completed: db.tasks.filter((t) => t.completedAt && t.completedAt.slice(0, 10) >= startStr && t.completedAt.slice(0, 10) <= endStr).length,
    });
  }

  const tagMap = new Map<string, { count: number; completed: number }>();
  for (const t of db.tasks) {
    for (const tag of t.tags) {
      const prev = tagMap.get(tag) || { count: 0, completed: 0 };
      tagMap.set(tag, { count: prev.count + 1, completed: prev.completed + (t.status === 'done' ? 1 : 0) });
    }
  }
  const byTag = Array.from(tagMap.entries())
    .map(([tag, stats]) => ({ tag, ...stats }))
    .sort((a, b) => b.count - a.count);

  return {
    totalTasks,
    completedTasks,
    inProgressTasks,
    inReviewTasks,
    overdueTasks,
    dueSoonTasks,
    completionRate,
    onTimeRate,
    totalSubtasks,
    completedSubtasks,
    byStatus,
    byPriority,
    byMember,
    weeklyTrend,
    byTag,
  };
}

function canEdit(user: TeamMember, task: Task): boolean {
  return user.role === 'manager' || task.assigneeId === user.id || task.reporterId === user.id;
}

function escapeCsvCell(value: unknown): string {
  let text = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}

let activeUserId = 'u-maya';

function getCurrentUser(db: LocalDatabase): TeamMember {
  return db.users.find((u) => u.id === activeUserId) || db.users[0];
}

function pushNotification(
  db: LocalDatabase,
  params: {
    type: NotificationItem['type'];
    task: Task;
    title: string;
    message: string;
    recipientId: string | 'all';
    severity: NotificationItem['severity'];
  }
) {
  db.notifications.unshift({
    id: genId('n'),
    type: params.type,
    taskId: params.task.id,
    taskKey: params.task.key,
    title: params.title,
    message: params.message,
    recipientId: params.recipientId,
    readBy: [],
    createdAt: new Date().toISOString(),
    severity: params.severity,
  });
  if (db.notifications.length > 60) db.notifications = db.notifications.slice(0, 60);
}

export const localStore = {
  createSession(userId: string) {
    const db = loadDb();
    const user = db.users.find((u) => u.id === userId);
    if (!user) throw new Error('Team member not found');
    activeUserId = user.id;
    return { token: `local-${genId('sess')}`, currentUser: user };
  },

  fetchWorkspace(): WorkspaceSnapshot {
    const db = loadDb();
    return {
      currentUser: getCurrentUser(db),
      users: db.users,
      tasks: db.tasks,
      notifications: db.notifications,
      reports: computeReports(db),
    };
  },

  createTask(payload: {
    title: string;
    description?: string;
    status?: TaskStatus;
    priority?: TaskPriority;
    urgency?: number;
    impact?: number;
    tags?: string[];
    assigneeId?: string;
    startDate?: string;
    dueDate?: string;
    estimatedHours?: number;
    subtasks?: { title: string; completed?: boolean }[];
  }) {
    const db = loadDb();
    const user = getCurrentUser(db);
    const targetAssigneeId = payload.assigneeId || user.id;
    if (user.role !== 'manager' && targetAssigneeId !== user.id) {
      throw new Error('Only managers can assign new tasks to other team members');
    }
    if (user.role !== 'manager' && payload.status === 'done') {
      throw new Error('Only managers can create tasks directly in Done status');
    }
    const today = getTodayStr();
    const startDate = payload.startDate || today;
    const dueDate = payload.dueDate && payload.dueDate >= startDate ? payload.dueDate : startDate;
    const now = new Date().toISOString();
    const key = `TSK-${db.nextTaskNumber++}`;
    const assigneeName = db.users.find((u) => u.id === targetAssigneeId)?.name || 'team';

    const task: Task = {
      id: genId('t'),
      key,
      title: payload.title.trim(),
      description: (payload.description || '').trim(),
      status: payload.status || 'todo',
      priority: payload.priority || 'medium',
      urgency: payload.urgency ?? 3,
      impact: payload.impact ?? 3,
      tags: payload.tags && payload.tags.length > 0 ? payload.tags : ['Product'],
      assigneeId: targetAssigneeId,
      reporterId: user.id,
      startDate,
      dueDate,
      estimatedHours: payload.estimatedHours ?? 4,
      subtasks: (payload.subtasks || []).map((st) => ({
        id: genId('s'),
        title: st.title.trim(),
        completed: Boolean(st.completed),
        assigneeId: targetAssigneeId,
        createdAt: now,
      })),
      attachments: [],
      comments: [],
      activity: [{ id: genId('act'), actorId: user.id, summary: `Created task and assigned to ${assigneeName}`, createdAt: now }],
      createdAt: now,
      updatedAt: now,
      completedAt: payload.status === 'done' ? now : undefined,
    };

    db.tasks.unshift(task);
    if (targetAssigneeId !== user.id) {
      pushNotification(db, {
        type: 'assigned',
        task,
        title: 'New task assigned',
        message: `${user.name} assigned ${task.key} "${task.title}" to you.`,
        recipientId: targetAssigneeId,
        severity: task.priority === 'urgent' ? 'critical' : 'info',
      });
    }
    saveDb(db);
    return { task, reports: computeReports(db), notifications: db.notifications };
  },

  updateTask(taskId: string, patch: Omit<Partial<Task>, 'subtasks'>) {
    const db = loadDb();
    const user = getCurrentUser(db);
    const task = db.tasks.find((t) => t.id === taskId);
    if (!task) throw new Error('Task not found');
    if (!canEdit(user, task)) throw new Error('You can only edit tasks assigned to or created by you');

    const changes: string[] = [];
    if (patch.assigneeId !== undefined && patch.assigneeId !== task.assigneeId) {
      if (user.role !== 'manager') throw new Error('Only managers can reassign tasks');
      const next = db.users.find((u) => u.id === patch.assigneeId);
      if (!next) throw new Error('Assignee not found');
      task.assigneeId = next.id;
      changes.push(`Reassigned to ${next.name}`);
    }
    if (patch.status !== undefined && patch.status !== task.status) {
      if (user.role !== 'manager' && patch.status === 'done') {
        throw new Error('Employees should move tasks to In Review for manager approval before marking Done');
      }
      const oldStatus = task.status;
      task.status = patch.status;
      changes.push(`Changed status from ${oldStatus.replace('_', ' ')} to ${patch.status.replace('_', ' ')}`);
      if (patch.status === 'done') task.completedAt = new Date().toISOString();
      else if (oldStatus === 'done') task.completedAt = undefined;
      if (patch.status === 'in_review' && user.role !== 'manager') {
        for (const mgr of db.users.filter((u) => u.role === 'manager')) {
          pushNotification(db, {
            type: 'review',
            task,
            title: 'Ready for manager review',
            message: `${user.name} moved ${task.key} "${task.title}" to In Review.`,
            recipientId: mgr.id,
            severity: 'warning',
          });
        }
      }
    }
    if (patch.title !== undefined && patch.title !== task.title) {
      task.title = patch.title;
      changes.push('Updated title');
    }
    if (patch.description !== undefined && patch.description !== task.description) {
      task.description = patch.description;
      changes.push('Updated description');
    }
    if (patch.priority !== undefined && patch.priority !== task.priority) {
      task.priority = patch.priority;
      changes.push(`Set priority to ${patch.priority}`);
    }
    if (patch.urgency !== undefined) task.urgency = patch.urgency;
    if (patch.impact !== undefined) task.impact = patch.impact;
    if (patch.tags !== undefined) task.tags = patch.tags;
    if (patch.estimatedHours !== undefined) task.estimatedHours = patch.estimatedHours;
    if (patch.startDate !== undefined) {
      task.startDate = patch.startDate;
      if (task.dueDate < task.startDate) task.dueDate = task.startDate;
    }
    if (patch.dueDate !== undefined) {
      task.dueDate = patch.dueDate;
      if (task.startDate > task.dueDate) task.startDate = task.dueDate;
    }
    const now = new Date().toISOString();
    task.updatedAt = now;
    if (changes.length > 0) {
      task.activity.unshift({ id: genId('act'), actorId: user.id, summary: changes.join(' · '), createdAt: now });
    }
    saveDb(db);
    return { task, reports: computeReports(db), notifications: db.notifications };
  },

  deleteTask(taskId: string) {
    const db = loadDb();
    const user = getCurrentUser(db);
    if (user.role !== 'manager') throw new Error('Only managers can delete tasks');
    const idx = db.tasks.findIndex((t) => t.id === taskId);
    if (idx === -1) throw new Error('Task not found');
    const [removed] = db.tasks.splice(idx, 1);
    db.notifications = db.notifications.filter((n) => n.taskId !== removed.id);
    saveDb(db);
    return { deletedId: removed.id, reports: computeReports(db), notifications: db.notifications };
  },

  bulkUpdateTasks(payload: { taskIds: string[]; status?: TaskStatus; priority?: TaskPriority; assigneeId?: string }) {
    const db = loadDb();
    const user = getCurrentUser(db);
    if (user.role !== 'manager') throw new Error('Only managers can perform bulk task updates');
    const now = new Date().toISOString();
    const updated: Task[] = [];
    for (const id of payload.taskIds) {
      const task = db.tasks.find((t) => t.id === id);
      if (!task) continue;
      if (payload.status) {
        task.status = payload.status;
        task.completedAt = payload.status === 'done' ? now : undefined;
      }
      if (payload.priority) task.priority = payload.priority;
      if (payload.assigneeId) task.assigneeId = payload.assigneeId;
      task.updatedAt = now;
      task.activity.unshift({ id: genId('act'), actorId: user.id, summary: 'Updated via bulk action', createdAt: now });
      updated.push(task);
    }
    saveDb(db);
    return { tasks: updated, reports: computeReports(db), notifications: db.notifications };
  },

  addSubtask(taskId: string, title: string, assigneeId?: string) {
    const db = loadDb();
    const user = getCurrentUser(db);
    const task = db.tasks.find((t) => t.id === taskId);
    if (!task) throw new Error('Task not found');
    if (!canEdit(user, task)) throw new Error('You cannot add subtasks to this task');
    const now = new Date().toISOString();
    task.subtasks.push({ id: genId('s'), title: title.trim(), completed: false, assigneeId: assigneeId || task.assigneeId, createdAt: now });
    task.updatedAt = now;
    saveDb(db);
    return { task, reports: computeReports(db) };
  },

  updateSubtask(taskId: string, subtaskId: string, patch: { title?: string; completed?: boolean; assigneeId?: string }) {
    const db = loadDb();
    const user = getCurrentUser(db);
    const task = db.tasks.find((t) => t.id === taskId);
    if (!task) throw new Error('Task not found');
    if (!canEdit(user, task)) throw new Error('You cannot edit subtasks on this task');
    const st = task.subtasks.find((s) => s.id === subtaskId);
    if (!st) throw new Error('Subtask not found');
    if (patch.title !== undefined) st.title = patch.title;
    if (patch.completed !== undefined) st.completed = patch.completed;
    if (patch.assigneeId !== undefined) st.assigneeId = patch.assigneeId;
    task.updatedAt = new Date().toISOString();
    saveDb(db);
    return { task, reports: computeReports(db) };
  },

  deleteSubtask(taskId: string, subtaskId: string) {
    const db = loadDb();
    const user = getCurrentUser(db);
    const task = db.tasks.find((t) => t.id === taskId);
    if (!task) throw new Error('Task not found');
    if (!canEdit(user, task)) throw new Error('You cannot delete subtasks on this task');
    task.subtasks = task.subtasks.filter((s) => s.id !== subtaskId);
    task.updatedAt = new Date().toISOString();
    saveDb(db);
    return { task, reports: computeReports(db) };
  },

  addComment(taskId: string, body: string) {
    const db = loadDb();
    const user = getCurrentUser(db);
    const task = db.tasks.find((t) => t.id === taskId);
    if (!task) throw new Error('Task not found');
    const lower = body.toLowerCase();
    const mentions = db.users
      .filter((u) => lower.includes(`@${u.name.toLowerCase()}`) || lower.includes(`@${u.name.split(' ')[0].toLowerCase()}`))
      .map((u) => u.id);
    const now = new Date().toISOString();
    task.comments.push({ id: genId('c'), authorId: user.id, body: body.trim(), mentions, createdAt: now });
    task.activity.unshift({ id: genId('act'), actorId: user.id, summary: 'Posted a comment', createdAt: now });
    task.updatedAt = now;
    for (const rid of mentions) {
      if (rid !== user.id) {
        pushNotification(db, {
          type: 'mention',
          task,
          title: 'Mentioned in comment',
          message: `${user.name} mentioned you on ${task.key}: "${body.slice(0, 72)}"`,
          recipientId: rid,
          severity: 'info',
        });
      }
    }
    saveDb(db);
    return { task, notifications: db.notifications };
  },

  addLinkAttachment(taskId: string, name: string, url: string) {
    const db = loadDb();
    const user = getCurrentUser(db);
    const task = db.tasks.find((t) => t.id === taskId);
    if (!task) throw new Error('Task not found');
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      throw new Error('Provide a valid http:// or https:// URL');
    }
    const now = new Date().toISOString();
    const attachment: Attachment = {
      id: genId('att'),
      name: name.trim().slice(0, 120),
      kind: 'link',
      mimeType: 'text/html',
      sizeBytes: 0,
      url: parsed.toString(),
      uploadedBy: user.id,
      createdAt: now,
    };
    task.attachments.push(attachment);
    task.activity.unshift({ id: genId('act'), actorId: user.id, summary: `Attached link "${attachment.name}"`, createdAt: now });
    task.updatedAt = now;
    saveDb(db);
    return { task };
  },

  uploadFileAttachment(taskId: string, name: string, mimeType: string, dataBase64: string) {
    const db = loadDb();
    const user = getCurrentUser(db);
    const task = db.tasks.find((t) => t.id === taskId);
    if (!task) throw new Error('Task not found');
    const allowed = new Set(['application/pdf', 'text/plain', 'text/csv', 'application/json', 'image/png', 'image/jpeg', 'image/webp', 'image/gif']);
    if (!allowed.has(mimeType)) {
      throw new Error('Unsupported file type. Use PDF, PNG, JPG, WebP, GIF, TXT, CSV, or JSON.');
    }
    const approxBytes = Math.round((dataBase64.length * 3) / 4);
    if (approxBytes > 500 * 1024) {
      throw new Error('Connect a live backend (VITE_API_URL) to upload files larger than 500 KB.');
    }
    const now = new Date().toISOString();
    const attachment: Attachment = {
      id: genId('att'),
      name: name.slice(0, 120),
      kind: 'file',
      mimeType,
      sizeBytes: approxBytes,
      url: `data:${mimeType};base64,${dataBase64}`,
      uploadedBy: user.id,
      createdAt: now,
    };
    task.attachments.push(attachment);
    task.activity.unshift({ id: genId('act'), actorId: user.id, summary: `Uploaded file "${attachment.name}"`, createdAt: now });
    task.updatedAt = now;
    saveDb(db);
    return { task };
  },

  deleteAttachment(taskId: string, attachmentId: string) {
    const db = loadDb();
    const user = getCurrentUser(db);
    const task = db.tasks.find((t) => t.id === taskId);
    if (!task) throw new Error('Task not found');
    const att = task.attachments.find((a) => a.id === attachmentId);
    if (!att) throw new Error('Attachment not found');
    if (user.role !== 'manager' && att.uploadedBy !== user.id) {
      throw new Error('Only the uploader or a manager can remove attachments');
    }
    task.attachments = task.attachments.filter((a) => a.id !== attachmentId);
    task.updatedAt = new Date().toISOString();
    saveDb(db);
    return { task };
  },

  markNotificationRead(id: string) {
    const db = loadDb();
    const uid = getCurrentUser(db).id;
    const n = db.notifications.find((item) => item.id === id);
    if (n && !n.readBy.includes(uid)) {
      n.readBy.push(uid);
      saveDb(db);
    }
    return { notifications: db.notifications };
  },

  markAllNotificationsRead() {
    const db = loadDb();
    const uid = getCurrentUser(db).id;
    for (const n of db.notifications) {
      if (!n.readBy.includes(uid)) n.readBy.push(uid);
    }
    saveDb(db);
    return { notifications: db.notifications };
  },

  downloadCsvReport() {
    const db = loadDb();
    const userMap = new Map(db.users.map((u) => [u.id, u.name]));
    const header = ['Key', 'Title', 'Status', 'Priority', 'Urgency', 'Impact', 'Assignee', 'Start Date', 'Due Date', 'Subtasks Completed', 'Subtasks Total', 'Estimated Hours', 'Tags'];
    const rows = db.tasks.map((t) =>
      [
        t.key,
        t.title,
        t.status,
        t.priority,
        t.urgency,
        t.impact,
        userMap.get(t.assigneeId) || 'Unassigned',
        t.startDate,
        t.dueDate,
        t.subtasks.filter((s) => s.completed).length,
        t.subtasks.length,
        t.estimatedHours,
        t.tags.join('; '),
      ]
        .map(escapeCsvCell)
        .join(',')
    );
    const csv = [header.map(escapeCsvCell).join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tasky-report-${getTodayStr()}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  },
};
