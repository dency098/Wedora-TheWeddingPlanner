/* Minimal, art-directed Indian wedding line-art motifs for Wedora */

export function LotusCrest({ size = 28, className = '' }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M18 5C15.6 9.5 14.5 13.6 18 19.5C21.5 13.6 20.4 9.5 18 5Z"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <path
        d="M18 19.5C13.5 16.8 11.4 12.8 10.6 9.2C8.4 13.6 9.8 18.8 15 21.8"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M18 19.5C22.5 16.8 24.6 12.8 25.4 9.2C27.6 13.6 26.2 18.8 21 21.8"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M14.5 22.2C10.5 21.5 7.4 18.6 6 15.2C6.4 20.6 10.2 25.2 16 25.8"
        stroke="currentColor"
        strokeWidth="1.25"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M21.5 22.2C25.5 21.5 28.6 18.6 30 15.2C29.6 20.6 25.8 25.2 20 25.8"
        stroke="currentColor"
        strokeWidth="1.25"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M9 28.2C13.8 26.8 22.2 26.8 27 28.2"
        stroke="#BD7894"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <circle cx="18" cy="30.8" r="1.4" fill="#BD7894" />
    </svg>
  );
}

export function OrnamentalDivider({ className = '', label = '' }) {
  return (
    <div className={`vv-ornamental-divider ${className}`} aria-hidden={label ? undefined : 'true'}>
      <span className="vv-divider-line" />
      <span className="vv-divider-emblem">
        <LotusCrest size={20} />
        {label && <span className="vv-divider-label">{label}</span>}
      </span>
      <span className="vv-divider-line" />
    </div>
  );
}

export function MandalaFiligree({ size = 180, className = '' }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 200 200"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <circle cx="100" cy="100" r="88" stroke="#C9E1ED" strokeWidth="0.9" strokeDasharray="3 5" />
      <circle cx="100" cy="100" r="70" stroke="#D9A4B8" strokeWidth="1" />
      <circle cx="100" cy="100" r="46" stroke="#C9E1ED" strokeWidth="0.9" />
      <circle cx="100" cy="100" r="22" stroke="#D9A4B8" strokeWidth="1" />
      {[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map((angle) => (
        <g key={angle} transform={`rotate(${angle} 100 100)`}>
          <path
            d="M100 30C106 44 106 54 100 66C94 54 94 44 100 30Z"
            stroke="#D9A4B8"
            strokeWidth="0.85"
          />
          <circle cx="100" cy="20" r="1.6" fill="#C9E1ED" />
        </g>
      ))}
      <circle cx="100" cy="100" r="5" stroke="#BD7894" strokeWidth="1.1" />
    </svg>
  );
}

export function PaisleyMotif({ size = 56, className = '' }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M36 10C48 14 52 28 44 42C37 54 21 56 14 46C8 37 13 24 23 22C31 20 35 28 31 35C28 40 21 39 20 33"
        stroke="#BD7894"
        strokeWidth="1.25"
        strokeLinecap="round"
      />
      <path
        d="M36 10C31 8 27 10 26 14"
        stroke="#C9E1ED"
        strokeWidth="1.2"
        strokeLinecap="round"
      />
      <circle cx="25" cy="31" r="2" fill="#D9A4B8" />
    </svg>
  );
}

export function MarigoldAccent({ size = 24, className = '' }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 28 28"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {[0, 45, 90, 135, 180, 225, 270, 315].map((angle) => (
        <ellipse
          key={angle}
          cx="14"
          cy="6.5"
          rx="2.3"
          ry="4.2"
          transform={`rotate(${angle} 14 14)`}
          stroke="#BD7894"
          strokeWidth="1.1"
        />
      ))}
      <circle cx="14" cy="14" r="3" fill="#F8E9EF" stroke="#493449" strokeWidth="1.1" />
    </svg>
  );
}

export function MehndiBorder({ className = '' }) {
  return (
    <svg
      viewBox="0 0 400 18"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`vv-mehndi-border ${className}`}
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <path
        d="M0 9 Q 25 2, 50 9 T 100 9 T 150 9 T 200 9 T 250 9 T 300 9 T 350 9 T 400 9"
        stroke="#D9A4B8"
        strokeWidth="1.1"
      />
      {[50, 100, 150, 200, 250, 300, 350].map((cx) => (
        <circle key={cx} cx={cx} cy="9" r="2" fill="#C9E1ED" />
      ))}
    </svg>
  );
}
