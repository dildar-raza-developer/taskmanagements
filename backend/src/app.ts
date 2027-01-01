import crypto from 'crypto';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { z } from 'zod';
import {
  UPLOADS_DIR,
  computeReports,
  getTodayDateString,
  loadDatabase,
  saveDatabase,
  type TaskyDatabase,
} from './store';
import type { Attachment, Task, TaskPriority, TaskStatus, TeamMember } from './types';

const statusSchema = z.enum(['backlog', 'todo', 'in_progress', 'in_review', 'done']);
const prioritySchema = z.enum(['urgent', 'high', 'medium', 'low']);
const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD format');

const createTaskSchema = z.object({
  title: z.string().trim().min(2).max(160),
  description: z.string().trim().max(4000).optional().default(''),
  status: statusSchema.optional().default('todo'),
  priority: prioritySchema.optional().default('medium'),
  urgency: z.number().int().min(1).max(5).optional().default(3),
  impact: z.number().int().min(1).max(5).optional().default(3),
  tags: z.array(z.string().trim().min(1).max(24)).max(6).optional().default(['Product']),
  assigneeId: z.string().trim().min(1).max(64).optional(),
  startDate: dateSchema.optional(),
  dueDate: dateSchema.optional(),
  estimatedHours: z.number().min(0).max(500).optional().default(4),
  subtasks: z
    .array(
      z.object({
        title: z.string().trim().min(1).max(160),
        completed: z.boolean().optional().default(false),
      })
    )
    .max(25)
    .optional()
    .default([]),
});

const updateTaskSchema = z.object({
  title: z.string().trim().min(2).max(160).optional(),
  description: z.string().trim().max(4000).optional(),
  status: statusSchema.optional(),
  priority: prioritySchema.optional(),
  urgency: z.number().int().min(1).max(5).optional(),
  impact: z.number().int().min(1).max(5).optional(),
  tags: z.array(z.string().trim().min(1).max(24)).max(6).optional(),
  assigneeId: z.string().trim().min(1).max(64).optional(),
  startDate: dateSchema.optional(),
  dueDate: dateSchema.optional(),
  estimatedHours: z.number().min(0).max(500).optional(),
});

const subtaskCreateSchema = z.object({
  title: z.string().trim().min(1).max(160),
  assigneeId: z.string().trim().min(1).max(64).optional(),
});

const subtaskUpdateSchema = z.object({
  title: z.string().trim().min(1).max(160).optional(),
  completed: z.boolean().optional(),
  assigneeId: z.string().trim().min(1).max(64).optional(),
});

const commentCreateSchema = z.object({
  body: z.string().trim().min(1).max(1500),
});

const linkAttachmentSchema = z.object({
  name: z.string().trim().min(1).max(120),
  url: z.string().trim().min(1).max(500),
});

const fileAttachmentSchema = z.object({
  name: z.string().trim().min(1).max(120),
  mimeType: z.string().trim().min(1).max(100),
  dataBase64: z.string().min(1).max(2_800_000),
});

const bulkUpdateSchema = z.object({
  taskIds: z.array(z.string().trim().min(1).max(64)).min(1).max(100),
  status: statusSchema.optional(),
  priority: prioritySchema.optional(),
  assigneeId: z.string().trim().min(1).max(64).optional(),
});

const ALLOWED_FILE_MIMES = new Set([
  'application/pdf',
  'text/plain',
  'text/csv',
  'application/json',
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
]);

const MIME_TO_EXT: Record<string, string> = {
  'application/pdf': '.pdf',
  'text/plain': '.txt',
  'text/csv': '.csv',
  'application/json': '.json',
  'image/png': '.png',
  'image/jpeg': '.jpg',
  'image/webp': '.webp',
  'image/gif': '.gif',
};

function isSafeHttpUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function escapeCsvCell(value: unknown): string {
  let text = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(text)) {
    text = `'${text}`;
  }
  return `"${text.replace(/"/g, '""')}"`;
}

function genId(prefix: string): string {
  return `${prefix}-${crypto.randomBytes(6).toString('hex')}`;
}

