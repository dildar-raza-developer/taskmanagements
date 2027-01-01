import { useState } from 'react';
import type { TeamMember } from '../types';

interface AvatarProps {
  member?: TeamMember;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<AvatarProps['size']>, string> = {
  xs: 'w-5 h-5 text-[10px]',
  sm: 'w-6 h-6 text-[10px]',
  md: 'w-8 h-8 text-xs',
  lg: 'w-11 h-11 text-sm',
};

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  return ((parts[0]?.[0] || '') + (parts[1]?.[0] || '')).toUpperCase() || '?';
}

export function Avatar({ member, size = 'sm', className = '' }: AvatarProps) {
  const [failed, setFailed] = useState(false);

  if (!member) {
    return (
      <span
        className={`inline-flex items-center justify-center rounded-full bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300 font-semibold shrink-0 ${SIZE_CLASSES[size]} ${className}`}
      >
        ?
      </span>
    );
  }

  if (failed || !member.avatarUrl) {
    return (
      <span
        title={member.name}
        className={`inline-flex items-center justify-center rounded-full bg-blue-100 dark:bg-blue-950 text-blue-800 dark:text-blue-200 font-semibold shrink-0 border border-blue-200/70 dark:border-blue-800 ${SIZE_CLASSES[size]} ${className}`}
      >
        {getInitials(member.name)}
      </span>
    );
  }

  return (
    <img
      src={member.avatarUrl}
      alt={member.name}
      title={`${member.name} · ${member.title}`}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`rounded-full object-cover object-top shrink-0 border border-slate-200 dark:border-slate-700 ${SIZE_CLASSES[size]} ${className}`}
    />
  );
}
