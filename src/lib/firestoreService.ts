import { User } from 'firebase/auth';
import {
  collection,
  doc,
  getDocFromServer,
  getDocsFromServer,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  ALLOWED_APPOINTMENT_TRANSITIONS,
  Appointment,
  AppointmentStatus,
  AssistanceRequest,
  AuditLog,
  AvailabilitySlot,
  CareInstructions,
  Clinic,
  ConsultationChannel,
  DoctorProfile,
  NotificationRecord,
  PrivateClinicalNotes,
  RoleRequest,
  UserAccount,
  UserPrivateInfo,
  UserRole,
} from '../types/system';

const BOOTSTRAP_ADMIN_EMAIL = 'shyakajules1@gmail.com';

export function cleanId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  const ts = Date.now().toString(36);
  return `${prefix}_${ts}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
}

function clampStr(val: string | undefined, max: number): string {
  return (val ?? '').trim().slice(0, max);
}

export function getUpcomingDates(days = 5): string[] {
  const list: string[] = [];
  const base = new Date();
  for (let i = 0; i < days; i++) {
    const d = new Date(base);
    d.setDate(base.getDate() + i);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    list.push(`${yyyy}-${mm}-${dd}`);
  }
  return list;
}

export async function ensureUserAccount(user: User): Promise<{
  account: UserAccount;
  privateInfo: UserPrivateInfo;
}> {
  const userPath = `users/${user.uid}`;
  const privatePath = `users/${user.uid}/private/info`;
  const userRef = doc(db, 'users', user.uid);
  const privateRef = doc(db, 'users', user.uid, 'private', 'info');

  let account: UserAccount;
  try {
    const snap = await getDocFromServer(userRef);
    if (!snap.exists()) {
      const isBootstrapAdmin =
        Boolean(user.emailVerified) &&
        (user.email ?? '').toLowerCase() === BOOTSTRAP_ADMIN_EMAIL;
      const newRole: UserRole = isBootstrapAdmin ? 'admin' : 'patient';
      const payload = {
        userId: user.uid,
        fullName: clampStr(user.displayName || user.email?.split('@')[0] || 'Signed-in User', 120),
        role: newRole,
        accountStatus: 'active' as const,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      await setDoc(userRef, payload);
      if (isBootstrapAdmin) {
        await setDoc(doc(db, 'admins', user.uid), {
          userId: user.uid,
          grantedBy: 'bootstrap',
          createdAt: serverTimestamp(),
        });
      }
      const createdSnap = await getDocFromServer(userRef);
      account = createdSnap.data() as UserAccount;
    } else {
      account = snap.data() as UserAccount;
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userPath);
  }

  let privateInfo: UserPrivateInfo;
  try {
    const privSnap = await getDocFromServer(privateRef);
    if (!privSnap.exists()) {
      const privPayload = {
        userId: user.uid,
        email: clampStr(user.email ?? '', 180),
        phone: '',
        dateOfBirth: '',
        emergencyContact: '',
        consentNotifications: true,
        updatedAt: serverTimestamp(),
      };
      await setDoc(privateRef, privPayload);
      const createdPriv = await getDocFromServer(privateRef);
      privateInfo = createdPriv.data() as UserPrivateInfo;
    } else {
      privateInfo = privSnap.data() as UserPrivateInfo;
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, privatePath);
  }

  return { account, privateInfo };
}

export async function fetchPublicDirectory(): Promise<{
  clinics: Clinic[];
  doctors: DoctorProfile[];
  slots: AvailabilitySlot[];
}> {
  let clinics: Clinic[] = [];
  let doctors: DoctorProfile[] = [];
  let slots: AvailabilitySlot[] = [];

  try {
    const snap = await getDocsFromServer(collection(db, 'clinics'));
    clinics = snap.docs.map((d) => d.data() as Clinic);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'clinics');
  }

  try {
    const snap = await getDocsFromServer(collection(db, 'doctors'));
    doctors = snap.docs.map((d) => d.data() as DoctorProfile);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'doctors');
  }

  try {
    const snap = await getDocsFromServer(collection(db, 'availabilitySlots'));
    slots = snap.docs
      .map((d) => d.data() as AvailabilitySlot)
      .sort((a, b) => `${a.date}_${a.startTime}`.localeCompare(`${b.date}_${b.startTime}`));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'availabilitySlots');
  }

  return { clinics, doctors, slots };
}

export async function fetchUserScopedData(
  user: User,
  account: UserAccount
): Promise<{
  appointments: Appointment[];
  notifications: NotificationRecord[];
  assistanceRequests: AssistanceRequest[];
  roleRequests: RoleRequest[];
  auditLogs: AuditLog[];
  usersDirectory: UserAccount[];
}> {
  const apptMap = new Map<string, Appointment>();

  try {
    if (account.role === 'admin' || account.role === 'receptionist') {
      const snap = await getDocsFromServer(collection(db, 'appointments'));
      snap.docs.forEach((d) => {
        const data = d.data() as Appointment;
        apptMap.set(data.appointmentId, data);
      });
    } else {
      const patientQ = query(
        collection(db, 'appointments'),
        where('patientId', '==', user.uid)
      );
      const patientSnap = await getDocsFromServer(patientQ);
      patientSnap.docs.forEach((d) => {
        const data = d.data() as Appointment;
        apptMap.set(data.appointmentId, data);
      });

      if (account.role === 'doctor') {
        const docQ = query(
          collection(db, 'appointments'),
          where('doctorUserId', '==', user.uid)
        );
        const docSnap = await getDocsFromServer(docQ);
        docSnap.docs.forEach((d) => {
          const data = d.data() as Appointment;
          apptMap.set(data.appointmentId, data);
        });
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'appointments');
  }

  const appointments = Array.from(apptMap.values()).sort((a, b) =>
    `${b.date}_${b.startTime}`.localeCompare(`${a.date}_${a.startTime}`)
  );

  let notifications: NotificationRecord[] = [];
  try {
    const notifQ = query(
      collection(db, 'notifications'),
      where('userId', '==', user.uid)
    );
    const notifSnap = await getDocsFromServer(notifQ);
    notifications = notifSnap.docs.map((d) => d.data() as NotificationRecord).reverse();
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'notifications');
  }

  let assistanceRequests: AssistanceRequest[] = [];
  try {
    const assistQ =
      account.role === 'admin' || account.role === 'receptionist'
        ? collection(db, 'assistanceRequests')
        : query(collection(db, 'assistanceRequests'), where('patientId', '==', user.uid));
    const assistSnap = await getDocsFromServer(assistQ);
    assistanceRequests = assistSnap.docs.map((d) => d.data() as AssistanceRequest);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'assistanceRequests');
  }

  let roleRequests: RoleRequest[] = [];
  try {
    const roleQ =
      account.role === 'admin'
        ? collection(db, 'roleRequests')
        : query(collection(db, 'roleRequests'), where('userId', '==', user.uid));
    const roleSnap = await getDocsFromServer(roleQ);
    roleRequests = roleSnap.docs.map((d) => d.data() as RoleRequest);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'roleRequests');
  }

  let auditLogs: AuditLog[] = [];
  if (account.role === 'admin' || account.role === 'receptionist' || account.role === 'doctor') {
    try {
      const logQ =
        account.role === 'admin' || account.role === 'receptionist'
          ? query(collection(db, 'auditLogs'), orderBy('timestamp', 'desc'))
          : query(collection(db, 'auditLogs'), where('actorUserId', '==', user.uid));
      const logSnap = await getDocsFromServer(logQ);
      auditLogs = logSnap.docs.map((d) => d.data() as AuditLog).slice(0, 60);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'auditLogs');
    }
  }

  let usersDirectory: UserAccount[] = [];
  if (account.role === 'admin' || account.role === 'receptionist') {
    try {
      const usersSnap = await getDocsFromServer(collection(db, 'users'));
      usersDirectory = usersSnap.docs.map((d) => d.data() as UserAccount);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'users');
    }
  }

  return {
    appointments,
    notifications,
    assistanceRequests,
    roleRequests,
    auditLogs,
    usersDirectory,
  };
}

export async function seedHospitalDirectory(adminUser: UserAccount): Promise<void> {
  const batch = writeBatch(db);
  const dates = getUpcomingDates(4);

  const clinics: Omit<Clinic, 'createdAt' | 'updatedAt'>[] = [
    {
      clinicId: 'clinic_kigali_heart',
      name: 'Kigali Central Medical Polyclinic',
      address: 'KN 4 Ave, Nyarugenge, Kigali',
      contact: '+250 788 410 200',
      serviceHours: 'Mon-Sat 07:30 - 19:00',
    },
    {
      clinicId: 'clinic_muhima_care',
      name: 'Muhima Family & Pediatric Center',
      address: 'KN 12 St, Muhima, Kigali',
      contact: '+250 788 530 140',
      serviceHours: 'Mon-Fri 08:00 - 18:00',
    },
    {
      clinicId: 'clinic_kimihurura_spec',
      name: 'Kimihurura Specialist Care Clinic',
      address: 'KG 672 St, Kimihurura, Kigali',
      contact: '+250 788 612 900',
      serviceHours: 'Mon-Sat 08:00 - 17:30',
    },
  ];

  clinics.forEach((c) => {
    batch.set(doc(db, 'clinics', c.clinicId), {
      ...c,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  });

  const doctors: Omit<DoctorProfile, 'createdAt' | 'updatedAt'>[] = [
    {
      doctorId: 'doc_uwimana_cardio',
      userId: adminUser.userId,
      fullName: 'Dr. Aline Uwimana',
      specialty: 'Cardiology',
      clinicId: 'clinic_kigali_heart',
      clinicName: 'Kigali Central Medical Polyclinic',
      consultationChannel: 'Hybrid',
      professionalVerificationStatus: 'verified',
      bio: 'Senior cardiologist focused on hypertension, preventive ECG reviews, and chronic care.',
      avatarSprite: 'doctor-cardio',
    },
    {
      doctorId: 'doc_habimana_gp',
      userId: adminUser.userId,
      fullName: 'Dr. Patrick Habimana',
      specialty: 'General Practice',
      clinicId: 'clinic_muhima_care',
      clinicName: 'Muhima Family & Pediatric Center',
      consultationChannel: 'In-Person Clinic',
      professionalVerificationStatus: 'verified',
      bio: 'Primary care physician supporting routine consultations, screenings, and referrals.',
      avatarSprite: 'doctor-general',
    },
    {
      doctorId: 'doc_mutesi_peds',
      userId: adminUser.userId,
      fullName: 'Dr. Clarisse Mutesi',
      specialty: 'Pediatrics',
      clinicId: 'clinic_muhima_care',
      clinicName: 'Muhima Family & Pediatric Center',
      consultationChannel: 'Hybrid',
      professionalVerificationStatus: 'verified',
      bio: 'Pediatric specialist for childhood wellness checkups, immunizations, and follow-ups.',
      avatarSprite: 'doctor-peds',
    },
    {
      doctorId: 'doc_kamanzi_derm',
      userId: adminUser.userId,
      fullName: 'Dr. Eric Kamanzi',
      specialty: 'Dermatology',
      clinicId: 'clinic_kimihurura_spec',
      clinicName: 'Kimihurura Specialist Care Clinic',
      consultationChannel: 'Video Telehealth',
      professionalVerificationStatus: 'verified',
      bio: 'Clinical dermatologist offering in-clinic procedures and telehealth follow-up reviews.',
      avatarSprite: 'doctor-derm',
    },
  ];

  doctors.forEach((d) => {
    batch.set(doc(db, 'doctors', d.doctorId), {
      ...d,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  });

  const timePairs: [string, string][] = [
    ['09:00', '09:30'],
    ['10:30', '11:00'],
    ['14:00', '14:30'],
    ['15:30', '16:00'],
  ];

  doctors.forEach((d, dIdx) => {
    dates.slice(0, 3).forEach((dateStr, dayIdx) => {
      timePairs.slice(0, 3).forEach(([startTime, endTime], tIdx) => {
        // Leave last doctor on day 3 with no open slots so Alternative Path ("No slot available") can be tested effortlessly
        const makeUnavailable = dIdx === 3 && dayIdx === 2;
        const slotId = `slot_${d.doctorId}_${dateStr.replace(/-/g, '')}_${tIdx}`;
        batch.set(doc(db, 'availabilitySlots', slotId), {
          slotId,
          doctorId: d.doctorId,
          doctorUserId: d.userId,
          clinicId: d.clinicId,
          date: dateStr,
          startTime,
          endTime,
          slotStatus: makeUnavailable ? 'unavailable' : 'available',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });
    });
  });

  const logId = cleanId('log_seed');
  batch.set(doc(db, 'auditLogs', logId), {
    logId,
    actorUserId: adminUser.userId,
    actorRole: adminUser.role,
    action: 'INITIALIZE_DIRECTORY',
    recordType: 'clinic',
    recordId: 'directory_seed',
    timestamp: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'clinics/doctors/availabilitySlots');
  }
}

export async function bookAppointmentTransaction(params: {
  appointmentId: string;
  actorUser: UserAccount;
  patientId: string;
  patientName: string;
  doctor: DoctorProfile;
  slot: AvailabilitySlot;
  consultationChannel: ConsultationChannel;
  reasonSummary: string;
  consentReminders: boolean;
}): Promise<{ alreadyConfirmed: boolean; appointmentId: string }> {
  const {
    appointmentId,
    actorUser,
    patientId,
    patientName,
    doctor,
    slot,
    consultationChannel,
    reasonSummary,
    consentReminders,
  } = params;

  const safeApptId = clampStr(appointmentId, 120);
  const apptRef = doc(db, 'appointments', safeApptId);
  const slotRef = doc(db, 'availabilitySlots', slot.slotId);
  const patientNotifId = cleanId('notif_pt');
  const doctorNotifId = cleanId('notif_dr');
  const auditId = cleanId('log_book');

  let alreadyConfirmed = false;

  try {
    await runTransaction(db, async (tx) => {
      const existingAppt = await tx.get(apptRef);
      if (existingAppt.exists()) {
        const data = existingAppt.data() as Appointment;
        if (data.patientId === patientId) {
          alreadyConfirmed = true;
          return;
        }
        throw new Error('Booking ID conflict detected. Generating a fresh booking reference.');
      }

      const freshSlotSnap = await tx.get(slotRef);
      if (!freshSlotSnap.exists()) {
        throw new Error('Selected time slot no longer exists.');
      }
      const freshSlot = freshSlotSnap.data() as AvailabilitySlot;
      const canUseSlot =
        freshSlot.slotStatus === 'available' ||
        (freshSlot.slotStatus === 'held' && freshSlot.heldByUserId === actorUser.userId);
      if (!canUseSlot) {
        throw new Error(
          'This time slot was just reserved by another patient. Please pick another available time.'
        );
      }

      tx.update(slotRef, {
        slotStatus: 'booked',
        appointmentId: safeApptId,
        heldByUserId: '',
        updatedAt: serverTimestamp(),
      });

      tx.set(apptRef, {
        appointmentId: safeApptId,
        patientId,
        patientName: clampStr(patientName, 120),
        doctorId: doctor.doctorId,
        doctorUserId: doctor.userId,
        doctorName: clampStr(doctor.fullName, 120),
        specialty: clampStr(doctor.specialty, 80),
        clinicId: doctor.clinicId,
        clinicName: clampStr(doctor.clinicName, 120),
        slotId: slot.slotId,
        date: slot.date,
        startTime: slot.startTime,
        endTime: slot.endTime,
        consultationChannel,
        reasonSummary: clampStr(reasonSummary, 300),
        status: 'Requested' as AppointmentStatus,
        lateArrivalFlag: false,
        createdByUserId: actorUser.userId,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      tx.set(doc(db, 'notifications', patientNotifId), {
        notificationId: patientNotifId,
        userId: patientId,
        appointmentId: safeApptId,
        channel: consentReminders ? 'sms-preview' : 'in-app',
        messageType: 'confirmation',
        previewText: clampStr(
          `Booking request submitted for ${doctor.fullName} on ${slot.date} at ${slot.startTime}.`,
          220
        ),
        deliveryStatus: 'delivered',
        read: false,
        sentAt: serverTimestamp(),
      });

      if (doctor.userId && doctor.userId !== patientId) {
        tx.set(doc(db, 'notifications', doctorNotifId), {
          notificationId: doctorNotifId,
          userId: doctor.userId,
          appointmentId: safeApptId,
          channel: 'in-app',
          messageType: 'confirmation',
          previewText: clampStr(
            `New booking request for ${slot.date} at ${slot.startTime} (${consultationChannel}).`,
            220
          ),
          deliveryStatus: 'delivered',
          read: false,
          sentAt: serverTimestamp(),
        });
      }

      tx.set(doc(db, 'auditLogs', auditId), {
        logId: auditId,
        actorUserId: actorUser.userId,
        actorRole: actorUser.role,
        action: 'CREATE_APPOINTMENT_REQUEST',
        recordType: 'appointment',
        recordId: safeApptId,
        timestamp: serverTimestamp(),
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `appointments/${safeApptId}`);
  }

  return { alreadyConfirmed, appointmentId: safeApptId };
}

export async function transitionAppointmentStatus(params: {
  appointment: Appointment;
  nextStatus: AppointmentStatus;
  actorUser: UserAccount;
  reason?: string;
  lateArrivalFlag?: boolean;
}): Promise<void> {
  const { appointment, nextStatus, actorUser, reason, lateArrivalFlag } = params;
  const allowed = ALLOWED_APPOINTMENT_TRANSITIONS[appointment.status] ?? [];
  if (!allowed.includes(nextStatus)) {
    throw new Error(`Invalid state transition from "${appointment.status}" to "${nextStatus}".`);
  }

  const apptRef = doc(db, 'appointments', appointment.appointmentId);
  const slotRef = doc(db, 'availabilitySlots', appointment.slotId);
  const shouldReleaseSlot = nextStatus === 'Cancelled' || nextStatus === 'Rejected' || nextStatus === 'No-show';
  const notifId = cleanId('notif_st');
  const auditId = cleanId('log_st');

  try {
    await runTransaction(db, async (tx) => {
      const freshApptSnap = await tx.get(apptRef);
      if (!freshApptSnap.exists()) {
        throw new Error('Appointment record not found.');
      }
      const freshSlotSnap = shouldReleaseSlot ? await tx.get(slotRef) : null;

      const updateFields: Record<string, unknown> = {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      };

      if ((nextStatus === 'Cancelled' || nextStatus === 'Rejected') && reason !== undefined) {
        updateFields.cancellationReason = clampStr(reason, 240);
      }
      if (nextStatus === 'Checked-in' && lateArrivalFlag !== undefined) {
        updateFields.lateArrivalFlag = lateArrivalFlag;
      }

      tx.update(apptRef, updateFields);

      if (shouldReleaseSlot && freshSlotSnap && freshSlotSnap.exists()) {
        const slotData = freshSlotSnap.data() as AvailabilitySlot;
        if (slotData.slotStatus === 'booked' && slotData.appointmentId === appointment.appointmentId) {
          tx.update(slotRef, {
            slotStatus: 'available',
            appointmentId: '',
            heldByUserId: '',
            updatedAt: serverTimestamp(),
          });
        }
      }

      const msgType =
        nextStatus === 'Cancelled' || nextStatus === 'Rejected'
          ? 'cancellation'
          : nextStatus === 'Checked-in'
            ? 'check-in'
            : nextStatus === 'Completed'
              ? 'follow-up'
              : 'confirmation';

      tx.set(doc(db, 'notifications', notifId), {
        notificationId: notifId,
        userId: appointment.patientId,
        appointmentId: appointment.appointmentId,
        channel: 'in-app',
        messageType: msgType,
        previewText: clampStr(
          `Appointment with ${appointment.doctorName} (${appointment.date} ${appointment.startTime}) is now ${nextStatus}.`,
          220
        ),
        deliveryStatus: 'delivered',
        read: false,
        sentAt: serverTimestamp(),
      });

      tx.set(doc(db, 'auditLogs', auditId), {
        logId: auditId,
        actorUserId: actorUser.userId,
        actorRole: actorUser.role,
        action: `STATUS_${nextStatus.toUpperCase().replace(/[^A-Z0-9]+/g, '_')}`,
        recordType: 'appointment',
        recordId: appointment.appointmentId,
        timestamp: serverTimestamp(),
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `appointments/${appointment.appointmentId}`);
  }
}

export async function requestAndCompleteReschedule(params: {
  appointment: Appointment;
  newSlot: AvailabilitySlot;
  note: string;
  actorUser: UserAccount;
}): Promise<void> {
  const { appointment, newSlot, note, actorUser } = params;
  const apptRef = doc(db, 'appointments', appointment.appointmentId);

  // Step 1: If currently Confirmed, transition to 'Reschedule requested' per Section 7 FSM
  if (appointment.status === 'Confirmed') {
    try {
      await updateDoc(apptRef, {
        status: 'Reschedule requested',
        rescheduleNote: clampStr(note, 240),
        requestedNewSlotId: newSlot.slotId,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `appointments/${appointment.appointmentId}`);
    }
  }

  // Step 2: Atomically release old slot, book new slot, and move back to Confirmed
  const oldSlotRef = doc(db, 'availabilitySlots', appointment.slotId);
  const newSlotRef = doc(db, 'availabilitySlots', newSlot.slotId);
  const notifId = cleanId('notif_rs');
  const auditId = cleanId('log_rs');

  try {
    await runTransaction(db, async (tx) => {
      const freshOld = await tx.get(oldSlotRef);
      const freshNew = await tx.get(newSlotRef);
      if (!freshNew.exists() || (freshNew.data() as AvailabilitySlot).slotStatus !== 'available') {
        throw new Error('Selected replacement slot is no longer available.');
      }

      if (freshOld.exists() && (freshOld.data() as AvailabilitySlot).slotStatus === 'booked') {
        tx.update(oldSlotRef, {
          slotStatus: 'available',
          appointmentId: '',
          heldByUserId: '',
          updatedAt: serverTimestamp(),
        });
      }

      tx.update(newSlotRef, {
        slotStatus: 'booked',
        appointmentId: appointment.appointmentId,
        heldByUserId: '',
        updatedAt: serverTimestamp(),
      });

      tx.update(apptRef, {
        status: 'Confirmed',
        slotId: newSlot.slotId,
        date: newSlot.date,
        startTime: newSlot.startTime,
        endTime: newSlot.endTime,
        rescheduleNote: clampStr(note, 240),
        requestedNewSlotId: '',
        updatedAt: serverTimestamp(),
      });

      tx.set(doc(db, 'notifications', notifId), {
        notificationId: notifId,
        userId: appointment.patientId,
        appointmentId: appointment.appointmentId,
        channel: 'in-app',
        messageType: 'reschedule',
        previewText: clampStr(
          `Rescheduled: ${appointment.doctorName} is confirmed for ${newSlot.date} at ${newSlot.startTime}.`,
          220
        ),
        deliveryStatus: 'delivered',
        read: false,
        sentAt: serverTimestamp(),
      });

      tx.set(doc(db, 'auditLogs', auditId), {
        logId: auditId,
        actorUserId: actorUser.userId,
        actorRole: actorUser.role,
        action: 'RESCHEDULE_CONFIRMED',
        recordType: 'appointment',
        recordId: appointment.appointmentId,
        timestamp: serverTimestamp(),
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `appointments/${appointment.appointmentId}`);
  }
}

export async function flagLateArrival(
  appointment: Appointment,
  lateArrivalFlag: boolean,
  actorUser: UserAccount
): Promise<void> {
  const path = `appointments/${appointment.appointmentId}`;
  try {
    await updateDoc(doc(db, 'appointments', appointment.appointmentId), {
      lateArrivalFlag,
      updatedAt: serverTimestamp(),
    });
    const logId = cleanId('log_late');
    await setDoc(doc(db, 'auditLogs', logId), {
      logId,
      actorUserId: actorUser.userId,
      actorRole: actorUser.role,
      action: lateArrivalFlag ? 'FLAG_LATE_ARRIVAL' : 'CLEAR_LATE_ARRIVAL',
      recordType: 'appointment',
      recordId: appointment.appointmentId,
      timestamp: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function loadAppointmentClinicalRecords(
  appointment: Appointment,
  actorUser: UserAccount
): Promise<{
  careInstructions: CareInstructions | null;
  privateNotes: PrivateClinicalNotes | null;
}> {
  let careInstructions: CareInstructions | null = null;
  let privateNotes: PrivateClinicalNotes | null = null;

  const isAssignedDoctor = appointment.doctorUserId === actorUser.userId;
  const isPatient = appointment.patientId === actorUser.userId;

  if (isAssignedDoctor || isPatient) {
    try {
      const snap = await getDocFromServer(
        doc(db, 'appointments', appointment.appointmentId, 'careInstructions', 'summary')
      );
      if (snap.exists()) {
        careInstructions = snap.data() as CareInstructions;
      }
    } catch {
      // Unreleased care instructions throw permission denied for patient until doctor releases them
      careInstructions = null;
    }
  }

  if (isAssignedDoctor) {
    try {
      const snap = await getDocFromServer(
        doc(db, 'appointments', appointment.appointmentId, 'privateClinical', 'notes')
      );
      if (snap.exists()) {
        privateNotes = snap.data() as PrivateClinicalNotes;
      }
    } catch (error) {
      handleFirestoreError(
        error,
        OperationType.GET,
        `appointments/${appointment.appointmentId}/privateClinical/notes`
      );
    }
  }

  return { careInstructions, privateNotes };
}

export async function saveDoctorClinicalAndCare(params: {
  appointment: Appointment;
  actorUser: UserAccount;
  instructions: string;
  followUpRecommended: boolean;
  followUpWindow: string;
  releasedToPatient: boolean;
  privateClinicalText: string;
}): Promise<void> {
  const {
    appointment,
    actorUser,
    instructions,
    followUpRecommended,
    followUpWindow,
    releasedToPatient,
    privateClinicalText,
  } = params;

  const batch = writeBatch(db);
  if (instructions.trim().length > 0) {
    batch.set(
      doc(db, 'appointments', appointment.appointmentId, 'careInstructions', 'summary'),
      {
        appointmentId: appointment.appointmentId,
        doctorUserId: actorUser.userId,
        patientId: appointment.patientId,
        instructions: clampStr(instructions, 1500),
        followUpRecommended,
        followUpWindow: clampStr(followUpWindow, 120),
        releasedToPatient,
        updatedAt: serverTimestamp(),
      }
    );
  }

  if (privateClinicalText.trim().length > 0) {
    batch.set(
      doc(db, 'appointments', appointment.appointmentId, 'privateClinical', 'notes'),
      {
        appointmentId: appointment.appointmentId,
        doctorUserId: actorUser.userId,
        clinicalNotes: clampStr(privateClinicalText, 2000),
        updatedAt: serverTimestamp(),
      }
    );
  }

  if (releasedToPatient && instructions.trim().length > 0) {
    const notifId = cleanId('notif_fu');
    batch.set(doc(db, 'notifications', notifId), {
      notificationId: notifId,
      userId: appointment.patientId,
      appointmentId: appointment.appointmentId,
      channel: 'in-app',
      messageType: 'follow-up',
      previewText: clampStr(
        `Care instructions released for your visit with ${appointment.doctorName}.`,
        220
      ),
      deliveryStatus: 'delivered',
      read: false,
      sentAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.WRITE,
      `appointments/${appointment.appointmentId}/clinical`
    );
  }
}

export async function createAvailabilitySlot(params: {
  slotId: string;
  doctor: DoctorProfile;
  date: string;
  startTime: string;
  endTime: string;
  actorUser: UserAccount;
}): Promise<void> {
  const { slotId, doctor, date, startTime, endTime, actorUser } = params;
  const safeId = clampStr(slotId, 120);
  const path = `availabilitySlots/${safeId}`;
  try {
    await setDoc(doc(db, 'availabilitySlots', safeId), {
      slotId: safeId,
      doctorId: doctor.doctorId,
      doctorUserId: doctor.userId,
      clinicId: doctor.clinicId,
      date,
      startTime,
      endTime,
      slotStatus: 'available',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    const logId = cleanId('log_slot');
    await setDoc(doc(db, 'auditLogs', logId), {
      logId,
      actorUserId: actorUser.userId,
      actorRole: actorUser.role,
      action: 'CREATE_AVAILABILITY_SLOT',
      recordType: 'slot',
      recordId: safeId,
      timestamp: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function toggleSlotAvailability(
  slot: AvailabilitySlot,
  nextStatus: 'available' | 'unavailable',
  actorUser: UserAccount
): Promise<void> {
  const path = `availabilitySlots/${slot.slotId}`;
  try {
    await updateDoc(doc(db, 'availabilitySlots', slot.slotId), {
      slotStatus: nextStatus,
      heldByUserId: '',
      appointmentId: '',
      updatedAt: serverTimestamp(),
    });
    const logId = cleanId('log_slot_tgl');
    await setDoc(doc(db, 'auditLogs', logId), {
      logId,
      actorUserId: actorUser.userId,
      actorRole: actorUser.role,
      action: nextStatus === 'available' ? 'OPEN_SLOT' : 'BLOCK_SLOT',
      recordType: 'slot',
      recordId: slot.slotId,
      timestamp: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function submitAssistanceRequest(params: {
  requestId: string;
  patient: UserAccount;
  clinicId?: string;
  doctorId?: string;
  requestType: AssistanceRequest['requestType'];
  preferredContact: string;
  note: string;
}): Promise<void> {
  const safeId = clampStr(params.requestId, 120);
  const path = `assistanceRequests/${safeId}`;
  try {
    await setDoc(doc(db, 'assistanceRequests', safeId), {
      requestId: safeId,
      patientId: params.patient.userId,
      patientName: clampStr(params.patient.fullName, 120),
      clinicId: params.clinicId ?? '',
      doctorId: params.doctorId ?? '',
      requestType: params.requestType,
      preferredContact: clampStr(params.preferredContact, 80),
      note: clampStr(params.note, 300),
      status: 'open',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateAssistanceStatus(
  req: AssistanceRequest,
  status: 'in-review' | 'resolved',
  actorUser: UserAccount
): Promise<void> {
  const path = `assistanceRequests/${req.requestId}`;
  try {
    await updateDoc(doc(db, 'assistanceRequests', req.requestId), {
      status,
      handledByUserId: actorUser.userId,
      updatedAt: serverTimestamp(),
    });
    const logId = cleanId('log_assist');
    await setDoc(doc(db, 'auditLogs', logId), {
      logId,
      actorUserId: actorUser.userId,
      actorRole: actorUser.role,
      action: `ASSISTANCE_${status.toUpperCase()}`,
      recordType: 'assistance',
      recordId: req.requestId,
      timestamp: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function markNotificationRead(notificationId: string): Promise<void> {
  const path = `notifications/${notificationId}`;
  try {
    await updateDoc(doc(db, 'notifications', notificationId), {
      read: true,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function savePrivateProfile(params: {
  userId: string;
  fullName: string;
  email: string;
  phone: string;
  dateOfBirth: string;
  emergencyContact: string;
  consentNotifications: boolean;
}): Promise<void> {
  const batch = writeBatch(db);
  batch.update(doc(db, 'users', params.userId), {
    fullName: clampStr(params.fullName, 120),
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'users', params.userId, 'private', 'info'), {
    userId: params.userId,
    email: clampStr(params.email, 180),
    phone: clampStr(params.phone, 40),
    dateOfBirth: clampStr(params.dateOfBirth, 20),
    emergencyContact: clampStr(params.emergencyContact, 140),
    consentNotifications: params.consentNotifications,
    updatedAt: serverTimestamp(),
  });
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${params.userId}/private/info`);
  }
}

