/** Default side pictures for the letterhead: truck-mounted borewell rig (left) and submersible pump set (right).
 *  Real photos can replace these from Settings → Business. */

export function RigArt({ size = 130 }) {
  return (
    <svg viewBox="0 0 200 230" width={size} height={(size * 230) / 200} aria-label="Borewell machine">
      <defs>
        <linearGradient id="rg-mast" x1="0" x2="1"><stop offset="0" stopColor="#f6b500" /><stop offset=".5" stopColor="#ffd54a" /><stop offset="1" stopColor="#d99a00" /></linearGradient>
        <linearGradient id="rg-cab" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#e53935" /><stop offset="1" stopColor="#a31515" /></linearGradient>
        <linearGradient id="rg-body" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#1e6fd9" /><stop offset="1" stopColor="#0d3f8f" /></linearGradient>
        <linearGradient id="rg-glass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#e3f2fd" /><stop offset="1" stopColor="#64a8e8" /></linearGradient>
        <linearGradient id="rg-steel" x1="0" x2="1"><stop offset="0" stopColor="#6b7780" /><stop offset=".5" stopColor="#cfd8dc" /><stop offset="1" stopColor="#5f6b73" /></linearGradient>
        <radialGradient id="rg-tyre"><stop offset=".45" stopColor="#9aa4ab" /><stop offset=".5" stopColor="#2b2b2b" /><stop offset="1" stopColor="#111" /></radialGradient>
        <linearGradient id="rg-ground" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#a1785a" /><stop offset="1" stopColor="#6d4c35" /></linearGradient>
      </defs>
      {/* ground with bore hole */}
      <path d="M0 196 H200 V230 H0z" fill="url(#rg-ground)" />
      <ellipse cx="100" cy="197" rx="98" ry="4" fill="#000" opacity=".18" />
      <path d="M150 196 h10 v34 h-10z" fill="#4e342e" />
      <path d="M152 200 h6 v30 h-6z" fill="#4fc3f7" opacity=".85" />
      {/* water / dust splash at the bore */}
      <g fill="#81d4fa" opacity=".9">
        <path d="M155 194 c-10 -10 -22 -8 -30 -2 c10 -2 18 0 24 6z" />
        <path d="M155 194 c10 -10 22 -8 30 -2 c-10 -2 -18 0 -24 6z" />
        <circle cx="132" cy="186" r="2.2" /><circle cx="178" cy="186" r="2.2" /><circle cx="141" cy="180" r="1.6" /><circle cx="170" cy="180" r="1.6" />
      </g>

      {/* mast (lattice tower) */}
      <g>
        <rect x="146" y="14" width="18" height="160" fill="url(#rg-mast)" stroke="#8a6200" strokeWidth="1.2" />
        {Array.from({ length: 16 }).map((_, i) => (
          <path key={i} d={`M146 ${14 + i * 10} L164 ${24 + i * 10} M164 ${14 + i * 10} L146 ${24 + i * 10}`} stroke="#9c7000" strokeWidth="1" />
        ))}
        <rect x="141" y="6" width="28" height="10" rx="2" fill="#c62828" stroke="#7f1010" />
        <circle cx="155" cy="11" r="3.2" fill="#eee" stroke="#555" />
        {/* rotary head + drill rod */}
        <rect x="150.5" y="16" width="9" height="182" fill="url(#rg-steel)" />
        <rect x="145" y="96" width="20" height="16" rx="2" fill="#37474f" stroke="#1c262b" />
        <rect x="148" y="99" width="14" height="4" fill="#90a4ae" />
        {/* hydraulic jacks */}
        <rect x="139" y="120" width="5" height="56" fill="url(#rg-steel)" />
        <rect x="166" y="120" width="5" height="56" fill="url(#rg-steel)" />
      </g>

      {/* truck bed with compressor + pipe rack */}
      <rect x="44" y="148" width="128" height="16" rx="2" fill="url(#rg-body)" stroke="#0a2f6b" />
      <rect x="66" y="118" width="56" height="30" rx="3" fill="url(#rg-body)" stroke="#0a2f6b" />
      {[72, 80, 88, 96, 104, 112].map((x) => <rect key={x} x={x} y="123" width="4" height="20" rx="1" fill="#0a2f6b" opacity=".7" />)}
      <text x="94" y="116" textAnchor="middle" fontSize="7" fontWeight="800" fill="#0d47a1" fontFamily="Arial">COMPRESSOR</text>
      <g>
        {[0, 1, 2].map((i) => <rect key={i} x="48" y={140 - i * 4.5} width="92" height="4" rx="2" fill="url(#rg-steel)" stroke="#4a555c" strokeWidth=".5" />)}
      </g>
      {/* cab */}
      <path d="M8 164 V136 q0 -12 10 -16 l22 -6 h8 v50z" fill="url(#rg-cab)" stroke="#7f1010" strokeWidth="1.2" />
      <path d="M14 136 q2 -9 10 -11 l14 -4 v17 h-24z" fill="url(#rg-glass)" stroke="#5c0c0c" strokeWidth=".8" />
      <rect x="40" y="121" width="6" height="16" rx="1" fill="url(#rg-glass)" />
      <rect x="6" y="156" width="10" height="5" rx="1" fill="#eceff1" />
      <circle cx="11" cy="149" r="2.6" fill="#fff59d" stroke="#bfa400" />
      <rect x="20" y="146" width="22" height="2" fill="#7f1010" />
      {/* chassis + wheels */}
      <rect x="6" y="162" width="168" height="8" fill="#263238" />
      {[30, 104, 128].map((cx) => (
        <g key={cx}>
          <circle cx={cx} cy="180" r="15" fill="url(#rg-tyre)" />
          <circle cx={cx} cy="180" r="5" fill="#cfd8dc" stroke="#78909c" />
          {[0, 60, 120, 180, 240, 300].map((a) => <circle key={a} cx={cx + 3.2 * Math.cos((a * Math.PI) / 180)} cy={180 + 3.2 * Math.sin((a * Math.PI) / 180)} r=".8" fill="#546e7a" />)}
        </g>
      ))}
      <path d="M16 170 q14 -14 28 0" fill="none" stroke="#7f1010" strokeWidth="3" />
      <path d="M90 170 q14 -14 28 0 q12 -14 24 0" fill="none" stroke="#0a2f6b" strokeWidth="3" />
    </svg>
  )
}

