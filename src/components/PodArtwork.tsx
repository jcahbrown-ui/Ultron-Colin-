import React from 'react';
import { DesignCard } from '../types/os';

interface PodArtworkProps {
  artworkKey: DesignCard['artworkKey'];
  className?: string;
}

export const PodArtwork: React.FC<PodArtworkProps> = ({ artworkKey, className = '' }) => {
  switch (artworkKey) {
    case 'garden-era':
      return (
        <svg viewBox="0 0 240 180" className={`w-full h-full bg-[#FAF6EE] ${className}`}>
          <rect width="240" height="180" fill="#FAF6EE" />
          {/* Botanical wildflowers & vintage watering can */}
          <circle cx="120" cy="94" r="64" fill="#EFF6EE" stroke="#C6DEC4" strokeWidth="1.5" />
          <path d="M72 135 Q92 92 108 135" fill="none" stroke="#4D7C5B" strokeWidth="2.5" />
          <path d="M150 138 Q166 95 178 138" fill="none" stroke="#4D7C5B" strokeWidth="2.5" />
          {/* Watering can */}
          <rect x="86" y="88" width="54" height="42" rx="6" fill="#6AA89E" stroke="#2D5A52" strokeWidth="2" />
          <path d="M140 105 L168 85 L172 91 L140 116" fill="#6AA89E" stroke="#2D5A52" strokeWidth="1.8" />
          <path d="M86 96 C66 90 66 122 86 120" fill="none" stroke="#2D5A52" strokeWidth="2.5" />
          {/* Flowers */}
          <circle cx="102" cy="76" r="9" fill="#F4A261" />
          <circle cx="102" cy="76" r="3.5" fill="#FFF8E7" />
          <circle cx="122" cy="69" r="10" fill="#E76F51" />
          <circle cx="122" cy="69" r="3.5" fill="#FDE68A" />
          <circle cx="136" cy="80" r="8" fill="#E9C46A" />
          <text
            x="120"
            y="34"
            textAnchor="middle"
            fill="#2E4C3B"
            fontSize="16"
            fontFamily="Georgia, serif"
            fontStyle="italic"
            fontWeight="bold"
          >
            in my
          </text>
          <text
            x="120"
            y="53"
            textAnchor="middle"
            fill="#2E4C3B"
            fontSize="18"
            fontFamily="Georgia, serif"
            fontWeight="bold"
          >
            garden era
          </text>
        </svg>
      );

    case 'coffee-cozy':
      return (
        <svg viewBox="0 0 240 180" className={`w-full h-full bg-[#FDF7F2] ${className}`}>
          <rect width="240" height="180" fill="#FDF7F2" />
          <circle cx="120" cy="92" r="68" fill="#F7EAE0" stroke="#E5C5B0" strokeWidth="2" />
          {/* Coffee Cup */}
          <path d="M85 88 H152 L144 132 H93 Z" fill="#FFFFFF" stroke="#6F4E37" strokeWidth="2.2" />
          <path d="M150 96 C166 96 166 120 147 120" fill="none" stroke="#6F4E37" strokeWidth="3" />
          <ellipse cx="118.5" cy="88" rx="33.5" ry="7" fill="#A47148" stroke="#6F4E37" strokeWidth="1.5" />
          {/* Whipped swirl */}
          <path d="M104 86 Q118 73 133 86" fill="#FFFDF9" stroke="#D4A373" strokeWidth="1.5" />
          {/* Florals around cup */}
          <circle cx="80" cy="118" r="11" fill="#E5989B" />
          <circle cx="156" cy="126" r="10" fill="#B5838D" />
          <circle cx="94" cy="136" r="8" fill="#F4A261" />
          <text
            x="120"
            y="47"
            textAnchor="middle"
            fill="#6F4E37"
            fontSize="22"
            fontFamily="Georgia, serif"
            fontStyle="italic"
            fontWeight="bold"
          >
            coffee
          </text>
          <text
            x="120"
            y="158"
            textAnchor="middle"
            fill="#9C6644"
            fontSize="15"
            fontFamily="Georgia, serif"
            fontWeight="bold"
          >
            &amp; cozy
          </text>
        </svg>
      );

    case 'book-club':
      return (
        <svg viewBox="0 0 240 180" className={`w-full h-full bg-[#F5F2FA] ${className}`}>
          <rect width="240" height="180" fill="#F5F2FA" />
          {/* Stacked Books */}
          <rect x="64" y="122" width="112" height="20" rx="3" fill="#9D8DF1" stroke="#4C3B8B" strokeWidth="1.8" />
          <rect x="74" y="102" width="96" height="20" rx="3" fill="#F4A5AE" stroke="#8C3B4A" strokeWidth="1.8" />
          <rect x="82" y="82" width="80" height="20" rx="3" fill="#8CD7C2" stroke="#2D6A5B" strokeWidth="1.8" />
          <line x1="76" y1="132" x2="160" y2="132" stroke="#FFFFFF" strokeWidth="2" />
          <line x1="88" y1="112" x2="156" y2="112" stroke="#FFFFFF" strokeWidth="2" />
          {/* Sparkles */}
          <path d="M54 54 L57 62 L65 65 L57 68 L54 76 L51 68 L43 65 L51 62 Z" fill="#F59E0B" />
          <path d="M186 48 L188 54 L194 56 L188 58 L186 64 L184 58 L178 56 L184 54 Z" fill="#F59E0B" />
          <text
            x="120"
            y="42"
            textAnchor="middle"
            fill="#4C3B8B"
            fontSize="20"
            fontFamily="Georgia, serif"
            fontWeight="bold"
          >
            Book club
          </text>
          <text
            x="120"
            y="66"
            textAnchor="middle"
            fill="#C84B6B"
            fontSize="21"
            fontFamily="Georgia, serif"
            fontStyle="italic"
            fontWeight="bold"
          >
            babe
          </text>
        </svg>
      );

    case 'weekend-market':
      return (
        <svg viewBox="0 0 240 180" className={`w-full h-full bg-[#FFF9F2] ${className}`}>
          <rect width="240" height="180" fill="#FFF9F2" />
          {/* Tote Bag */}
          <path d="M98 76 C98 52 142 52 142 76" fill="none" stroke="#C97B63" strokeWidth="4" />
          <rect x="82" y="76" width="76" height="68" rx="6" fill="#F4DFC8" stroke="#9C6644" strokeWidth="2" />
          {/* Peonies & Baguette sticking out */}
          <ellipse cx="102" cy="72" rx="9" ry="18" fill="#E0A96D" transform="rotate(-18 102 72)" />
          <circle cx="122" cy="68" r="13" fill="#F28482" />
          <circle cx="138" cy="75" r="10" fill="#F6BD60" />
          <circle cx="110" cy="79" r="9" fill="#84A59D" />
          <text
            x="120"
            y="36"
            textAnchor="middle"
            fill="#8C3B2B"
            fontSize="17"
            fontFamily="Georgia, serif"
            fontStyle="italic"
            fontWeight="bold"
          >
            Weekend
          </text>
          <text
            x="120"
            y="162"
            textAnchor="middle"
            fill="#5C4033"
            fontSize="15"
            fontFamily="Georgia, serif"
            fontWeight="bold"
          >
            MARKET GIRL
          </text>
        </svg>
      );

    case 'candle-problem':
    case 'candle-emails':
    case 'candle-nerve':
    case 'candle-battery': {
      const labelMap = {
        'candle-problem': { top: 'SMELLS LIKE', main: 'NOT MY PROBLEM', sub: 'ANYMORE' },
        'candle-emails': { top: 'WORK FROM HOME', main: 'BURN AFTER', sub: 'READING EMAILS' },
        'candle-nerve': { top: 'CAUTION', main: 'MY LAST NERVE', sub: "OH LOOK, IT'S ON FIRE" },
        'candle-battery': { top: 'INTROVERT BLEND', main: 'SOCIAL BATTERY', sub: 'CURRENTLY AT 2%' },
      }[artworkKey];

      return (
        <svg viewBox="0 0 240 180" className={`w-full h-full bg-[#F5F2EB] ${className}`}>
          <rect width="240" height="180" fill="#EFECE4" />
          {/* Candle Jar */}
          <rect x="76" y="42" width="88" height="114" rx="8" fill="#7C4D2B" stroke="#3F2312" strokeWidth="2" />
          {/* Lid / Flame */}
          <ellipse cx="120" cy="42" rx="44" ry="7" fill="#D4A373" stroke="#3F2312" strokeWidth="1.5" />
          <path d="M120 14 Q127 25 120 34 Q113 25 120 14 Z" fill="#F59E0B" />
          {/* White Label */}
          <rect x="84" y="64" width="72" height="72" fill="#FFFDF9" stroke="#292524" strokeWidth="1.2" />
          <text x="120" y="81" textAnchor="middle" fill="#78716C" fontSize="7" fontFamily="monospace">
            {labelMap.top}
          </text>
          <text
            x="120"
            y="102"
            textAnchor="middle"
            fill="#1C1917"
            fontSize="8.5"
            fontFamily="Georgia, serif"
            fontWeight="bold"
          >
            {labelMap.main}
          </text>
          <text x="120" y="117" textAnchor="middle" fill="#44403C" fontSize="7" fontFamily="Georgia, serif">
            {labelMap.sub}
          </text>
          <text x="120" y="130" textAnchor="middle" fill="#78716C" fontSize="5.5" fontFamily="monospace">
            9 OZ HAND-POURED SOY
          </text>
        </svg>
      );
    }

    case 'portrait-royal':
    case 'portrait-couple':
    case 'portrait-home':
    case 'portrait-astro': {
      const titleMap = {
        'portrait-royal': 'THE DUKE',
        'portrait-couple': 'EST. 2026',
        'portrait-home': 'HOME SWEET HOME',
        'portrait-astro': 'ARIES PUP',
      }[artworkKey];
      const bgColor = artworkKey === 'portrait-royal' ? '#1E293B' : '#FAF7F2';
      const fgColor = artworkKey === 'portrait-royal' ? '#FDE68A' : '#334155';

      return (
        <svg viewBox="0 0 240 180" className={`w-full h-full bg-[#ECE7DE] ${className}`}>
          <rect width="240" height="180" fill="#E6DFD3" />
          {/* Gold Gallery Frame */}
          <rect x="52" y="18" width="136" height="144" fill="#B48A4E" stroke="#6B4F23" strokeWidth="2.5" />
          <rect x="64" y="30" width="112" height="120" fill={bgColor} />
          {artworkKey === 'portrait-royal' && (
            <>
              <circle cx="120" cy="76" r="22" fill="#D97706" />
              <polygon points="104,58 112,44 120,56 128,44 136,58" fill="#FACC15" />
              <path d="M88 136 Q120 100 152 136 Z" fill="#991B1B" />
            </>
          )}
          {artworkKey === 'portrait-couple' && (
            <path
              d="M95 126 C95 85 115 70 115 95 C115 70 145 85 145 126"
              fill="none"
              stroke="#1E293B"
              strokeWidth="2.5"
            />
          )}
          {artworkKey === 'portrait-home' && (
            <>
              <polygon points="82,92 120,60 158,92" fill="#C2410C" />
              <rect x="90" y="92" width="60" height="40" fill="#F8FAFC" stroke="#475569" strokeWidth="1.5" />
              <rect x="113" y="108" width="14" height="24" fill="#0F766E" />
            </>
          )}
          {artworkKey === 'portrait-astro' && (
            <>
              <circle cx="120" cy="86" r="34" fill="none" stroke="#475569" strokeDasharray="3 3" />
              <circle cx="120" cy="86" r="18" fill="#F59E0B" opacity="0.85" />
            </>
          )}
          <text
            x="120"
            y="142"
            textAnchor="middle"
            fill={fgColor}
            fontSize="9"
            fontFamily="Georgia, serif"
            fontWeight="bold"
          >
            {titleMap}
          </text>
        </svg>
      );
    }

    case 'thumb-storm':
      return (
        <svg viewBox="0 0 240 150" className={`w-full h-full bg-[#091829] ${className}`}>
          <defs>
            <linearGradient id="stormSky" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#0C2442" />
              <stop offset="100%" stopColor="#1D4ED8" />
            </linearGradient>
          </defs>
          <rect width="240" height="150" fill="url(#stormSky)" />
          {/* Lightning bolt */}
          <polygon points="56,12 42,56 58,56 44,96 76,46 58,46" fill="#38BDF8" opacity="0.85" />
          {/* Glowing cabin */}
          <polygon points="150,76 190,48 228,76" fill="#334155" />
          <rect x="158" y="76" width="62" height="48" fill="#1E293B" />
          <rect x="176" y="90" width="18" height="18" fill="#FACC15" />
          {/* Red arrow */}
          <path d="M108 106 L146 88" stroke="#EF4444" strokeWidth="5" strokeLinecap="round" />
          {/* Bold YouTube Text */}
          <text
            x="16"
            y="42"
            fill="#FFFFFF"
            fontSize="22"
            fontFamily="Chakra Petch, sans-serif"
            fontWeight="bold"
          >
            STORM
          </text>
          <text
            x="16"
            y="66"
            fill="#FACC15"
            fontSize="22"
            fontFamily="Chakra Petch, sans-serif"
            fontWeight="bold"
          >
            CABIN
          </text>
        </svg>
      );

    case 'thumb-money':
      return (
        <svg viewBox="0 0 240 150" className={`w-full h-full bg-[#0D1B12] ${className}`}>
          <rect width="120" height="150" fill="#1E293B" />
          <rect x="120" width="120" height="150" fill="#064E3B" />
          {/* Red downward arrow */}
          <path d="M22 46 L68 92 L98 76 L114 114" fill="none" stroke="#EF4444" strokeWidth="6" />
          {/* Cash stack */}
          <rect x="142" y="92" width="76" height="32" rx="4" fill="#22C55E" stroke="#14532D" strokeWidth="2" />
          <text x="180" y="114" textAnchor="middle" fill="#052E16" fontSize="16" fontWeight="bold">
            $$$
          </text>
          <rect x="126" y="16" width="102" height="52" rx="4" fill="#FACC15" />
          <text
            x="177"
            y="39"
            textAnchor="middle"
            fill="#090D0B"
            fontSize="16"
            fontFamily="Chakra Petch, sans-serif"
            fontWeight="bold"
          >
            MONEY
          </text>
          <text
            x="177"
            y="59"
            textAnchor="middle"
            fill="#DC2626"
            fontSize="16"
            fontFamily="Chakra Petch, sans-serif"
            fontWeight="bold"
          >
            LEAK
          </text>
        </svg>
      );

    case 'thumb-dinner':
      return (
        <svg viewBox="0 0 240 150" className={`w-full h-full bg-[#F59E0B] ${className}`}>
          <rect width="240" height="150" fill="#FEF3C7" />
          <rect width="120" height="150" fill="#FFFBEB" />
          <circle cx="176" cy="96" r="42" fill="#FFFFFF" stroke="#D97706" strokeWidth="3" />
          <circle cx="176" cy="96" r="24" fill="#EF4444" opacity="0.85" />
          <rect x="14" y="18" width="96" height="54" rx="8" fill="#FACC15" stroke="#111827" strokeWidth="2.5" />
          <text
            x="62"
            y="54"
            textAnchor="middle"
            fill="#111827"
            fontSize="26"
            fontFamily="Chakra Petch, sans-serif"
            fontWeight="bold"
          >
            $1
          </text>
          <text
            x="16"
            y="102"
            fill="#111827"
            fontSize="18"
            fontFamily="Chakra Petch, sans-serif"
            fontWeight="bold"
          >
            DINNER
          </text>
          <text x="16" y="122" fill="#B45309" fontSize="11" fontWeight="bold">
            CHALLENGE
          </text>
        </svg>
      );

    case 'thumb-subway':
      return (
        <svg viewBox="0 0 240 150" className={`w-full h-full bg-[#090F24] ${className}`}>
          <rect width="240" height="150" fill="#090F24" />
          {/* Tunnel perspective */}
          <ellipse cx="75" cy="94" rx="52" ry="62" fill="#1E293B" stroke="#38BDF8" strokeWidth="2.5" />
          <ellipse cx="75" cy="94" rx="30" ry="38" fill="#0284C7" opacity="0.5" />
          <rect x="134" y="18" width="94" height="58" rx="4" fill="#FACC15" />
          <text
            x="181"
            y="43"
            textAnchor="middle"
            fill="#0F172A"
            fontSize="15"
            fontFamily="Chakra Petch, sans-serif"
            fontWeight="bold"
          >
            SUBWAY
          </text>
          <text
            x="181"
            y="64"
            textAnchor="middle"
            fill="#DC2626"
            fontSize="16"
            fontFamily="Chakra Petch, sans-serif"
            fontWeight="bold"
          >
            SECRET
          </text>
        </svg>
      );

    case 'asset-tracker':
      return (
        <svg viewBox="0 0 240 150" className={`w-full h-full bg-[#091510] ${className}`}>
          <rect width="240" height="150" fill="#091510" />
          {/* Isometric Board */}
          <polygon points="120,24 182,56 182,114 120,142 58,114 58,56" fill="#1E293B" stroke="#38BDF8" strokeWidth="2" />
          <polygon points="68,62 118,86 118,128 68,104" fill="#F59E0B" opacity="0.9" />
          <polygon points="122,86 172,62 172,104 122,128" fill="#0F172A" stroke="#22FF7A" strokeWidth="1.5" />
          <circle cx="147" cy="96" r="10" fill="#22FF7A" opacity="0.8" />
        </svg>
      );

    case 'asset-sentiment':
      return (
        <svg viewBox="0 0 240 150" className={`w-full h-full bg-[#091510] ${className}`}>
          <rect width="240" height="150" fill="#091510" />
          <circle cx="120" cy="75" r="48" fill="#1E293B" stroke="#F59E0B" strokeWidth="3" />
          <circle cx="120" cy="75" r="34" fill="#0F172A" stroke="#38BDF8" strokeWidth="2" />
          <path d="M120 75 L146 52" stroke="#EF4444" strokeWidth="4" strokeLinecap="round" />
          <circle cx="120" cy="75" r="7" fill="#FACC15" />
        </svg>
      );

    case 'asset-heatmap':
      return (
        <svg viewBox="0 0 240 150" className={`w-full h-full bg-[#091510] ${className}`}>
          <rect width="240" height="150" fill="#091510" />
          <polygon points="120,34 188,68 120,102 52,68" fill="#334155" stroke="#38BDF8" strokeWidth="2" />
          <polygon points="52,68 120,102 120,124 52,90" fill="#1E293B" stroke="#38BDF8" strokeWidth="1.5" />
          <polygon points="188,68 120,102 120,124 188,90" fill="#0F172A" stroke="#38BDF8" strokeWidth="1.5" />
          <circle cx="105" cy="68" r="9" fill="#EF4444" />
          <circle cx="132" cy="64" r="9" fill="#22FF7A" />
          <circle cx="120" cy="78" r="8" fill="#FACC15" />
        </svg>
      );

    case 'asset-radar':
      return (
        <svg viewBox="0 0 240 150" className={`w-full h-full bg-[#091510] ${className}`}>
          <rect width="240" height="150" fill="#091510" />
          <polygon points="62,46 178,46 178,108 62,108" fill="#0F172A" stroke="#38BDF8" strokeWidth="2.5" />
          <circle cx="96" cy="77" r="20" fill="none" stroke="#22FF7A" strokeWidth="1.8" />
          <line x1="96" y1="77" x2="112" y2="63" stroke="#22FF7A" strokeWidth="2" />
          <rect x="128" y="60" width="38" height="10" fill="#E879F9" />
          <rect x="128" y="76" width="32" height="8" fill="#38BDF8" />
          <rect x="128" y="90" width="24" height="6" fill="#22FF7A" />
        </svg>
      );
  }
};