export async function submitRoleRequest(params: {
  requestId: string;
  user: UserAccount;
  requestedRole: 'doctor' | 'receptionist';
  specialty: string;
  clinicId: string;
  licenseNote: string;
}): Promise<void> {
  const safeId = clampStr(params.requestId, 120);
  try {
    await setDoc(doc(db, 'roleRequests', safeId), {
      requestId: safeId,
      userId: params.user.userId,
      fullName: clampStr(params.user.fullName, 120),
      requestedRole: params.requestedRole,
      specialty: clampStr(params.specialty, 80),
      clinicId: clampStr(params.clinicId, 128),
      licenseNote: clampStr(params.licenseNote, 240),
      status: 'pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `roleRequests/${safeId}`);
  }
}

export async function adminUpdateUserRole(params: {
  targetUser: UserAccount;
  newRole: UserRole;
  accountStatus: 'active' | 'suspended';
  adminUser: UserAccount;
}): Promise<void> {
  const { targetUser, newRole, accountStatus, adminUser } = params;
  const batch = writeBatch(db);
  batch.update(doc(db, 'users', targetUser.userId), {
    role: newRole,
    accountStatus,
    updatedAt: serverTimestamp(),
  });
  if (newRole === 'admin') {
    batch.set(doc(db, 'admins', targetUser.userId), {
      userId: targetUser.userId,
      grantedBy: adminUser.userId,
      createdAt: serverTimestamp(),
    });
  }
  const logId = cleanId('log_role');
  batch.set(doc(db, 'auditLogs', logId), {
    logId,
    actorUserId: adminUser.userId,
    actorRole: adminUser.role,
    action: `SET_ROLE_${newRole.toUpperCase()}`,
    recordType: 'user',
    recordId: targetUser.userId,
    timestamp: serverTimestamp(),
  });
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${targetUser.userId}`);
  }
}

export async function adminReviewRoleRequest(params: {
  request: RoleRequest;
  decision: 'approved' | 'declined';
  adminUser: UserAccount;
  clinics: Clinic[];
}): Promise<void> {
  const { request, decision, adminUser, clinics } = params;
  const batch = writeBatch(db);

  batch.update(doc(db, 'roleRequests', request.requestId), {
    status: decision,
    reviewedBy: adminUser.userId,
    updatedAt: serverTimestamp(),
  });

  if (decision === 'approved') {
    let doctorId = '';
    if (request.requestedRole === 'doctor') {
      doctorId = `doc_${request.userId.slice(0, 12)}`;
      const matchedClinic =
        clinics.find((c) => c.clinicId === request.clinicId) ?? clinics[0];
      batch.set(doc(db, 'doctors', doctorId), {
        doctorId,
        userId: request.userId,
        fullName: clampStr(request.fullName, 120),
        specialty: clampStr(request.specialty || 'General Practice', 80),
        clinicId: matchedClinic?.clinicId ?? 'clinic_kigali_heart',
        clinicName: matchedClinic?.name ?? 'Kigali Central Medical Polyclinic',
        consultationChannel: 'Hybrid',
        professionalVerificationStatus: 'verified',
        bio: 'Verified hospital practitioner.',
        avatarSprite: 'doctor-general',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    batch.update(doc(db, 'users', request.userId), {
      role: request.requestedRole,
      ...(doctorId ? { doctorId } : {}),
      ...(request.clinicId ? { clinicId: request.clinicId } : {}),
      updatedAt: serverTimestamp(),
    });
  }

  const logId = cleanId('log_rr');
  batch.set(doc(db, 'auditLogs', logId), {
    logId,
    actorUserId: adminUser.userId,
    actorRole: adminUser.role,
    action: `ROLE_REQUEST_${decision.toUpperCase()}`,
    recordType: 'roleRequest',
    recordId: request.requestId,
    timestamp: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `roleRequests/${request.requestId}`);
  }
}
