import React, { useEffect, useMemo, useState } from 'react';
import {
  CalendarPlus,
  Check,
  Clock,
  FileText,
  Lock,
  RefreshCw,
  Shield,
  Stethoscope,
  UserCog,
  X,
} from 'lucide-react';
import {
  Appointment,
  AppointmentStatus,
  AssistanceRequest,
  AuditLog,
  AvailabilitySlot,
  CareInstructions,
  Clinic,
  DoctorProfile,
  PrivateClinicalNotes,
  RoleRequest,
  TERMINAL_APPOINTMENT_STATES,
  UserAccount,
  UserRole,
  ViewTaskState,
  VisitsDraft,
} from '../../types/system';
import { SpriteIcon } from '../SpriteSheet';
import { TaskStatusBar } from '../TaskStatusBar';
import { loadAppointmentClinicalRecords } from '../../lib/firestoreService';

interface VisitsFlowViewProps {
  draft: VisitsDraft;
  onUpdateDraft: (patch: Partial<VisitsDraft>) => void;
  taskState: ViewTaskState;
  currentUser: UserAccount | null;
  appointments: Appointment[];
  doctors: DoctorProfile[];
  clinics: Clinic[];
  slots: AvailabilitySlot[];
  assistanceRequests: AssistanceRequest[];
  roleRequests: RoleRequest[];
  auditLogs: AuditLog[];
  usersDirectory: UserAccount[];
  onRefreshAll: () => void;
  onTransitionStatus: (
    appt: Appointment,
    nextStatus: AppointmentStatus,
    reason?: string
  ) => void;
  onCompleteReschedule: (appt: Appointment, newSlot: AvailabilitySlot, note: string) => void;
  onToggleLateArrival: (appt: Appointment, flag: boolean) => void;
  onSaveClinicalAndCare: (appt: Appointment) => void;
  onCreateSlot: (doctor: DoctorProfile) => void;
  onToggleSlotStatus: (slot: AvailabilitySlot, next: 'available' | 'unavailable') => void;
  onHandleAssistance: (req: AssistanceRequest, status: 'in-review' | 'resolved') => void;
  onSeedDirectory: () => void;
  onUpdateUserRole: (
    target: UserAccount,
    role: UserRole,
    status: 'active' | 'suspended'
  ) => void;
  onReviewRoleRequest: (req: RoleRequest, decision: 'approved' | 'declined') => void;
  onBookFollowUp: (doctorId: string) => void;
  onDismissError: () => void;
}

const STATUS_STYLE: Record<AppointmentStatus, string> = {
  Requested: 'text-amber-800 bg-amber-50 border-amber-200',
  Confirmed: 'text-teal-800 bg-teal-50 border-teal-200',
  'Reschedule requested': 'text-indigo-800 bg-indigo-50 border-indigo-200',
  'Checked-in': 'text-sky-800 bg-sky-50 border-sky-200',
  'In progress': 'text-blue-800 bg-blue-50 border-blue-200',
  Completed: 'text-emerald-800 bg-emerald-50 border-emerald-200',
  Cancelled: 'text-slate-600 bg-slate-100 border-slate-200',
  Rejected: 'text-rose-800 bg-rose-50 border-rose-200',
  'No-show': 'text-rose-800 bg-rose-50 border-rose-200',
};

const HAPPY_STEPS: AppointmentStatus[] = [
  'Requested',
  'Confirmed',
  'Checked-in',
  'In progress',
  'Completed',
];

