import React, { useId } from 'react';

interface AnimatedIconProps {
  className?: string;
  active?: boolean;
}

const DEFAULT_CLASS = 'w-5 h-5 shrink-0';

const SVG_BASE: React.SVGProps<SVGSVGElement> = {
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': true,
};

export const AnimatedClockIcon = React.memo<AnimatedIconProps>(
  ({ className = DEFAULT_CLASS }) => (
    <svg {...SVG_BASE} className={className}>
      <circle cx="12" cy="12" r="10" />
      <line x1="12" y1="12" x2="12" y2="6" className="icon-clock-minute" />
      <line x1="12" y1="12" x2="16" y2="14" className="icon-clock-hour" />
    </svg>
  )
);

export const AnimatedZapIcon = React.memo<AnimatedIconProps>(
  ({ className = DEFAULT_CLASS }) => (
    <svg {...SVG_BASE} className={`${className} icon-zap-pulse`}>
      <path d="M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z" />
    </svg>
  )
);

export const AnimatedZapOffIcon = React.memo<AnimatedIconProps>(
  ({ className = DEFAULT_CLASS }) => (
    <svg {...SVG_BASE} className={`${className} icon-dim-breath`}>
      <path d="M10.513 4.856 13.12 2.17a.5.5 0 0 1 .86.46l-1.377 4.317" />
      <path d="M15.656 10H20a1 1 0 0 1 .78 1.63l-1.72 1.773" />
      <path d="M16.273 16.273 10.88 21.83a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14H4a1 1 0 0 1-.78-1.63l4.507-4.643" />
      <path d="m2 2 20 20" />
    </svg>
  )
);

export const AnimatedPowerIcon = React.memo<AnimatedIconProps>(
  ({ className = DEFAULT_CLASS }) => (
    <svg {...SVG_BASE} className={className}>
      <path d="M18.4 6.6a9 9 0 1 1-12.77.04" />
      <path d="M12 2v10" className="icon-power-pin" />
    </svg>
  )
);

export const AnimatedPowerOffIcon = React.memo<AnimatedIconProps>(
  ({ className = DEFAULT_CLASS }) => (
    <svg {...SVG_BASE} className={`${className} icon-dim-breath`}>
      <path d="M18.36 6.64A9 9 0 0 1 20.77 15" />
      <path d="M6.16 6.16a9 9 0 1 0 12.68 12.68" />
      <path d="M12 2v4" />
      <path d="m2 2 20 20" />
    </svg>
  )
);

export const AnimatedPieChartIcon = React.memo<AnimatedIconProps>(
  ({ className = DEFAULT_CLASS }) => (
    <svg {...SVG_BASE} className={`${className} overflow-visible`}>
      <path d="M21.21 15.89A10 10 0 1 1 8 2.83" />
      <path
        d="M21 12c.552 0 1.005-.449.95-.998a10 10 0 0 0-8.953-8.951c-.55-.055-.998.398-.998.95v8a1 1 0 0 0 1 1z"
        className="icon-pie-slice"
      />
    </svg>
  )
);

export const AnimatedBarChartIcon = React.memo<AnimatedIconProps>(
  ({ className = DEFAULT_CLASS }) => {
    const clipId = useId();
    return (
      <svg {...SVG_BASE} className={className}>
        <defs>
          <clipPath id={clipId}>
            <rect x="6" y="4" width="14" height="14" rx="1" />
          </clipPath>
        </defs>
        <path d="M3 3v16a2 2 0 0 0 2 2h16" />
        <g clipPath={`url(#${clipId})`}>
          <path d="M8 17V5" className="icon-bar-left" />
          <path d="M13 17V5" className="icon-bar-mid" />
          <path d="M18 17V5" className="icon-bar-right" />
        </g>
      </svg>
    );
  }
);

export const AnimatedBlocksGridIcon = React.memo<AnimatedIconProps>(
  ({ className = DEFAULT_CLASS }) => (
    <svg {...SVG_BASE} className={className}>
      <rect width="7" height="7" x="3" y="3" rx="1" className="icon-grid-cell icon-grid-cell-tl" />
      <rect width="7" height="7" x="14" y="3" rx="1" className="icon-grid-cell icon-grid-cell-tr" />
      <rect width="7" height="7" x="14" y="14" rx="1" className="icon-grid-cell icon-grid-cell-br" />
      <rect width="7" height="7" x="3" y="14" rx="1" className="icon-grid-cell icon-grid-cell-bl" />
    </svg>
  )
);

export const AnimatedWidgetsIcon = React.memo<AnimatedIconProps>(
  ({ className = DEFAULT_CLASS }) => (
    <svg {...SVG_BASE} className={`${className} overflow-visible`}>
      <rect width="7" height="7" x="3" y="3" rx="1" className="icon-widget-tl" />
      <rect width="7" height="7" x="14" y="3" rx="1" className="icon-widget-tr" />
      <rect width="7" height="7" x="14" y="14" rx="1" className="icon-widget-br" />
      <rect width="7" height="7" x="3" y="14" rx="1" className="icon-widget-bl" />
    </svg>
  )
);

export const AnimatedBellIcon = React.memo<AnimatedIconProps>(
  ({ className = DEFAULT_CLASS, active = true }) => (
    <svg {...SVG_BASE} className={`${className} overflow-visible`}>
      <path
        d="M10.268 21a2 2 0 0 0 3.464 0"
        className={active ? 'icon-bell-clapper icon-bell-clapper-active' : 'icon-bell-clapper'}
      />
      <path
        d="M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326"
        className={active ? 'icon-bell-dome icon-bell-dome-active' : 'icon-bell-dome'}
      />
    </svg>
  )
);

export const AnimatedRefreshIcon = React.memo<AnimatedIconProps>(
  ({ className = DEFAULT_CLASS, active = true }) => (
    <svg
      {...SVG_BASE}
      className={active ? `${className} icon-refresh-rotor icon-refresh-rotor-active` : className}
    >
      <path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8" />
      <path d="M21 3v5h-5" />
      <path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16" />
      <path d="M8 16H3v5" />
    </svg>
  )
);

export const AnimatedSunIcon = React.memo<AnimatedIconProps>(
  ({ className = DEFAULT_CLASS }) => (
    <svg {...SVG_BASE} className={className}>
      <circle cx="12" cy="12" r="4" />
      <g className="icon-sun-rays">
        <path d="M12 2v2" />
        <path d="M12 20v2" />
        <path d="m4.93 4.93 1.41 1.41" />
        <path d="m17.66 17.66 1.41 1.41" />
        <path d="M2 12h2" />
        <path d="M20 12h2" />
        <path d="m6.34 17.66-1.41 1.41" />
        <path d="m19.07 4.93-1.41 1.41" />
      </g>
    </svg>
  )
);

export const AnimatedMoonIcon = React.memo<AnimatedIconProps>(
  ({ className = DEFAULT_CLASS }) => (
    <svg {...SVG_BASE} className={`${className} icon-moon-sway`}>
      <path d="M20.985 12.486a9 9 0 1 1-9.473-9.472c.405-.022.617.46.402.803a6 6 0 0 0 8.268 8.268c.344-.215.825-.004.803.401" />
    </svg>
  )
);

export const AnimatedAlertTriangleIcon = React.memo<AnimatedIconProps>(
  ({ className = DEFAULT_CLASS }) => (
    <svg {...SVG_BASE} className={className}>
      <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3" />
      <g className="icon-alert-mark">
        <path d="M12 9v4" />
        <path d="M12 17h.01" />
      </g>
    </svg>
  )
);
