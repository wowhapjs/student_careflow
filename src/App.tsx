import React, { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import { AnimatePresence, motion } from 'motion/react';
import {
  Bell,
  CalendarCheck,
  CalendarPlus,
  ChevronLeft,
  ChevronRight,
  Search,
  UserCircle2,
} from 'lucide-react';
import { auth, formatReadableFirestoreError, googleProvider } from './lib/firebase';
import {
  adminReviewRoleRequest,
  adminUpdateUserRole,
  bookAppointmentTransaction,
  cleanId,
  createAvailabilitySlot,
  ensureUserAccount,
  fetchPublicDirectory,
  fetchUserScopedData,
  flagLateArrival,
  getUpcomingDates,
  markNotificationRead,
  requestAndCompleteReschedule,
  saveDoctorClinicalAndCare,
  savePrivateProfile,
  seedHospitalDirectory,
  submitAssistanceRequest,
  submitRoleRequest,
  toggleSlotAvailability,
  transitionAppointmentStatus,
  updateAssistanceStatus,
} from './lib/firestoreService';
import {
  AllViewDrafts,
  Appointment,
  AppointmentStatus,
  AssistanceRequest,
  AuditLog,
  AvailabilitySlot,
  Clinic,
  DoctorProfile,
  NotificationRecord,
  RoleRequest,
  UserAccount,
  UserPrivateInfo,
  UserRole,
  ViewId,
  ViewTaskState,
} from './types/system';
import { ErrorBoundary } from './components/ErrorBoundary';
import { SpriteSheetDefinitions } from './components/SpriteSheet';
import { FindCareView } from './components/views/FindCareView';
import { BookConfirmView } from './components/views/BookConfirmView';
import { VisitsFlowView } from './components/views/VisitsFlowView';
import { AlertsPrepView } from './components/views/AlertsPrepView';
import { AccountBriefView } from './components/views/AccountBriefView';

const VIEW_ORDER: ViewId[] = ['find-care', 'book', 'visits', 'alerts', 'account'];

const VIEW_TABS: { id: ViewId; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'find-care', label: 'Find Care', icon: Search },
  { id: 'book', label: 'Book', icon: CalendarPlus },
  { id: 'visits', label: 'Visits', icon: CalendarCheck },
  { id: 'alerts', label: 'Alerts', icon: Bell },
  { id: 'account', label: 'Account', icon: UserCircle2 },
];

function createInitialDrafts(): AllViewDrafts {
  const today = getUpcomingDates(1)[0];
  return {
    findCare: {
      searchQuery: '',
      specialtyFilter: 'All',
      clinicFilter: 'All',
      selectedDate: today,
      selectedDoctorId: '',
      selectedSlotId: '',
      callbackNote: '',
      callbackContact: '',
      callbackIdempotencyKey: cleanId('assist_cb'),
    },
    booking: {
      idempotencyAppointmentId: cleanId('appt'),
      doctorId: '',
      slotId: '',
      consultationChannel: 'In-Person Clinic',
      reasonSummary: '',
      consentReminders: true,
      forPatientId: '',
      forPatientName: '',
      lastConfirmedAppointmentId: '',
    },
    visits: {
      activeActorTab: 'patient',
      rescheduleAppointmentId: '',
      rescheduleNewSlotId: '',
      rescheduleNote: '',
      cancelAppointmentId: '',
      cancelReason: '',
      selectedClinicalAppointmentId: '',
      careInstructionsText: '',
      followUpRecommended: false,
      followUpWindow: 'In 2 weeks',
      releaseToPatient: true,
      privateClinicalText: '',
      newSlotDate: today,
      newSlotStart: '11:30',
      newSlotEnd: '12:00',
      newSlotIdempotencyKey: cleanId('slot'),
    },
    alerts: {
      assistanceType: 'booking-help',
      preferredContact: '',
      note: '',
      idempotencyKey: cleanId('assist'),
    },
    account: {
      fullName: '',
      phone: '',
      dateOfBirth: '',
      emergencyContact: '',
      consentNotifications: true,
      requestedRole: 'doctor',
      specialty: '',
      clinicId: '',
      licenseNote: '',
      roleRequestIdempotencyKey: cleanId('rolereq'),
    },
  };
}

function createInitialTaskStates(): Record<ViewId, ViewTaskState> {
  return {
    'find-care': { phase: 'idle' },
    book: { phase: 'idle' },
    visits: { phase: 'idle' },
    alerts: { phase: 'idle' },
    account: { phase: 'idle' },
  };
}

function nowTimeLabel(): string {
  return new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

function purgeAllSessionDrafts(): void {
  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < sessionStorage.length; i++) {
      const k = sessionStorage.key(i);
      if (k && k.startsWith('careflow_drafts_')) {
        keysToRemove.push(k);
      }
    }
    keysToRemove.forEach((k) => sessionStorage.removeItem(k));
  } catch {
    // Ignore storage unavailability
  }
}

