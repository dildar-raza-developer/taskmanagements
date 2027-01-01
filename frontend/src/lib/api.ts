import type {
  NotificationItem,
  ReportsSummary,
  Task,
  TaskPriority,
  TaskStatus,
  TeamMember,
  WorkspaceSnapshot,
} from '../types';

const API_BASE_URL = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');

let authToken: string | null = null;

export function setSessionToken(token: string | null) {
  authToken = token;
}

export function getSessionToken(): string | null {
  return authToken;
}

export function resolveApiUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) return path;
  return `${API_BASE_URL}${path.startsWith('/') ? path : `/${path}`}`;
}

export function resolveAssetUrl(url: string): string {
  if (!url) return url;
  if (/^https?:\/\//i.test(url)) return url;
  if (url.startsWith('/api/')) return resolveApiUrl(url);
  return url;
}

async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers || {});
  if (!headers.has('Content-Type') && init.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (authToken) {
    headers.set('Authorization', `Bearer ${authToken}`);
  }

  const res = await fetch(resolveApiUrl(path), { ...init, headers });
  const contentType = res.headers.get('content-type') || '';
  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    if (contentType.includes('application/json')) {
      try {
        const data = await res.json();
        if (data && typeof data.error === 'string') {
          message = data.error;
        }
      } catch {
        // ignore json parse error
      }
    }
    throw new Error(message);
  }
  if (!contentType.includes('application/json')) {
    throw new Error(
      'Backend API URL is not configured or unreachable. Set VITE_API_URL to your deployed backend server URL.'
    );
  }
  return res.json() as Promise<T>;
}

export async function createSession(userId: string): Promise<{ token: string; currentUser: TeamMember }> {
  const data = await apiRequest<{ token: string; currentUser: TeamMember }>('/api/auth/session', {
    method: 'POST',
    body: JSON.stringify({ userId }),
  });
  setSessionToken(data.token);
  return data;
}

export async function fetchWorkspace(): Promise<WorkspaceSnapshot> {
  return apiRequest<WorkspaceSnapshot>('/api/workspace');
}

export interface CreateTaskPayload {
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
}

export async function createTask(payload: CreateTaskPayload) {
  return apiRequest<{ task: Task; reports: ReportsSummary; notifications: NotificationItem[] }>(
    '/api/tasks',
    { method: 'POST', body: JSON.stringify(payload) }
  );
}

export async function updateTask(taskId: string, patch: Partial<CreateTaskPayload>) {
  return apiRequest<{ task: Task; reports: ReportsSummary; notifications: NotificationItem[] }>(
    `/api/tasks/${encodeURIComponent(taskId)}`,
    { method: 'PATCH', body: JSON.stringify(patch) }
  );
}

export async function deleteTask(taskId: string) {
  return apiRequest<{ deletedId: string; reports: ReportsSummary; notifications: NotificationItem[] }>(
    `/api/tasks/${encodeURIComponent(taskId)}`,
    { method: 'DELETE' }
  );
}

export async function bulkUpdateTasks(payload: {
  taskIds: string[];
  status?: TaskStatus;
  priority?: TaskPriority;
  assigneeId?: string;
}) {
  return apiRequest<{ tasks: Task[]; reports: ReportsSummary; notifications: NotificationItem[] }>(
    '/api/tasks/bulk',
    { method: 'POST', body: JSON.stringify(payload) }
  );
}

export async function addSubtask(taskId: string, title: string, assigneeId?: string) {
  return apiRequest<{ task: Task; reports: ReportsSummary }>(
    `/api/tasks/${encodeURIComponent(taskId)}/subtasks`,
    { method: 'POST', body: JSON.stringify({ title, assigneeId }) }
  );
}

export async function updateSubtask(
  taskId: string,
  subtaskId: string,
  patch: { title?: string; completed?: boolean; assigneeId?: string }
) {
  return apiRequest<{ task: Task; reports: ReportsSummary }>(
    `/api/tasks/${encodeURIComponent(taskId)}/subtasks/${encodeURIComponent(subtaskId)}`,
    { method: 'PATCH', body: JSON.stringify(patch) }
  );
}

export async function deleteSubtask(taskId: string, subtaskId: string) {
  return apiRequest<{ task: Task; reports: ReportsSummary }>(
    `/api/tasks/${encodeURIComponent(taskId)}/subtasks/${encodeURIComponent(subtaskId)}`,
    { method: 'DELETE' }
  );
}

export async function addComment(taskId: string, body: string) {
  return apiRequest<{ task: Task; notifications: NotificationItem[] }>(
    `/api/tasks/${encodeURIComponent(taskId)}/comments`,
    { method: 'POST', body: JSON.stringify({ body }) }
  );
}

export async function addLinkAttachment(taskId: string, name: string, url: string) {
  return apiRequest<{ task: Task }>(
    `/api/tasks/${encodeURIComponent(taskId)}/attachments/link`,
    { method: 'POST', body: JSON.stringify({ name, url }) }
  );
}

export async function uploadFileAttachment(
  taskId: string,
  name: string,
  mimeType: string,
  dataBase64: string
) {
  return apiRequest<{ task: Task }>(
    `/api/tasks/${encodeURIComponent(taskId)}/attachments/file`,
    { method: 'POST', body: JSON.stringify({ name, mimeType, dataBase64 }) }
  );
}

export async function deleteAttachment(taskId: string, attachmentId: string) {
  return apiRequest<{ task: Task }>(
    `/api/tasks/${encodeURIComponent(taskId)}/attachments/${encodeURIComponent(attachmentId)}`,
    { method: 'DELETE' }
  );
}

export async function markNotificationRead(id: string) {
  return apiRequest<{ notifications: NotificationItem[] }>(
    `/api/notifications/${encodeURIComponent(id)}/read`,
    { method: 'POST' }
  );
}

export async function markAllNotificationsRead() {
  return apiRequest<{ notifications: NotificationItem[] }>('/api/notifications/read-all', {
    method: 'POST',
  });
}

export async function downloadCsvReport(): Promise<void> {
  const headers: Record<string, string> = {};
  if (authToken) headers.Authorization = `Bearer ${authToken}`;
  const res = await fetch(resolveApiUrl('/api/reports/export'), { headers });
  if (!res.ok) {
    throw new Error('Could not export report CSV');
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `tasky-report-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
