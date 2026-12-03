import React from 'react';

export type SpriteName =
  | 'patient'
  | 'doctor-cardio'
  | 'doctor-general'
  | 'doctor-peds'
  | 'doctor-derm'
  | 'receptionist'
  | 'admin'
  | 'clinic'
  | 'telehealth'
  | 'calendar'
  | 'shield'
  | 'stethoscope';

export const SPRITE_MANIFEST: { name: SpriteName; label: string; category: string }[] = [
  { name: 'patient', label: 'Patient Actor', category: 'Actors' },
  { name: 'doctor-cardio', label: 'Cardiology MD', category: 'Actors' },
  { name: 'doctor-general', label: 'General Practice MD', category: 'Actors' },
  { name: 'doctor-peds', label: 'Pediatrics MD', category: 'Actors' },
  { name: 'doctor-derm', label: 'Dermatology MD', category: 'Actors' },
  { name: 'receptionist', label: 'Receptionist Desk', category: 'Actors' },
  { name: 'admin', label: 'System Admin', category: 'Actors' },
  { name: 'clinic', label: 'Clinic Facility', category: 'Services' },
  { name: 'telehealth', label: 'Telehealth Channel', category: 'Services' },
  { name: 'calendar', label: 'Slot Reservation', category: 'Services' },
  { name: 'shield', label: 'Privacy & Audit', category: 'Services' },
  { name: 'stethoscope', label: 'Clinical Care', category: 'Services' },
];

