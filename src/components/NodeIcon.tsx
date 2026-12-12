import { NodeKind } from '../game/types';

interface NodeIconProps {
  kind: NodeKind;
  className?: string;
}

export function NodeIcon({ kind, className = 'w-5 h-5' }: NodeIconProps) {
  switch (kind) {
    case 'firewall':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path
            d="M12 2.5L4 5.8v5.7c0 5.1 3.4 9.6 8 10.9 4.6-1.3 8-5.8 8-10.9V5.8L12 2.5z"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <path d="M8.5 11.5h7M12 8v7" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
    case 'server':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <rect x="3.5" y="4" width="17" height="6.5" rx="1.5" stroke="currentColor" strokeWidth="1.8" />
          <rect x="3.5" y="13.5" width="17" height="6.5" rx="1.5" stroke="currentColor" strokeWidth="1.8" />
          <circle cx="7.5" cy="7.25" r="1" fill="currentColor" />
          <circle cx="7.5" cy="16.75" r="1" fill="currentColor" />
          <path d="M12 7.25h5M12 16.75h5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );
    case 'database':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <ellipse cx="12" cy="6" rx="7.5" ry="3" stroke="currentColor" strokeWidth="1.8" />
          <path
            d="M4.5 6v12c0 1.66 3.36 3 7.5 3s7.5-1.34 7.5-3V6"
            stroke="currentColor"
            strokeWidth="1.8"
          />
          <path
            d="M4.5 12c0 1.66 3.36 3 7.5 3s7.5-1.34 7.5-3"
            stroke="currentColor"
            strokeWidth="1.8"
          />
        </svg>
      );
    case 'workstation':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <rect x="3.5" y="4.5" width="17" height="11.5" rx="1.5" stroke="currentColor" strokeWidth="1.8" />
          <path d="M2 19.5h20" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M9 16l-.8 3.5M15 16l.8 3.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
    case 'vpn':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <rect x="5" y="10.5" width="14" height="10" rx="2" stroke="currentColor" strokeWidth="1.8" />
          <path
            d="M8.5 10.5V7.5a3.5 3.5 0 117 0v3"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
          <circle cx="12" cy="15.5" r="1.4" fill="currentColor" />
        </svg>
      );
    case 'physical':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path
            d="M4.5 20V5.5A1.5 1.5 0 016 4h9a1.5 1.5 0 011.5 1.5V20"
            stroke="currentColor"
            strokeWidth="1.8"
          />
          <path d="M2.5 20h19" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          <circle cx="13" cy="12" r="1.1" fill="currentColor" />
          <path d="M16.5 9h3a1 1 0 011 1v10" stroke="currentColor" strokeWidth="1.8" />
        </svg>
      );
    case 'ot_device':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <rect x="6" y="3" width="12" height="18" rx="2" stroke="currentColor" strokeWidth="1.8" />
          <path d="M9.5 7.5h5M9.5 11h5M11 17.5h2" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
  }
}

export function SentinelEmblem({ className = 'w-12 h-12' }: { className?: string }) {
  return (
    <svg viewBox="0 0 56 56" fill="none" className={className} aria-hidden="true">
      <path
        d="M28 4L8 12.2v14.1c0 12.5 8.5 23.4 20 26.7 11.5-3.3 20-14.2 20-26.7V12.2L28 4z"
        fill="#131D2B"
        stroke="#F59E0B"
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
      <path
        d="M28 11.5L14.5 17v9.3c0 8.5 5.6 15.8 13.5 18.2 7.9-2.4 13.5-9.7 13.5-18.2V17L28 11.5z"
        fill="#0D1521"
        stroke="#38BDF8"
        strokeWidth="1.4"
        strokeLinejoin="round"
        opacity="0.8"
      />
      <path
        d="M22 27.5l4.2 4.2 8.3-9"
        stroke="#10B981"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