export function PumpArt({ size = 130 }) {
  return (
    <svg viewBox="0 0 200 230" width={size} height={(size * 230) / 200} aria-label="Submersible motor pump">
      <defs>
        <linearGradient id="pp-ss" x1="0" x2="1"><stop offset="0" stopColor="#7d8a93" /><stop offset=".35" stopColor="#f5f7f8" /><stop offset=".6" stopColor="#c3ccd2" /><stop offset="1" stopColor="#66737c" /></linearGradient>
        <linearGradient id="pp-motor" x1="0" x2="1"><stop offset="0" stopColor="#0b3d91" /><stop offset=".4" stopColor="#3f8ae6" /><stop offset="1" stopColor="#0a2f6b" /></linearGradient>
        <linearGradient id="pp-brass" x1="0" x2="1"><stop offset="0" stopColor="#8d6e1f" /><stop offset=".45" stopColor="#f3d27a" /><stop offset="1" stopColor="#7a5c14" /></linearGradient>
        <linearGradient id="pp-panel" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#eceff1" /><stop offset="1" stopColor="#b0bec5" /></linearGradient>
        <linearGradient id="pp-water" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#4fc3f7" /><stop offset="1" stopColor="#0288d1" /></linearGradient>
      </defs>
      {/* water stream from delivery pipe */}
      <path d="M150 34 h20 q16 0 18 18 v4" fill="none" stroke="url(#pp-water)" strokeWidth="9" strokeLinecap="round" />
      <g fill="#29b6f6">
        <path d="M184 60 q4 10 0 14 q-4 -4 0 -14z" /><circle cx="178" cy="78" r="2.2" /><circle cx="190" cy="80" r="1.8" /><circle cx="184" cy="88" r="1.5" />
      </g>
      {/* delivery pipe */}
      <rect x="96" y="28" width="58" height="12" rx="3" fill="url(#pp-ss)" stroke="#55626a" strokeWidth=".8" />
      <rect x="96" y="28" width="12" height="30" rx="2" fill="url(#pp-ss)" stroke="#55626a" strokeWidth=".8" />

      {/* submersible pump: discharge head */}
      <path d="M88 56 h28 l-4 12 h-20z" fill="url(#pp-brass)" stroke="#5d4510" strokeWidth=".8" />
      {/* pump stages */}
      <rect x="88" y="68" width="28" height="56" rx="2" fill="url(#pp-ss)" stroke="#55626a" strokeWidth=".8" />
      {[76, 86, 96, 106, 116].map((y) => <rect key={y} x="88" y={y} width="28" height="1.6" fill="#55626a" opacity=".55" />)}
      {/* cable guard */}
      <rect x="114" y="70" width="5" height="70" rx="1.5" fill="url(#pp-ss)" stroke="#55626a" strokeWidth=".6" />
      {/* intake strainer */}
      <rect x="86" y="124" width="32" height="16" rx="2" fill="#90a4ae" stroke="#455a64" strokeWidth=".8" />
      {Array.from({ length: 8 }).map((_, i) => <rect key={i} x={89 + i * 3.6} y="127" width="2" height="10" rx="1" fill="#37474f" />)}
      {/* motor */}
      <rect x="87" y="140" width="30" height="66" rx="3" fill="url(#pp-motor)" stroke="#06275f" strokeWidth=".8" />
      <rect x="91" y="158" width="22" height="26" rx="2" fill="#fff" opacity=".92" />
      <text x="102" y="168" textAnchor="middle" fontSize="5.6" fontWeight="800" fill="#c62828" fontFamily="Arial">MOTOR</text>
      <text x="102" y="177" textAnchor="middle" fontSize="4.4" fontWeight="700" fill="#0d47a1" fontFamily="Arial">PUMP SET</text>
      <path d="M90 206 h24 l-3 8 h-18z" fill="url(#pp-ss)" stroke="#55626a" strokeWidth=".8" />
      {/* cable to panel */}
      <path d="M117 150 C 140 150, 136 190, 160 196 S 176 176, 176 166" fill="none" stroke="#1b1b1b" strokeWidth="3" strokeLinecap="round" />
      {[78, 100, 122].map((y) => <rect key={y} x="112" y={y} width="9" height="3" rx="1" fill="#1b1b1b" />)}

      {/* starter / control panel */}
      <rect x="154" y="120" width="40" height="48" rx="4" fill="url(#pp-panel)" stroke="#607d8b" />
      <rect x="160" y="126" width="28" height="12" rx="2" fill="#263238" />
      <text x="174" y="135" textAnchor="middle" fontSize="7" fontWeight="700" fill="#69f0ae" fontFamily="Arial">230V</text>
      <circle cx="166" cy="150" r="5" fill="#2e7d32" stroke="#1b5e20" /><circle cx="182" cy="150" r="5" fill="#c62828" stroke="#7f1010" />
      <text x="166" y="162" textAnchor="middle" fontSize="4.5" fontWeight="700" fill="#37474f" fontFamily="Arial">ON</text>
      <text x="182" y="162" textAnchor="middle" fontSize="4.5" fontWeight="700" fill="#37474f" fontFamily="Arial">OFF</text>

      {/* monoblock surface pump */}
      <g>
        <ellipse cx="40" cy="214" rx="38" ry="4" fill="#000" opacity=".15" />
        <rect x="6" y="176" width="46" height="34" rx="10" fill="url(#pp-motor)" stroke="#06275f" />
        {[182, 188, 194, 200].map((y) => <rect key={y} x="10" y={y} width="30" height="2.2" rx="1" fill="#06275f" opacity=".6" />)}
        <circle cx="56" cy="194" r="14" fill="url(#pp-ss)" stroke="#55626a" />
        <circle cx="56" cy="194" r="5" fill="#90a4ae" stroke="#55626a" />
        <rect x="50" y="166" width="12" height="14" rx="2" fill="url(#pp-brass)" stroke="#5d4510" strokeWidth=".8" />
        <rect x="4" y="208" width="62" height="6" rx="1" fill="#455a64" />
      </g>
    </svg>
  )
}
