interface SkillSchematicProps {
  id: string;
}

export function SkillSchematic({ id }: SkillSchematicProps) {
  switch (id) {
    case 'graph':
      return (
        <svg viewBox="0 0 180 112" className="h-full w-full" aria-hidden="true">
          <rect width="180" height="112" fill="#f7f7f5" />
          <line x1="22" y1="86" x2="158" y2="86" stroke="#c8c8c4" strokeWidth="1" />
          <line x1="22" y1="62" x2="158" y2="62" stroke="#e4e4df" strokeWidth="1" />
          <line x1="22" y1="38" x2="158" y2="38" stroke="#e4e4df" strokeWidth="1" />
          <path
            d="M22 83 L42 80 L62 76 L82 69 L102 52 L122 39 L142 30 L158 24"
            fill="none"
            stroke="#111114"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="158" cy="24" r="4.5" fill="#111114" />
          <circle cx="158" cy="24" r="10" fill="#111114" opacity="0.1" />
          <text x="22" y="25" fill="#111114" fontSize="14" fontWeight="700" fontFamily="Bricolage Grotesque, sans-serif">
            100K
          </text>
        </svg>
      );
    case 'kurzgesagt':
      return (
        <svg viewBox="0 0 180 112" className="h-full w-full" aria-hidden="true">
          <defs>
            <linearGradient id="kz-bg" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#140c3f" />
              <stop offset="100%" stopColor="#0c0830" />
            </linearGradient>
          </defs>
          <rect width="180" height="112" fill="url(#kz-bg)" />
          <circle cx="34" cy="24" r="1.5" fill="#a89cff" opacity="0.8" />
          <circle cx="148" cy="30" r="1.2" fill="#fff" opacity="0.7" />
          <circle cx="122" cy="18" r="1.4" fill="#d3ccff" opacity="0.8" />
          <circle cx="48" cy="84" r="1.3" fill="#fff" opacity="0.6" />
          <circle cx="90" cy="56" r="30" fill="#4f9cf9" opacity="0.16" />
          <circle cx="90" cy="56" r="19" fill="#f5a524" />
          <path d="M90 37 A19 19 0 0 0 90 75 A14 19 0 0 1 90 37 Z" fill="#1c1147" opacity="0.35" />
          <ellipse cx="90" cy="56" rx="34" ry="7" fill="none" stroke="#ffd485" strokeWidth="2.5" opacity="0.85" />
          <circle cx="42" cy="60" r="8" fill="#3cc7b4" />
          <circle cx="140" cy="54" r="10" fill="#7c5cff" />
          <rect x="66" y="88" width="48" height="11" rx="5.5" fill="#2bd9a3" />
        </svg>
      );
    case 'ps2':
      return (
        <svg viewBox="0 0 180 112" className="h-full w-full" aria-hidden="true">
          <rect width="180" height="112" fill="#14112e" />
          <rect y="64" width="180" height="48" fill="#1e173a" />
          <line x1="0" y1="74" x2="180" y2="74" stroke="#42327a" strokeWidth="1" opacity="0.5" />
          <line x1="0" y1="86" x2="180" y2="86" stroke="#ff3c9a" strokeWidth="1.5" opacity="0.3" />
          <polygon points="18,64 42,64 42,26 18,32" fill="#231c4c" />
          <polygon points="134,64 166,64 166,22 134,30" fill="#201844" />
          <rect x="58" y="54" width="64" height="22" rx="4" fill="#d8c49a" />
          <rect x="70" y="42" width="40" height="14" rx="3" fill="#28233c" />
          <circle cx="72" cy="76" r="6" fill="#0d0c16" />
          <circle cx="108" cy="76" r="6" fill="#0d0c16" />
          <text x="90" y="25" textAnchor="middle" fill="#ffe23e" fontSize="11" fontWeight="700" fontFamily="Bricolage Grotesque, sans-serif">
            MISSION PASSED
          </text>
        </svg>
      );
    case 'vox':
      return (
        <svg viewBox="0 0 180 112" className="h-full w-full" aria-hidden="true">
          <rect width="180" height="112" fill="#eae6dc" />
          <polygon points="28,74 52,44 92,38 128,46 150,76 112,86 64,84" fill="#d3cec2" />
          <polygon points="64,52 94,44 114,56 102,72 68,68" fill="#ffe02e" stroke="#18181b" strokeWidth="1.2" />
          <path d="M22 60 Q90 10 158 58" fill="none" stroke="#18181b" strokeWidth="2" strokeDasharray="4 4" />
          <circle cx="22" cy="60" r="3" fill="#18181b" />
          <circle cx="158" cy="58" r="3" fill="#18181b" />
          <rect x="16" y="14" width="70" height="14" fill="#18181b" />
          <rect x="16" y="14" width="22" height="14" fill="#ffe02e" />
        </svg>
      );
    case 'dan-koe':
      return (
        <svg viewBox="0 0 180 112" className="h-full w-full" aria-hidden="true">
          <rect width="180" height="112" fill="#09090b" />
          <g stroke="#f4f4f5" strokeWidth="1.4" strokeLinecap="round">
            <line x1="90" y1="98" x2="90" y2="70" />
            <line x1="90" y1="70" x2="66" y2="48" />
            <line x1="90" y1="70" x2="114" y2="48" />
            <line x1="66" y1="48" x2="48" y2="30" />
            <line x1="66" y1="48" x2="78" y2="28" />
            <line x1="114" y1="48" x2="102" y2="28" />
            <line x1="114" y1="48" x2="132" y2="30" />
          </g>
          <circle cx="48" cy="30" r="2.2" fill="#fff" />
          <circle cx="78" cy="28" r="2.2" fill="#fff" />
          <circle cx="102" cy="28" r="2.2" fill="#fff" />
          <circle cx="132" cy="30" r="2.2" fill="#fff" />
        </svg>
      );
    case 'minimalistic-graphics':
      return (
        <svg viewBox="0 0 180 112" className="h-full w-full" aria-hidden="true">
          <rect width="180" height="112" fill="#101013" />
          <rect x="26" y="82" width="24" height="14" fill="#32333a" />
          <rect x="52" y="68" width="24" height="28" fill="#52545f" />
          <rect x="78" y="54" width="24" height="42" fill="#828592" />
          <rect x="104" y="40" width="24" height="56" fill="#bfc2cc" />
          <rect x="130" y="24" width="24" height="72" fill="#f4f4f5" />
        </svg>
      );
    case 'map-route':
      return (
        <svg viewBox="0 0 180 112" className="h-full w-full" aria-hidden="true">
          <rect width="180" height="112" fill="#1c222d" />
          <g fill="#2b3342">
            <rect x="18" y="18" width="32" height="24" rx="2" />
            <rect x="64" y="18" width="44" height="20" rx="2" />
            <rect x="122" y="18" width="38" height="30" rx="2" />
            <rect x="18" y="56" width="38" height="36" rx="2" />
            <rect x="70" y="52" width="38" height="40" rx="2" />
            <rect x="122" y="62" width="38" height="30" rx="2" />
          </g>
          <path d="M26 84 L58 84 L58 46 L116 46 L116 32 L144 32" fill="none" stroke="#2f7cf6" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="144" cy="32" r="5" fill="#fff" stroke="#2f7cf6" strokeWidth="3" />
        </svg>
      );
    case 'breakdown':
      return (
        <svg viewBox="0 0 180 112" className="h-full w-full" aria-hidden="true">
          <rect width="180" height="112" fill="#16181f" />
          <g transform="translate(90 56)">
            <polygon points="0,-34 36,-20 0,-6 -36,-20" fill="#e2e8f0" opacity="0.9" />
            <polygon points="0,-16 36,-2 0,12 -36,-2" fill="#334155" stroke="#64748b" strokeWidth="0.8" />
            <polygon points="0,2 36,16 0,30 -36,16" fill="#f08a5d" opacity="0.92" />
            <polygon points="0,20 36,34 0,48 -36,34" fill="#475569" opacity="0.7" />
          </g>
          <line x1="126" y1="36" x2="152" y2="36" stroke="#94a3b8" strokeWidth="1" />
          <line x1="126" y1="72" x2="152" y2="72" stroke="#f08a5d" strokeWidth="1" />
        </svg>
      );
    case 'minecraft':
      return (
        <svg viewBox="0 0 180 112" className="h-full w-full" aria-hidden="true">
          <rect width="180" height="112" fill="#6fb8ea" />
          <rect y="74" width="180" height="38" fill="#5b9c47" />
          <rect x="64" y="42" width="52" height="44" fill="#c79e69" />
          <rect x="64" y="34" width="52" height="10" fill="#8b5a2b" />
          <rect x="82" y="62" width="16" height="24" fill="#54381e" />
          <rect x="72" y="50" width="10" height="10" fill="#9bd5f7" />
          <rect x="98" y="50" width="10" height="10" fill="#9bd5f7" />
          <rect x="136" y="16" width="18" height="18" fill="#fff59d" />
        </svg>
      );
    case 'low-poly':
      return (
        <svg viewBox="0 0 180 112" className="h-full w-full" aria-hidden="true">
          <rect width="180" height="112" fill="#1e2a3a" />
          <polygon points="0,112 0,68 48,46 92,76 138,42 180,72 180,112" fill="#2c3e52" />
          <polygon points="48,46 92,76 70,112 20,112" fill="#3a5068" />
          <rect x="74" y="58" width="32" height="12" rx="1.5" fill="#e9ecef" />
          <rect x="74" y="64" width="32" height="3" fill="#46a758" />
          <circle cx="34" cy="24" r="1.8" fill="#fff" opacity="0.8" />
          <circle cx="118" cy="30" r="1.4" fill="#fff" opacity="0.7" />
          <circle cx="152" cy="18" r="2" fill="#fff" opacity="0.85" />
          <circle cx="62" cy="32" r="1.2" fill="#fff" opacity="0.6" />
        </svg>
      );
    case 'sims':
      return (
        <svg viewBox="0 0 180 112" className="h-full w-full" aria-hidden="true">
          <rect width="180" height="112" fill="#1a2c2f" />
          <polygon points="36,30 144,30 144,84 36,84" fill="#2d5f63" />
          <polygon points="36,84 144,84 162,104 18,104" fill="#6b5139" />
          <rect x="78" y="42" width="24" height="44" rx="4" fill="#6a5136" />
          <circle cx="90" cy="34" r="9" fill="#e6b08c" />
          <polygon points="90,10 95,18 90,26 85,18" fill="#4ce075" />
          <rect x="16" y="18" width="24" height="4" rx="2" fill="#4ce075" />
          <rect x="16" y="26" width="18" height="4" rx="2" fill="#eab308" />
        </svg>
      );
    case 'roblox':
      return (
        <svg viewBox="0 0 180 112" className="h-full w-full" aria-hidden="true">
          <rect width="180" height="112" fill="#3a9bdc" />
          <rect y="78" width="180" height="34" fill="#ef4444" />
          <rect x="26" y="68" width="32" height="12" fill="#e5e7eb" />
          <rect x="116" y="64" width="38" height="16" fill="#facc15" />
          <rect x="78" y="40" width="24" height="28" fill="#2f6bff" />
          <rect x="80" y="22" width="20" height="18" rx="3" fill="#fde68a" />
          <rect x="78" y="18" width="24" height="9" rx="3" fill="#ffc928" />
        </svg>
      );
    case 'anthropic':
      return (
        <svg viewBox="0 0 180 112" className="h-full w-full" aria-hidden="true">
          <rect width="180" height="112" fill="#e8ddd0" />
          <circle cx="122" cy="40" r="16" fill="#d97757" />
          <path d="M0 84 Q50 58 100 78 T180 68 L180 112 L0 112 Z" fill="#b5947a" />
          <path d="M0 96 Q70 80 140 96 T180 92 L180 112 L0 112 Z" fill="#2c2521" />
          <text x="18" y="34" fill="#1f1a17" fontSize="14" fontWeight="700" fontFamily="Bricolage Grotesque, sans-serif">
            Keep going
          </text>
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 180 112" className="h-full w-full" aria-hidden="true">
          <rect width="180" height="112" fill="#1c1f26" />
          <rect x="24" y="28" width="132" height="56" rx="4" fill="none" stroke="#363b48" strokeWidth="1.5" />
          <circle cx="90" cy="56" r="14" fill="#e85d3f" opacity="0.9" />
          <polygon points="86,49 98,56 86,63" fill="#fff" />
        </svg>
      );
  }
}
