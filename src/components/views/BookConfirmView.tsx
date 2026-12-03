import React from 'react';
import {
  AlertTriangle,
  CalendarCheck,
  CheckCircle2,
  Phone,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import {
  AvailabilitySlot,
  BookingDraft,
  Clinic,
  DoctorProfile,
  UserAccount,
  ViewTaskState,
} from '../../types/system';
import { SpriteIcon } from '../SpriteSheet';
import { TaskStatusBar } from '../TaskStatusBar';

interface BookConfirmViewProps {
  draft: BookingDraft;
  onUpdateDraft: (patch: Partial<BookingDraft>) => void;
  taskState: ViewTaskState;
  currentUser: UserAccount | null;
  doctors: DoctorProfile[];
  clinics: Clinic[];
  slots: AvailabilitySlot[];
  usersDirectory: UserAccount[];
  onSubmitBooking: () => void;
  onDismissError: () => void;
  onGoFindCare: () => void;
  onGoVisits: () => void;
  onResetForNewBooking: () => void;
}

export const BookConfirmView: React.FC<BookConfirmViewProps> = ({
  draft,
  onUpdateDraft,
  taskState,
  currentUser,
  doctors,
  clinics,
  slots,
  usersDirectory,
  onSubmitBooking,
  onDismissError,
  onGoFindCare,
  onGoVisits,
  onResetForNewBooking,
}) => {
  const selectedDoctor = doctors.find((d) => d.doctorId === draft.doctorId) ?? null;
  const selectedSlot = slots.find((s) => s.slotId === draft.slotId) ?? null;
  const selectedClinic = selectedDoctor
    ? clinics.find((c) => c.clinicId === selectedDoctor.clinicId) ?? null
    : null;

  const isStaffBooking =
    currentUser?.role === 'receptionist' || currentUser?.role === 'admin';
  const hasDraft = Boolean(draft.doctorId || draft.slotId || draft.reasonSummary.trim());

  const slotStillAvailable = selectedSlot?.slotStatus === 'available';

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-medium text-teal-700">Stage 03 · Confirm Booking</p>
        <h2 className="text-2xl font-semibold text-slate-900 tracking-tight mt-0.5">
          Confirm Appointment Request
        </h2>
        <p className="text-sm text-slate-600 mt-1">
          Booking confirmation occurs only after Firebase atomically locks your time slot.
        </p>
      </div>

      <TaskStatusBar
        taskState={taskState}
        hasDraft={hasDraft}
        onRetry={onSubmitBooking}
        onDismissError={onDismissError}
      />

      {/* Emergency Notice & Non-Digital Fallback (PDF Section 4 & 9) */}
      <div className="bg-amber-50/70 border border-amber-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
          <div className="text-xs text-amber-950 leading-relaxed">
            <span className="font-semibold">Not an emergency service:</span> Routine appointment
            booking is not for urgent or life-threatening symptoms. For emergencies, contact
            emergency medical services directly.
          </div>
        </div>
        {selectedClinic && (
          <div className="text-xs font-mono text-amber-900 shrink-0 inline-flex items-center gap-1.5">
            <Phone className="w-3.5 h-3.5" />
            Desk: {selectedClinic.contact}
          </div>
        )}
      </div>

      {taskState.phase === 'confirmed' && draft.lastConfirmedAppointmentId ? (
        <div className="bg-white rounded-2xl border border-teal-200 p-6 space-y-5">
          <div className="flex items-start gap-4">
            <SpriteIcon name="calendar" size={52} />
            <div>
              <div className="text-xs font-medium text-teal-700">
                Confirmed by Firebase Transaction
              </div>
              <h3 className="text-lg font-semibold text-slate-900 mt-0.5">
                Appointment Request Created
              </h3>
              <p className="text-sm text-slate-600 mt-1">
                Reference <span className="font-mono">{draft.lastConfirmedAppointmentId}</span> has
                been recorded and your slot is reserved against double booking.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onGoVisits}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-teal-700 text-white text-sm font-medium hover:bg-teal-800 transition-colors min-h-[44px]"
            >
              <CalendarCheck className="w-4 h-4" />
              View in Visits & Flow
            </button>
            <button
              type="button"
              onClick={() => {
                onResetForNewBooking();
                onGoFindCare();
              }}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors min-h-[44px]"
            >
              Book Another Visit
            </button>
          </div>
        </div>
      ) : !selectedDoctor || !selectedSlot ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-4">
          <SpriteIcon name="calendar" size={48} className="mx-auto" />
          <div className="space-y-1">
            <h3 className="text-base font-semibold text-slate-900">No Time Slot Selected Yet</h3>
            <p className="text-sm text-slate-600 max-w-md mx-auto">
              Select a doctor and an available time slot in Find Care. Any reason or consent draft
              you enter here stays saved while you switch views.
            </p>
          </div>
          <button
            type="button"
            onClick={onGoFindCare}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-teal-700 text-white text-sm font-medium hover:bg-teal-800 transition-colors min-h-[44px]"
          >
            Choose Doctor & Slot
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Summary Card */}
          <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200/80 p-5 space-y-4">
            <div className="flex items-start gap-3.5">
              <SpriteIcon
                name={selectedDoctor.avatarSprite || 'doctor-general'}
                size={48}
              />
              <div className="min-w-0">
                <div className="text-xs text-teal-700 font-medium">{selectedDoctor.specialty}</div>
                <h3 className="text-base font-semibold text-slate-900">
                  {selectedDoctor.fullName}
                </h3>
                <div className="text-xs text-slate-500 mt-0.5">{selectedDoctor.clinicName}</div>
              </div>
            </div>

            <div className="border-t border-slate-100 pt-4 space-y-2.5 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Date</span>
                <span className="font-medium text-slate-900 font-mono tabular-nums">
                  {selectedSlot.date}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Time Window</span>
                <span className="font-medium text-slate-900 font-mono tabular-nums">
                  {selectedSlot.startTime} – {selectedSlot.endTime}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Slot Availability</span>
                <span
                  className={`font-medium capitalize ${
                    slotStillAvailable ? 'text-teal-700' : 'text-rose-700'
                  }`}
                >
                  {selectedSlot.slotStatus}
                </span>
              </div>
            </div>

            {!slotStillAvailable && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-900 space-y-2">
                <p className="font-medium">
                  This slot is no longer available ({selectedSlot.slotStatus}). Your form draft is
                  safe—choose another time slot.
                </p>
                <button
                  type="button"
                  onClick={onGoFindCare}
                  className="text-rose-800 underline font-medium"
                >
                  Pick another slot
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={onGoFindCare}
              className="w-full py-2.5 px-4 rounded-xl border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors min-h-[44px]"
            >
              Change Doctor or Slot
            </button>
          </div>

          {/* Booking Form */}
          <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200/80 p-5 space-y-4">
            {!currentUser ? (
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-700">
                Sign in with Google on the <span className="font-semibold">Account</span> tab to
                confirm your appointment. Your draft details are saved while you sign in.
              </div>
            ) : currentUser.role === 'doctor' ? (
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-700">
                Per the Permission Matrix, doctors do not create routine patient appointments
                directly. Switch to a patient or receptionist account to book.
              </div>
            ) : (
              <>
                {isStaffBooking && usersDirectory.length > 0 && (
                  <div className="space-y-1.5">
                    <label className="block text-xs font-medium text-slate-700">
                      Book On Behalf Of Patient (Receptionist / Admin Policy)
                    </label>
                    <select
                      value={draft.forPatientId || currentUser.userId}
                      onChange={(e) => {
                        const matched = usersDirectory.find((u) => u.userId === e.target.value);
                        onUpdateDraft({
                          forPatientId: e.target.value,
                          forPatientName: matched?.fullName ?? currentUser.fullName,
                        });
                      }}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 min-h-[44px]"
                    >
                      <option value={currentUser.userId}>
                        Myself ({currentUser.fullName})
                      </option>
                      {usersDirectory
                        .filter((u) => u.userId !== currentUser.userId)
                        .map((u) => (
                          <option key={u.userId} value={u.userId}>
                            {u.fullName} ({u.role})
                          </option>
                        ))}
                    </select>
                  </div>
                )}

                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-700">
                    Consultation Channel
                  </label>
                  <div className="grid grid-cols-2 gap-2.5">
                    {(['In-Person Clinic', 'Video Telehealth'] as const).map((channel) => {
                      const disabled =
                        (selectedDoctor.consultationChannel === 'In-Person Clinic' &&
                          channel === 'Video Telehealth') ||
                        (selectedDoctor.consultationChannel === 'Video Telehealth' &&
                          channel === 'In-Person Clinic');
                      const active = draft.consultationChannel === channel;
                      return (
                        <button
                          key={channel}
                          type="button"
                          disabled={disabled}
                          onClick={() => onUpdateDraft({ consultationChannel: channel })}
                          className={`px-3 py-2.5 rounded-xl border text-xs font-medium transition-colors min-h-[44px] ${
                            disabled
                              ? 'bg-slate-50 border-slate-200 text-slate-400 cursor-not-allowed'
                              : active
                                ? 'bg-slate-900 border-slate-900 text-white'
                                : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300'
                          }`}
                        >
                          {channel}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="booking-reason"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Reason Summary (optional, max 300 chars — minimum necessary health info)
                  </label>
                  <textarea
                    id="booking-reason"
                    rows={3}
                    maxLength={300}
                    value={draft.reasonSummary}
                    onChange={(e) => onUpdateDraft({ reasonSummary: e.target.value })}
                    placeholder="Brief non-sensitive reason (e.g., annual blood pressure checkup, prescription renewal)"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-600 focus:bg-white"
                  />
                  <div className="flex justify-between text-[11px] text-slate-500">
                    <span>Privacy-protected: shared only with assigned care team</span>
                    <span className="font-mono tabular-nums">
                      {draft.reasonSummary.length}/300
                    </span>
                  </div>
                </div>

                <label className="flex items-start gap-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draft.consentReminders}
                    onChange={(e) => onUpdateDraft({ consentReminders: e.target.checked })}
                    className="mt-1 h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-600"
                  />
                  <span className="text-xs text-slate-700 leading-relaxed">
                    I consent to receive privacy-safe appointment confirmations and schedule
                    reminders (sensitive clinical details are never placed in notification
                    previews).
                  </span>
                </label>

                <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-slate-100">
                  <div className="text-xs text-slate-500 inline-flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-teal-700 shrink-0" />
                    Idempotent key:{' '}
                    <span className="font-mono text-slate-700">
                      {draft.idempotencyAppointmentId.slice(0, 18)}…
                    </span>
                  </div>
                  <button
                    type="button"
                    disabled={!slotStillAvailable || taskState.phase === 'submitting'}
                    onClick={onSubmitBooking}
                    className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-teal-700 text-white text-sm font-medium hover:bg-teal-800 transition-colors min-h-[48px] disabled:opacity-50 whitespace-nowrap"
                  >
                    <UserCheck className="w-4 h-4" />
                    {taskState.phase === 'submitting'
                      ? 'Confirming with Firebase...'
                      : 'Confirm Booking Request'}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
