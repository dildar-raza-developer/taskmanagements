import { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  Link2,
  Paperclip,
  Plus,
  Send,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  ALL_PRIORITIES,
  ALL_STATUSES,
  AVAILABLE_TAGS,
  PRIORITY_META,
  STATUS_META,
  type Task,
  type TaskPriority,
  type TaskStatus,
  type TeamMember,
} from '../types';
import {
  addComment,
  addLinkAttachment,
  addSubtask,
  deleteAttachment,
  deleteSubtask,
  resolveAssetUrl,
  updateSubtask,
  uploadFileAttachment,
} from '../lib/api';
import {
  formatFileSize,
  formatRelativeTime,
  getDeadlineState,
  isSafeLink,
} from '../lib/dateUtils';
import { Avatar } from './Avatar';

interface TaskDrawerProps {
  task: Task | null;
  users: TeamMember[];
  currentUser: TeamMember;
  onClose: () => void;
  onUpdateTask: (taskId: string, patch: Partial<Task>) => Promise<void>;
  onDeleteTask: (taskId: string) => Promise<void>;
  onTaskMutated: (task: Task, notifications?: unknown) => void;
  onNotify: (message: string, tone?: 'success' | 'error') => void;
}

export function TaskDrawer({
  task,
  users,
  currentUser,
  onClose,
  onUpdateTask,
  onDeleteTask,
  onTaskMutated,
  onNotify,
}: TaskDrawerProps) {
  const [titleDraft, setTitleDraft] = useState('');
  const [descDraft, setDescDraft] = useState('');
  const [subtaskDraft, setSubtaskDraft] = useState('');
  const [commentDraft, setCommentDraft] = useState('');
  const [linkName, setLinkName] = useState('');
  const [linkUrl, setLinkUrl] = useState('');
  const [showLinkForm, setShowLinkForm] = useState(false);
  const [tab, setTab] = useState<'comments' | 'activity'>('comments');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (task) {
      setTitleDraft(task.title);
      setDescDraft(task.description);
      setConfirmDelete(false);
      setShowLinkForm(false);
      setSubtaskDraft('');
      setCommentDraft('');
    }
  }, [task?.id]);

  if (!task) return null;

  const isManager = currentUser.role === 'manager';
  const canEdit = isManager || task.assigneeId === currentUser.id || task.reporterId === currentUser.id;
  const userMap = new Map(users.map((u) => [u.id, u]));
  const deadline = getDeadlineState(task.dueDate, task.status);
  const doneSubs = task.subtasks.filter((s) => s.completed).length;
  const allowedStatuses = isManager
    ? ALL_STATUSES
    : ALL_STATUSES.filter((s) => s !== 'done' || task.status === 'done');

  const saveTitle = async () => {
    const trimmed = titleDraft.trim();
    if (!trimmed || trimmed === task.title) {
      setTitleDraft(task.title);
      return;
    }
    try {
      await onUpdateTask(task.id, { title: trimmed });
    } catch (err) {
      setTitleDraft(task.title);
      onNotify(err instanceof Error ? err.message : 'Could not update title', 'error');
    }
  };

  const saveDescription = async () => {
    if (descDraft === task.description) return;
    try {
      await onUpdateTask(task.id, { description: descDraft });
    } catch (err) {
      setDescDraft(task.description);
      onNotify(err instanceof Error ? err.message : 'Could not update description', 'error');
    }
  };

  const handleAddSubtask = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = subtaskDraft.trim();
    if (!clean) return;
    setBusy(true);
    try {
      const res = await addSubtask(task.id, clean, task.assigneeId);
      onTaskMutated(res.task);
      setSubtaskDraft('');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to add subtask', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleToggleSubtask = async (subtaskId: string, completed: boolean) => {
    try {
      const res = await updateSubtask(task.id, subtaskId, { completed });
      onTaskMutated(res.task);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to update subtask', 'error');
    }
  };

  const handleDeleteSubtask = async (subtaskId: string) => {
    try {
      const res = await deleteSubtask(task.id, subtaskId);
      onTaskMutated(res.task);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to remove subtask', 'error');
    }
  };

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    const body = commentDraft.trim();
    if (!body) return;
    setBusy(true);
    try {
      const res = await addComment(task.id, body);
      onTaskMutated(res.task, res.notifications);
      setCommentDraft('');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to post comment', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleAddLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!linkName.trim() || !isSafeLink(linkUrl.trim())) {
      onNotify('Enter a display name and a valid http(s) URL.', 'error');
      return;
    }
    setBusy(true);
    try {
      const res = await addLinkAttachment(task.id, linkName.trim(), linkUrl.trim());
      onTaskMutated(res.task);
      setLinkName('');
      setLinkUrl('');
      setShowLinkForm(false);
      onNotify('Link attached.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to attach link', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      onNotify('Files must be 2 MB or smaller.', 'error');
      return;
    }
    setBusy(true);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Could not read file'));
        reader.readAsDataURL(file);
      });
      const base64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
      const res = await uploadFileAttachment(task.id, file.name, file.type || 'application/octet-stream', base64);
      onTaskMutated(res.task);
      onNotify(`Uploaded ${file.name}`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'File upload failed', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteAttachment = async (attachmentId: string) => {
    try {
      const res = await deleteAttachment(task.id, attachmentId);
      onTaskMutated(res.task);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not remove attachment', 'error');
    }
  };

  const toggleTag = async (tag: string) => {
    if (!canEdit) return;
    const next = task.tags.includes(tag)
      ? task.tags.filter((t) => t !== tag)
      : task.tags.length < 5
      ? [...task.tags, tag]
      : task.tags;
    await onUpdateTask(task.id, { tags: next });
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/35 backdrop-blur-[1px]">
      <div className="flex-1" onClick={onClose} aria-hidden="true" />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label={`Task details for ${task.key}`}
        className="w-full max-w-2xl bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 shadow-2xl h-full flex flex-col"
      >
        {/* Sticky header */}
        <div className="flex items-center justify-between gap-3 px-6 py-3.5 border-b border-slate-200 dark:border-slate-800 shrink-0">
          <div className="flex items-center gap-2.5 text-xs">
            <span className="font-mono tabular-nums font-medium text-slate-600 dark:text-slate-300">
              {task.key}
            </span>
            <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">·</span>
            <span className={`font-medium ${STATUS_META[task.status].textClass}`}>
              {STATUS_META[task.status].label}
            </span>
            {deadline === 'overdue' && (
              <>
                <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">·</span>
                <span className="font-medium text-red-700 dark:text-red-400">Overdue</span>
              </>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            {isManager && task.status === 'in_review' && (
              <button
                type="button"
                onClick={() => onUpdateTask(task.id, { status: 'done' })}
                className="px-2.5 py-1.5 rounded-md bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-medium inline-flex items-center gap-1"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                Approve done
              </button>
            )}
            {!isManager && canEdit && task.status === 'in_progress' && (
              <button
                type="button"
                onClick={() => onUpdateTask(task.id, { status: 'in_review' })}
                className="px-2.5 py-1.5 rounded-md bg-amber-600 hover:bg-amber-700 text-white text-xs font-medium"
              >
                Submit for review
              </button>
            )}
            {isManager && !confirmDelete && (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                aria-label="Delete task"
                className="p-2 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
            {isManager && confirmDelete && (
              <div className="flex items-center gap-1.5 text-xs">
                <button
                  type="button"
                  onClick={() => onDeleteTask(task.id)}
                  className="px-2.5 py-1 rounded bg-red-600 text-white font-medium hover:bg-red-700"
                >
                  Confirm delete
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="px-2 py-1 text-slate-500 hover:text-slate-900 dark:hover:text-slate-200"
                >
                  Cancel
                </button>
              </div>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close drawer"
              className="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Scrollable content */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
          {/* Title & Description */}
          <div>
            <input
              type="text"
              value={titleDraft}
              disabled={!canEdit}
              onChange={(e) => setTitleDraft(e.target.value)}
              onBlur={saveTitle}
              onKeyDown={(e) => {
                if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
              }}
              className="w-full text-xl font-semibold text-slate-900 dark:text-slate-100 bg-transparent border border-transparent focus:border-blue-500 rounded-md px-1 -mx-1 py-0.5 focus:outline-none disabled:opacity-90"
            />
            <textarea
              value={descDraft}
              disabled={!canEdit}
              onChange={(e) => setDescDraft(e.target.value)}
              onBlur={saveDescription}
              rows={3}
              placeholder="Add task details, scope, or acceptance criteria..."
              className="mt-2 w-full text-sm leading-relaxed text-slate-700 dark:text-slate-300 bg-slate-50/70 dark:bg-slate-950/50 border border-slate-200/80 dark:border-slate-800 rounded-lg px-3 py-2 focus:border-blue-600 focus:outline-none"
            />
            {!canEdit && (
              <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                Read-only task fields (assigned to {userMap.get(task.assigneeId)?.name}). You can still add comments and attachments.
              </p>
            )}
          </div>

          {/* Structured metadata grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 py-4 border-y border-slate-100 dark:border-slate-800 text-xs">
            <div>
              <label className="block text-slate-500 dark:text-slate-400 mb-1">Status</label>
              <select
                value={task.status}
                disabled={!canEdit}
                onChange={(e) => onUpdateTask(task.id, { status: e.target.value as TaskStatus })}
                className="w-full rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-slate-900 dark:text-slate-100 disabled:opacity-60"
              >
                {allowedStatuses.map((s) => (
                  <option key={s} value={s}>{STATUS_META[s].label}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-slate-500 dark:text-slate-400 mb-1">Priority</label>
              <select
                value={task.priority}
                disabled={!canEdit}
                onChange={(e) => onUpdateTask(task.id, { priority: e.target.value as TaskPriority })}
                className="w-full rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-slate-900 dark:text-slate-100 disabled:opacity-60"
              >
                {ALL_PRIORITIES.map((p) => (
                  <option key={p} value={p}>{PRIORITY_META[p].label}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-slate-500 dark:text-slate-400 mb-1">Assignee</label>
              <select
                value={task.assigneeId}
                disabled={!isManager}
                onChange={(e) => onUpdateTask(task.id, { assigneeId: e.target.value })}
                className="w-full rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-slate-900 dark:text-slate-100 disabled:opacity-60"
              >
                {users.map((u) => (
                  <option key={u.id} value={u.id}>{u.name}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-slate-500 dark:text-slate-400 mb-1">Start date</label>
              <input
                type="date"
                value={task.startDate}
                disabled={!canEdit}
                onChange={(e) => onUpdateTask(task.id, { startDate: e.target.value })}
                className="w-full rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-slate-900 dark:text-slate-100 tabular-nums disabled:opacity-60"
              />
            </div>

            <div>
              <label className="block text-slate-500 dark:text-slate-400 mb-1">Due date</label>
              <input
                type="date"
                value={task.dueDate}
                min={task.startDate}
                disabled={!canEdit}
                onChange={(e) => onUpdateTask(task.id, { dueDate: e.target.value })}
                className="w-full rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-slate-900 dark:text-slate-100 tabular-nums disabled:opacity-60"
              />
            </div>

            <div>
              <label className="block text-slate-500 dark:text-slate-400 mb-1">Est. hours</label>
              <input
                type="number"
                min={0}
                max={200}
                step={0.5}
                value={task.estimatedHours}
                disabled={!canEdit}
                onChange={(e) => onUpdateTask(task.id, { estimatedHours: Number(e.target.value) })}
                className="w-full rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-slate-900 dark:text-slate-100 tabular-nums disabled:opacity-60"
              />
            </div>

            <div className="col-span-2 sm:col-span-3 flex flex-wrap items-center gap-1.5 pt-1">
              <span className="text-slate-500 dark:text-slate-400 mr-1">Tags:</span>
              {AVAILABLE_TAGS.map((tag) => {
                const active = task.tags.includes(tag);
                return (
                  <button
                    key={tag}
                    type="button"
                    disabled={!canEdit}
                    onClick={() => toggleTag(tag)}
                    className={`px-2 py-0.5 rounded text-[11.5px] border transition-colors ${
                      active
                        ? 'bg-blue-700 text-white border-blue-700'
                        : 'border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 hover:border-slate-400'
                    }`}
                  >
                    {tag}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Subtasks */}
          <section>
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Subtasks
              </h3>
              <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                {doneSubs}/{task.subtasks.length} complete
              </span>
            </div>
            {task.subtasks.length > 0 && (
              <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden mb-3">
                <div
                  className="h-full bg-blue-700 transition-all duration-200"
                  style={{ width: `${Math.round((doneSubs / task.subtasks.length) * 100)}%` }}
                />
              </div>
            )}
            <ul className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg">
              {task.subtasks.map((st) => (
                <li key={st.id} className="flex items-center gap-3 px-3 py-2 text-sm">
                  <input
                    type="checkbox"
                    checked={st.completed}
                    disabled={!canEdit}
                    onChange={(e) => handleToggleSubtask(st.id, e.target.checked)}
                    className="rounded accent-blue-700 shrink-0"
                  />
                  <span
                    className={`flex-1 ${
                      st.completed
                        ? 'line-through text-slate-400 dark:text-slate-500'
                        : 'text-slate-800 dark:text-slate-200'
                    }`}
                  >
                    {st.title}
                  </span>
                  {canEdit && (
                    <button
                      type="button"
                      onClick={() => handleDeleteSubtask(st.id)}
                      aria-label={`Remove ${st.title}`}
                      className="text-slate-400 hover:text-red-600 p-1"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </li>
              ))}
              {task.subtasks.length === 0 && (
                <li className="px-3 py-4 text-xs text-slate-400 text-center">No subtasks yet.</li>
              )}
            </ul>
            {canEdit && (
              <form onSubmit={handleAddSubtask} className="mt-2 flex gap-2">
                <input
                  type="text"
                  value={subtaskDraft}
                  onChange={(e) => setSubtaskDraft(e.target.value)}
                  placeholder="Add a subtask..."
                  className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-sm text-slate-900 dark:text-slate-100"
                />
                <button
                  type="submit"
                  disabled={busy || !subtaskDraft.trim()}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1 disabled:opacity-50"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add
                </button>
              </form>
            )}
          </section>

          {/* Attachments */}
          <section>
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Attachments ({task.attachments.length})
              </h3>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setShowLinkForm((v) => !v)}
                  className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1"
                >
                  <Link2 className="w-3.5 h-3.5" />
                  Add link
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1"
                >
                  <Upload className="w-3.5 h-3.5" />
                  Upload file
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".pdf,.png,.jpg,.jpeg,.webp,.gif,.txt,.csv,.json"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </div>
            </div>

            {showLinkForm && (
              <form onSubmit={handleAddLink} className="mb-3 p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 space-y-2">
                <input
                  type="text"
                  value={linkName}
                  onChange={(e) => setLinkName(e.target.value)}
                  placeholder="Label (e.g., Design spec)"
                  className="w-full rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs"
                />
                <input
                  type="url"
                  value={linkUrl}
                  onChange={(e) => setLinkUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs"
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowLinkForm(false)}
                    className="px-2.5 py-1 text-xs text-slate-500"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={busy}
                    className="px-3 py-1 rounded bg-blue-700 text-white text-xs font-medium"
                  >
                    Save link
                  </button>
                </div>
              </form>
            )}

            <ul className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg">
              {task.attachments.map((att) => (
                <li key={att.id} className="flex items-center justify-between gap-3 px-3 py-2 text-xs">
                  <a
                    href={resolveAssetUrl(att.url)}
                    download={att.kind === 'file' ? att.name : undefined}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-2 min-w-0 flex-1 text-slate-800 dark:text-slate-200 hover:text-blue-700 dark:hover:text-blue-400"
                  >
                    {att.kind === 'link' ? (
                      <ExternalLink className="w-3.5 h-3.5 shrink-0 text-slate-400" />
                    ) : (
                      <Paperclip className="w-3.5 h-3.5 shrink-0 text-slate-400" />
                    )}
                    <span className="truncate font-medium">{att.name}</span>
                    <span className="text-slate-400 tabular-nums shrink-0">{formatFileSize(att.sizeBytes)}</span>
                  </a>
                  {(isManager || att.uploadedBy === currentUser.id) && (
                    <button
                      type="button"
                      onClick={() => handleDeleteAttachment(att.id)}
                      aria-label={`Remove ${att.name}`}
                      className="text-slate-400 hover:text-red-600 p-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </li>
              ))}
              {task.attachments.length === 0 && (
                <li className="px-3 py-3 text-xs text-slate-400 text-center">No files or links shared yet.</li>
              )}
            </ul>
          </section>

          {/* Comments & Activity tabs */}
          <section>
            <div className="flex items-center gap-4 border-b border-slate-200 dark:border-slate-800 mb-4">
              <button
                type="button"
                onClick={() => setTab('comments')}
                className={`pb-2 text-sm font-medium border-b-2 transition-colors ${
                  tab === 'comments'
                    ? 'border-blue-700 text-slate-900 dark:text-slate-100'
                    : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                Comments ({task.comments.length})
              </button>
              <button
                type="button"
                onClick={() => setTab('activity')}
                className={`pb-2 text-sm font-medium border-b-2 transition-colors ${
                  tab === 'activity'
                    ? 'border-blue-700 text-slate-900 dark:text-slate-100'
                    : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                Activity ({task.activity.length})
              </button>
            </div>

            {tab === 'comments' ? (
              <div className="space-y-4">
                <form onSubmit={handleAddComment} className="space-y-2">
                  <textarea
                    value={commentDraft}
                    onChange={(e) => setCommentDraft(e.target.value)}
                    rows={2}
                    placeholder="Write an update or @mention a teammate..."
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-600 focus:outline-none"
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1">
                      {users
                        .filter((u) => u.id !== currentUser.id)
                        .map((u) => (
                          <button
                            key={u.id}
                            type="button"
                            onClick={() =>
                              setCommentDraft((prev) => `${prev}${prev && !prev.endsWith(' ') ? ' ' : ''}@${u.name} `)
                            }
                            className="px-2 py-0.5 rounded text-[11px] text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-blue-50 hover:text-blue-700 dark:hover:bg-blue-950/60"
                          >
                            @{u.name.split(' ')[0]}
                          </button>
                        ))}
                    </div>
                    <button
                      type="submit"
                      disabled={busy || !commentDraft.trim()}
                      className="px-3.5 py-1.5 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-xs font-medium inline-flex items-center gap-1.5 disabled:opacity-50"
                    >
                      <Send className="w-3.5 h-3.5" />
                      Post
                    </button>
                  </div>
                </form>

                <ul className="space-y-3">
                  {task.comments.map((c) => {
                    const author = userMap.get(c.authorId);
                    return (
                      <li key={c.id} className="flex gap-3">
                        <Avatar member={author} size="sm" className="mt-0.5" />
                        <div className="flex-1 min-w-0 rounded-lg border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 px-3.5 py-2.5">
                          <div className="flex items-baseline justify-between gap-2 text-xs">
                            <span className="font-semibold text-slate-900 dark:text-slate-100">
                              {author?.name || 'Team member'}
                            </span>
                            <span className="text-slate-400 tabular-nums">{formatRelativeTime(c.createdAt)}</span>
                          </div>
                          <p className="mt-1 text-sm text-slate-700 dark:text-slate-300 whitespace-pre-wrap break-words">
                            {c.body}
                          </p>
                        </div>
                      </li>
                    );
                  })}
                  {task.comments.length === 0 && (
                    <li className="text-xs text-slate-400 text-center py-4">
                      Start a conversation about this task.
                    </li>
                  )}
                </ul>
              </div>
            ) : (
              <ul className="space-y-2.5 text-xs">
                {task.activity.map((entry) => {
                  const actor = userMap.get(entry.actorId);
                  return (
                    <li key={entry.id} className="flex items-center justify-between gap-3 py-1.5 border-b border-slate-100 dark:border-slate-800/70">
                      <div className="flex items-center gap-2 min-w-0">
                        <Avatar member={actor} size="xs" />
                        <span className="text-slate-700 dark:text-slate-300 truncate">
                          <strong className="font-medium text-slate-900 dark:text-slate-100">
                            {actor?.name || 'System'}
                          </strong>{' '}
                          {entry.summary}
                        </span>
                      </div>
                      <span className="text-slate-400 tabular-nums shrink-0">
                        {formatRelativeTime(entry.createdAt)}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>
      </aside>
    </div>
  );
}
