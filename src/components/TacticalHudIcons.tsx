import React from 'react';

interface IconProps {
  className?: string;
  active?: boolean;
}

/** Primary Fire Trigger / Bullet Impact Icon */
export const TouchFireIcon: React.FC<IconProps> = ({ className = 'w-10 h-10' }) => (
  <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
    {/* Stylized diagonal projectile + muzzle flash rays */}
    <path
      d="M7 23L15.5 14.5C17.6 12.4 20.8 11.1 24.5 10.5C23.9 14.2 22.6 17.4 20.5 19.5L12 28L7 23Z"
      fill="currentColor"
      fillOpacity="0.92"
    />
    <path
      d="M5.5 24.5L10.5 29.5"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
    />
    <path
      d="M20 5.5V9M26.5 12H23M25 6.8L22.2 9.6M13.5 7.5L15.2 10.2M24.5 18.5L21.8 16.8"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
    />
  </svg>
);

/** Dedicated Fire-While-Aiming Optic + Burst Icon */
export const TouchAdsFireIcon: React.FC<IconProps> = ({ className = 'w-8 h-8' }) => (
  <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
    <circle cx="16" cy="16" r="8.5" stroke="currentColor" strokeWidth="2" />
    <path
      d="M16 3.5V8M16 24V28.5M3.5 16H8M24 16H28.5"
      stroke="currentColor"
      strokeWidth="2.1"
      strokeLinecap="round"
    />
    <circle cx="16" cy="16" r="2.3" fill="currentColor" />
    <path
      d="M23.5 6.5L26 4M25.5 9.5L28 8.5M6.5 23.5L4 26"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
    />
  </svg>
);

/** Optic Aim / ADS Sight Picture Icon */
export const TouchAdsIcon: React.FC<IconProps> = ({ className = 'w-8 h-8' }) => (
  <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
    <path
      d="M10 6H7.5C6.4 6 5.5 6.9 5.5 8V10.5M22 6H24.5C25.6 6 26.5 6.9 26.5 8V10.5M10 26H7.5C6.4 26 5.5 25.1 5.5 24V21.5M22 26H24.5C25.6 26 26.5 25.1 26.5 24V21.5"
      stroke="currentColor"
      strokeWidth="2.1"
      strokeLinecap="round"
    />
    <circle cx="16" cy="16" r="6" stroke="currentColor" strokeWidth="1.8" />
    <path
      d="M16 11.5V13.8M16 18.2V20.5M11.5 16H13.8M18.2 16H20.5"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
    />
    <circle cx="16" cy="16" r="1.4" fill="currentColor" />
  </svg>
);

/** Magazine Reload Icon */
export const TouchReloadIcon: React.FC<IconProps> = ({ className = 'w-7 h-7' }) => (
  <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
    <path
      d="M24.5 12.5A9.5 9.5 0 0 0 7.6 10.2M7.5 19.5A9.5 9.5 0 0 0 24.4 21.8"
      stroke="currentColor"
      strokeWidth="2.1"
      strokeLinecap="round"
    />
    <path
      d="M25.5 7.5V13H20"
      stroke="currentColor"
      strokeWidth="2.1"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M6.5 24.5V19H12"
      stroke="currentColor"
      strokeWidth="2.1"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    {/* Curved rifle magazine silhouette in center */}
    <path
      d="M14 11H18L17.4 17.5L19 21.5H14.5L13.5 17.5L14 11Z"
      fill="currentColor"
      fillOpacity="0.88"
    />
  </svg>
);

