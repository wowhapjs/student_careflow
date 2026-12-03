/**
 * Security Rule Verification Suite — Dirty Dozen Adversarial Payloads
 * Documents the 12 adversarial payloads tested against firestore.rules.
 */
export interface DirtyDozenCase {
  id: string;
  name: string;
  path: string;
  actor: string;
  payloadSummary: string;
  expectedResult: 'PERMISSION_DENIED';
  enforcedByRule: string;
}

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  {
    id: 'DD-01',
    name: 'Role Self-Escalation',
    path: '/users/patientA',
    actor: 'patientA (verified)',
    payloadSummary: '{ userId: "patientA", role: "admin" }',
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRule: 'users create enforces role == "patient" for non-admins; update restricts patient to fullName/updatedAt.',
  },
  {
    id: 'DD-02',
    name: 'Double-Booking Slot Hijack',
    path: '/appointments/appt_hijack',
    actor: 'patientB (verified)',
    payloadSummary: 'Creates appointment pointing to slotId without atomically marking slot booked with appointmentId.',
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRule: 'appointments create requires getAfter(availabilitySlots/slotId).data.slotStatus == "booked" && appointmentId == appointmentId.',
  },
  {
    id: 'DD-03',
    name: 'Booking Another Patient Identity',
    path: '/appointments/appt_spoof',
    actor: 'patientA (verified)',
    payloadSummary: '{ patientId: "patientB", createdByUserId: "patientA" }',
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRule: 'appointments create enforces incoming().patientId == request.auth.uid unless receptionist/admin.',
  },
  {
    id: 'DD-04',
    name: 'Reopening Terminal Appointment',
    path: '/appointments/appt_completed',
    actor: 'doctor1 (verified)',
    payloadSummary: 'Updates existing status "Completed" back to "Confirmed".',
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRule: 'appointments update enforces !(existing().status in ["Completed", "Cancelled", "Rejected", "No-show"]).',
  },
  {
    id: 'DD-05',
    name: 'Receptionist Snooping Private Clinical Notes',
    path: '/appointments/appt1/privateClinical/notes',
    actor: 'receptionist1 (verified)',
    payloadSummary: 'GET /appointments/appt1/privateClinical/notes',
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRule: 'privateClinical allow get requires appointment.doctorUserId == request.auth.uid.',
  },
  {
    id: 'DD-06',
    name: 'Admin Snooping Private Clinical Notes',
    path: '/appointments/appt1/privateClinical/notes',
    actor: 'admin1 (verified)',
    payloadSummary: 'GET /appointments/appt1/privateClinical/notes',
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRule: 'privateClinical has no admin override per PDF Permission Matrix ("No by default").',
  },
  {
    id: 'DD-07',
    name: 'Patient Reading Unreleased Care Instructions',
    path: '/appointments/appt1/careInstructions/summary',
    actor: 'patientA (verified)',
    payloadSummary: 'GET when releasedToPatient == false',
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRule: 'careInstructions allow get requires existing().releasedToPatient == true for patients.',
  },
  {
    id: 'DD-08',
    name: 'Shadow Field Injection',
    path: '/appointments/appt1',
    actor: 'patientA (verified)',
    payloadSummary: 'Update reasonSummary with extra ghost key { isVerified: true }',
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRule: 'isValidAppointment enforces keys().hasOnly([...]) and affectedKeys().hasOnly([...]).',
  },
  {
    id: 'DD-09',
    name: 'ID Poisoning',
    path: '/appointments/bad$id_over_128_chars',
    actor: 'patientA (verified)',
    payloadSummary: 'Document ID containing "$" or >128 chars',
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRule: 'isValidId(appointmentId) enforces size <= 128 and regex ^[a-zA-Z0-9_\\-]+$.',
  },
  {
    id: 'DD-10',
    name: 'PII Blanket Read',
    path: '/users/patientA/private/info',
    actor: 'patientB (verified)',
    payloadSummary: 'GET /users/patientA/private/info',
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRule: 'users/{userId}/private/{docId} strictly enforces isOwner(userId).',
  },
  {
    id: 'DD-11',
    name: 'Unverified Email Spoof',
    path: '/clinics/clinic_main',
    actor: 'spoofed (email_verified: false)',
    payloadSummary: 'Create clinic with admin email but email_verified == false',
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRule: 'isVerified() mandates request.auth.token.email_verified == true.',
  },
  {
    id: 'DD-12',
    name: 'Timestamp Forgery & Immutable Tampering',
    path: '/appointments/appt1',
    actor: 'patientA (verified)',
    payloadSummary: 'Create with backdated createdAt or update createdAt / patientId',
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRule: 'Enforces createdAt == request.time on create and incoming().createdAt == existing().createdAt on update.',
  },
];
