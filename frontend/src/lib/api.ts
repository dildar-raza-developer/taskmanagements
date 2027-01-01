import type {
  NotificationItem,
  ReportsSummary,
  Task,
  TaskPriority,
  TaskStatus,
  TeamMember,
  WorkspaceSnapshot,
} from '../types';
import { localStore } from './localStore';

const API_BASE_URL = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');

let authToken: string | null = null;
let backendMode: 'unknown' | 'remote' | 'local' = 'unknown';

export function setSessionToken(token: string | null) {
  authToken = token;
}

export function getSessionToken(): string | null {
  return authToken;
}

export function enableLocalMode() {
  backendMode = 'local';
}

export function resetBackendDetection() {
  backendMode = 'unknown';
}

export function isUsingLocalMode(): boolean {
  return backendMode === 'local';
}

export function resolveApiUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) return path;
  return `${API_BASE_URL}${path.startsWith('/') ? path : `/${path}`}`;
}

export function resolveAssetUrl(url: string): string {
  if (!url) return url;
  if (/^https?:\/\//i.test(url) || url.startsWith('data:')) return url;
  if (url.startsWith('/api/')) return resolveApiUrl(url);
  return url;
}

async function detectBackendMode(): Promise<'remote' | 'local'> {
  if (backendMode !== 'unknown') return backendMode;

  try {
    const res = await fetch(resolveApiUrl('/api/health'), { method: 'GET' });
    const contentType = res.headers.get('content-type') || '';
    if (res.ok && contentType.includes('application/json')) {
      const payload = await res.json();
      if (payload && payload.ok === true) {
        backendMode = 'remote';
        return 'remote';
      }
    }
    // Static hosts (such as Vercel without a separate Node.js backend) return
    // HTML (index.html), 404, or 405 for /api/health — use browser storage mode
    // so we never trigger a POST 405 error.
    if (!API_BASE_URL || res.status === 404 || res.status === 405 || contentType.includes('text/html')) {
      backendMode = 'local';
      return 'local';
    }
    backendMode = 'remote';
    return 'remote';
  } catch {
    // If VITE_API_URL is empty (standalone frontend deploy), default cleanly to local mode.
    if (!API_BASE_URL) {
      backendMode = 'local';
      return 'local';
    }
    throw new Error(
      `Could not reach backend server at ${API_BASE_URL}. Check that your backend is running and allows this origin in FRONTEND_ORIGIN.`
    );
  }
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
    const err = new Error(message) as Error & { status?: number };
    err.status = res.status;
    throw err;
  }
  if (!contentType.includes('application/json')) {
    const err = new Error('Server returned HTML instead of JSON.') as Error & { isNonJson?: boolean };
    err.isNonJson = true;
    throw err;
  }
  return res.json() as Promise<T>;
}

export async function createSession(userId: string): Promise<{ token: string; currentUser: TeamMember }> {
  const mode = await detectBackendMode();
  if (mode === 'local') {
    const res = localStore.createSession(userId);
    setSessionToken(res.token);
    return res;
  }

  try {
    const data = await apiRequest<{ token: string; currentUser: TeamMember }>('/api/auth/session', {
      method: 'POST',
      body: JSON.stringify({ userId }),
    });
    setSessionToken(data.token);
    return data;
  } catch (err) {
    const status = (err as { status?: number }).status;
    const isNonJson = (err as { isNonJson?: boolean }).isNonJson;
    if (status === 405 || status === 404 || isNonJson) {
      backendMode = 'local';
      const res = localStore.createSession(userId);
      setSessionToken(res.token);
      return res;
    }
    throw err;
  }
}

export async function fetchWorkspace(): Promise<WorkspaceSnapshot> {
  if ((await detectBackendMode()) === 'local') return localStore.fetchWorkspace();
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
  if ((await detectBackendMode()) === 'local') return localStore.createTask(payload);
  return apiRequest<{ task: Task; reports: ReportsSummary; notifications: NotificationItem[] }>(
    '/api/tasks',
    { method: 'POST', body: JSON.stringify(payload) }
  );
}