function parseAllowedOrigins(): string[] {
  const raw = process.env.FRONTEND_ORIGIN || '';
  return raw
    .split(',')
    .map((o) => o.trim().replace(/\/+$/, ''))
    .filter(Boolean);
}

interface AuthedRequest extends Request {
  currentUser?: TeamMember;
  sessionToken?: string;
}

export function createApiApp() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '4mb' }));

  const allowedOrigins = parseAllowedOrigins();

  // Strict origin-allowlist CORS middleware (no wildcard "*" on authenticated endpoints)
  app.use((req, res, next) => {
    const origin = (req.headers.origin || '').replace(/\/+$/, '');
    if (origin && allowedOrigins.length > 0 && allowedOrigins.includes(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PATCH,PUT,DELETE,OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type,Authorization');
      res.setHeader('Access-Control-Expose-Headers', 'Content-Disposition');
    }
    if (req.method === 'OPTIONS') {
      if (origin && allowedOrigins.length > 0 && !allowedOrigins.includes(origin)) {
        res.status(403).end();
        return;
      }
      res.status(204).end();
      return;
    }
    next();
  });

  // In-memory session token store: opaque random Bearer token -> userId
  const sessions = new Map<string, string>();
  const db: TaskyDatabase = loadDatabase();

  function getUserById(userId: string): TeamMember | undefined {
    return db.users.find((u) => u.id === userId);
  }

  function extractMentions(body: string): string[] {
    const lower = body.toLowerCase();
    const ids: string[] = [];
    for (const user of db.users) {
      const firstName = user.name.split(' ')[0].toLowerCase();
      if (lower.includes(`@${user.name.toLowerCase()}`) || lower.includes(`@${firstName}`)) {
        ids.push(user.id);
      }
    }
    return ids;
  }

  function addNotification(params: {
    type: 'overdue' | 'due_soon' | 'assigned' | 'mention' | 'review';
    task: Task;
    title: string;
    message: string;
    recipientId: string | 'all';
    severity: 'critical' | 'warning' | 'info';
  }) {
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
    if (db.notifications.length > 60) {
      db.notifications = db.notifications.slice(0, 60);
    }
  }

  function buildSnapshot(currentUser: TeamMember) {
    return {
      currentUser,
      users: db.users,
      tasks: db.tasks,
      notifications: db.notifications,
      reports: computeReports(db),
    };
  }

  function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
    const header = req.headers.authorization || '';
    const match = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
    if (!match) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }
    const userId = sessions.get(match);
    if (!userId) {
      res.status(401).json({ error: 'Session expired. Please select a team member.' });
      return;
    }
    const user = getUserById(userId);
    if (!user) {
      res.status(401).json({ error: 'User not found' });
      return;
    }
    req.currentUser = user;
    req.sessionToken = match;
    next();
  }

  function canEditTask(user: TeamMember, task: Task): boolean {
    if (user.role === 'manager') return true;
    return task.assigneeId === user.id || task.reporterId === user.id;
  }

  // Health check
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  // Public list of team profiles for session switcher
  app.get('/api/auth/users', (_req, res) => {
    res.json({ users: db.users });
  });

  // Issue an opaque server-verified Bearer token for the selected role/member
  app.post('/api/auth/session', (req, res) => {
    const schema = z.object({ userId: z.string().trim().min(1).max(64) });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Valid userId is required' });
      return;
    }
    const user = getUserById(parsed.data.userId);
    if (!user) {
      res.status(404).json({ error: 'Team member not found' });
      return;
    }
    const authHeader = req.headers.authorization || '';
    if (authHeader.startsWith('Bearer ')) {
      sessions.delete(authHeader.slice(7).trim());
    }
    const token = crypto.randomBytes(24).toString('hex');
    sessions.set(token, user.id);
    res.json({ token, currentUser: user });
  });

  // Workspace bootstrap
  app.get('/api/workspace', requireAuth, (req: AuthedRequest, res) => {
    res.json(buildSnapshot(req.currentUser!));
  });

  // Create task
  app.post('/api/tasks', requireAuth, (req: AuthedRequest, res) => {
    const parsed = createTaskSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid task payload', details: parsed.error.flatten() });
      return;
    }
    const user = req.currentUser!;
    const input = parsed.data;
    const targetAssigneeId = input.assigneeId || user.id;

    if (!getUserById(targetAssigneeId)) {
      res.status(400).json({ error: 'Assignee not found' });
      return;
    }
    if (user.role !== 'manager' && targetAssigneeId !== user.id) {
      res.status(403).json({ error: 'Only managers can assign new tasks to other team members' });
      return;
    }
    if (user.role !== 'manager' && input.status === 'done') {
      res.status(403).json({ error: 'Only managers can create tasks directly in Done status' });
      return;
    }

    const today = getTodayDateString();
    const startDate = input.startDate || today;
    const dueDate = input.dueDate && input.dueDate >= startDate ? input.dueDate : startDate;
    const now = new Date().toISOString();
    const key = `TSK-${db.nextTaskNumber++}`;

    const task: Task = {
      id: genId('t'),
      key,
      title: input.title,
      description: input.description,
      status: input.status as TaskStatus,
      priority: input.priority as TaskPriority,
      urgency: input.urgency,
      impact: input.impact,
      tags: input.tags.length > 0 ? input.tags : ['Product'],
      assigneeId: targetAssigneeId,
      reporterId: user.id,
      startDate,
      dueDate,
      estimatedHours: input.estimatedHours,
      subtasks: input.subtasks.map((st) => ({
        id: genId('s'),
        title: st.title,
        completed: st.completed,
        assigneeId: targetAssigneeId,
        createdAt: now,
      })),
      attachments: [],
      comments: [],
      activity: [
        {
          id: genId('act'),
          actorId: user.id,
          summary: `Created task and assigned to ${getUserById(targetAssigneeId)?.name || 'team'}`,
          createdAt: now,
        },
      ],
      createdAt: now,
      updatedAt: now,
      completedAt: input.status === 'done' ? now : undefined,
    };

    db.tasks.unshift(task);
    if (targetAssigneeId !== user.id) {
      addNotification({
        type: 'assigned',
        task,
        title: 'New task assigned',
        message: `${user.name} assigned ${task.key} "${task.title}" to you.`,
        recipientId: targetAssigneeId,
        severity: task.priority === 'urgent' ? 'critical' : 'info',
      });
    }
    saveDatabase(db);
    res.status(201).json({ task, reports: computeReports(db), notifications: db.notifications });
  });

  // Update task
  app.patch('/api/tasks/:id', requireAuth, (req: AuthedRequest, res) => {
    const parsed = updateTaskSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid update payload', details: parsed.error.flatten() });
      return;
    }
    const user = req.currentUser!;
    const task = db.tasks.find((t) => t.id === req.params.id);
    if (!task) {
      res.status(404).json({ error: 'Task not found' });
      return;
    }
    if (!canEditTask(user, task)) {
      res.status(403).json({ error: 'You can only edit tasks assigned to or created by you' });
      return;
    }

    const patch = parsed.data;
    const changes: string[] = [];

    if (patch.assigneeId !== undefined && patch.assigneeId !== task.assigneeId) {
      if (user.role !== 'manager') {
        res.status(403).json({ error: 'Only managers can reassign tasks' });
        return;
      }
      const newAssignee = getUserById(patch.assigneeId);
      if (!newAssignee) {
        res.status(400).json({ error: 'Assignee not found' });
        return;
      }
      task.assigneeId = newAssignee.id;
      changes.push(`Reassigned to ${newAssignee.name}`);
      if (newAssignee.id !== user.id) {
        addNotification({
          type: 'assigned',
          task,
          title: 'Task reassigned',
          message: `${user.name} reassigned ${task.key} "${task.title}" to you.`,
          recipientId: newAssignee.id,
          severity: task.priority === 'urgent' ? 'critical' : 'info',
        });
      }
    }

    if (patch.status !== undefined && patch.status !== task.status) {
      if (user.role !== 'manager' && patch.status === 'done') {
        res.status(403).json({
          error: 'Employees should move tasks to In Review for manager approval before marking Done',
        });
        return;
      }
      const oldStatus = task.status;
      task.status = patch.status;
      changes.push(`Changed status from ${oldStatus.replace('_', ' ')} to ${patch.status.replace('_', ' ')}`);
      if (patch.status === 'done') {
        task.completedAt = new Date().toISOString();
      } else if (oldStatus === 'done') {
        task.completedAt = undefined;
      }
      if (patch.status === 'in_review' && user.role !== 'manager') {
        const managers = db.users.filter((u) => u.role === 'manager');
        for (const mgr of managers) {
          addNotification({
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
    if (patch.urgency !== undefined && patch.urgency !== task.urgency) {
      task.urgency = patch.urgency;
      changes.push(`Updated urgency to ${patch.urgency}/5`);
    }
    if (patch.impact !== undefined && patch.impact !== task.impact) {
      task.impact = patch.impact;
      changes.push(`Updated impact to ${patch.impact}/5`);
    }
    if (patch.tags !== undefined) {
      task.tags = patch.tags;
    }
    if (patch.estimatedHours !== undefined && patch.estimatedHours !== task.estimatedHours) {
      task.estimatedHours = patch.estimatedHours;
    }
    if (patch.startDate !== undefined && patch.startDate !== task.startDate) {
      task.startDate = patch.startDate;
      if (task.dueDate < task.startDate) {
        task.dueDate = task.startDate;
      }
      changes.push(`Moved start date to ${task.startDate}`);
    }
    if (patch.dueDate !== undefined && patch.dueDate !== task.dueDate) {
      task.dueDate = patch.dueDate;
      if (task.startDate > task.dueDate) {
        task.startDate = task.dueDate;
      }
      changes.push(`Moved due date to ${task.dueDate}`);
    }

    const now = new Date().toISOString();
    task.updatedAt = now;
    if (changes.length > 0) {
      task.activity.unshift({
        id: genId('act'),
        actorId: user.id,
        summary: changes.join(' · '),
        createdAt: now,
      });
      if (task.activity.length > 40) task.activity = task.activity.slice(0, 40);
    }
    saveDatabase(db);
    res.json({ task, reports: computeReports(db), notifications: db.notifications });
  });

  // Delete task (Manager only)
  app.delete('/api/tasks/:id', requireAuth, (req: AuthedRequest, res) => {
    if (req.currentUser!.role !== 'manager') {
      res.status(403).json({ error: 'Only managers can delete tasks' });
      return;
    }
    const idx = db.tasks.findIndex((t) => t.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Task not found' });
      return;
    }
    const [removed] = db.tasks.splice(idx, 1);
    for (const att of removed.attachments) {
      if (att.kind === 'file' && att.url.startsWith('/api/attachments/')) {
        const fileId = path.basename(att.url);
        const target = path.resolve(UPLOADS_DIR, fileId);
        if (target.startsWith(UPLOADS_DIR + path.sep) && fs.existsSync(target)) {
          try {
            fs.unlinkSync(target);
          } catch {
            // ignore cleanup error
          }
        }
      }
    }
    db.notifications = db.notifications.filter((n) => n.taskId !== removed.id);
    saveDatabase(db);
    res.json({ deletedId: removed.id, reports: computeReports(db), notifications: db.notifications });
  });

  // Bulk update (Manager only)
  app.post('/api/tasks/bulk', requireAuth, (req: AuthedRequest, res) => {
    if (req.currentUser!.role !== 'manager') {
      res.status(403).json({ error: 'Only managers can perform bulk task updates' });
      return;
    }
    const parsed = bulkUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid bulk update payload' });
      return;
    }
    const { taskIds, status, priority, assigneeId } = parsed.data;
    if (assigneeId && !getUserById(assigneeId)) {
      res.status(400).json({ error: 'Assignee not found' });
      return;
    }
    const now = new Date().toISOString();
    const updated: Task[] = [];
    for (const id of taskIds) {
      const task = db.tasks.find((t) => t.id === id);
      if (!task) continue;
      if (status) {
        task.status = status;
        task.completedAt = status === 'done' ? now : undefined;
      }
      if (priority) task.priority = priority;
      if (assigneeId) task.assigneeId = assigneeId;
      task.updatedAt = now;
      task.activity.unshift({
        id: genId('act'),
        actorId: req.currentUser!.id,
        summary: 'Updated via bulk action',
        createdAt: now,
      });
      updated.push(task);
    }
    saveDatabase(db);
    res.json({ tasks: updated, reports: computeReports(db), notifications: db.notifications });
  });

  // Subtasks
  app.post('/api/tasks/:id/subtasks', requireAuth, (req: AuthedRequest, res) => {
    const parsed = subtaskCreateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid subtask title' });
      return;
    }
    const task = db.tasks.find((t) => t.id === req.params.id);
    if (!task) {
      res.status(404).json({ error: 'Task not found' });
      return;
    }
    if (!canEditTask(req.currentUser!, task)) {
      res.status(403).json({ error: 'You cannot add subtasks to this task' });
      return;
    }
    if (task.subtasks.length >= 30) {
      res.status(400).json({ error: 'Subtask limit reached (30)' });
      return;
    }
    const now = new Date().toISOString();
    task.subtasks.push({
      id: genId('s'),
      title: parsed.data.title,
      completed: false,
      assigneeId: parsed.data.assigneeId || task.assigneeId,
      createdAt: now,
    });
    task.updatedAt = now;
    saveDatabase(db);
    res.status(201).json({ task, reports: computeReports(db) });
  });

  app.patch('/api/tasks/:id/subtasks/:subtaskId', requireAuth, (req: AuthedRequest, res) => {
    const parsed = subtaskUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid subtask update' });
      return;
    }
    const task = db.tasks.find((t) => t.id === req.params.id);
    if (!task) {
      res.status(404).json({ error: 'Task not found' });
      return;
    }
    if (!canEditTask(req.currentUser!, task)) {
      res.status(403).json({ error: 'You cannot edit subtasks on this task' });
      return;
    }
    const subtask = task.subtasks.find((s) => s.id === req.params.subtaskId);
    if (!subtask) {
      res.status(404).json({ error: 'Subtask not found' });
      return;
    }
    if (parsed.data.title !== undefined) subtask.title = parsed.data.title;
    if (parsed.data.completed !== undefined) subtask.completed = parsed.data.completed;
    if (parsed.data.assigneeId !== undefined) subtask.assigneeId = parsed.data.assigneeId;
    task.updatedAt = new Date().toISOString();
    saveDatabase(db);
    res.json({ task, reports: computeReports(db) });
  });

  app.delete('/api/tasks/:id/subtasks/:subtaskId', requireAuth, (req: AuthedRequest, res) => {
    const task = db.tasks.find((t) => t.id === req.params.id);
    if (!task) {
      res.status(404).json({ error: 'Task not found' });
      return;
    }
    if (!canEditTask(req.currentUser!, task)) {
      res.status(403).json({ error: 'You cannot delete subtasks on this task' });
      return;
    }
    task.subtasks = task.subtasks.filter((s) => s.id !== req.params.subtaskId);
    task.updatedAt = new Date().toISOString();
    saveDatabase(db);
    res.json({ task, reports: computeReports(db) });
  });

  // Comments
  app.post('/api/tasks/:id/comments', requireAuth, (req: AuthedRequest, res) => {
    const parsed = commentCreateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Comment text is required (max 1500 chars)' });
      return;
    }
    const task = db.tasks.find((t) => t.id === req.params.id);
    if (!task) {
      res.status(404).json({ error: 'Task not found' });
      return;
    }
    const user = req.currentUser!;
    const mentions = extractMentions(parsed.data.body);
    const now = new Date().toISOString();

    task.comments.push({
      id: genId('c'),
      authorId: user.id,
      body: parsed.data.body,
      mentions,
      createdAt: now,
    });
    task.activity.unshift({
      id: genId('act'),
      actorId: user.id,
      summary: 'Posted a comment',
      createdAt: now,
    });
    task.updatedAt = now;

    for (const recipientId of mentions) {
      if (recipientId !== user.id) {
        addNotification({
          type: 'mention',
          task,
          title: 'Mentioned in comment',
          message: `${user.name} mentioned you on ${task.key}: "${parsed.data.body.slice(0, 72)}"`,
          recipientId,
          severity: 'info',
        });
      }
    }
    saveDatabase(db);
    res.status(201).json({ task, notifications: db.notifications });
  });

  // Attachments
  app.post('/api/tasks/:id/attachments/link', requireAuth, (req: AuthedRequest, res) => {
    const parsed = linkAttachmentSchema.safeParse(req.body);
    if (!parsed.success || !isSafeHttpUrl(parsed.data.url)) {
      res.status(400).json({ error: 'Provide a valid http:// or https:// URL' });
      return;
    }
    const task = db.tasks.find((t) => t.id === req.params.id);
    if (!task) {
      res.status(404).json({ error: 'Task not found' });
      return;
    }
    if (task.attachments.length >= 20) {
      res.status(400).json({ error: 'Attachment limit reached (20)' });
      return;
    }
    const now = new Date().toISOString();
    const attachment: Attachment = {
      id: genId('att'),
      name: parsed.data.name,
      kind: 'link',
      mimeType: 'text/html',
      sizeBytes: 0,
      url: parsed.data.url,
      uploadedBy: req.currentUser!.id,
      createdAt: now,
    };
    task.attachments.push(attachment);
    task.activity.unshift({
      id: genId('act'),
      actorId: req.currentUser!.id,
      summary: `Attached link "${attachment.name}"`,
      createdAt: now,
    });
    task.updatedAt = now;
    saveDatabase(db);
    res.status(201).json({ task });
  });

  app.post('/api/tasks/:id/attachments/file', requireAuth, (req: AuthedRequest, res) => {
    const parsed = fileAttachmentSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid file upload payload' });
      return;
    }
    if (!ALLOWED_FILE_MIMES.has(parsed.data.mimeType)) {
      res.status(400).json({ error: 'Unsupported file type. Use PDF, PNG, JPG, WebP, GIF, TXT, CSV, or JSON.' });
      return;
    }
    const task = db.tasks.find((t) => t.id === req.params.id);
    if (!task) {
      res.status(404).json({ error: 'Task not found' });
      return;
    }
    if (task.attachments.length >= 20) {
      res.status(400).json({ error: 'Attachment limit reached (20)' });
      return;
    }
    const buffer = Buffer.from(parsed.data.dataBase64, 'base64');
    if (buffer.length === 0 || buffer.length > 2 * 1024 * 1024) {
      res.status(400).json({ error: 'File must be between 1 byte and 2 MB' });
      return;
    }
    const ext = MIME_TO_EXT[parsed.data.mimeType] || '.bin';
    const storedName = `${crypto.randomUUID()}${ext}`;
    const targetPath = path.resolve(UPLOADS_DIR, storedName);
    if (!targetPath.startsWith(UPLOADS_DIR + path.sep)) {
      res.status(400).json({ error: 'Invalid file path' });
      return;
    }
    fs.writeFileSync(targetPath, buffer);

    const now = new Date().toISOString();
    const safeDisplayName = path.basename(parsed.data.name).slice(0, 120);
    const attachment: Attachment = {
      id: genId('att'),
      name: safeDisplayName,
      kind: 'file',
      mimeType: parsed.data.mimeType,
      sizeBytes: buffer.length,
      url: `/api/attachments/${storedName}`,
      uploadedBy: req.currentUser!.id,
      createdAt: now,
    };
    task.attachments.push(attachment);
    task.activity.unshift({
      id: genId('act'),
      actorId: req.currentUser!.id,
      summary: `Uploaded file "${safeDisplayName}"`,
      createdAt: now,
    });
    task.updatedAt = now;
    saveDatabase(db);
    res.status(201).json({ task });
  });

  app.get('/api/attachments/:filename', (req, res) => {
    const safeName = path.basename(req.params.filename);
    if (!/^[a-f0-9-]+\.(pdf|txt|csv|json|png|jpg|webp|gif)$/i.test(safeName)) {
      res.status(400).json({ error: 'Invalid file identifier' });
      return;
    }
    const targetPath = path.resolve(UPLOADS_DIR, safeName);
    if (!targetPath.startsWith(UPLOADS_DIR + path.sep) || !fs.existsSync(targetPath)) {
      res.status(404).json({ error: 'File not found' });
      return;
    }
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Disposition', `attachment; filename="${safeName}"`);
    res.sendFile(targetPath);
  });

  app.delete('/api/tasks/:id/attachments/:attachmentId', requireAuth, (req: AuthedRequest, res) => {
    const task = db.tasks.find((t) => t.id === req.params.id);
    if (!task) {
      res.status(404).json({ error: 'Task not found' });
      return;
    }
    const att = task.attachments.find((a) => a.id === req.params.attachmentId);
    if (!att) {
      res.status(404).json({ error: 'Attachment not found' });
      return;
    }
    if (req.currentUser!.role !== 'manager' && att.uploadedBy !== req.currentUser!.id) {
      res.status(403).json({ error: 'Only the uploader or a manager can remove attachments' });
      return;
    }
    if (att.kind === 'file' && att.url.startsWith('/api/attachments/')) {
      const fileId = path.basename(att.url);
      const target = path.resolve(UPLOADS_DIR, fileId);
      if (target.startsWith(UPLOADS_DIR + path.sep) && fs.existsSync(target)) {
        try {
          fs.unlinkSync(target);
        } catch {
          // ignore cleanup error
        }
      }
    }
    task.attachments = task.attachments.filter((a) => a.id !== att.id);
    task.updatedAt = new Date().toISOString();
    saveDatabase(db);
    res.json({ task });
  });

  // Notifications
  app.post('/api/notifications/read-all', requireAuth, (req: AuthedRequest, res) => {
    const uid = req.currentUser!.id;
    for (const n of db.notifications) {
      if (!n.readBy.includes(uid)) {
        n.readBy.push(uid);
      }
    }
    saveDatabase(db);
    res.json({ notifications: db.notifications });
  });

  app.post('/api/notifications/:id/read', requireAuth, (req: AuthedRequest, res) => {
    const uid = req.currentUser!.id;
    const n = db.notifications.find((item) => item.id === req.params.id);
    if (n && !n.readBy.includes(uid)) {
      n.readBy.push(uid);
      saveDatabase(db);
    }
    res.json({ notifications: db.notifications });
  });

  // CSV Export with formula injection neutralization
  app.get('/api/reports/export', requireAuth, (_req, res) => {
    const header = [
      'Key',
      'Title',
      'Status',
      'Priority',
      'Urgency',
      'Impact',
      'Assignee',
      'Start Date',
      'Due Date',
      'Subtasks Completed',
      'Subtasks Total',
      'Estimated Hours',
      'Tags',
    ];
    const rows = db.tasks.map((t) => {
      const assignee = getUserById(t.assigneeId)?.name || 'Unassigned';
      const doneCount = t.subtasks.filter((s) => s.completed).length;
      return [
        escapeCsvCell(t.key),
        escapeCsvCell(t.title),
        escapeCsvCell(t.status),
        escapeCsvCell(t.priority),
        escapeCsvCell(t.urgency),
        escapeCsvCell(t.impact),
        escapeCsvCell(assignee),
        escapeCsvCell(t.startDate),
        escapeCsvCell(t.dueDate),
        escapeCsvCell(doneCount),
        escapeCsvCell(t.subtasks.length),
        escapeCsvCell(t.estimatedHours),
        escapeCsvCell(t.tags.join('; ')),
      ].join(',');
    });

    const csv = [header.map(escapeCsvCell).join(','), ...rows].join('\n');
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="tasky-report-${getTodayDateString()}.csv"`);
    res.send(csv);
  });

  // Unknown API routes return JSON 404
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found' });
  });

  // Global error handler
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    console.error('Server error:', err instanceof Error ? err.message : 'Unknown error');
    res.status(500).json({ error: 'Internal server error' });
  });

  return app;
}
