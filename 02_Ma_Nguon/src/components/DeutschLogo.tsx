interface DeutschLogoProps {
  variant?: 'light' | 'dark';
  className?: string;
}

export function DeutschLogo({ variant = 'light', className = 'h-11 w-11' }: DeutschLogoProps) {
  const clipId = variant === 'dark' ? 'deLogoClipDark' : 'deLogoClipLight';
  const goldId = variant === 'dark' ? 'deGoldDark' : 'deGoldLight';

  return (
    <svg
      className={className}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-label="Deutsch Logo"
    >
      <defs>
        <clipPath id={clipId}>
          <rect width="64" height="64" rx="16" />
        </clipPath>
        <linearGradient id={goldId} x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFCE00" />
          <stop offset="100%" stopColor="#F59E0B" />
        </linearGradient>
      </defs>
      <g clipPath={`url(#${clipId})`}>
        <rect width="64" height="64" fill={variant === 'dark' ? '#18181B' : '#111827'} />
        {/* German Flag Tricolore Top Bands */}
        <rect x="0" y="0" width="64" height="5" fill="#111827" />
        <rect x="0" y="5" width="64" height="4.5" fill="#DD0000" />
        <rect x="0" y="9.5" width="64" height="4.5" fill={`url(#${goldId})`} />
        {/* Warm bottom wave */}
        <path d="M0 48C16 42 48 42 64 48V64H0V48Z" fill="#DD0000" fillOpacity="0.2" />
        {/* DE Monogram */}
        <path
          d="M13 22H23.5C30.4 22 35 26.7 35 34.5C35 42.3 30.4 47 23.5 47H13V22ZM18.8 27.2V41.8H23.2C26.9 41.8 29.1 39.2 29.1 34.5C29.1 29.8 26.9 27.2 23.2 27.2H18.8Z"
          fill="#FFFFFF"
        />
        <path
          d="M38.5 22H52V27H44.1V31.8H50.8V36.6H44.1V42H52.3V47H38.5V22Z"
          fill={`url(#${goldId})`}
        />
        <circle cx="51.5" cy="18" r="2.4" fill="#DD0000" />
      </g>
      <rect
        x="1.5"
        y="1.5"
        width="61"
        height="61"
        rx="14.5"
        stroke="#FFCE00"
        strokeOpacity={variant === 'dark' ? '0.45' : '0.32'}
        strokeWidth="1.5"
      />
    </svg>
  );
}