export async function updateTask(taskId: string, patch: Omit<Partial<CreateTaskPayload>, 'subtasks'>) {
  if ((await detectBackendMode()) === 'local') return localStore.updateTask(taskId, patch);
  return apiRequest<{ task: Task; reports: ReportsSummary; notifications: NotificationItem[] }>(
    `/api/tasks/${encodeURIComponent(taskId)}`,
    { method: 'PATCH', body: JSON.stringify(patch) }
  );
}

export async function deleteTask(taskId: string) {
  if ((await detectBackendMode()) === 'local') return localStore.deleteTask(taskId);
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
  if ((await detectBackendMode()) === 'local') return localStore.bulkUpdateTasks(payload);
  return apiRequest<{ tasks: Task[]; reports: ReportsSummary; notifications: NotificationItem[] }>(
    '/api/tasks/bulk',
    { method: 'POST', body: JSON.stringify(payload) }
  );
}

export async function addSubtask(taskId: string, title: string, assigneeId?: string) {
  if ((await detectBackendMode()) === 'local') return localStore.addSubtask(taskId, title, assigneeId);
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
  if ((await detectBackendMode()) === 'local') return localStore.updateSubtask(taskId, subtaskId, patch);
  return apiRequest<{ task: Task; reports: ReportsSummary }>(
    `/api/tasks/${encodeURIComponent(taskId)}/subtasks/${encodeURIComponent(subtaskId)}`,
    { method: 'PATCH', body: JSON.stringify(patch) }
  );
}

export async function deleteSubtask(taskId: string, subtaskId: string) {
  if ((await detectBackendMode()) === 'local') return localStore.deleteSubtask(taskId, subtaskId);
  return apiRequest<{ task: Task; reports: ReportsSummary }>(
    `/api/tasks/${encodeURIComponent(taskId)}/subtasks/${encodeURIComponent(subtaskId)}`,
    { method: 'DELETE' }
  );
}

export async function addComment(taskId: string, body: string) {
  if ((await detectBackendMode()) === 'local') return localStore.addComment(taskId, body);
  return apiRequest<{ task: Task; notifications: NotificationItem[] }>(
    `/api/tasks/${encodeURIComponent(taskId)}/comments`,
    { method: 'POST', body: JSON.stringify({ body }) }
  );
}

export async function addLinkAttachment(taskId: string, name: string, url: string) {
  if ((await detectBackendMode()) === 'local') return localStore.addLinkAttachment(taskId, name, url);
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
  if ((await detectBackendMode()) === 'local') return localStore.uploadFileAttachment(taskId, name, mimeType, dataBase64);
  return apiRequest<{ task: Task }>(
    `/api/tasks/${encodeURIComponent(taskId)}/attachments/file`,
    { method: 'POST', body: JSON.stringify({ name, mimeType, dataBase64 }) }
  );
}

export async function deleteAttachment(taskId: string, attachmentId: string) {
  if ((await detectBackendMode()) === 'local') return localStore.deleteAttachment(taskId, attachmentId);
  return apiRequest<{ task: Task }>(
    `/api/tasks/${encodeURIComponent(taskId)}/attachments/${encodeURIComponent(attachmentId)}`,
    { method: 'DELETE' }
  );
}

export async function markNotificationRead(id: string) {
  if ((await detectBackendMode()) === 'local') return localStore.markNotificationRead(id);
  return apiRequest<{ notifications: NotificationItem[] }>(
    `/api/notifications/${encodeURIComponent(id)}/read`,
    { method: 'POST' }
  );
}

export async function markAllNotificationsRead() {
  if ((await detectBackendMode()) === 'local') return localStore.markAllNotificationsRead();
  return apiRequest<{ notifications: NotificationItem[] }>('/api/notifications/read-all', {
    method: 'POST',
  });
}

export async function downloadCsvReport(): Promise<void> {
  if ((await detectBackendMode()) === 'local') {
    localStore.downloadCsvReport();
    return;
  }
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