export const VisitsFlowView: React.FC<VisitsFlowViewProps> = ({
  draft,
  onUpdateDraft,
  taskState,
  currentUser,
  appointments,
  doctors,
  clinics,
  slots,
  assistanceRequests,
  roleRequests,
  auditLogs,
  usersDirectory,
  onRefreshAll,
  onTransitionStatus,
  onCompleteReschedule,
  onToggleLateArrival,
  onSaveClinicalAndCare,
  onCreateSlot,
  onToggleSlotStatus,
  onHandleAssistance,
  onSeedDirectory,
  onUpdateUserRole,
  onReviewRoleRequest,
  onBookFollowUp,
  onDismissError,
}) => {
  const [loadedCareMap, setLoadedCareMap] = useState<Record<string, CareInstructions | null>>({});
  const [loadedPrivateMap, setLoadedPrivateMap] = useState<
    Record<string, PrivateClinicalNotes | null>
  >({});
  const [loadingClinicalId, setLoadingClinicalId] = useState<string>('');
  const [roleEdits, setRoleEdits] = useState<
    Record<string, { role: UserRole; status: 'active' | 'suspended' }>
  >({});

  // Clear local clinical maps immediately on sign-out
  useEffect(() => {
    if (!currentUser) {
      setLoadedCareMap({});
      setLoadedPrivateMap({});
      setRoleEdits({});
    }
  }, [currentUser]);

  const availableActorTabs = useMemo(() => {
    const tabs: { id: VisitsDraft['activeActorTab']; label: string }[] = [
      { id: 'patient', label: 'My Visits (Patient)' },
    ];
    if (currentUser?.role === 'doctor' || currentUser?.role === 'admin') {
      tabs.push({ id: 'doctor', label: 'Doctor Console' });
    }
    if (currentUser?.role === 'receptionist' || currentUser?.role === 'admin') {
      tabs.push({ id: 'receptionist', label: 'Reception Desk' });
    }
    if (currentUser?.role === 'admin') {
      tabs.push({ id: 'admin', label: 'Admin & Audit' });
    }
    return tabs;
  }, [currentUser]);

  const activeTab = availableActorTabs.some((t) => t.id === draft.activeActorTab)
    ? draft.activeActorTab
    : 'patient';

  const myPatientAppointments = useMemo(() => {
    if (!currentUser) return [];
    return appointments.filter((a) => a.patientId === currentUser.userId);
  }, [appointments, currentUser]);

  const myDoctorAppointments = useMemo(() => {
    if (!currentUser) return [];
    return appointments.filter((a) => a.doctorUserId === currentUser.userId);
  }, [appointments, currentUser]);

  const myDoctorProfiles = useMemo(() => {
    if (!currentUser) return [];
    return doctors.filter((d) => d.userId === currentUser.userId);
  }, [doctors, currentUser]);

  const handleLoadClinical = async (appt: Appointment) => {
    if (!currentUser) return;
    setLoadingClinicalId(appt.appointmentId);
    try {
      const { careInstructions, privateNotes } = await loadAppointmentClinicalRecords(
        appt,
        currentUser
      );
      setLoadedCareMap((prev) => ({ ...prev, [appt.appointmentId]: careInstructions }));
      setLoadedPrivateMap((prev) => ({ ...prev, [appt.appointmentId]: privateNotes }));

      if (appt.doctorUserId === currentUser.userId) {
        onUpdateDraft({
          selectedClinicalAppointmentId: appt.appointmentId,
          careInstructionsText: careInstructions?.instructions ?? draft.careInstructionsText,
          followUpRecommended: careInstructions?.followUpRecommended ?? false,
          followUpWindow: careInstructions?.followUpWindow ?? 'In 2 weeks',
          releaseToPatient: careInstructions?.releasedToPatient ?? true,
          privateClinicalText: privateNotes?.clinicalNotes ?? draft.privateClinicalText,
        });
      }
    } finally {
      setLoadingClinicalId('');
    }
  };

  if (!currentUser) {
    return (
      <div className="space-y-6">
        <div>
          <p className="text-xs font-medium text-teal-700">Stage 04–06 · Visits & Care Flow</p>
          <h2 className="text-2xl font-semibold text-slate-900 tracking-tight mt-0.5">
            Visits & Operational Workspace
          </h2>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-3">
          <SpriteIcon name="stethoscope" size={48} className="mx-auto" />
          <h3 className="text-base font-semibold text-slate-900">Sign In Required</h3>
          <p className="text-sm text-slate-600 max-w-md mx-auto">
            Sign in with Google on the Account tab to view your appointments, manage availability,
            check in arrivals, or administer clinic roles.
          </p>
        </div>
      </div>
    );
  }

  const hasDraft = Boolean(
    draft.rescheduleAppointmentId ||
      draft.cancelAppointmentId ||
      draft.careInstructionsText.trim() ||
      draft.privateClinicalText.trim()
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-teal-700">
            Stage 04–06 · Prepare, Consultation & Follow-Up
          </p>
          <h2 className="text-2xl font-semibold text-slate-900 tracking-tight mt-0.5">
            Visits & Multi-Actor Flow
          </h2>
          <p className="text-sm text-slate-600 mt-1">
            Role-enforced schedule actions, state transitions, and isolated clinical records.
          </p>
        </div>
        <button
          type="button"
          onClick={onRefreshAll}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors min-h-[44px] self-start sm:self-auto whitespace-nowrap"
        >
          <RefreshCw className="w-4 h-4" />
          Refresh Tasks
        </button>
      </div>

      {/* Role Workspace Switcher */}
      <div
        data-no-swipe="true"
        className="flex items-center gap-1.5 p-1 bg-slate-200/70 rounded-xl overflow-x-auto"
      >
        {availableActorTabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => onUpdateDraft({ activeActorTab: tab.id })}
            className={`px-3.5 py-2 rounded-lg text-xs font-medium transition-colors min-h-[40px] whitespace-nowrap shrink-0 ${
              activeTab === tab.id
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <TaskStatusBar
        taskState={taskState}
        hasDraft={hasDraft}
        onDismissError={onDismissError}
      />

      {/* ACTOR 1: PATIENT VISITS */}
      {activeTab === 'patient' && (
        <div className="space-y-4">
          {myPatientAppointments.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-3">
              <SpriteIcon name="patient" size={48} className="mx-auto" />
              <h3 className="text-base font-semibold text-slate-900">No Appointments Yet</h3>
              <p className="text-sm text-slate-600">
                Use Find Care to choose a doctor and time slot for your consultation.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {myPatientAppointments.map((appt) => {
                const isTerminal = TERMINAL_APPOINTMENT_STATES.includes(appt.status);
                const isRescheduling = draft.rescheduleAppointmentId === appt.appointmentId;
                const isCancelling = draft.cancelAppointmentId === appt.appointmentId;
                const care = loadedCareMap[appt.appointmentId];

                const candidateSlots = slots.filter(
                  (s) =>
                    s.doctorId === appt.doctorId &&
                    s.slotStatus === 'available' &&
                    s.slotId !== appt.slotId
                );

                return (
                  <div
                    key={appt.appointmentId}
                    className="bg-white rounded-2xl border border-slate-200/80 p-5 space-y-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="text-xs text-slate-500">
                          {appt.specialty} · {appt.consultationChannel}
                        </div>
                        <h3 className="text-base font-semibold text-slate-900 mt-0.5">
                          {appt.doctorName}
                        </h3>
                        <div className="text-xs text-slate-600 mt-0.5">{appt.clinicName}</div>
                      </div>
                      <span
                        className={`px-2.5 py-1 rounded-lg border text-xs font-medium whitespace-nowrap ${STATUS_STYLE[appt.status]}`}
                      >
                        {appt.status}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 font-mono tabular-nums">
                      <span>
                        {appt.date} · {appt.startTime}–{appt.endTime}
                      </span>
                      {appt.lateArrivalFlag && (
                        <span className="text-amber-700 font-sans font-medium">
                          Late arrival flagged
                        </span>
                      )}
                    </div>

                    {/* Finite State Progress Track */}
                    {!['Cancelled', 'Rejected', 'No-show'].includes(appt.status) && (
                      <div className="grid grid-cols-5 gap-1 pt-1">
                        {HAPPY_STEPS.map((step, idx) => {
                          const currentIdx = HAPPY_STEPS.indexOf(
                            appt.status === 'Reschedule requested' ? 'Confirmed' : appt.status
                          );
                          const done = idx <= currentIdx;
                          return (
                            <div key={step} className="space-y-1">
                              <div
                                className={`h-1.5 rounded-full ${
                                  done ? 'bg-teal-600' : 'bg-slate-200'
                                }`}
                              />
                              <div
                                className={`text-[10px] truncate ${
                                  done ? 'text-slate-800 font-medium' : 'text-slate-400'
                                }`}
                              >
                                {step}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {appt.reasonSummary && (
                      <p className="text-xs text-slate-600 bg-slate-50 rounded-xl p-3 border border-slate-100">
                        Reason: {appt.reasonSummary}
                      </p>
                    )}

                    {appt.cancellationReason && (
                      <p className="text-xs text-rose-800 bg-rose-50 rounded-xl p-3 border border-rose-100">
                        Note: {appt.cancellationReason}
                      </p>
                    )}

                    {/* Action Controls */}
                    {!isTerminal && (
                      <div className="flex flex-wrap gap-2 pt-1 border-t border-slate-100">
                        {appt.status === 'Confirmed' && (
                          <>
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateDraft({
                                  rescheduleAppointmentId: isRescheduling
                                    ? ''
                                    : appt.appointmentId,
                                  cancelAppointmentId: '',
                                })
                              }
                              className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 min-h-[40px]"
                            >
                              Reschedule
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                onToggleLateArrival(appt, !Boolean(appt.lateArrivalFlag))
                              }
                              className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 min-h-[40px]"
                            >
                              {appt.lateArrivalFlag ? 'Clear Late Notice' : 'Running Late?'}
                            </button>
                          </>
                        )}
                        {['Requested', 'Confirmed', 'Reschedule requested', 'Checked-in'].includes(
                          appt.status
                        ) && (
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateDraft({
                                cancelAppointmentId: isCancelling ? '' : appt.appointmentId,
                                rescheduleAppointmentId: '',
                              })
                            }
                            className="px-3 py-2 rounded-xl border border-rose-200 text-xs font-medium text-rose-700 hover:bg-rose-50 min-h-[40px]"
                          >
                            Cancel Visit
                          </button>
                        )}
                      </div>
                    )}

                    {/* Reschedule Drawer */}
                    {isRescheduling && (
                      <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                        <div className="text-xs font-semibold text-slate-900">
                          Choose Replacement Time Slot
                        </div>
                        {candidateSlots.length === 0 ? (
                          <p className="text-xs text-slate-600">
                            No alternative slots are currently open for this doctor. Contact
                            reception in Alerts.
                          </p>
                        ) : (
                          <>
                            <select
                              value={draft.rescheduleNewSlotId}
                              onChange={(e) =>
                                onUpdateDraft({ rescheduleNewSlotId: e.target.value })
                              }
                              className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs text-slate-900 min-h-[40px]"
                            >
                              <option value="">Select new time slot...</option>
                              {candidateSlots.map((s) => (
                                <option key={s.slotId} value={s.slotId}>
                                  {s.date} · {s.startTime}–{s.endTime}
                                </option>
                              ))}
                            </select>
                            <input
                              type="text"
                              value={draft.rescheduleNote}
                              onChange={(e) => onUpdateDraft({ rescheduleNote: e.target.value })}
                              placeholder="Reason for schedule change"
                              className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs text-slate-900 min-h-[40px]"
                            />
                            <button
                              type="button"
                              disabled={!draft.rescheduleNewSlotId}
                              onClick={() => {
                                const newSlot = candidateSlots.find(
                                  (s) => s.slotId === draft.rescheduleNewSlotId
                                );
                                if (newSlot) {
                                  onCompleteReschedule(
                                    appt,
                                    newSlot,
                                    draft.rescheduleNote || 'Patient requested time change'
                                  );
                                }
                              }}
                              className="px-4 py-2 rounded-xl bg-teal-700 text-white text-xs font-medium hover:bg-teal-800 disabled:opacity-50 min-h-[40px]"
                            >
                              Confirm New Time
                            </button>
                          </>
                        )}
                      </div>
                    )}

                    {/* Cancel Drawer */}
                    {isCancelling && (
                      <div className="p-3.5 rounded-xl bg-rose-50/70 border border-rose-200 space-y-2.5">
                        <div className="text-xs font-semibold text-rose-950">
                          Cancel Appointment (releases time slot)
                        </div>
                        <input
                          type="text"
                          value={draft.cancelReason}
                          onChange={(e) => onUpdateDraft({ cancelReason: e.target.value })}
                          placeholder="Reason for cancellation (optional)"
                          className="w-full px-3 py-2 rounded-xl border border-rose-200 bg-white text-xs text-slate-900 min-h-[40px]"
                        />
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              onTransitionStatus(
                                appt,
                                'Cancelled',
                                draft.cancelReason || 'Cancelled by patient'
                              )
                            }
                            className="px-4 py-2 rounded-xl bg-rose-700 text-white text-xs font-medium hover:bg-rose-800 min-h-[40px]"
                          >
                            Confirm Cancellation
                          </button>
                          <button
                            type="button"
                            onClick={() => onUpdateDraft({ cancelAppointmentId: '' })}
                            className="px-3 py-2 rounded-xl text-xs text-slate-700 hover:bg-rose-100 min-h-[40px]"
                          >
                            Keep Visit
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Stage 6: Follow-Up & Care Instructions */}
                    <div className="border-t border-slate-100 pt-3 flex flex-wrap items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => void handleLoadClinical(appt)}
                        disabled={loadingClinicalId === appt.appointmentId}
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-teal-700 hover:text-teal-900 min-h-[36px]"
                      >
                        <FileText className="w-3.5 h-3.5" />
                        {loadingClinicalId === appt.appointmentId
                          ? 'Checking released care summary...'
                          : 'View Care Instructions'}
                      </button>

                      {appt.status === 'Completed' && (
                        <button
                          type="button"
                          onClick={() => onBookFollowUp(appt.doctorId)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 text-white text-xs font-medium hover:bg-slate-800 min-h-[36px]"
                        >
                          <CalendarPlus className="w-3.5 h-3.5" />
                          Book Follow-Up
                        </button>
                      )}
                    </div>

                    {care !== undefined && (
                      <div className="p-3.5 rounded-xl bg-teal-50/70 border border-teal-200 text-xs space-y-1.5">
                        {care && care.releasedToPatient ? (
                          <>
                            <div className="font-semibold text-teal-950">
                              Doctor Care Instructions
                            </div>
                            <p className="text-teal-900 whitespace-pre-wrap leading-relaxed">
                              {care.instructions}
                            </p>
                            {care.followUpRecommended && (
                              <div className="font-medium text-teal-800 pt-1">
                                Recommended follow-up: {care.followUpWindow || 'As advised'}
                              </div>
                            )}
                          </>
                        ) : (
                          <div className="text-slate-600">
                            No care instructions have been released by the doctor for this visit
                            yet.
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ACTOR 2: DOCTOR CONSOLE */}
      {activeTab === 'doctor' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Assigned Appointments */}
          <div className="lg:col-span-7 space-y-4">
            <h3 className="text-sm font-semibold text-slate-900">
              Assigned Patient Consultations ({myDoctorAppointments.length})
            </h3>
            {myDoctorAppointments.length === 0 ? (
              <div className="bg-white rounded-2xl border border-slate-200 p-6 text-sm text-slate-600">
                No appointments assigned to your clinician account yet.
              </div>
            ) : (
              <div className="space-y-3">
                {myDoctorAppointments.map((appt) => {
                  const isEditingClinical =
                    draft.selectedClinicalAppointmentId === appt.appointmentId;
                  return (
                    <div
                      key={appt.appointmentId}
                      className="bg-white rounded-2xl border border-slate-200/80 p-5 space-y-3"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="text-xs text-slate-500 font-mono tabular-nums">
                            {appt.date} · {appt.startTime}–{appt.endTime} ·{' '}
                            {appt.consultationChannel}
                          </div>
                          <h4 className="text-base font-semibold text-slate-900 mt-0.5">
                            Patient: {appt.patientName}
                          </h4>
                          <div className="text-xs text-slate-500">
                            {appt.doctorName} · {appt.clinicName}
                          </div>
                        </div>
                        <span
                          className={`px-2.5 py-1 rounded-lg border text-xs font-medium ${STATUS_STYLE[appt.status]}`}
                        >
                          {appt.status}
                        </span>
                      </div>

                      {appt.reasonSummary && (
                        <div className="text-xs text-slate-700 bg-slate-50 p-3 rounded-xl border border-slate-100">
                          Reason: {appt.reasonSummary}
                        </div>
                      )}

                      <div className="flex flex-wrap gap-2 pt-1">
                        {appt.status === 'Requested' && (
                          <>
                            <button
                              type="button"
                              onClick={() => onTransitionStatus(appt, 'Confirmed')}
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-teal-700 text-white text-xs font-medium hover:bg-teal-800 min-h-[40px]"
                            >
                              <Check className="w-3.5 h-3.5" />
                              Confirm Booking
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                onTransitionStatus(appt, 'Rejected', 'Declined by clinician')
                              }
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-rose-200 text-rose-700 text-xs font-medium hover:bg-rose-50 min-h-[40px]"
                            >
                              <X className="w-3.5 h-3.5" />
                              Reject
                            </button>
                          </>
                        )}
                        {appt.status === 'Checked-in' && (
                          <button
                            type="button"
                            onClick={() => onTransitionStatus(appt, 'In progress')}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-700 text-white text-xs font-medium hover:bg-blue-800 min-h-[40px]"
                          >
                            <Stethoscope className="w-3.5 h-3.5" />
                            Start Consultation
                          </button>
                        )}
                        {appt.status === 'In progress' && (
                          <button
                            type="button"
                            onClick={() => onTransitionStatus(appt, 'Completed')}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-700 text-white text-xs font-medium hover:bg-emerald-800 min-h-[40px]"
                          >
                            <Check className="w-3.5 h-3.5" />
                            Complete Consultation
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => void handleLoadClinical(appt)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 min-h-[40px]"
                        >
                          <Lock className="w-3.5 h-3.5 text-teal-700" />
                          {isEditingClinical ? 'Reload Notes' : 'Clinical & Care Notes'}
                        </button>
                      </div>

                      {isEditingClinical && (
                        <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                          <div className="space-y-1">
                            <label className="block text-xs font-semibold text-slate-900">
                              Private Clinical Notes (Doctor-Only · Hidden from Reception & Admin)
                            </label>
                            <textarea
                              rows={3}
                              maxLength={2000}
                              value={draft.privateClinicalText}
                              onChange={(e) =>
                                onUpdateDraft({ privateClinicalText: e.target.value })
                              }
                              placeholder="Confidential examination findings..."
                              className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs text-slate-900"
                            />
                          </div>

                          <div className="space-y-1">
                            <label className="block text-xs font-semibold text-slate-900">
                              Patient Care Instructions & Follow-Up Plan
                            </label>
                            <textarea
                              rows={3}
                              maxLength={1500}
                              value={draft.careInstructionsText}
                              onChange={(e) =>
                                onUpdateDraft({ careInstructionsText: e.target.value })
                              }
                              placeholder="Medication guidance, rest instructions, warning signs..."
                              className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs text-slate-900"
                            />
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <label className="flex items-center gap-2 text-xs text-slate-700">
                              <input
                                type="checkbox"
                                checked={draft.followUpRecommended}
                                onChange={(e) =>
                                  onUpdateDraft({ followUpRecommended: e.target.checked })
                                }
                                className="h-4 w-4 rounded border-slate-300 text-teal-700"
                              />
                              Recommend follow-up visit
                            </label>
                            <label className="flex items-center gap-2 text-xs text-slate-700">
                              <input
                                type="checkbox"
                                checked={draft.releaseToPatient}
                                onChange={(e) =>
                                  onUpdateDraft({ releaseToPatient: e.target.checked })
                                }
                                className="h-4 w-4 rounded border-slate-300 text-teal-700"
                              />
                              Release care summary to patient
                            </label>
                          </div>

                          {draft.followUpRecommended && (
                            <input
                              type="text"
                              value={draft.followUpWindow}
                              onChange={(e) => onUpdateDraft({ followUpWindow: e.target.value })}
                              placeholder="e.g., Follow up in 14 days"
                              className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs text-slate-900 min-h-[40px]"
                            />
                          )}

                          <button
                            type="button"
                            onClick={() => onSaveClinicalAndCare(appt)}
                            className="px-4 py-2.5 rounded-xl bg-teal-700 text-white text-xs font-medium hover:bg-teal-800 min-h-[40px]"
                          >
                            Save Clinical & Care Records
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Availability Manager */}
          <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200/80 p-5 space-y-4">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-teal-700" />
              <h3 className="text-sm font-semibold text-slate-900">
                Manage My Availability Slots
              </h3>
            </div>

            {myDoctorProfiles.length === 0 ? (
              <p className="text-xs text-slate-600">
                No doctor profile is linked to your account UID yet.
              </p>
            ) : (
              myDoctorProfiles.map((docProf) => {
                const docSlots = slots.filter((s) => s.doctorId === docProf.doctorId);
                return (
                  <div key={docProf.doctorId} className="space-y-3 border-t border-slate-100 pt-3">
                    <div className="text-xs font-semibold text-slate-900">
                      {docProf.fullName} · {docProf.specialty}
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      <input
                        type="date"
                        value={draft.newSlotDate}
                        onChange={(e) => onUpdateDraft({ newSlotDate: e.target.value })}
                        className="px-2.5 py-2 rounded-xl border border-slate-200 text-xs font-mono min-h-[40px]"
                      />
                      <input
                        type="time"
                        value={draft.newSlotStart}
                        onChange={(e) => onUpdateDraft({ newSlotStart: e.target.value })}
                        className="px-2.5 py-2 rounded-xl border border-slate-200 text-xs font-mono min-h-[40px]"
                      />
                      <input
                        type="time"
                        value={draft.newSlotEnd}
                        onChange={(e) => onUpdateDraft({ newSlotEnd: e.target.value })}
                        className="px-2.5 py-2 rounded-xl border border-slate-200 text-xs font-mono min-h-[40px]"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => onCreateSlot(docProf)}
                      className="w-full py-2.5 rounded-xl bg-slate-900 text-white text-xs font-medium hover:bg-slate-800 min-h-[40px]"
                    >
                      Publish Working Slot
                    </button>

                    <div className="max-h-64 overflow-y-auto space-y-1.5 pr-1">
                      {docSlots.slice(0, 14).map((slot) => (
                        <div
                          key={slot.slotId}
                          className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl border border-slate-100 bg-slate-50/60 text-xs"
                        >
                          <span className="font-mono tabular-nums text-slate-800">
                            {slot.date} {slot.startTime}–{slot.endTime}
                          </span>
                          {slot.slotStatus === 'booked' ? (
                            <span className="text-teal-700 font-medium">Booked</span>
                          ) : (
                            <button
                              type="button"
                              onClick={() =>
                                onToggleSlotStatus(
                                  slot,
                                  slot.slotStatus === 'available' ? 'unavailable' : 'available'
                                )
                              }
                              className="text-xs font-medium text-slate-700 underline"
                            >
                              {slot.slotStatus === 'available' ? 'Mark Unavailable' : 'Reopen'}
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* ACTOR 3: RECEPTIONIST DESK */}
      {activeTab === 'receptionist' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900">
                Clinic Scheduling Queue (No Clinical Notes Visible)
              </h3>
              <span className="text-xs text-slate-500 font-mono tabular-nums">
                {appointments.length} total
              </span>
            </div>

            {appointments.map((appt) => (
              <div
                key={appt.appointmentId}
                className="bg-white rounded-2xl border border-slate-200/80 p-4 space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-xs text-slate-500 font-mono tabular-nums">
                      {appt.date} {appt.startTime} · {appt.clinicName}
                    </div>
                    <div className="text-sm font-semibold text-slate-900 mt-0.5">
                      {appt.patientName} → {appt.doctorName}
                    </div>
                    {appt.lateArrivalFlag && (
                      <div className="text-xs text-amber-700 font-medium mt-0.5">
                        Patient flagged late arrival — verify with doctor
                      </div>
                    )}
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded-lg border text-xs font-medium ${STATUS_STYLE[appt.status]}`}
                  >
                    {appt.status}
                  </span>
                </div>

                <div className="flex flex-wrap gap-2">
                  {appt.status === 'Requested' && (
                    <>
                      <button
                        type="button"
                        onClick={() => onTransitionStatus(appt, 'Confirmed')}
                        className="px-3 py-2 rounded-xl bg-teal-700 text-white text-xs font-medium min-h-[38px]"
                      >
                        Confirm
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onTransitionStatus(appt, 'Rejected', 'Rejected by reception policy')
                        }
                        className="px-3 py-2 rounded-xl border border-rose-200 text-rose-700 text-xs font-medium min-h-[38px]"
                      >
                        Reject
                      </button>
                    </>
                  )}
                  {appt.status === 'Confirmed' && (
                    <>
                      <button
                        type="button"
                        onClick={() => onTransitionStatus(appt, 'Checked-in')}
                        className="px-3 py-2 rounded-xl bg-sky-700 text-white text-xs font-medium min-h-[38px]"
                      >
                        Check-In Arrival
                      </button>
                      <button
                        type="button"
                        onClick={() => onTransitionStatus(appt, 'No-show')}
                        className="px-3 py-2 rounded-xl border border-rose-200 text-rose-700 text-xs font-medium min-h-[38px]"
                      >
                        Record No-Show
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* Assistance & Call-Back Queue */}
          <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200/80 p-5 space-y-3">
            <h3 className="text-sm font-semibold text-slate-900">
              Patient Assistance & Call-Backs ({assistanceRequests.length})
            </h3>
            {assistanceRequests.length === 0 ? (
              <p className="text-xs text-slate-500">No open assistance requests.</p>
            ) : (
              <div className="space-y-2.5">
                {assistanceRequests.map((req) => (
                  <div
                    key={req.requestId}
                    className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/60 space-y-2 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-slate-900">
                        {req.patientName} · {req.requestType}
                      </span>
                      <span className="font-mono text-slate-600 capitalize">{req.status}</span>
                    </div>
                    <div className="text-slate-700">{req.note}</div>
                    <div className="text-slate-500 font-mono">
                      Contact: {req.preferredContact}
                    </div>
                    {req.status !== 'resolved' && (
                      <div className="flex gap-2 pt-1">
                        {req.status === 'open' && (
                          <button
                            type="button"
                            onClick={() => onHandleAssistance(req, 'in-review')}
                            className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-800 font-medium min-h-[36px]"
                          >
                            Mark In Review
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onHandleAssistance(req, 'resolved')}
                          className="px-3 py-1.5 rounded-lg bg-teal-700 text-white font-medium min-h-[36px]"
                        >
                          Resolve Request
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ACTOR 4: ADMIN & AUDIT CONSOLE */}
      {activeTab === 'admin' && (
        <div className="space-y-6">
          <div className="bg-white rounded-2xl border border-slate-200/80 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <SpriteIcon name="admin" size={44} />
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  Clinic Directory & Slot Provisioning
                </h3>
                <p className="text-xs text-slate-600 mt-0.5">
                  {clinics.length} clinics · {doctors.length} verified doctors · {slots.length}{' '}
                  availability slots in Firestore.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onSeedDirectory}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-teal-700 text-white text-xs font-medium hover:bg-teal-800 min-h-[44px] whitespace-nowrap"
            >
              Initialize / Refresh Sample Clinics & Slots
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Users & Role Verification */}
            <div className="lg:col-span-7 space-y-4">
              <div className="bg-white rounded-2xl border border-slate-200/80 p-5 space-y-3">
                <div className="flex items-center gap-2">
                  <UserCog className="w-4 h-4 text-teal-700" />
                  <h3 className="text-sm font-semibold text-slate-900">
                    Role Verification Requests ({roleRequests.length})
                  </h3>
                </div>
                {roleRequests.length === 0 ? (
                  <p className="text-xs text-slate-500">No pending role verification requests.</p>
                ) : (
                  <div className="space-y-2.5">
                    {roleRequests.map((rr) => (
                      <div
                        key={rr.requestId}
                        className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/50 space-y-2 text-xs"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-slate-900">
                            {rr.fullName} → {rr.requestedRole}
                          </span>
                          <span className="font-mono capitalize text-slate-600">{rr.status}</span>
                        </div>
                        <div className="text-slate-600">
                          {rr.specialty ? `${rr.specialty} · ` : ''}
                          {rr.licenseNote}
                        </div>
                        {rr.status === 'pending' && (
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() => onReviewRoleRequest(rr, 'approved')}
                              className="px-3 py-1.5 rounded-lg bg-teal-700 text-white font-medium min-h-[36px]"
                            >
                              Approve Role
                            </button>
                            <button
                              type="button"
                              onClick={() => onReviewRoleRequest(rr, 'declined')}
                              className="px-3 py-1.5 rounded-lg border border-rose-200 text-rose-700 font-medium min-h-[36px]"
                            >
                              Decline
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="bg-white rounded-2xl border border-slate-200/80 p-5 space-y-3">
                <h3 className="text-sm font-semibold text-slate-900">
                  User Accounts & Access Control ({usersDirectory.length})
                </h3>
                <div className="space-y-2.5">
                  {usersDirectory.map((u) => {
                    const edit = roleEdits[u.userId] ?? {
                      role: u.role,
                      status: u.accountStatus,
                    };
                    return (
                      <div
                        key={u.userId}
                        className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 rounded-xl border border-slate-200 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="font-semibold text-slate-900 truncate">{u.fullName}</div>
                          <div className="font-mono text-[11px] text-slate-500 truncate">
                            {u.userId}
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <select
                            value={edit.role}
                            onChange={(e) =>
                              setRoleEdits((prev) => ({
                                ...prev,
                                [u.userId]: { ...edit, role: e.target.value as UserRole },
                              }))
                            }
                            className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs min-h-[36px]"
                          >
                            <option value="patient">patient</option>
                            <option value="doctor">doctor</option>
                            <option value="receptionist">receptionist</option>
                            <option value="admin">admin</option>
                          </select>
                          <select
                            value={edit.status}
                            onChange={(e) =>
                              setRoleEdits((prev) => ({
                                ...prev,
                                [u.userId]: {
                                  ...edit,
                                  status: e.target.value as 'active' | 'suspended',
                                },
                              }))
                            }
                            className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs min-h-[36px]"
                          >
                            <option value="active">active</option>
                            <option value="suspended">suspended</option>
                          </select>
                          <button
                            type="button"
                            onClick={() => onUpdateUserRole(u, edit.role, edit.status)}
                            className="px-3 py-1.5 rounded-lg bg-slate-900 text-white font-medium min-h-[36px]"
                          >
                            Apply
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Audit Logs */}
            <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200/80 p-5 space-y-3">
              <div className="flex items-center gap-2">
                <Shield className="w-4 h-4 text-teal-700" />
                <h3 className="text-sm font-semibold text-slate-900">
                  Audited Operational Logs (No Clinical Data)
                </h3>
              </div>
              <div className="max-h-96 overflow-y-auto space-y-2 pr-1">
                {auditLogs.map((log) => (
                  <div
                    key={log.logId}
                    className="p-2.5 rounded-xl border border-slate-100 bg-slate-50/70 text-xs space-y-0.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-semibold text-slate-900">{log.action}</span>
                      <span className="text-slate-500 capitalize">{log.actorRole}</span>
                    </div>
                    <div className="font-mono text-[11px] text-slate-500 truncate">
                      {log.recordType}: {log.recordId}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
