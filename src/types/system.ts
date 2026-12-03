export type UserRole = 'patient' | 'doctor' | 'receptionist' | 'admin';

export type AppointmentStatus =
  | 'Requested'
  | 'Confirmed'
  | 'Reschedule requested'
  | 'Checked-in'
  | 'In progress'
  | 'Completed'
  | 'Cancelled'
  | 'Rejected'
  | 'No-show';

export type SlotStatus = 'available' | 'held' | 'booked' | 'unavailable';

export type ConsultationChannel = 'In-Person Clinic' | 'Video Telehealth';

export type ViewId = 'find-care' | 'book' | 'visits' | 'alerts' | 'account';

export type TaskPhase = 'idle' | 'drafting' | 'submitting' | 'confirmed' | 'error';

export interface ViewTaskState {
  phase: TaskPhase;
  message?: string;
  lastSyncedAt?: string;
  errorMessage?: string;
  retryable?: boolean;
}

export interface UserAccount {
  userId: string;
  fullName: string;
  role: UserRole;
  accountStatus: 'active' | 'suspended';
  doctorId?: string;
  clinicId?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface UserPrivateInfo {
  userId: string;
  email?: string;
  phone?: string;
  dateOfBirth?: string;
  emergencyContact?: string;
  consentNotifications: boolean;
  updatedAt?: unknown;
}

export interface Clinic {
  clinicId: string;
  name: string;
  address: string;
  contact: string;
  serviceHours: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface DoctorProfile {
  doctorId: string;
  userId: string;
  fullName: string;
  specialty: string;
  clinicId: string;
  clinicName: string;
  consultationChannel: 'In-Person Clinic' | 'Video Telehealth' | 'Hybrid';
  professionalVerificationStatus: 'verified' | 'pending';
  bio?: string;
  avatarSprite?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AvailabilitySlot {
  slotId: string;
  doctorId: string;
  doctorUserId: string;
  clinicId: string;
  date: string;
  startTime: string;
  endTime: string;
  slotStatus: SlotStatus;
  heldByUserId?: string;
  appointmentId?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Appointment {
  appointmentId: string;
  patientId: string;
  patientName: string;
  doctorId: string;
  doctorUserId: string;
  doctorName: string;
  specialty: string;
  clinicId: string;
  clinicName: string;
  slotId: string;
  date: string;
  startTime: string;
  endTime: string;
  consultationChannel: ConsultationChannel;
  reasonSummary?: string;
  status: AppointmentStatus;
  cancellationReason?: string;
  rescheduleNote?: string;
  requestedNewSlotId?: string;
  lateArrivalFlag?: boolean;
  createdByUserId: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CareInstructions {
  appointmentId: string;
  doctorUserId: string;
  patientId: string;
  instructions: string;
  followUpRecommended: boolean;
  followUpWindow?: string;
  releasedToPatient: boolean;
  updatedAt?: unknown;
}

export interface PrivateClinicalNotes {
  appointmentId: string;
  doctorUserId: string;
  clinicalNotes: string;
  updatedAt?: unknown;
}

export interface NotificationRecord {
  notificationId: string;
  userId: string;
  appointmentId: string;
  channel: 'in-app' | 'sms-preview' | 'email-preview';
  messageType: 'confirmation' | 'reminder' | 'reschedule' | 'cancellation' | 'check-in' | 'follow-up';
  previewText: string;
  deliveryStatus: 'delivered' | 'pending' | 'failed';
  read: boolean;
  sentAt?: unknown;
}

export interface AuditLog {
  logId: string;
  actorUserId: string;
  actorRole: UserRole;
  action: string;
  recordType: 'appointment' | 'slot' | 'user' | 'clinic' | 'doctor' | 'assistance' | 'roleRequest';
  recordId: string;
  timestamp?: unknown;
}

export interface AssistanceRequest {
  requestId: string;
  patientId: string;
  patientName: string;
  clinicId?: string;
  doctorId?: string;
  requestType: 'no-slot-callback' | 'booking-help' | 'late-arrival' | 'urgent-redirect';
  preferredContact: string;
  note: string;
  status: 'open' | 'in-review' | 'resolved';
  handledByUserId?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface RoleRequest {
  requestId: string;
  userId: string;
  fullName: string;
  requestedRole: 'doctor' | 'receptionist';
  specialty?: string;
  clinicId?: string;
  licenseNote: string;
  status: 'pending' | 'approved' | 'declined';
  reviewedBy?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

// Per-view persistent drafts
export interface FindCareDraft {
  searchQuery: string;
  specialtyFilter: string;
  clinicFilter: string;
  selectedDate: string;
  selectedDoctorId: string;
  selectedSlotId: string;
  callbackNote: string;
  callbackContact: string;
  callbackIdempotencyKey: string;
}

export interface BookingDraft {
  idempotencyAppointmentId: string;
  doctorId: string;
  slotId: string;
  consultationChannel: ConsultationChannel;
  reasonSummary: string;
  consentReminders: boolean;
  forPatientId: string;
  forPatientName: string;
  lastConfirmedAppointmentId: string;
}

export interface VisitsDraft {
  activeActorTab: 'patient' | 'doctor' | 'receptionist' | 'admin';
  rescheduleAppointmentId: string;
  rescheduleNewSlotId: string;
  rescheduleNote: string;
  cancelAppointmentId: string;
  cancelReason: string;
  selectedClinicalAppointmentId: string;
  careInstructionsText: string;
  followUpRecommended: boolean;
  followUpWindow: string;
  releaseToPatient: boolean;
  privateClinicalText: string;
  newSlotDate: string;
  newSlotStart: string;
  newSlotEnd: string;
  newSlotIdempotencyKey: string;
}

export interface AlertsDraft {
  assistanceType: 'no-slot-callback' | 'booking-help' | 'late-arrival' | 'urgent-redirect';
  preferredContact: string;
  note: string;
  idempotencyKey: string;
}

export interface AccountDraft {
  fullName: string;
  phone: string;
  dateOfBirth: string;
  emergencyContact: string;
  consentNotifications: boolean;
  requestedRole: 'doctor' | 'receptionist';
  specialty: string;
  clinicId: string;
  licenseNote: string;
  roleRequestIdempotencyKey: string;
}

export interface AllViewDrafts {
  findCare: FindCareDraft;
  booking: BookingDraft;
  visits: VisitsDraft;
  alerts: AlertsDraft;
  account: AccountDraft;
}

export const TERMINAL_APPOINTMENT_STATES: AppointmentStatus[] = [
  'Completed',
  'Cancelled',
  'Rejected',
  'No-show',
];

export const ALLOWED_APPOINTMENT_TRANSITIONS: Record<AppointmentStatus, AppointmentStatus[]> = {
  Requested: ['Confirmed', 'Rejected', 'Cancelled'],
  Confirmed: ['Checked-in', 'Cancelled', 'Reschedule requested', 'No-show'],
  'Reschedule requested': ['Confirmed', 'Cancelled'],
  'Checked-in': ['In progress', 'Cancelled'],
  'In progress': ['Completed'],
  Completed: [],
  Cancelled: [],
  Rejected: [],
  'No-show': [],
};
