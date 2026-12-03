import React from 'react';
import { AlertTriangle, Bell, Check, PhoneCall, Send } from 'lucide-react';
import {
  AlertsDraft,
  AssistanceRequest,
  Clinic,
  NotificationRecord,
  UserAccount,
  ViewTaskState,
} from '../../types/system';
import { SpriteIcon } from '../SpriteSheet';
import { TaskStatusBar } from '../TaskStatusBar';

interface AlertsPrepViewProps {
  draft: AlertsDraft;
  onUpdateDraft: (patch: Partial<AlertsDraft>) => void;
  taskState: ViewTaskState;
  currentUser: UserAccount | null;
  notifications: NotificationRecord[];
  assistanceRequests: AssistanceRequest[];
  clinics: Clinic[];
  onMarkRead: (notificationId: string) => void;
  onSubmitAssistance: () => void;
  onDismissError: () => void;
}

export const AlertsPrepView: React.FC<AlertsPrepViewProps> = ({
  draft,
  onUpdateDraft,
  taskState,
  currentUser,
  notifications,
  assistanceRequests,
  clinics,
  onMarkRead,
  onSubmitAssistance,
  onDismissError,
}) => {
  const hasDraft = Boolean(draft.note.trim() || draft.preferredContact.trim());

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-medium text-teal-700">Stage 04 · Prepare & Assistance</p>
        <h2 className="text-2xl font-semibold text-slate-900 tracking-tight mt-0.5">
          Notifications, Prep & Reception Help
        </h2>
        <p className="text-sm text-slate-600 mt-1">
          Privacy-safe booking confirmations, arrival instructions, and manual assistance requests.
        </p>
      </div>

      <TaskStatusBar
        taskState={taskState}
        hasDraft={hasDraft}
        onRetry={onSubmitAssistance}
        onDismissError={onDismissError}
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Notifications Feed */}
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200/80 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900 inline-flex items-center gap-2">
              <Bell className="w-4 h-4 text-teal-700" />
              Delivery Records ({notifications.length})
            </h3>
            <span className="text-xs text-slate-500">Sensitive notes excluded</span>
          </div>

          {!currentUser ? (
            <p className="text-sm text-slate-600 py-4">
              Sign in on the Account tab to view your appointment confirmations and reminders.
            </p>
          ) : notifications.length === 0 ? (
            <div className="py-6 text-center space-y-2">
              <SpriteIcon name="shield" size={44} className="mx-auto" />
              <p className="text-sm text-slate-600">
                No notifications yet. Confirmations and status updates will appear here.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {notifications.map((n) => (
                <div
                  key={n.notificationId}
                  className={`p-4 rounded-xl border transition-colors ${
                    n.read
                      ? 'bg-white border-slate-200/70'
                      : 'bg-teal-50/50 border-teal-200'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1 min-w-0">
                      <div className="text-xs text-slate-500 capitalize">
                        {n.messageType} · {n.channel} · {n.deliveryStatus}
                      </div>
                      <p className="text-sm text-slate-900 leading-relaxed">{n.previewText}</p>
                    </div>
                    {!n.read && (
                      <button
                        type="button"
                        onClick={() => onMarkRead(n.notificationId)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 shrink-0 min-h-[36px]"
                      >
                        <Check className="w-3.5 h-3.5 text-teal-700" />
                        Mark Read
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Manual Reception Assistance & Guidance */}
        <div className="lg:col-span-5 space-y-4">
          <div className="bg-amber-50/70 border border-amber-200 rounded-2xl p-4 space-y-2">
            <div className="flex items-center gap-2 text-amber-950 font-semibold text-xs">
              <AlertTriangle className="w-4 h-4 text-amber-700" />
              Late Arrival & Urgent Symptom Policy
            </div>
            <p className="text-xs text-amber-900 leading-relaxed">
              Arrive 15 minutes early for in-person check-in. If you have urgent symptoms (chest
              pain, severe breathing difficulty, acute trauma), go to emergency care immediately
              instead of waiting for a routine appointment.
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200/80 p-5 space-y-4">
            <div className="flex items-center gap-2">
              <PhoneCall className="w-4 h-4 text-teal-700" />
              <h3 className="text-sm font-semibold text-slate-900">
                Request Reception Assistance / Non-Digital Booking
              </h3>
            </div>

            {clinics.length > 0 && (
              <div className="text-xs text-slate-600 space-y-1 bg-slate-50 p-3 rounded-xl border border-slate-100">
                <div className="font-medium text-slate-800">Direct Clinic Reception Desks</div>
                {clinics.map((c) => (
                  <div key={c.clinicId} className="flex justify-between gap-2">
                    <span className="truncate">{c.name}</span>
                    <span className="font-mono tabular-nums shrink-0">{c.contact}</span>
                  </div>
                ))}
              </div>
            )}

            {currentUser ? (
              <div className="space-y-3">
                <select
                  value={draft.assistanceType}
                  onChange={(e) =>
                    onUpdateDraft({
                      assistanceType: e.target.value as AlertsDraft['assistanceType'],
                    })
                  }
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-white text-xs text-slate-900 min-h-[44px]"
                >
                  <option value="no-slot-callback">No Slot Available — Request Call-Back</option>
                  <option value="booking-help">Booking Help / Non-Digital Assistance</option>
                  <option value="late-arrival">Late Arrival Check with Doctor</option>
                  <option value="urgent-redirect">Need Urgent Triage Guidance</option>
                </select>

                <input
                  type="text"
                  maxLength={80}
                  value={draft.preferredContact}
                  onChange={(e) => onUpdateDraft({ preferredContact: e.target.value })}
                  placeholder="Phone number or email for callback"
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 text-xs text-slate-900 min-h-[44px]"
                />

                <textarea
                  rows={3}
                  maxLength={300}
                  value={draft.note}
                  onChange={(e) => onUpdateDraft({ note: e.target.value })}
                  placeholder="Describe preferred doctor, time window, or scheduling issue..."
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 text-xs text-slate-900"
                />

                <button
                  type="button"
                  disabled={taskState.phase === 'submitting'}
                  onClick={onSubmitAssistance}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-teal-700 text-white text-xs font-medium hover:bg-teal-800 min-h-[44px] disabled:opacity-50"
                >
                  <Send className="w-3.5 h-3.5" />
                  Send Assistance Request
                </button>
              </div>
            ) : (
              <p className="text-xs text-slate-600">
                Sign in on the Account tab to submit tracked assistance requests, or call a clinic
                desk directly above.
              </p>
            )}

            {assistanceRequests.length > 0 && (
              <div className="border-t border-slate-100 pt-3 space-y-2">
                <div className="text-xs font-semibold text-slate-900">
                  Your Assistance Tickets ({assistanceRequests.length})
                </div>
                {assistanceRequests.slice(0, 4).map((r) => (
                  <div
                    key={reqKey(r)}
                    className="p-2.5 rounded-xl bg-slate-50 border border-slate-100 text-xs flex justify-between gap-2"
                  >
                    <span className="text-slate-700 truncate">{r.note}</span>
                    <span className="font-mono text-teal-700 capitalize shrink-0">{r.status}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

function reqKey(r: AssistanceRequest): string {
  return r.requestId;
}
