# Security Specification — Doctor Appointment System

## 1. Data Invariants
1. **Identity Integrity**: Every user-owned document (`users/{uid}`, `users/{uid}/private/info`, `roleRequests`, `assistanceRequests`, patient-created `appointments`) must verify `request.auth.uid` matches the owner field and `request.auth.token.email_verified == true`.
2. **Prevent Self-Assigned Roles**: On `users/{uid}` creation by a regular user, `role` MUST be `'patient'` and `accountStatus` MUST be `'active'`. Only an existing Admin (or bootstrapped admin `shyakajules1@gmail.com`) may grant `'doctor'`, `'receptionist'`, or `'admin'` roles.
3. **Anti-Double-Booking Atomicity**: Creating an appointment MUST atomically transition the target `availabilitySlots/{slotId}` from `'available'` (or `'held'` by that patient) to `'booked'` in the same batch/transaction, enforced via `getAfter()` / `existsAfter()` in `firestore.rules`.
4. **Finite State Machine & Terminal Locking**: Appointments can never skip invalid transitions or reopen once `'Completed'`, `'Cancelled'`, `'Rejected'`, or `'No-show'`.
5. **PII & Clinical Notes Isolation**:
   - `users/{uid}/private/info` is strictly readable/writable by the owning user only.
   - `appointments/{id}/privateClinical/notes` is strictly readable/writable by the assigned doctor (`doctorUserId == request.auth.uid`) — NEVER by receptionists, admins, or other users.
   - `appointments/{id}/careInstructions/summary` is readable by the assigned doctor, and by the assigned patient ONLY when `releasedToPatient == true`. Receptionists and admins cannot read clinical notes.
6. **Immutable Audit Logs**: `auditLogs` are append-only (`update` and `delete` forbidden) and never store clinical notes.

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Role Self-Escalation**: Patient creates `users/{uid}` with `{ role: "admin" }` or updates `users/{uid}` to `{ role: "doctor" }`.
2. **Double-Booking Slot Hijack**: Patient creates `appointments/{id}` pointing to a slot that is still `'available'` without atomically updating `availabilitySlots/{slotId}` to `'booked'` with `appointmentId`.
3. **Booking Another Patient's Identity**: Patient A creates an appointment with `patientId: "patient-B"`.
4. **Reopening Terminal Appointment**: Patient or Doctor attempts to update an appointment whose existing `status` is `'Completed'` or `'Cancelled'` back to `'Confirmed'`.
5. **Receptionist Snooping Private Clinical Notes**: Receptionist attempts `get` on `/appointments/{id}/privateClinical/notes`.
6. **Admin Snooping Private Clinical Notes**: Admin attempts `get` on `/appointments/{id}/privateClinical/notes`.
7. **Patient Reading Unreleased Care Instructions**: Patient attempts `get` on `/appointments/{id}/careInstructions/summary` when `releasedToPatient == false`.
8. **Shadow Field Injection**: User updates `appointments/{id}` with an undocumented ghost key `{ isVerified: true }` alongside `reasonSummary`.
9. **ID Poisoning**: Attacker attempts to create `/appointments/${'a'.repeat(300)}` or `/appointments/bad$id`.
10. **PII Blanket Read**: Signed-in user B attempts `get` on `/users/{userA}/private/info`.
11. **Unverified Email Spoof**: Unauthenticated or `email_verified: false` token matching admin email attempts admin mutation on `/clinics/{id}`.
12. **Timestamp Forgery & Immutable Tampering**: User creates an appointment with backdated `createdAt` (`!= request.time`) or changes `patientId` / `createdAt` during an update.
