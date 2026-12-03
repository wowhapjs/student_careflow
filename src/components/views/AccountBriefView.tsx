import React, { useState } from 'react';
import {
  CheckCircle2,
  Layers,
  LogIn,
  LogOut,
  Save,
  ShieldCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import {
  AccountDraft,
  Clinic,
  RoleRequest,
  UserAccount,
  ViewTaskState,
} from '../../types/system';
import {
  ACTIVITY_MAP,
  ACTOR_MAP,
  MASTER_VIEW_BRIEF,
  PERMISSION_MATRIX,
} from '../../data/serviceDesignData';
import { SpriteIcon, SpriteSheetInspector } from '../SpriteSheet';
import { TaskStatusBar } from '../TaskStatusBar';
import { DIRTY_DOZEN_CASES } from '../../../firestore.rules.test';

interface AccountBriefViewProps {
  draft: AccountDraft;
  onUpdateDraft: (patch: Partial<AccountDraft>) => void;
  taskState: ViewTaskState;
  currentUser: UserAccount | null;
  authEmail: string | null;
  clinics: Clinic[];
  roleRequests: RoleRequest[];
  isSigningIn: boolean;
  onSignInGoogle: () => void;
  onSignOutClearState: () => void;
  onSaveProfile: () => void;
  onSubmitRoleRequest: () => void;
  onDismissError: () => void;
}

type BlueprintSection = 'activity' | 'actors' | 'views' | 'permissions' | 'sprites' | 'tests';

export const AccountBriefView: React.FC<AccountBriefViewProps> = ({
  draft,
  onUpdateDraft,
  taskState,
  currentUser,
  authEmail,
  clinics,
  roleRequests,
  isSigningIn,
  onSignInGoogle,
  onSignOutClearState,
  onSaveProfile,
  onSubmitRoleRequest,
  onDismissError,
}) => {
  const [blueprintTab, setBlueprintTab] = useState<BlueprintSection>('activity');

  const hasDraft = Boolean(draft.phone.trim() || draft.licenseNote.trim());

  const actorSprite =
    currentUser?.role === 'doctor'
      ? 'doctor-cardio'
      : currentUser?.role === 'receptionist'
        ? 'receptionist'
        : currentUser?.role === 'admin'
          ? 'admin'
          : 'patient';

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-medium text-teal-700">
          Multi-User Authentication, Isolated PII & Service Design Brief
        </p>
        <h2 className="text-2xl font-semibold text-slate-900 tracking-tight mt-0.5">
          Account & System Architecture
        </h2>
        <p className="text-sm text-slate-600 mt-1">
          Switch Google user accounts safely, update private contact details, and inspect the
          Activity Map, Actor Map, Master View Brief, and Sprite Sheet.
        </p>
      </div>

      <TaskStatusBar
        taskState={taskState}
        hasDraft={hasDraft}
        onRetry={onSaveProfile}
        onDismissError={onDismissError}
      />

      {/* Multi-User Auth Card */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        {currentUser ? (
          <>
            <div className="flex items-center gap-4 min-w-0">
              <SpriteIcon name={actorSprite} size={52} />
              <div className="min-w-0">
                <div className="text-xs font-medium text-teal-700 capitalize">
                  Active Role: {currentUser.role} · Account {currentUser.accountStatus}
                </div>
                <h3 className="text-lg font-semibold text-slate-900 truncate">
                  {currentUser.fullName}
                </h3>
                <div className="text-xs text-slate-500 font-mono truncate">
                  {authEmail} · UID {currentUser.userId.slice(0, 12)}…
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={onSignInGoogle}
                disabled={isSigningIn}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 min-h-[44px] whitespace-nowrap"
              >
                <Users className="w-4 h-4" />
                Switch Google User
              </button>
              <button
                type="button"
                onClick={onSignOutClearState}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-medium hover:bg-slate-800 min-h-[44px] whitespace-nowrap"
              >
                <LogOut className="w-4 h-4" />
                Sign Out & Clear State
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="flex items-center gap-4">
              <SpriteIcon name="shield" size={52} />
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  Sign In to CareFlow MD
                </h3>
                <p className="text-xs text-slate-600 mt-0.5">
                  Multi-user Google authentication. Signing out purges all private drafts and
                  cached health records.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onSignInGoogle}
              disabled={isSigningIn}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-teal-700 text-white text-sm font-medium hover:bg-teal-800 min-h-[44px] whitespace-nowrap shrink-0"
            >
              <LogIn className="w-4 h-4" />
              {isSigningIn ? 'Signing In...' : 'Sign In with Google'}
            </button>
          </>
        )}
      </div>

      {/* Private PII & Role Request Forms when Signed In */}
      {currentUser && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Private Profile */}
          <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200/80 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900">
                Isolated Private Profile (Owner-Only PII)
              </h3>
              <span className="text-xs text-slate-500">users/{'{uid}'}/private/info</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-700">Full Name</label>
                <input
                  type="text"
                  maxLength={120}
                  value={draft.fullName}
                  onChange={(e) => onUpdateDraft({ fullName: e.target.value })}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm min-h-[44px]"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-700">Phone Number</label>
                <input
                  type="text"
                  maxLength={40}
                  value={draft.phone}
                  onChange={(e) => onUpdateDraft({ phone: e.target.value })}
                  placeholder="+250 78..."
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm min-h-[44px]"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-700">Date of Birth</label>
                <input
                  type="date"
                  value={draft.dateOfBirth}
                  onChange={(e) => onUpdateDraft({ dateOfBirth: e.target.value })}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm font-mono min-h-[44px]"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-700">Emergency Contact</label>
                <input
                  type="text"
                  maxLength={140}
                  value={draft.emergencyContact}
                  onChange={(e) => onUpdateDraft({ emergencyContact: e.target.value })}
                  placeholder="Name & phone"
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm min-h-[44px]"
                />
              </div>
            </div>

            <label className="flex items-center gap-2.5 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={draft.consentNotifications}
                onChange={(e) => onUpdateDraft({ consentNotifications: e.target.checked })}
                className="h-4 w-4 rounded border-slate-300 text-teal-700"
              />
              Consent to SMS/Email scheduling reminders (clinical details excluded)
            </label>

            <button
              type="button"
              onClick={onSaveProfile}
              disabled={taskState.phase === 'submitting'}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-teal-700 text-white text-xs font-medium hover:bg-teal-800 min-h-[44px]"
            >
              <Save className="w-4 h-4" />
              Save Private Profile
            </button>
          </div>

          {/* Staff / Doctor Role Verification Request */}
          <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200/80 p-5 space-y-4">
            <div className="flex items-center gap-2">
              <UserPlus className="w-4 h-4 text-teal-700" />
              <h3 className="text-sm font-semibold text-slate-900">
                Apply for Doctor or Staff Role
              </h3>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Per Zero-Trust RBAC rules, users cannot self-assign clinical roles. Submit
              credentials below for Administrator approval.
            </p>

            <div className="space-y-2.5">
              <select
                value={draft.requestedRole}
                onChange={(e) =>
                  onUpdateDraft({ requestedRole: e.target.value as 'doctor' | 'receptionist' })
                }
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-white text-xs min-h-[44px]"
              >
                <option value="doctor">Doctor / Clinician</option>
                <option value="receptionist">Receptionist / Hospital Staff</option>
              </select>

              {draft.requestedRole === 'doctor' && (
                <input
                  type="text"
                  maxLength={80}
                  value={draft.specialty}
                  onChange={(e) => onUpdateDraft({ specialty: e.target.value })}
                  placeholder="Medical specialty (e.g. Cardiology)"
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-xs min-h-[44px]"
                />
              )}

              {clinics.length > 0 && (
                <select
                  value={draft.clinicId}
                  onChange={(e) => onUpdateDraft({ clinicId: e.target.value })}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-white text-xs min-h-[44px]"
                >
                  <option value="">Preferred Clinic...</option>
                  {clinics.map((c) => (
                    <option key={c.clinicId} value={c.clinicId}>
                      {c.name}
                    </option>
                  ))}
                </select>
              )}

              <input
                type="text"
                maxLength={240}
                value={draft.licenseNote}
                onChange={(e) => onUpdateDraft({ licenseNote: e.target.value })}
                placeholder="Medical license or hospital staff ID"
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-xs min-h-[44px]"
              />

              <button
                type="button"
                onClick={onSubmitRoleRequest}
                disabled={!draft.licenseNote.trim() || taskState.phase === 'submitting'}
                className="w-full py-2.5 rounded-xl bg-slate-900 text-white text-xs font-medium hover:bg-slate-800 min-h-[44px] disabled:opacity-50"
              >
                Submit Role Verification
              </button>
            </div>

            {roleRequests.length > 0 && (
              <div className="border-t border-slate-100 pt-3 space-y-1.5">
                {roleRequests.map((rr) => (
                  <div
                    key={rr.requestId}
                    className="flex justify-between text-xs text-slate-700 bg-slate-50 px-3 py-2 rounded-lg"
                  >
                    <span>Requested: {rr.requestedRole}</span>
                    <span className="font-mono capitalize text-teal-700">{rr.status}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* System Service Design Brief + Sprite Sheet Explorer */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-teal-700" />
            <h3 className="text-base font-semibold text-slate-900">
              System Service Design Brief & Sprite Sheet
            </h3>
          </div>

          <div data-no-swipe="true" className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl overflow-x-auto">
            {(
              [
                ['activity', 'Activity Map'],
                ['actors', 'Actor Map'],
                ['views', 'Master View Brief'],
                ['permissions', 'Permissions'],
                ['sprites', 'Sprite Sheet'],
                ['tests', 'Security Tests'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setBlueprintTab(key)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 min-h-[36px] ${
                  blueprintTab === key
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {blueprintTab === 'activity' && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {ACTIVITY_MAP.map((stage) => (
              <div
                key={stage.stageNumber}
                className="p-4 rounded-xl border border-slate-200 bg-slate-50/40 space-y-2"
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-slate-900">
                    {stage.stageNumber}. {stage.stage}
                  </span>
                  <span className="text-[11px] font-mono text-teal-700">{stage.connectedView}</span>
                </div>
                <p className="text-xs text-slate-700">
                  <span className="font-medium">Patient:</span> {stage.patientAction}
                </p>
                <p className="text-xs text-slate-600">
                  <span className="font-medium">Staff:</span> {stage.staffAction}
                </p>
                <p className="text-xs text-slate-500">
                  <span className="font-medium">Handoff:</span> {stage.handoff}
                </p>
              </div>
            ))}
          </div>
        )}

        {blueprintTab === 'actors' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {ACTOR_MAP.map((actor) => (
              <div
                key={actor.actor}
                className="p-4 rounded-xl border border-slate-200 flex items-start gap-3.5"
              >
                <SpriteIcon name={actor.sprite} size={44} />
                <div className="space-y-1 text-xs">
                  <div className="text-sm font-semibold text-slate-900">{actor.actor}</div>
                  <p className="text-slate-700">{actor.responsibilities}</p>
                  <p className="text-slate-500">Goal: {actor.goal}</p>
                  <p className="text-teal-700 font-medium">{actor.keyPermissions}</p>
                </div>
              </div>
            ))}
          </div>
        )}

        {blueprintTab === 'views' && (
          <div className="space-y-2.5">
            {MASTER_VIEW_BRIEF.map((v) => (
              <div
                key={v.id}
                className="p-4 rounded-xl border border-slate-200 grid grid-cols-1 md:grid-cols-4 gap-3 text-xs"
              >
                <div>
                  <div className="font-semibold text-slate-900 text-sm">{v.title}</div>
                  <div className="text-teal-700 mt-0.5">{v.primaryActors}</div>
                </div>
                <div className="text-slate-700">{v.purpose}</div>
                <div className="text-slate-600">
                  <span className="font-medium text-slate-800">Draft:</span> {v.draftStateScope}
                </div>
                <div className="text-slate-600">
                  <span className="font-medium text-slate-800">Firebase:</span>{' '}
                  {v.firebaseSyncBehavior}
                </div>
              </div>
            ))}
          </div>
        )}

        {blueprintTab === 'permissions' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2.5 pr-4 font-semibold">Action / Data</th>
                  <th className="py-2.5 pr-4 font-semibold">Patient</th>
                  <th className="py-2.5 pr-4 font-semibold">Doctor</th>
                  <th className="py-2.5 pr-4 font-semibold">Receptionist</th>
                  <th className="py-2.5 font-semibold">Admin</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {PERMISSION_MATRIX.map((row) => (
                  <tr key={row.action}>
                    <td className="py-2.5 pr-4 font-medium text-slate-900">{row.action}</td>
                    <td className="py-2.5 pr-4 text-slate-700">{row.patient}</td>
                    <td className="py-2.5 pr-4 text-slate-700">{row.doctor}</td>
                    <td className="py-2.5 pr-4 text-slate-700">{row.receptionist}</td>
                    <td className="py-2.5 text-slate-700">{row.admin}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {blueprintTab === 'sprites' && <SpriteSheetInspector />}

        {blueprintTab === 'tests' && (
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-xs text-teal-800 font-medium">
              <ShieldCheck className="w-4 h-4" />
              12 Adversarial Security & State Invariants Enforced by Deployed Firestore Rules
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {DIRTY_DOZEN_CASES.map((tc) => (
                <div
                  key={tc.id}
                  className="p-3 rounded-xl border border-slate-200 bg-slate-50/50 text-xs space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-900">
                      {tc.id} · {tc.name}
                    </span>
                    <span className="inline-flex items-center gap-1 text-emerald-700 font-mono">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      {tc.expectedResult}
                    </span>
                  </div>
                  <div className="text-slate-600">{tc.enforcedByRule}</div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
