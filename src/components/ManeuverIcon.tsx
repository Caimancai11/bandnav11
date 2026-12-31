import React from 'react';

interface ManeuverIconProps {
  maneuver: string;
  size?: number;
  className?: string;
}

export const ManeuverIcon: React.FC<ManeuverIconProps> = ({
  maneuver,
  size = 56,
  className = '',
}) => {
  const strokeProps = {
    stroke: 'currentColor',
    strokeWidth: 2.8,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    fill: 'none',
  };

  switch (maneuver) {
    case 'TURN_LEFT':
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" className={className} aria-hidden="true">
          <path d="M21 27V14a3 3 0 0 0-3-3H8" {...strokeProps} />
          <path d="M13 6L7 11l6 5" {...strokeProps} />
        </svg>
      );

    case 'TURN_SHARP_LEFT':
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" className={className} aria-hidden="true">
          <path d="M22 27V9l-12 10" {...strokeProps} />
          <path d="M10 12v7h7" {...strokeProps} />
        </svg>
      );

    case 'TURN_SLIGHT_LEFT':
    case 'FORK_LEFT':
    case 'RAMP_LEFT':
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" className={className} aria-hidden="true">
          <path d="M19 27V17l-8-9" {...strokeProps} />
          <path d="M11 15V8h7" {...strokeProps} />
        </svg>
      );

    case 'TURN_RIGHT':
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" className={className} aria-hidden="true">
          <path d="M11 27V14a3 3 0 0 1 3-3h10" {...strokeProps} />
          <path d="M19 6l6 5-6 5" {...strokeProps} />
        </svg>
      );

    case 'TURN_SHARP_RIGHT':
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" className={className} aria-hidden="true">
          <path d="M10 27V9l12 10" {...strokeProps} />
          <path d="M22 12v7h-7" {...strokeProps} />
        </svg>
      );

    case 'TURN_SLIGHT_RIGHT':
    case 'FORK_RIGHT':
    case 'RAMP_RIGHT':
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" className={className} aria-hidden="true">
          <path d="M13 27V17l8-9" {...strokeProps} />
          <path d="M21 15V8h-7" {...strokeProps} />
        </svg>
      );

    case 'UTURN_LEFT':
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" className={className} aria-hidden="true">
          <path d="M22 27V13a6 6 0 0 0-12 0v9" {...strokeProps} />
          <path d="M6 18l4 5 4-5" {...strokeProps} />
        </svg>
      );

    case 'UTURN_RIGHT':
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" className={className} aria-hidden="true">
          <path d="M10 27V13a6 6 0 0 1 12 0v9" {...strokeProps} />
          <path d="M18 18l4 5 4-5" {...strokeProps} />
        </svg>
      );

    case 'ROUNDABOUT_LEFT':
    case 'ROUNDABOUT_RIGHT':
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" className={className} aria-hidden="true">
          <circle cx="16" cy="17" r="5" {...strokeProps} />
          <path d="M16 27v-5" {...strokeProps} />
          <path d="M16 12V6" {...strokeProps} />
          <path d="M12 9l4-4 4 4" {...strokeProps} />
        </svg>
      );

    case 'MERGE':
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" className={className} aria-hidden="true">
          <path d="M16 26V7" {...strokeProps} />
          <path d="M9 24l7-8" {...strokeProps} />
          <path d="M11 11l5-5 5 5" {...strokeProps} />
        </svg>
      );

    case 'DESTINATION':
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" className={className} aria-hidden="true">
          <circle cx="16" cy="14" r="7" {...strokeProps} />
          <circle cx="16" cy="14" r="2.2" fill="currentColor" />
          <path d="M16 21v6" {...strokeProps} />
        </svg>
      );

    case 'STRAIGHT':
    case 'DEPART':
    default:
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" className={className} aria-hidden="true">
          <path d="M16 27V7" {...strokeProps} />
          <path d="M10 12l6-6 6 6" {...strokeProps} />
        </svg>
      );
  }
};
