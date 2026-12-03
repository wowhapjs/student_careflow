import { SpriteName } from '../components/SpriteSheet';

export interface ActivityStage {
  stageNumber: string;
  stage: string;
  patientAction: string;
  staffAction: string;
  systemProcess: string;
  handoff: string;
  connectedView: string;
}

export interface ActorBrief {
  actor: string;
  sprite: SpriteName;
  responsibilities: string;
  goal: string;
  keyPermissions: string;
}

export interface ViewBrief {
  id: string;
  tabLabel: string;
  title: string;
  primaryActors: string;
  purpose: string;
  draftStateScope: string;
  firebaseSyncBehavior: string;
}

export interface PermissionRow {
  action: string;
  patient: string;
  doctor: string;
  receptionist: string;
  admin: string;
}

export const ACTIVITY_MAP: ActivityStage[] = [
  {
    stageNumber: '01',
    stage: 'Find Care',
    patientAction: 'Searches doctors by specialty, clinic location, or name and checks live slots.',
    staffAction: 'Doctor profiles and clinic service hours are maintained and verified.',
    systemProcess: 'Filters matching doctors, clinics, and non-overlapping available slots.',
    handoff: 'Search results -> Selected doctor',
    connectedView: 'Find Care',
  },
  {
    stageNumber: '02',
    stage: 'Choose Time',
    patientAction: 'Selects a doctor and an available date/time slot (or requests callback if none).',
    staffAction: 'Doctor publishes working hours and marks unavailable periods.',
    systemProcess: 'Checks slot availability and holds selected slot safely in draft.',
    handoff: 'Patient -> Booking service',
    connectedView: 'Find Care -> Book',
  },
  {
    stageNumber: '03',
    stage: 'Confirm Booking',
    patientAction: 'Enters reason summary, channel preference, reminder consent, and confirms.',
    staffAction: 'Clinic staff or doctor reviews Requested booking if approval is needed.',
    systemProcess: 'Validates schema, prevents double booking atomically, creates appointment & alerts.',
    handoff: 'Booking service -> Patient & Doctor',
    connectedView: 'Book',
  },
  {
    stageNumber: '04',
    stage: 'Prepare',
    patientAction: 'Receives privacy-safe confirmation, reminder, and arrival instructions.',
    staffAction: 'Doctor reviews upcoming schedule; reception tracks arrival queue.',
    systemProcess: 'Sends reminders without sensitive clinical previews; isolates PII.',
    handoff: 'System -> Patient & Care team',
    connectedView: 'Alerts -> Visits',
  },
  {
    stageNumber: '05',
    stage: 'Consultation',
    patientAction: 'Arrives at clinic or joins approved telehealth channel; flags late arrival if needed.',
    staffAction: 'Reception checks in patient; doctor examines and transitions to In progress / Completed.',
    systemProcess: 'Enforces finite-state transitions and restricts clinical notes to assigned doctor.',
    handoff: 'Reception -> Doctor -> Patient',
    connectedView: 'Visits',
  },
  {
    stageNumber: '06',
    stage: 'Follow-Up',
    patientAction: 'Views released care instructions and books recommended follow-up visit.',
    staffAction: 'Doctor writes private clinical notes and releases patient-safe care instructions.',
    systemProcess: 'Displays released instructions only after doctor approval; enables 1-tap rebooking.',
    handoff: 'Doctor -> Patient',
    connectedView: 'Visits -> Find Care',
  },
];

export const ACTOR_MAP: ActorBrief[] = [
  {
    actor: 'Patient',
    sprite: 'patient',
    responsibilities: 'Register, search doctors, book/reschedule/cancel own visits, flag late arrival, read released care instructions.',
    goal: 'Get timely care with transparent status updates and zero double-booking confusion.',
    keyPermissions: 'Own bookings, own PII, own released instructions only.',
  },
  {
    actor: 'Doctor',
    sprite: 'doctor-cardio',
    responsibilities: 'Publish availability slots, confirm/reject requests, conduct consultations, author private clinical notes & released follow-up instructions.',
    goal: 'Manage clinic schedule safely and deliver clear care instructions.',
    keyPermissions: 'Own schedule, assigned appointments, assigned clinical notes.',
  },
  {
    actor: 'Receptionist / Staff',
    sprite: 'receptionist',
    responsibilities: 'Assist walk-in/phone registration, book on patient request, check-in arrivals, record no-shows, resolve callbacks & late arrivals.',
    goal: 'Keep clinic queue organized and support patients needing manual assistance.',
    keyPermissions: 'Scheduling details & queue status only (zero access to private clinical notes).',
  },
  {
    actor: 'System Administrator',
    sprite: 'admin',
    responsibilities: 'Manage user accounts, role approvals, clinics, doctor profiles, and review audited operational logs.',
    goal: 'Keep service reliable, secure, and properly configured.',
    keyPermissions: 'User roles, clinic directory, audit logs (no clinical notes by default).',
  },
];

