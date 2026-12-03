import React from 'react';
import { AlertCircle, CheckCircle2, Loader2, RotateCcw } from 'lucide-react';
import { ViewTaskState } from '../types/system';

interface TaskStatusBarProps {
  taskState: ViewTaskState;
  hasDraft: boolean;
  onRetry?: () => void;
  onDismissError?: () => void;
}

export const TaskStatusBar: React.FC<TaskStatusBarProps> = ({
  taskState,
  hasDraft,
  onRetry,
  onDismissError,
}) => {
  if (taskState.phase === 'idle' && !hasDraft && !taskState.lastSyncedAt) {
    return null;
  }

  if (taskState.phase === 'submitting') {
    return (
      <div
        role="status"
        aria-live="polite"
        className="flex items-center justify-between gap-3 px-4 py-2.5 rounded-xl bg-slate-100 border border-slate-200 text-xs text-slate-700"
      >
        <div className="flex items-center gap-2 min-w-0">
          <Loader2 className="w-4 h-4 text-teal-700 animate-spin shrink-0" />
          <span className="font-medium truncate">
            {taskState.message || 'Waiting for Firebase confirmation...'}
          </span>
        </div>
        <span className="font-mono text-[11px] text-slate-500 shrink-0">Syncing</span>
      </div>
    );
  }

  if (taskState.phase === 'error') {
    return (
      <div
        role="alert"
        className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-900"
      >
        <div className="flex items-start gap-2.5 min-w-0">
          <AlertCircle className="w-4 h-4 text-rose-700 shrink-0 mt-0.5" />
          <div className="min-w-0">
            <div className="font-semibold">
              Write not confirmed · Your draft was preserved safely
            </div>
            <div className="text-rose-800 mt-0.5 break-words">
              {taskState.errorMessage || 'Unable to confirm with Firebase.'}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {taskState.retryable && onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-rose-700 text-white font-medium hover:bg-rose-800 transition-colors min-h-[36px] whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Retry Safely
            </button>
          )}
          {onDismissError && (
            <button
              type="button"
              onClick={onDismissError}
              className="px-2.5 py-2 rounded-lg text-rose-800 hover:bg-rose-100 transition-colors min-h-[36px] whitespace-nowrap"
            >
              Dismiss
            </button>
          )}
        </div>
      </div>
    );
  }

  if (taskState.phase === 'confirmed') {
    return (
      <div
        role="status"
        aria-live="polite"
        className="flex items-center justify-between gap-3 px-4 py-2.5 rounded-xl bg-teal-50 border border-teal-200 text-xs text-teal-900"
      >
        <div className="flex items-center gap-2 min-w-0">
          <CheckCircle2 className="w-4 h-4 text-teal-700 shrink-0" />
          <span className="font-medium truncate">
            {taskState.message || 'Confirmed by Firebase'}
          </span>
        </div>
        {taskState.lastSyncedAt && (
          <span className="font-mono text-[11px] text-teal-700 tabular-nums shrink-0">
            {taskState.lastSyncedAt}
          </span>
        )}
      </div>
    );
  }

  return (
    <div className="flex items-center justify-between gap-3 px-1 text-xs text-slate-500">
      <span>{hasDraft ? 'Draft preserved locally for this view' : 'Synced with Firebase'}</span>
      {taskState.lastSyncedAt && (
        <span className="font-mono text-[11px] tabular-nums">
          Refreshed {taskState.lastSyncedAt}
        </span>
      )}
    </div>
  );
};
