/** Default side illustrations for the letterhead: borewell rig (left) and motor pump (right). */

export function RigArt({ size = 110 }) {
  return (
    <svg viewBox="0 0 120 130" width={size} height={size * 130 / 120} aria-label="Borewell machine">
      {/* ground + water */}
      <rect x="0" y="112" width="120" height="18" fill="#8d6e63" />
      <path d="M0 118 q10 -4 20 0 t20 0 t20 0 t20 0 t20 0 t20 0 v12 h-120z" fill="#64b5f6" opacity=".8" />
      {/* mast */}
      <rect x="78" y="6" width="10" height="92" fill="#f9a825" stroke="#5d4037" strokeWidth="1.5" />
      {Array.from({ length: 9 }).map((_, i) => (
        <path key={i} d={`M78 ${10 + i * 10} L88 ${20 + i * 10} M88 ${10 + i * 10} L78 ${20 + i * 10}`} stroke="#5d4037" strokeWidth="1" />
      ))}
      <rect x="74" y="2" width="18" height="6" rx="1" fill="#c62828" />
      {/* drill pipe */}
      <rect x="81.5" y="8" width="3" height="114" fill="#455a64" />
      <path d="M79 120 l4.5 8 l4.5 -8z" fill="#37474f" />
      {/* truck bed */}
      <rect x="10" y="78" width="92" height="16" rx="2" fill="#1565c0" stroke="#0d3c7a" strokeWidth="1.5" />
      <rect x="40" y="66" width="30" height="12" rx="2" fill="#0d47a1" />
      {/* cab */}
      <path d="M6 94 V70 q0 -6 6 -6 h16 v30z" fill="#c62828" stroke="#7f1010" strokeWidth="1.5" />
      <rect x="10" y="68" width="12" height="9" rx="1.5" fill="#bbdefb" />
      {/* wheels */}
      {[20, 62, 90].map((cx) => (
        <g key={cx}><circle cx={cx} cy="98" r="9" fill="#212121" /><circle cx={cx} cy="98" r="3.5" fill="#bdbdbd" /></g>
      ))}
    </svg>
  )
}

export function PumpArt({ size = 110 }) {
  return (
    <svg viewBox="0 0 120 130" width={size} height={size * 130 / 120} aria-label="Motor pump">
      {/* water outlet splash */}
      <path d="M96 26 q16 4 18 22" stroke="#42a5f5" strokeWidth="5" fill="none" strokeLinecap="round" />
      <circle cx="113" cy="56" r="3" fill="#42a5f5" /><circle cx="106" cy="60" r="2.5" fill="#64b5f6" /><circle cx="116" cy="64" r="2" fill="#90caf9" />
      {/* delivery pipe */}
      <rect x="55" y="20" width="44" height="9" rx="2" fill="#78909c" />
      <rect x="55" y="20" width="9" height="20" fill="#78909c" />
      {/* submersible pump body */}
      <rect x="47" y="38" width="26" height="12" rx="2" fill="#546e7a" />
      <rect x="49" y="50" width="22" height="30" fill="#1e88e5" stroke="#0d47a1" strokeWidth="1.5" />
      {[56, 62, 68, 74].map((y) => <rect key={y} x="49" y={y} width="22" height="2" fill="#0d47a1" opacity=".6" />)}
      <rect x="47" y="80" width="26" height="6" fill="#455a64" />
      <rect x="49" y="86" width="22" height="34" rx="3" fill="#c62828" stroke="#7f1010" strokeWidth="1.5" />
      <text x="60" y="106" textAnchor="middle" fontSize="8" fontWeight="700" fill="#fff">MOTOR</text>
      <path d="M53 120 h14 l-3 6 h-8z" fill="#37474f" />
      {/* cable */}
      <path d="M71 90 C 90 90, 88 50, 100 40 S 110 10, 116 6" stroke="#212121" strokeWidth="2.2" fill="none" />
      {/* monoblock pump on the left */}
      <rect x="4" y="92" width="34" height="22" rx="6" fill="#2e7d32" stroke="#1b5e20" strokeWidth="1.5" />
      {[98, 103, 108].map((y) => <rect key={y} x="8" y={y} width="20" height="2" fill="#1b5e20" />)}
      <circle cx="38" cy="103" r="9" fill="#43a047" stroke="#1b5e20" strokeWidth="1.5" />
      <rect x="34" y="84" width="8" height="10" fill="#66bb6a" />
      <rect x="6" y="114" width="36" height="5" fill="#5d4037" />
    </svg>
  )
}