/** Tactical Crouch Stance Icon */
export const TouchCrouchIcon: React.FC<IconProps> = ({ className = 'w-7 h-7' }) => (
  <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
    {/* Head */}
    <circle cx="16.5" cy="8.5" r="2.7" fill="currentColor" />
    {/* Crouching torso + tucked knee/boot silhouette */}
    <path
      d="M15.2 12.5C13.6 12.5 12.2 13.7 11.8 15.2L10.3 19.8L7.5 22.8C6.9 23.4 7.3 24.5 8.2 24.5H12.5C13.1 24.5 13.7 24.1 14 23.5L15.3 20.8L18.4 20.8L17.4 24.2C17.2 25 17.8 25.8 18.6 25.8H22.2C23.1 25.8 23.7 25 23.5 24.1L22.2 18.7C22 17.7 21.2 17 20.2 17H16.8L17.7 14.4L21.5 14.4C22.3 14.4 22.9 13.8 22.9 13C22.9 12.2 22.3 11.6 21.5 11.6H16.5L15.2 12.5Z"
      fill="currentColor"
    />
    {/* Subtle downward stance chevron */}
    <path
      d="M6.5 9.5L9.5 12.5L12.5 9.5"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

/** Tactical Peek / Lean Left Icon */
export const TouchLeanLeftIcon: React.FC<IconProps> = ({ className = 'w-6 h-6' }) => (
  <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
    {/* Cover wall edge + angled lean arrow left */}
    <path d="M21 6V22" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeOpacity="0.65" />
    <path
      d="M16.5 19L12.5 11.5L7 11.5"
      stroke="currentColor"
      strokeWidth="2.3"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M10.5 7.5L6.5 11.5L10.5 15.5"
      stroke="currentColor"
      strokeWidth="2.3"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

/** Tactical Peek / Lean Right Icon */
export const TouchLeanRightIcon: React.FC<IconProps> = ({ className = 'w-6 h-6' }) => (
  <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
    <path d="M7 6V22" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeOpacity="0.65" />
    <path
      d="M11.5 19L15.5 11.5L21 11.5"
      stroke="currentColor"
      strokeWidth="2.3"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M17.5 7.5L21.5 11.5L17.5 15.5"
      stroke="currentColor"
      strokeWidth="2.3"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

/** Directional Arrows & Sprint Double-Chevron inside Virtual Analog Ring */
export const TouchMoveRingOverlay: React.FC<IconProps> = ({
  className = 'w-full h-full',
  active = false,
}) => (
  <svg viewBox="0 0 112 112" fill="none" className={className} aria-hidden="true">
    {/* Top Sprint Double-Chevron */}
    <path
      d="M50 16L56 10L62 16"
      stroke="currentColor"
      strokeWidth={active ? '2.4' : '1.8'}
      strokeLinecap="round"
      strokeLinejoin="round"
      opacity={active ? 0.98 : 0.6}
    />
    <path
      d="M51 22L56 17L61 22"
      stroke="currentColor"
      strokeWidth={active ? '2.4' : '1.6'}
      strokeLinecap="round"
      strokeLinejoin="round"
      opacity={active ? 0.98 : 0.4}
    />
    {/* Bottom / Left / Right directional ticks */}
    <path
      d="M51 94L56 99L61 94M18 51L13 56L18 61M94 51L99 56L94 61"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      opacity="0.45"
    />
  </svg>
);

/** Subtle Corner Icon for Hold-to-Fire Touch Zone (Zero Text) */
export const TouchFireZoneIcon: React.FC<IconProps> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <circle cx="12" cy="12" r="5" stroke="currentColor" strokeWidth="1.8" />
    <path
      d="M12 3V6.5M12 17.5V21M3 12H6.5M17.5 12H21"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
    />
    <circle cx="12" cy="12" r="1.6" fill="currentColor" />
  </svg>
);

/** Tactical Jump / Vault Leap Icon */
export const TouchJumpIcon: React.FC<IconProps> = ({ className = 'w-7 h-7' }) => (
  <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
    {/* Double upward leap chevrons */}
    <path
      d="M10.5 11.5L16 6L21.5 11.5"
      stroke="currentColor"
      strokeWidth="2.3"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M12 17L16 13L20 17"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeOpacity="0.82"
    />
    {/* Ground takeoff bar & vertical spring vector */}
    <path
      d="M16 14V23.5"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
    />
    <path
      d="M8.5 26H23.5"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeOpacity="0.7"
    />
  </svg>
);