export const MASTER_VIEW_BRIEF: ViewBrief[] = [
  {
    id: 'find-care',
    tabLabel: 'Find Care',
    title: 'Find Care & Slot Picker',
    primaryActors: 'Patient, Receptionist',
    purpose: 'Search clinics & doctors, inspect live availability slots, or trigger no-slot callback assistance.',
    draftStateScope: 'Search query, specialty filter, clinic filter, chosen date, selected doctor & slot, callback draft.',
    firebaseSyncBehavior: 'Reads live clinics/doctors/slots; persists callback request only after Firestore responds.',
  },
  {
    id: 'book',
    tabLabel: 'Book',
    title: 'Booking Confirmation & Safe Retry',
    primaryActors: 'Patient, Receptionist (on request)',
    purpose: 'Review selected slot, enter visit reason & reminder consent, and commit atomic anti-double-booking transaction.',
    draftStateScope: 'Idempotent appointmentId, reason summary, channel, consent, patient selection.',
    firebaseSyncBehavior: 'Atomic runTransaction locks slot + creates appointment + notifications + audit log; retains draft on failure for safe retry.',
  },
  {
    id: 'visits',
    tabLabel: 'Visits',
    title: 'Visits, Queue & Clinical Flow',
    primaryActors: 'Patient, Doctor, Receptionist, Admin',
    purpose: 'Role-adaptive operational hub covering appointment state transitions, rescheduling, check-in, clinical notes, slots, and admin roles.',
    draftStateScope: 'Active role tab, reschedule/cancel drafts, doctor clinical/care note drafts, new availability slot draft.',
    firebaseSyncBehavior: 'Refreshes all tasks on sign-in and after every write; locks terminal states strictly.',
  },
  {
    id: 'alerts',
    tabLabel: 'Alerts',
    title: 'Reminders, Prep & Help Desk',
    primaryActors: 'Patient, Receptionist',
    purpose: 'Privacy-safe confirmations/reminders, late-arrival & emergency guidance, and non-digital reception support requests.',
    draftStateScope: 'Assistance request type, contact channel, note, and idempotency key.',
    firebaseSyncBehavior: 'Live notification read-status updates and assistance queue sync confirmed by Firestore.',
  },
  {
    id: 'account',
    tabLabel: 'Account',
    title: 'Multi-User Auth, PII & System Brief',
    primaryActors: 'All Actors',
    purpose: 'Google multi-user login/switch, isolated PII profile editor, role verification request, System Brief + Sprite Sheet & Self-Tests.',
    draftStateScope: 'Profile PII form, notification consent, role application draft.',
    firebaseSyncBehavior: 'Clears all private state, listeners, and sessionStorage drafts immediately on sign-out.',
  },
];

export const PERMISSION_MATRIX: PermissionRow[] = [
  {
    action: 'View public doctor profile / available slots',
    patient: 'Yes',
    doctor: 'Yes',
    receptionist: 'Yes',
    admin: 'Yes',
  },
  {
    action: 'Create own appointment',
    patient: 'Yes',
    doctor: 'No',
    receptionist: 'On patient request',
    admin: 'No by default',
  },
  {
    action: 'View appointment scheduling details',
    patient: 'Own bookings',
    doctor: 'Assigned visits',
    receptionist: 'Scheduling details',
    admin: 'Limited support',
  },
  {
    action: 'Change doctor availability',
    patient: 'No',
    doctor: 'Own schedule',
    receptionist: 'If authorized',
    admin: 'Configuration',
  },
  {
    action: 'Cancel / request reschedule',
    patient: 'Own booking',
    doctor: 'Assigned per policy',
    receptionist: 'On request / policy',
    admin: 'Support override',
  },
  {
    action: 'View clinical notes & care records',
    patient: 'Released care summary',
    doctor: 'Assigned patients',
    receptionist: 'No',
    admin: 'No by default',
  },
  {
    action: 'Manage users and roles',
    patient: 'No',
    doctor: 'No',
    receptionist: 'No',
    admin: 'Yes, audited',
  },
  {
    action: 'View audit logs',
    patient: 'No',
    doctor: 'Own activity',
    receptionist: 'Operational logs',
    admin: 'Authorized role',
  },
];