export const SpriteSheetDefinitions: React.FC = () => (
  <svg
    aria-hidden="true"
    className="hidden"
    width="0"
    height="0"
    xmlns="http://www.w3.org/2000/svg"
  >
    <defs>
      {/* 1. Patient Actor */}
      <symbol id="sprite-patient" viewBox="0 0 48 48">
        <rect width="48" height="48" rx="14" fill="#E6F4F1" />
        <circle cx="24" cy="18" r="7" fill="#0F766E" />
        <path d="M12 38c0-6.627 5.373-11 12-11s12 4.373 12 11" fill="#0F766E" fillOpacity="0.88" />
        <circle cx="35" cy="13" r="4.5" fill="#14B8A6" stroke="#FFFFFF" strokeWidth="1.5" />
      </symbol>

      {/* 2. Cardiology Doctor */}
      <symbol id="sprite-doctor-cardio" viewBox="0 0 48 48">
        <rect width="48" height="48" rx="14" fill="#EFF6FF" />
        <circle cx="24" cy="17" r="6.5" fill="#1E3A8A" />
        <path d="M11 39c0-6.5 5.8-11 13-11s13 4.5 13 11" fill="#1D4ED8" />
        <path d="M19 28l5 7 5-7" fill="#FFFFFF" />
        <path
          d="M34.5 13.5c-1.1-1.1-2.9-1-3.9.2l-.6.7-.6-.7c-1-1.2-2.8-1.3-3.9-.2-1.1 1.1-1 2.9.2 4l4.3 4.1 4.3-4.1c1.2-1.1 1.3-2.9.2-4z"
          fill="#E11D48"
        />
      </symbol>

      {/* 3. General Practice Doctor */}
      <symbol id="sprite-doctor-general" viewBox="0 0 48 48">
        <rect width="48" height="48" rx="14" fill="#F0FDF4" />
        <circle cx="24" cy="17" r="6.5" fill="#065F46" />
        <path d="M11 39c0-6.5 5.8-11 13-11s13 4.5 13 11" fill="#0F766E" />
        <path d="M20 28l4 6 4-6" fill="#FFFFFF" />
        <rect x="30" y="10" width="9" height="9" rx="2.5" fill="#10B981" />
        <path d="M34.5 12v5M32 14.5h5" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" />
      </symbol>

      {/* 4. Pediatrics Doctor */}
      <symbol id="sprite-doctor-peds" viewBox="0 0 48 48">
        <rect width="48" height="48" rx="14" fill="#FFFBEB" />
        <circle cx="24" cy="17" r="6.5" fill="#92400E" />
        <path d="M11 39c0-6.5 5.8-11 13-11s13 4.5 13 11" fill="#D97706" />
        <path d="M20 28l4 6 4-6" fill="#FFFFFF" />
        <circle cx="35" cy="14" r="4.5" fill="#F59E0B" />
        <circle cx="35" cy="14" r="1.8" fill="#FFFFFF" />
      </symbol>

      {/* 5. Dermatology Doctor */}
      <symbol id="sprite-doctor-derm" viewBox="0 0 48 48">
        <rect width="48" height="48" rx="14" fill="#F5F3FF" />
        <circle cx="24" cy="17" r="6.5" fill="#4C1D95" />
        <path d="M11 39c0-6.5 5.8-11 13-11s13 4.5 13 11" fill="#6D28D9" />
        <path d="M20 28l4 6 4-6" fill="#FFFFFF" />
        <circle cx="35" cy="14" r="4.5" fill="#8B5CF6" />
        <path d="M33 14h4M35 12v4" stroke="#FFFFFF" strokeWidth="1.6" strokeLinecap="round" />
      </symbol>

      {/* 6. Receptionist */}
      <symbol id="sprite-receptionist" viewBox="0 0 48 48">
        <rect width="48" height="48" rx="14" fill="#ECFEFF" />
        <circle cx="24" cy="17" r="6" fill="#0E7490" />
        <path d="M13 33c0-5.5 4.9-9.5 11-9.5s11 4 11 9.5" fill="#0891B2" />
        <rect x="9" y="32" width="30" height="7" rx="2.5" fill="#164E63" />
        <rect x="19" y="34.5" width="10" height="2" rx="1" fill="#A5F3FC" />
      </symbol>

      {/* 7. System Admin */}
      <symbol id="sprite-admin" viewBox="0 0 48 48">
        <rect width="48" height="48" rx="14" fill="#F1F5F9" />
        <path d="M24 9l12 4.5v9.2c0 7.6-5.1 14-12 16.3-6.9-2.3-12-8.7-12-16.3v-9.2L24 9z" fill="#0F172A" />
        <path d="M24 14l7 2.6v5.8c0 4.6-2.9 8.6-7 10.2-4.1-1.6-7-5.6-7-10.2v-5.8L24 14z" fill="#334155" />
        <path d="M21.2 23.5l2 2 4-4.2" stroke="#2DD4BF" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      </symbol>

      {/* 8. Clinic Facility */}
      <symbol id="sprite-clinic" viewBox="0 0 48 48">
        <rect width="48" height="48" rx="14" fill="#F0FDFA" />
        <rect x="11" y="14" width="26" height="24" rx="3" fill="#0F766E" />
        <rect x="19" y="29" width="10" height="9" rx="1.5" fill="#CCFBF1" />
        <path d="M24 18v7M20.5 21.5h7" stroke="#FFFFFF" strokeWidth="2.5" strokeLinecap="round" />
      </symbol>

      {/* 9. Telehealth */}
      <symbol id="sprite-telehealth" viewBox="0 0 48 48">
        <rect width="48" height="48" rx="14" fill="#EEF2FF" />
        <rect x="10" y="14" width="20" height="16" rx="3" fill="#4338CA" />
        <path d="M30 19l8-4v14l-8-4v-6z" fill="#6366F1" />
        <circle cx="20" cy="22" r="3.2" fill="#E0E7FF" />
      </symbol>

      {/* 10. Calendar Slot */}
      <symbol id="sprite-calendar" viewBox="0 0 48 48">
        <rect width="48" height="48" rx="14" fill="#ECFDF5" />
        <rect x="11" y="13" width="26" height="24" rx="4" fill="#FFFFFF" stroke="#0F766E" strokeWidth="2" />
        <path d="M11 20h26" stroke="#0F766E" strokeWidth="2" />
        <path d="M18 10v5M30 10v5" stroke="#0F766E" strokeWidth="2.2" strokeLinecap="round" />
        <path d="M19 28l3.5 3.5L30 24" stroke="#059669" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      </symbol>

      {/* 11. Shield Privacy */}
      <symbol id="sprite-shield" viewBox="0 0 48 48">
        <rect width="48" height="48" rx="14" fill="#F8FAFC" />
        <path d="M24 10l11 4v8c0 7.2-4.6 13.4-11 15.8C17.6 35.4 13 29.2 13 22v-8l11-4z" fill="#0F766E" />
        <rect x="20" y="21" width="8" height="7" rx="1.5" fill="#FFFFFF" />
        <path d="M21.5 21v-2a2.5 2.5 0 015 0v2" stroke="#FFFFFF" strokeWidth="1.8" fill="none" />
      </symbol>

      {/* 12. Stethoscope */}
      <symbol id="sprite-stethoscope" viewBox="0 0 48 48">
        <rect width="48" height="48" rx="14" fill="#F0F9FF" />
        <path d="M16 13v8a6 6 0 0012 0v-8" stroke="#0369A1" strokeWidth="2.5" strokeLinecap="round" fill="none" />
        <path d="M22 27v4a5 5 0 0010 0v-3" stroke="#0369A1" strokeWidth="2.5" strokeLinecap="round" fill="none" />
        <circle cx="32" cy="25" r="3.2" fill="#0EA5E9" />
      </symbol>
    </defs>
  </svg>
);

export const SpriteIcon: React.FC<{
  name: SpriteName | string;
  size?: number;
  className?: string;
  label?: string;
}> = ({ name, size = 40, className = '', label }) => {
  const safeName = SPRITE_MANIFEST.some((s) => s.name === name) ? name : 'doctor-general';
  return (
    <svg
      width={size}
      height={size}
      className={`shrink-0 ${className}`}
      role={label ? 'img' : 'presentation'}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <use href={`#sprite-${safeName}`} />
    </svg>
  );
};

export const SpriteSheetInspector: React.FC = () => (
  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
    {SPRITE_MANIFEST.map((item) => (
      <div
        key={item.name}
        className="flex items-center gap-3 p-3 rounded-xl bg-white border border-slate-200/80"
      >
        <SpriteIcon name={item.name} size={40} label={item.label} />
        <div className="min-w-0">
          <div className="text-xs font-semibold text-slate-900 truncate">{item.label}</div>
          <div className="text-[11px] text-slate-500 font-mono truncate">#{item.name}</div>
        </div>
      </div>
    ))}
  </div>
);