export function CareFlowApp() {
  const [activeView, setActiveView] = useState<ViewId>('find-care');
  const [swipeDir, setSwipeDir] = useState<number>(1);

  // Auth & User State
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [currentUser, setCurrentUser] = useState<UserAccount | null>(null);
  const [privateInfo, setPrivateInfo] = useState<UserPrivateInfo | null>(null);
  const [isSigningIn, setIsSigningIn] = useState<boolean>(false);

  // Public Directory State
  const [clinics, setClinics] = useState<Clinic[]>([]);
  const [doctors, setDoctors] = useState<DoctorProfile[]>([]);
  const [slots, setSlots] = useState<AvailabilitySlot[]>([]);
  const [isLoadingDirectory, setIsLoadingDirectory] = useState<boolean>(false);

  // Private / Role-Scoped State (cleared on sign-out)
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [notifications, setNotifications] = useState<NotificationRecord[]>([]);
  const [assistanceRequests, setAssistanceRequests] = useState<AssistanceRequest[]>([]);
  const [roleRequests, setRoleRequests] = useState<RoleRequest[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [usersDirectory, setUsersDirectory] = useState<UserAccount[]>([]);

  // Per-View Persistent Drafts & Task States
  const [drafts, setDrafts] = useState<AllViewDrafts>(() => createInitialDrafts());
  const [taskStates, setTaskStates] = useState<Record<ViewId, ViewTaskState>>(() =>
    createInitialTaskStates()
  );

  // Touch swipe refs
  const touchStartRef = useRef<{ x: number; y: number; ignore: boolean } | null>(null);
  const seededThisSessionRef = useRef<boolean>(false);

  const navigateTo = useCallback(
    (target: ViewId) => {
      if (target === activeView) return;
      const fromIdx = VIEW_ORDER.indexOf(activeView);
      const toIdx = VIEW_ORDER.indexOf(target);
      setSwipeDir(toIdx >= fromIdx ? 1 : -1);
      setActiveView(target);
    },
    [activeView]
  );

  const setViewTaskState = useCallback((view: ViewId, state: ViewTaskState) => {
    setTaskStates((prev) => ({ ...prev, [view]: state }));
  }, []);

  const clearPrivateState = useCallback(() => {
    setCurrentUser(null);
    setPrivateInfo(null);
    setAppointments([]);
    setNotifications([]);
    setAssistanceRequests([]);
    setRoleRequests([]);
    setAuditLogs([]);
    setUsersDirectory([]);
    setDrafts(createInitialDrafts());
    setTaskStates(createInitialTaskStates());
    purgeAllSessionDrafts();
    seededThisSessionRef.current = false;
  }, []);

  // Persist drafts in sessionStorage keyed by current user UID
  useEffect(() => {
    const key = `careflow_drafts_${currentUser?.userId ?? 'anon'}`;
    try {
      sessionStorage.setItem(key, JSON.stringify(drafts));
    } catch {
      // Ignore storage quota errors
    }
  }, [drafts, currentUser?.userId]);

  const refreshPublicDirectory = useCallback(async () => {
    setIsLoadingDirectory(true);
    try {
      const dir = await fetchPublicDirectory();
      setClinics(dir.clinics);
      setDoctors(dir.doctors);
      setSlots(dir.slots);
      setTaskStates((prev) => ({
        ...prev,
        'find-care': {
          ...prev['find-care'],
          lastSyncedAt: nowTimeLabel(),
        },
      }));
    } catch (error) {
      setViewTaskState('find-care', {
        phase: 'error',
        errorMessage: formatReadableFirestoreError(error),
        retryable: false,
      });
    } finally {
      setIsLoadingDirectory(false);
    }
  }, [setViewTaskState]);

  const refreshAllData = useCallback(
    async (userOverride?: User | null, accountOverride?: UserAccount | null) => {
      const u = userOverride ?? firebaseUser;
      const acc = accountOverride ?? currentUser;
      const dir = await fetchPublicDirectory();
      setClinics(dir.clinics);
      setDoctors(dir.doctors);
      setSlots(dir.slots);

      if (u && acc) {
        const scoped = await fetchUserScopedData(u, acc);
        setAppointments(scoped.appointments);
        setNotifications(scoped.notifications);
        setAssistanceRequests(scoped.assistanceRequests);
        setRoleRequests(scoped.roleRequests);
        setAuditLogs(scoped.auditLogs);
        setUsersDirectory(scoped.usersDirectory);
      }
    },
    [firebaseUser, currentUser]
  );

  // Initial public directory fetch
  useEffect(() => {
    void refreshPublicDirectory();
  }, [refreshPublicDirectory]);

  // Firebase Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (!user) {
        clearPrivateState();
        return;
      }

      try {
        const { account, privateInfo: priv } = await ensureUserAccount(user);
        setCurrentUser(account);
        setPrivateInfo(priv);

        // Restore UID-scoped drafts if stored in sessionStorage, and hydrate account profile
        const savedRaw = sessionStorage.getItem(`careflow_drafts_${account.userId}`);
        let restored: AllViewDrafts | null = null;
        if (savedRaw) {
          try {
            restored = JSON.parse(savedRaw) as AllViewDrafts;
          } catch {
            restored = null;
          }
        }

        setDrafts((prev) => {
          const base = restored ?? prev;
          return {
            ...base,
            account: {
              ...base.account,
              fullName: account.fullName || base.account.fullName,
              phone: priv.phone ?? base.account.phone,
              dateOfBirth: priv.dateOfBirth ?? base.account.dateOfBirth,
              emergencyContact: priv.emergencyContact ?? base.account.emergencyContact,
              consentNotifications: priv.consentNotifications,
            },
          };
        });

        // Auto-seed clinics & doctors once if Admin signs in to empty directory
        const dir = await fetchPublicDirectory();
        if (account.role === 'admin' && dir.clinics.length === 0 && !seededThisSessionRef.current) {
          seededThisSessionRef.current = true;
          await seedHospitalDirectory(account);
        }

        await refreshAllData(user, account);
        setTaskStates((prev) => ({
          ...prev,
          account: {
            phase: 'confirmed',
            message: `Signed in as ${account.fullName} (${account.role})`,
            lastSyncedAt: nowTimeLabel(),
          },
        }));
      } catch (error) {
        setViewTaskState('account', {
          phase: 'error',
          errorMessage: formatReadableFirestoreError(error),
          retryable: false,
        });
      }
    });

    return () => unsub();
  }, [clearPrivateState, refreshAllData, setViewTaskState]);

  const handleSignInGoogle = async () => {
    setIsSigningIn(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      setViewTaskState('account', {
        phase: 'error',
        errorMessage: formatReadableFirestoreError(error),
        retryable: false,
      });
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleSignOutClearState = async () => {
    try {
      await signOut(auth);
      clearPrivateState();
    } catch (error) {
      setViewTaskState('account', {
        phase: 'error',
        errorMessage: formatReadableFirestoreError(error),
        retryable: false,
      });
    }
  };

  // Swipe Handlers
  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null;
    const ignore = Boolean(target?.closest('[data-no-swipe="true"], input, textarea, select'));
    const touch = e.touches[0];
    touchStartRef.current = { x: touch.clientX, y: touch.clientY, ignore };
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    const start = touchStartRef.current;
    touchStartRef.current = null;
    if (!start || start.ignore) return;
    const touch = e.changedTouches[0];
    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;
    if (Math.abs(dx) < 64 || Math.abs(dx) < Math.abs(dy) * 1.4) return;

    const currentIdx = VIEW_ORDER.indexOf(activeView);
    if (dx < 0 && currentIdx < VIEW_ORDER.length - 1) {
      navigateTo(VIEW_ORDER[currentIdx + 1]);
    } else if (dx > 0 && currentIdx > 0) {
      navigateTo(VIEW_ORDER[currentIdx - 1]);
    }
  };

  // Handlers with Confirm-After-Firebase, Draft Preservation, and Post-Write Refresh
  const handleProceedToBook = (doctorId: string, slotId: string) => {
    const docItem = doctors.find((d) => d.doctorId === doctorId);
    const defaultChannel =
      docItem?.consultationChannel === 'Video Telehealth'
        ? 'Video Telehealth'
        : 'In-Person Clinic';
    setDrafts((prev) => ({
      ...prev,
      booking: {
        ...prev.booking,
        doctorId,
        slotId,
        consultationChannel: defaultChannel,
        lastConfirmedAppointmentId: '',
      },
    }));
    setViewTaskState('book', { phase: 'drafting' });
    navigateTo('book');
  };

  const handleSubmitFindCareCallback = async () => {
    if (!currentUser) return;
    const { callbackContact, callbackNote, callbackIdempotencyKey, selectedDoctorId } =
      drafts.findCare;
    if (!callbackContact.trim() || !callbackNote.trim()) {
      setViewTaskState('find-care', {
        phase: 'error',
        errorMessage: 'Please enter both preferred contact and request details.',
        retryable: false,
      });
      return;
    }
    const docItem = doctors.find((d) => d.doctorId === selectedDoctorId);
    setViewTaskState('find-care', {
      phase: 'submitting',
      message: 'Sending reception call-back request to Firebase...',
    });
    try {
      await submitAssistanceRequest({
        requestId: callbackIdempotencyKey,
        patient: currentUser,
        clinicId: docItem?.clinicId,
        doctorId: docItem?.doctorId,
        requestType: 'no-slot-callback',
        preferredContact: callbackContact,
        note: callbackNote,
      });
      await refreshAllData();
      setDrafts((prev) => ({
        ...prev,
        findCare: {
          ...prev.findCare,
          callbackNote: '',
          callbackIdempotencyKey: cleanId('assist_cb'),
        },
      }));
      setViewTaskState('find-care', {
        phase: 'confirmed',
        message: 'Reception call-back request confirmed by Firebase.',
        lastSyncedAt: nowTimeLabel(),
      });
    } catch (error) {
      setViewTaskState('find-care', {
        phase: 'error',
        errorMessage: formatReadableFirestoreError(error),
        retryable: true,
      });
    }
  };

  const handleSubmitBooking = async () => {
    if (!currentUser) return;
    const b = drafts.booking;
    const doctor = doctors.find((d) => d.doctorId === b.doctorId);
    const slot = slots.find((s) => s.slotId === b.slotId);
    if (!doctor || !slot) {
      setViewTaskState('book', {
        phase: 'error',
        errorMessage: 'Selected doctor or time slot is missing.',
        retryable: false,
      });
      return;
    }

    const patientId = b.forPatientId || currentUser.userId;
    const patientName = b.forPatientName || currentUser.fullName;

    setViewTaskState('book', {
      phase: 'submitting',
      message: 'Locking slot and confirming appointment with Firebase...',
    });

    try {
      const res = await bookAppointmentTransaction({
        appointmentId: b.idempotencyAppointmentId,
        actorUser: currentUser,
        patientId,
        patientName,
        doctor,
        slot,
        consultationChannel: b.consultationChannel,
        reasonSummary: b.reasonSummary,
        consentReminders: b.consentReminders,
      });

      await refreshAllData();
      setDrafts((prev) => ({
        ...prev,
        booking: {
          ...prev.booking,
          lastConfirmedAppointmentId: res.appointmentId,
          idempotencyAppointmentId: cleanId('appt'),
          reasonSummary: '',
          doctorId: '',
          slotId: '',
        },
        findCare: {
          ...prev.findCare,
          selectedSlotId: '',
        },
      }));
      setViewTaskState('book', {
        phase: 'confirmed',
        message: res.alreadyConfirmed
          ? 'Booking was already recorded safely on Firebase.'
          : 'Appointment confirmed and slot locked in Firebase.',
        lastSyncedAt: nowTimeLabel(),
      });
    } catch (error) {
      // Keep entire booking draft intact for safe retry
      setViewTaskState('book', {
        phase: 'error',
        errorMessage: formatReadableFirestoreError(error),
        retryable: true,
      });
    }
  };

  const handleTransitionStatus = async (
    appt: Appointment,
    nextStatus: AppointmentStatus,
    reason?: string
  ) => {
    if (!currentUser) return;
    setViewTaskState('visits', {
      phase: 'submitting',
      message: `Updating status to ${nextStatus} in Firebase...`,
    });
    try {
      await transitionAppointmentStatus({
        appointment: appt,
        nextStatus,
        actorUser: currentUser,
        reason,
      });
      await refreshAllData();
      if (nextStatus === 'Cancelled') {
        setDrafts((prev) => ({
          ...prev,
          visits: { ...prev.visits, cancelAppointmentId: '', cancelReason: '' },
        }));
      }
      setViewTaskState('visits', {
        phase: 'confirmed',
        message: `Appointment updated to ${nextStatus}.`,
        lastSyncedAt: nowTimeLabel(),
      });
    } catch (error) {
      setViewTaskState('visits', {
        phase: 'error',
        errorMessage: formatReadableFirestoreError(error),
        retryable: false,
      });
    }
  };

  const handleCompleteReschedule = async (
    appt: Appointment,
    newSlot: AvailabilitySlot,
    note: string
  ) => {
    if (!currentUser) return;
    setViewTaskState('visits', {
      phase: 'submitting',
      message: 'Swapping time slot atomically in Firebase...',
    });
    try {
      await requestAndCompleteReschedule({
        appointment: appt,
        newSlot,
        note,
        actorUser: currentUser,
      });
      await refreshAllData();
      setDrafts((prev) => ({
        ...prev,
        visits: {
          ...prev.visits,
          rescheduleAppointmentId: '',
          rescheduleNewSlotId: '',
          rescheduleNote: '',
        },
      }));
      setViewTaskState('visits', {
        phase: 'confirmed',
        message: `Rescheduled to ${newSlot.date} at ${newSlot.startTime}.`,
        lastSyncedAt: nowTimeLabel(),
      });
    } catch (error) {
      setViewTaskState('visits', {
        phase: 'error',
        errorMessage: formatReadableFirestoreError(error),
        retryable: false,
      });
    }
  };

  const handleToggleLateArrival = async (appt: Appointment, flag: boolean) => {
    if (!currentUser) return;
    setViewTaskState('visits', {
      phase: 'submitting',
      message: 'Updating arrival notice in Firebase...',
    });
    try {
      await flagLateArrival(appt, flag, currentUser);
      await refreshAllData();
      setViewTaskState('visits', {
        phase: 'confirmed',
        message: flag ? 'Late arrival flagged for reception.' : 'Late arrival notice cleared.',
        lastSyncedAt: nowTimeLabel(),
      });
    } catch (error) {
      setViewTaskState('visits', {
        phase: 'error',
        errorMessage: formatReadableFirestoreError(error),
        retryable: false,
      });
    }
  };

  const handleSaveClinicalAndCare = async (appt: Appointment) => {
    if (!currentUser) return;
    const v = drafts.visits;
    setViewTaskState('visits', {
      phase: 'submitting',
      message: 'Saving clinical and care records to Firebase...',
    });
    try {
      await saveDoctorClinicalAndCare({
        appointment: appt,
        actorUser: currentUser,
        instructions: v.careInstructionsText,
        followUpRecommended: v.followUpRecommended,
        followUpWindow: v.followUpWindow,
        releasedToPatient: v.releaseToPatient,
        privateClinicalText: v.privateClinicalText,
      });
      await refreshAllData();
      setViewTaskState('visits', {
        phase: 'confirmed',
        message: 'Clinical notes & care instructions saved.',
        lastSyncedAt: nowTimeLabel(),
      });
    } catch (error) {
      setViewTaskState('visits', {
        phase: 'error',
        errorMessage: formatReadableFirestoreError(error),
        retryable: false,
      });
    }
  };

  const handleCreateSlot = async (doctor: DoctorProfile) => {
    if (!currentUser) return;
    const v = drafts.visits;
    setViewTaskState('visits', {
      phase: 'submitting',
      message: 'Publishing availability slot to Firebase...',
    });
    try {
      await createAvailabilitySlot({
        slotId: v.newSlotIdempotencyKey,
        doctor,
        date: v.newSlotDate,
        startTime: v.newSlotStart,
        endTime: v.newSlotEnd,
        actorUser: currentUser,
      });
      await refreshAllData();
      setDrafts((prev) => ({
        ...prev,
        visits: { ...prev.visits, newSlotIdempotencyKey: cleanId('slot') },
      }));
      setViewTaskState('visits', {
        phase: 'confirmed',
        message: `Published slot ${v.newSlotDate} ${v.newSlotStart}–${v.newSlotEnd}.`,
        lastSyncedAt: nowTimeLabel(),
      });
    } catch (error) {
      setViewTaskState('visits', {
        phase: 'error',
        errorMessage: formatReadableFirestoreError(error),
        retryable: false,
      });
    }
  };

  const handleToggleSlotStatus = async (
    slot: AvailabilitySlot,
    next: 'available' | 'unavailable'
  ) => {
    if (!currentUser) return;
    setViewTaskState('visits', {
      phase: 'submitting',
      message: 'Updating slot status in Firebase...',
    });
    try {
      await toggleSlotAvailability(slot, next, currentUser);
      await refreshAllData();
      setViewTaskState('visits', {
        phase: 'confirmed',
        message: `Slot ${slot.startTime} marked ${next}.`,
        lastSyncedAt: nowTimeLabel(),
      });
    } catch (error) {
      setViewTaskState('visits', {
        phase: 'error',
        errorMessage: formatReadableFirestoreError(error),
        retryable: false,
      });
    }
  };

  const handleAssistanceAction = async (
    req: AssistanceRequest,
    status: 'in-review' | 'resolved'
  ) => {
    if (!currentUser) return;
    setViewTaskState('visits', {
      phase: 'submitting',
      message: 'Updating assistance request...',
    });
    try {
      await updateAssistanceStatus(req, status, currentUser);
      await refreshAllData();
      setViewTaskState('visits', {
        phase: 'confirmed',
        message: `Assistance ticket marked ${status}.`,
        lastSyncedAt: nowTimeLabel(),
      });
    } catch (error) {
      setViewTaskState('visits', {
        phase: 'error',
        errorMessage: formatReadableFirestoreError(error),
        retryable: false,
      });
    }
  };

  const handleSeedDirectory = async () => {
    if (!currentUser) return;
    setViewTaskState('visits', {
      phase: 'submitting',
      message: 'Writing clinics, doctors, and availability slots to Firebase...',
    });
    try {
      await seedHospitalDirectory(currentUser);
      await refreshAllData();
      setViewTaskState('visits', {
        phase: 'confirmed',
        message: 'Hospital directory and schedule slots initialized.',
        lastSyncedAt: nowTimeLabel(),
      });
    } catch (error) {
      setViewTaskState('visits', {
        phase: 'error',
        errorMessage: formatReadableFirestoreError(error),
        retryable: false,
      });
    }
  };

  const handleUpdateUserRole = async (
    target: UserAccount,
    role: UserRole,
    status: 'active' | 'suspended'
  ) => {
    if (!currentUser) return;
    setViewTaskState('visits', {
      phase: 'submitting',
      message: `Updating ${target.fullName} role in Firebase...`,
    });
    try {
      await adminUpdateUserRole({
        targetUser: target,
        newRole: role,
        accountStatus: status,
        adminUser: currentUser,
      });
      await refreshAllData();
      setViewTaskState('visits', {
        phase: 'confirmed',
        message: `Updated ${target.fullName} to ${role} (${status}).`,
        lastSyncedAt: nowTimeLabel(),
      });
    } catch (error) {
      setViewTaskState('visits', {
        phase: 'error',
        errorMessage: formatReadableFirestoreError(error),
        retryable: false,
      });
    }
  };

  const handleReviewRoleRequest = async (
    req: RoleRequest,
    decision: 'approved' | 'declined'
  ) => {
    if (!currentUser) return;
    setViewTaskState('visits', {
      phase: 'submitting',
      message: `Recording ${decision} decision in Firebase...`,
    });
    try {
      await adminReviewRoleRequest({
        request: req,
        decision,
        adminUser: currentUser,
        clinics,
      });
      await refreshAllData();
      setViewTaskState('visits', {
        phase: 'confirmed',
        message: `Role request ${decision}.`,
        lastSyncedAt: nowTimeLabel(),
      });
    } catch (error) {
      setViewTaskState('visits', {
        phase: 'error',
        errorMessage: formatReadableFirestoreError(error),
        retryable: false,
      });
    }
  };

  const handleMarkNotificationRead = async (notificationId: string) => {
    setViewTaskState('alerts', {
      phase: 'submitting',
      message: 'Confirming read receipt in Firebase...',
    });
    try {
      await markNotificationRead(notificationId);
      await refreshAllData();
      setViewTaskState('alerts', {
        phase: 'confirmed',
        message: 'Notification marked read.',
        lastSyncedAt: nowTimeLabel(),
      });
    } catch (error) {
      setViewTaskState('alerts', {
        phase: 'error',
        errorMessage: formatReadableFirestoreError(error),
        retryable: false,
      });
    }
  };

  const handleSubmitAlertsAssistance = async () => {
    if (!currentUser) return;
    const a = drafts.alerts;
    if (!a.preferredContact.trim() || !a.note.trim()) {
      setViewTaskState('alerts', {
        phase: 'error',
        errorMessage: 'Enter both your contact details and a short note.',
        retryable: false,
      });
      return;
    }
    setViewTaskState('alerts', {
      phase: 'submitting',
      message: 'Submitting assistance request to Firebase...',
    });
    try {
      await submitAssistanceRequest({
        requestId: a.idempotencyKey,
        patient: currentUser,
        requestType: a.assistanceType,
        preferredContact: a.preferredContact,
        note: a.note,
      });
      await refreshAllData();
      setDrafts((prev) => ({
        ...prev,
        alerts: {
          ...prev.alerts,
          note: '',
          idempotencyKey: cleanId('assist'),
        },
      }));
      setViewTaskState('alerts', {
        phase: 'confirmed',
        message: 'Assistance request sent to hospital reception.',
        lastSyncedAt: nowTimeLabel(),
      });
    } catch (error) {
      setViewTaskState('alerts', {
        phase: 'error',
        errorMessage: formatReadableFirestoreError(error),
        retryable: true,
      });
    }
  };

  const handleSaveProfile = async () => {
    if (!currentUser || !firebaseUser) return;
    const acc = drafts.account;
    if (!acc.fullName.trim()) {
      setViewTaskState('account', {
        phase: 'error',
        errorMessage: 'Full name cannot be empty.',
        retryable: false,
      });
      return;
    }
    setViewTaskState('account', {
      phase: 'submitting',
      message: 'Saving private profile to Firebase...',
    });
    try {
      await savePrivateProfile({
        userId: currentUser.userId,
        fullName: acc.fullName,
        email: firebaseUser.email ?? privateInfo?.email ?? '',
        phone: acc.phone,
        dateOfBirth: acc.dateOfBirth,
        emergencyContact: acc.emergencyContact,
        consentNotifications: acc.consentNotifications,
      });
      const updated = await ensureUserAccount(firebaseUser);
      setCurrentUser(updated.account);
      setPrivateInfo(updated.privateInfo);
      await refreshAllData(firebaseUser, updated.account);
      setViewTaskState('account', {
        phase: 'confirmed',
        message: 'Private profile and notification consent saved.',
        lastSyncedAt: nowTimeLabel(),
      });
    } catch (error) {
      setViewTaskState('account', {
        phase: 'error',
        errorMessage: formatReadableFirestoreError(error),
        retryable: true,
      });
    }
  };

  const handleSubmitRoleRequest = async () => {
    if (!currentUser) return;
    const acc = drafts.account;
    setViewTaskState('account', {
      phase: 'submitting',
      message: 'Submitting role verification to Firebase...',
    });
    try {
      await submitRoleRequest({
        requestId: acc.roleRequestIdempotencyKey,
        user: currentUser,
        requestedRole: acc.requestedRole,
        specialty: acc.specialty,
        clinicId: acc.clinicId,
        licenseNote: acc.licenseNote,
      });
      await refreshAllData();
      setDrafts((prev) => ({
        ...prev,
        account: {
          ...prev.account,
          licenseNote: '',
          roleRequestIdempotencyKey: cleanId('rolereq'),
        },
      }));
      setViewTaskState('account', {
        phase: 'confirmed',
        message: 'Role verification request submitted for admin review.',
        lastSyncedAt: nowTimeLabel(),
      });
    } catch (error) {
      setViewTaskState('account', {
        phase: 'error',
        errorMessage: formatReadableFirestoreError(error),
        retryable: true,
      });
    }
  };

  const unreadAlertsCount = notifications.filter((n) => !n.read).length;
  const activeViewIndex = VIEW_ORDER.indexOf(activeView);

  return (
    <div className="min-h-screen bg-[#F7F9FB] text-slate-900 flex flex-col">
      <SpriteSheetDefinitions />

      {/* Top Navigation Bar (Compact 52px on mobile, 3-zone contract) */}
      <header className="sticky top-0 z-30 h-[52px] sm:h-16 bg-white/90 backdrop-blur-md border-b border-slate-200/80">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-4 sm:gap-8">
          <button
            type="button"
            onClick={() => navigateTo('find-care')}
            className="text-base sm:text-lg font-display font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            CareFlow MD
          </button>

          <nav
            aria-label="Primary Views"
            className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600"
          >
            {VIEW_TABS.map((tab) => {
              const active = activeView === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => navigateTo(tab.id)}
                  className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'border-teal-700 text-slate-900 font-semibold'
                      : 'border-transparent hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <div className="hidden sm:flex items-center gap-1 mr-1">
              <button
                type="button"
                aria-label="Swipe to previous view"
                disabled={activeViewIndex === 0}
                onClick={() => navigateTo(VIEW_ORDER[activeViewIndex - 1])}
                className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-30 min-h-[36px] min-w-[36px] flex items-center justify-center"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                aria-label="Swipe to next view"
                disabled={activeViewIndex === VIEW_ORDER.length - 1}
                onClick={() => navigateTo(VIEW_ORDER[activeViewIndex + 1])}
                className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-30 min-h-[36px] min-w-[36px] flex items-center justify-center"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            {currentUser ? (
              <button
                type="button"
                onClick={() => navigateTo('account')}
                className="px-3.5 py-2 rounded-xl bg-slate-900 text-white text-xs font-medium hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 min-h-[36px]"
              >
                {currentUser.fullName.split(' ')[0]} · {currentUser.role}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => navigateTo('account')}
                className="px-3.5 py-2 rounded-xl bg-teal-700 text-white text-xs font-medium hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0 min-h-[36px]"
              >
                Sign In
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Swipeable Connected View Deck */}
      <main
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 pt-5 pb-24"
      >
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={activeView}
            initial={{ opacity: 0, x: swipeDir * 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: swipeDir * -20 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
          >
            {activeView === 'find-care' && (
              <FindCareView
                draft={drafts.findCare}
                onUpdateDraft={(patch) =>
                  setDrafts((prev) => ({
                    ...prev,
                    findCare: { ...prev.findCare, ...patch },
                  }))
                }
                taskState={taskStates['find-care']}
                clinics={clinics}
                doctors={doctors}
                slots={slots}
                currentUser={currentUser}
                isLoadingDirectory={isLoadingDirectory}
                onRefreshDirectory={() => void refreshPublicDirectory()}
                onProceedToBook={handleProceedToBook}
                onSubmitCallback={() => void handleSubmitFindCareCallback()}
                onDismissError={() => setViewTaskState('find-care', { phase: 'idle' })}
              />
            )}

            {activeView === 'book' && (
              <BookConfirmView
                draft={drafts.booking}
                onUpdateDraft={(patch) =>
                  setDrafts((prev) => ({
                    ...prev,
                    booking: { ...prev.booking, ...patch },
                  }))
                }
                taskState={taskStates.book}
                currentUser={currentUser}
                doctors={doctors}
                clinics={clinics}
                slots={slots}
                usersDirectory={usersDirectory}
                onSubmitBooking={() => void handleSubmitBooking()}
                onDismissError={() => setViewTaskState('book', { phase: 'drafting' })}
                onGoFindCare={() => navigateTo('find-care')}
                onGoVisits={() => navigateTo('visits')}
                onResetForNewBooking={() => {
                  setDrafts((prev) => ({
                    ...prev,
                    booking: {
                      ...prev.booking,
                      lastConfirmedAppointmentId: '',
                      idempotencyAppointmentId: cleanId('appt'),
                    },
                  }));
                  setViewTaskState('book', { phase: 'idle' });
                }}
              />
            )}

            {activeView === 'visits' && (
              <VisitsFlowView
                draft={drafts.visits}
                onUpdateDraft={(patch) =>
                  setDrafts((prev) => ({
                    ...prev,
                    visits: { ...prev.visits, ...patch },
                  }))
                }
                taskState={taskStates.visits}
                currentUser={currentUser}
                appointments={appointments}
                doctors={doctors}
                clinics={clinics}
                slots={slots}
                assistanceRequests={assistanceRequests}
                roleRequests={roleRequests}
                auditLogs={auditLogs}
                usersDirectory={usersDirectory}
                onRefreshAll={() => void refreshAllData()}
                onTransitionStatus={(appt, next, reason) =>
                  void handleTransitionStatus(appt, next, reason)
                }
                onCompleteReschedule={(appt, newSlot, note) =>
                  void handleCompleteReschedule(appt, newSlot, note)
                }
                onToggleLateArrival={(appt, flag) => void handleToggleLateArrival(appt, flag)}
                onSaveClinicalAndCare={(appt) => void handleSaveClinicalAndCare(appt)}
                onCreateSlot={(docProf) => void handleCreateSlot(docProf)}
                onToggleSlotStatus={(slot, next) => void handleToggleSlotStatus(slot, next)}
                onHandleAssistance={(req, st) => void handleAssistanceAction(req, st)}
                onSeedDirectory={() => void handleSeedDirectory()}
                onUpdateUserRole={(target, role, st) => void handleUpdateUserRole(target, role, st)}
                onReviewRoleRequest={(req, dec) => void handleReviewRoleRequest(req, dec)}
                onBookFollowUp={(doctorId) => {
                  setDrafts((prev) => ({
                    ...prev,
                    findCare: {
                      ...prev.findCare,
                      selectedDoctorId: doctorId,
                      selectedSlotId: '',
                    },
                  }));
                  navigateTo('find-care');
                }}
                onDismissError={() => setViewTaskState('visits', { phase: 'idle' })}
              />
            )}

            {activeView === 'alerts' && (
              <AlertsPrepView
                draft={drafts.alerts}
                onUpdateDraft={(patch) =>
                  setDrafts((prev) => ({
                    ...prev,
                    alerts: { ...prev.alerts, ...patch },
                  }))
                }
                taskState={taskStates.alerts}
                currentUser={currentUser}
                notifications={notifications}
                assistanceRequests={assistanceRequests}
                clinics={clinics}
                onMarkRead={(id) => void handleMarkNotificationRead(id)}
                onSubmitAssistance={() => void handleSubmitAlertsAssistance()}
                onDismissError={() => setViewTaskState('alerts', { phase: 'idle' })}
              />
            )}

            {activeView === 'account' && (
              <AccountBriefView
                draft={drafts.account}
                onUpdateDraft={(patch) =>
                  setDrafts((prev) => ({
                    ...prev,
                    account: { ...prev.account, ...patch },
                  }))
                }
                taskState={taskStates.account}
                currentUser={currentUser}
                authEmail={firebaseUser?.email ?? null}
                clinics={clinics}
                roleRequests={roleRequests}
                isSigningIn={isSigningIn}
                onSignInGoogle={() => void handleSignInGoogle()}
                onSignOutClearState={() => void handleSignOutClearState()}
                onSaveProfile={() => void handleSaveProfile()}
                onSubmitRoleRequest={() => void handleSubmitRoleRequest()}
                onDismissError={() => setViewTaskState('account', { phase: 'idle' })}
              />
            )}
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Fixed Bottom Footer Tab Bar (Mobile & Desktop Connected Views) */}
      <footer className="fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200/90 pb-safe">
        <nav
          aria-label="Footer View Navigation"
          className="max-w-3xl mx-auto grid grid-cols-5 h-16 items-center"
        >
          {VIEW_TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeView === tab.id;
            const showAlertCount = tab.id === 'alerts' && unreadAlertsCount > 0;
            const hasPendingError = taskStates[tab.id].phase === 'error';

            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => navigateTo(tab.id)}
                className={`relative flex flex-col items-center justify-center h-full min-h-[44px] transition-colors ${
                  isActive ? 'text-teal-700' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <div className="relative">
                  <Icon className="w-5 h-5" />
                  {showAlertCount && (
                    <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-teal-700 text-white text-[10px] font-mono tabular-nums flex items-center justify-center">
                      {unreadAlertsCount}
                    </span>
                  )}
                  {hasPendingError && !showAlertCount && (
                    <span className="absolute -top-1 -right-1.5 w-2 h-2 rounded-full bg-rose-600" />
                  )}
                </div>
                <span
                  className={`text-[10px] mt-1 tracking-tight whitespace-nowrap ${
                    isActive ? 'font-semibold' : 'font-medium'
                  }`}
                >
                  {tab.label}
                </span>
              </button>
            );
          })}
        </nav>
      </footer>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <CareFlowApp />
    </ErrorBoundary>
  );
}
