import React, { useMemo } from 'react';
import { Calendar, Clock, MapPin, PhoneCall, Search, ArrowRight, RefreshCw } from 'lucide-react';
import {
  AvailabilitySlot,
  Clinic,
  DoctorProfile,
  FindCareDraft,
  UserAccount,
  ViewTaskState,
} from '../../types/system';
import { SpriteIcon } from '../SpriteSheet';
import { TaskStatusBar } from '../TaskStatusBar';
import { getUpcomingDates } from '../../lib/firestoreService';

interface FindCareViewProps {
  draft: FindCareDraft;
  onUpdateDraft: (patch: Partial<FindCareDraft>) => void;
  taskState: ViewTaskState;
  clinics: Clinic[];
  doctors: DoctorProfile[];
  slots: AvailabilitySlot[];
  currentUser: UserAccount | null;
  isLoadingDirectory: boolean;
  onRefreshDirectory: () => void;
  onProceedToBook: (doctorId: string, slotId: string) => void;
  onSubmitCallback: () => void;
  onDismissError: () => void;
}

export const FindCareView: React.FC<FindCareViewProps> = ({
  draft,
  onUpdateDraft,
  taskState,
  clinics,
  doctors,
  slots,
  currentUser,
  isLoadingDirectory,
  onRefreshDirectory,
  onProceedToBook,
  onSubmitCallback,
  onDismissError,
}) => {
  const upcomingDates = useMemo(() => {
    const baseDates = getUpcomingDates(5);
    const slotDates = Array.from(new Set(slots.map((s) => s.date))).sort();
    const merged = Array.from(new Set([...baseDates, ...slotDates])).sort();
    return merged.slice(0, 7);
  }, [slots]);

  const specialties = useMemo(() => {
    const list = Array.from(new Set(doctors.map((d) => d.specialty))).sort();
    return ['All', ...list];
  }, [doctors]);

  const filteredDoctors = useMemo(() => {
    const q = draft.searchQuery.trim().toLowerCase();
    return doctors.filter((docItem) => {
      if (draft.specialtyFilter !== 'All' && docItem.specialty !== draft.specialtyFilter) {
        return false;
      }
      if (draft.clinicFilter !== 'All' && docItem.clinicId !== draft.clinicFilter) {
        return false;
      }
      if (!q) return true;
      return (
        docItem.fullName.toLowerCase().includes(q) ||
        docItem.specialty.toLowerCase().includes(q) ||
        docItem.clinicName.toLowerCase().includes(q)
      );
    });
  }, [doctors, draft.searchQuery, draft.specialtyFilter, draft.clinicFilter]);

  const activeDoctor = useMemo(() => {
    return (
      filteredDoctors.find((d) => d.doctorId === draft.selectedDoctorId) ??
      filteredDoctors[0] ??
      null
    );
  }, [filteredDoctors, draft.selectedDoctorId]);

  const activeClinic = useMemo(() => {
    if (!activeDoctor) return null;
    return clinics.find((c) => c.clinicId === activeDoctor.clinicId) ?? null;
  }, [activeDoctor, clinics]);

  const slotsForDoctorAndDate = useMemo(() => {
    if (!activeDoctor) return [];
    return slots.filter(
      (s) => s.doctorId === activeDoctor.doctorId && s.date === draft.selectedDate
    );
  }, [slots, activeDoctor, draft.selectedDate]);

  const availableSlotsCountByDoctor = useMemo(() => {
    const counts = new Map<string, number>();
    slots.forEach((s) => {
      if (s.slotStatus === 'available' && s.date === draft.selectedDate) {
        counts.set(s.doctorId, (counts.get(s.doctorId) ?? 0) + 1);
      }
    });
    return counts;
  }, [slots, draft.selectedDate]);

  const selectedSlot = useMemo(
    () => slotsForDoctorAndDate.find((s) => s.slotId === draft.selectedSlotId) ?? null,
    [slotsForDoctorAndDate, draft.selectedSlotId]
  );

  const hasAvailableOnDate = slotsForDoctorAndDate.some((s) => s.slotStatus === 'available');
  const hasDraft = Boolean(
    draft.searchQuery || draft.selectedSlotId || draft.callbackNote.trim()
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-teal-700">Stage 01–02 · Find Care & Choose Time</p>
          <h2 className="text-2xl font-semibold text-slate-900 tracking-tight mt-0.5">
            Find a Doctor & Time Slot
          </h2>
          <p className="text-sm text-slate-600 mt-1">
            Search verified clinicians by specialty or clinic, inspect live openings, and reserve a slot.
          </p>
        </div>
        <button
          type="button"
          onClick={onRefreshDirectory}
          disabled={isLoadingDirectory}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors min-h-[44px] self-start sm:self-auto whitespace-nowrap shrink-0"
        >
          <RefreshCw className={`w-4 h-4 ${isLoadingDirectory ? 'animate-spin' : ''}`} />
          Refresh Slots
        </button>
      </div>

      <TaskStatusBar
        taskState={taskState}
        hasDraft={hasDraft}
        onRetry={onSubmitCallback}
        onDismissError={onDismissError}
      />

      {/* Search & Clinic Filters */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-4 sm:p-5 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-6 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={draft.searchQuery}
              onChange={(e) => onUpdateDraft({ searchQuery: e.target.value })}
              placeholder="Search doctor name, specialty, or clinic..."
              aria-label="Search doctors"
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-600 focus:bg-white min-h-[44px]"
            />
          </div>

          <div className="md:col-span-3">
            <select
              value={draft.specialtyFilter}
              onChange={(e) => onUpdateDraft({ specialtyFilter: e.target.value, selectedSlotId: '' })}
              aria-label="Filter by specialty"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600 min-h-[44px]"
            >
              {specialties.map((spec) => (
                <option key={spec} value={spec}>
                  {spec === 'All' ? 'All Specialties' : spec}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-3">
            <select
              value={draft.clinicFilter}
              onChange={(e) => onUpdateDraft({ clinicFilter: e.target.value, selectedSlotId: '' })}
              aria-label="Filter by clinic"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600 min-h-[44px]"
            >
              <option value="All">All Clinics</option>
              {clinics.map((c) => (
                <option key={c.clinicId} value={c.clinicId}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Date Scroller (Swipe protected) */}
        <div data-no-swipe="true" className="overflow-x-auto pb-1">
          <div className="flex items-center gap-2 min-w-max">
            {upcomingDates.map((dateStr) => {
              const dt = new Date(`${dateStr}T00:00:00`);
              const dayLabel = dt.toLocaleDateString('en-US', { weekday: 'short' });
              const numLabel = dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
              const isActive = draft.selectedDate === dateStr;
              return (
                <button
                  key={dateStr}
                  type="button"
                  onClick={() => onUpdateDraft({ selectedDate: dateStr, selectedSlotId: '' })}
                  className={`px-3.5 py-2 rounded-xl text-left transition-colors min-h-[44px] whitespace-nowrap shrink-0 border ${
                    isActive
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div className={`text-[11px] ${isActive ? 'text-slate-300' : 'text-slate-500'}`}>
                    {dayLabel}
                  </div>
                  <div className="text-xs font-semibold tabular-nums">{numLabel}</div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Empty Directory State */}
      {doctors.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-3">
          <SpriteIcon name="clinic" size={48} className="mx-auto" />
          <h3 className="text-base font-semibold text-slate-900">
            Clinic Directory Not Initialized Yet
          </h3>
          <p className="text-sm text-slate-600 max-w-md mx-auto">
            {currentUser?.role === 'admin'
              ? 'Open Visits -> Admin Console to initialize the hospital clinics, doctors, and schedule slots in Firebase.'
              : 'Sign in as an Administrator (or wait for clinic setup) to publish clinics, doctor profiles, and time slots.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column: Doctor List */}
          <div className="lg:col-span-5 space-y-3">
            <div className="flex items-center justify-between px-1">
              <h3 className="text-sm font-semibold text-slate-900">
                Available Clinicians ({filteredDoctors.length})
              </h3>
              <span className="text-xs text-slate-500 tabular-nums">{draft.selectedDate}</span>
            </div>

            {filteredDoctors.length === 0 ? (
              <div className="bg-white rounded-2xl border border-slate-200 p-6 text-sm text-slate-600">
                No doctors match your search filters. Clear filters to view all clinic specialists.
              </div>
            ) : (
              <div className="space-y-2.5">
                {filteredDoctors.map((docItem) => {
                  const isSelected = activeDoctor?.doctorId === docItem.doctorId;
                  const openCount = availableSlotsCountByDoctor.get(docItem.doctorId) ?? 0;
                  return (
                    <button
                      key={docItem.doctorId}
                      type="button"
                      onClick={() =>
                        onUpdateDraft({
                          selectedDoctorId: docItem.doctorId,
                          selectedSlotId: '',
                        })
                      }
                      className={`w-full text-left p-4 rounded-2xl border transition-colors min-h-[64px] ${
                        isSelected
                          ? 'bg-white border-teal-700 ring-1 ring-teal-700'
                          : 'bg-white border-slate-200/80 hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-start gap-3.5">
                        <SpriteIcon
                          name={docItem.avatarSprite || 'doctor-general'}
                          size={44}
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-baseline justify-between gap-2">
                            <span className="text-sm font-semibold text-slate-900 truncate">
                              {docItem.fullName}
                            </span>
                            <span
                              className={`text-xs font-medium tabular-nums shrink-0 ${
                                openCount > 0 ? 'text-teal-700' : 'text-amber-700'
                              }`}
                            >
                              {openCount > 0 ? `${openCount} open` : 'No slots'}
                            </span>
                          </div>
                          <div className="text-xs text-slate-600 mt-0.5 truncate">
                            {docItem.specialty} · {docItem.consultationChannel}
                          </div>
                          <div className="text-xs text-slate-500 mt-1 truncate">
                            {docItem.clinicName}
                          </div>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right Column: Doctor Profile & Slot Picker */}
          <div className="lg:col-span-7 space-y-4">
            {activeDoctor && (
              <div className="bg-white rounded-2xl border border-slate-200/80 p-5 space-y-5">
                <div className="flex items-start gap-4">
                  <SpriteIcon
                    name={activeDoctor.avatarSprite || 'doctor-general'}
                    size={52}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-xs text-teal-700 font-medium">
                      {activeDoctor.professionalVerificationStatus === 'verified'
                        ? 'Verified Clinician'
                        : 'Pending Verification'}{' '}
                      · {activeDoctor.specialty}
                    </div>
                    <h3 className="text-lg font-semibold text-slate-900 mt-0.5">
                      {activeDoctor.fullName}
                    </h3>
                    {activeDoctor.bio && (
                      <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">
                        {activeDoctor.bio}
                      </p>
                    )}
                    {activeClinic && (
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 mt-3 text-xs text-slate-500">
                        <span className="inline-flex items-center gap-1.5">
                          <MapPin className="w-3.5 h-3.5 text-slate-400" />
                          {activeClinic.name} · {activeClinic.address}
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <Clock className="w-3.5 h-3.5 text-slate-400" />
                          {activeClinic.serviceHours}
                        </span>
                        <span className="inline-flex items-center gap-1.5 font-mono tabular-nums">
                          <PhoneCall className="w-3.5 h-3.5 text-slate-400" />
                          {activeClinic.contact}
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                <div className="border-t border-slate-100 pt-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold text-slate-900 inline-flex items-center gap-2">
                      <Calendar className="w-4 h-4 text-teal-700" />
                      Time Slots for {draft.selectedDate}
                    </span>
                    <span className="text-xs text-slate-500">Select 1 time window</span>
                  </div>

                  {slotsForDoctorAndDate.length === 0 || !hasAvailableOnDate ? (
                    <div className="rounded-xl bg-amber-50/70 border border-amber-200 p-4 space-y-3">
                      <div>
                        <h4 className="text-sm font-semibold text-amber-950">
                          No available slots on {draft.selectedDate}
                        </h4>
                        <p className="text-xs text-amber-900 mt-1 leading-relaxed">
                          Per clinic scheduling policy, no booking can be created without an open
                          slot. Choose another date/doctor or request a reception call-back below.
                        </p>
                      </div>

                      {currentUser ? (
                        <div className="space-y-2.5 pt-1">
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            <input
                              type="text"
                              value={draft.callbackContact}
                              onChange={(e) => onUpdateDraft({ callbackContact: e.target.value })}
                              placeholder="Phone or preferred contact"
                              className="px-3 py-2 rounded-xl border border-amber-300 bg-white text-xs text-slate-900 min-h-[44px]"
                            />
                            <input
                              type="text"
                              value={draft.callbackNote}
                              onChange={(e) => onUpdateDraft({ callbackNote: e.target.value })}
                              placeholder="Preferred time window or request note"
                              className="px-3 py-2 rounded-xl border border-amber-300 bg-white text-xs text-slate-900 min-h-[44px]"
                            />
                          </div>
                          <button
                            type="button"
                            onClick={onSubmitCallback}
                            disabled={taskState.phase === 'submitting'}
                            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-amber-900 text-white text-xs font-medium hover:bg-amber-950 transition-colors min-h-[44px] disabled:opacity-50"
                          >
                            <PhoneCall className="w-3.5 h-3.5" />
                            Request Reception Call-Back
                          </button>
                        </div>
                      ) : (
                        <p className="text-xs font-medium text-amber-950">
                          Sign in on the Account tab to request a reception call-back.
                        </p>
                      )}
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                      {slotsForDoctorAndDate.map((slot) => {
                        const isAvail = slot.slotStatus === 'available';
                        const isPicked = draft.selectedSlotId === slot.slotId;
                        return (
                          <button
                            key={slot.slotId}
                            type="button"
                            disabled={!isAvail}
                            onClick={() => onUpdateDraft({ selectedSlotId: slot.slotId })}
                            className={`px-3 py-3 rounded-xl border text-left transition-colors min-h-[52px] ${
                              !isAvail
                                ? 'bg-slate-50 border-slate-200 text-slate-400 cursor-not-allowed'
                                : isPicked
                                  ? 'bg-teal-700 border-teal-700 text-white'
                                  : 'bg-white border-slate-200 text-slate-900 hover:border-teal-600'
                            }`}
                          >
                            <div className="text-sm font-semibold font-mono tabular-nums">
                              {slot.startTime} – {slot.endTime}
                            </div>
                            <div
                              className={`text-[11px] mt-0.5 capitalize ${
                                !isAvail
                                  ? 'text-slate-400'
                                  : isPicked
                                    ? 'text-teal-100'
                                    : 'text-teal-700'
                              }`}
                            >
                              {slot.slotStatus}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {selectedSlot && selectedSlot.slotStatus === 'available' && (
                    <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-slate-100">
                      <div className="text-xs text-slate-600">
                        Selected:{' '}
                        <span className="font-semibold text-slate-900 font-mono tabular-nums">
                          {selectedSlot.date} {selectedSlot.startTime}–{selectedSlot.endTime}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => onProceedToBook(activeDoctor.doctorId, selectedSlot.slotId)}
                        className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-teal-700 text-white text-sm font-medium hover:bg-teal-800 transition-colors min-h-[44px] whitespace-nowrap"
                      >
                        Continue to Booking
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
