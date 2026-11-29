import React from 'react';
import { TimeOfDay } from '../../../domain/timeOfDay';

/**
 * Building blocks for the regional wallpapers (viewBox 1600 × 900, horizon near y = 560).
 * Everything is simple vector shapes; movement is CSS (index.css, "scene-*" classes).
 * Drifting items get a negative animation delay so a paused scene still looks complete.
 */

export const W = 1600;
export const H = 900;

/** A filled hill ridge from left to right edge, closed at the bottom. Deterministic. */
export function ridge(baseY: number, amp: number, waves: number, phase = 0): string {
  const pts: string[] = [];
  for (let x = -60; x <= W + 60; x += 40) {
    const t = x / W;
    const y = baseY - amp * (0.6 * Math.sin(t * Math.PI * waves + phase) + 0.4 * Math.sin(t * Math.PI * waves * 2.3 + phase * 1.7));
    pts.push(`${x},${y.toFixed(1)}`);
  }
  return `M-60,${H} L${pts.join(' L')} L${W + 60},${H} Z`;
}

export const Hill: React.FC<{ d: string; fill: string; opacity?: number }> = ({ d, fill, opacity = 1 }) => <path d={d} fill={fill} opacity={opacity} />;

const SKY: Record<TimeOfDay, [string, string, string]> = {
  dawn: ['#8DB4DA', '#F7C9A9', '#FCE7C8'],
  day: ['#6FAEE0', '#A9D3F1', '#E4F2FB'],
  evening: ['#2E2A5E', '#B3507A', '#F4A15A'],
  night: ['#081129', '#13234A', '#223763']
};

export const Sky: React.FC<{ tod: TimeOfDay; id: string }> = ({ tod, id }) => (
  <>
    <defs>
      <linearGradient id={`${id}-sky`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor={SKY[tod][0]} />
        <stop offset="0.6" stopColor={SKY[tod][1]} />
        <stop offset="1" stopColor={SKY[tod][2]} />
      </linearGradient>
    </defs>
    <rect width={W} height={H} fill={`url(#${id}-sky)`} />
  </>
);

/** Sun (dawn, day, evening) or moon and stars (night). */
export const SunMoon: React.FC<{ tod: TimeOfDay; x?: number }> = ({ tod, x = 1180 }) => {
  if (tod === 'night') {
    const stars = Array.from({ length: 60 }, (_, i) => ({ x: (i * 263) % W, y: 30 + ((i * 137) % 360), r: i % 7 === 0 ? 2.2 : 1.3, d: (i % 5) * 0.6 }));
    return (
      <g>
        {stars.map((s, i) => <circle key={i} cx={s.x} cy={s.y} r={s.r} fill="#FFFFFF" className="scene-twinkle" style={{ animationDelay: `-${s.d}s` }} />)}
        <circle cx={x} cy={150} r={46} fill="#F5F1DC" />
        <circle cx={x + 18} cy={138} r={42} fill="#13234A" opacity={0.85} />
      </g>
    );
  }
  const y = tod === 'day' ? 140 : 420;
  const color = tod === 'day' ? '#FFF4C2' : '#FFC27A';
  return (
    <g>
      <circle cx={x} cy={y} r={120} fill={color} opacity={0.25} />
      <circle cx={x} cy={y} r={62} fill={color} />
    </g>
  );
};

const Cloud: React.FC<{ x: number; y: number; s: number; fill: string }> = ({ x, y, s, fill }) => (
  <g transform={`translate(${x},${y}) scale(${s})`} fill={fill}>
    <ellipse cx={0} cy={0} rx={70} ry={26} />
    <ellipse cx={-45} cy={8} rx={48} ry={20} />
    <ellipse cx={50} cy={6} rx={55} ry={22} />
    <ellipse cx={10} cy={-18} rx={42} ry={24} />
  </g>
);

export const Clouds: React.FC<{ tod: TimeOfDay; n?: number; top?: number; speed?: number; fill?: string }> = ({ tod, n = 5, top = 80, speed = 160, fill }) => {
  const color = fill ?? (tod === 'night' ? '#2C3E66' : tod === 'evening' ? '#E9A3A0' : '#FFFFFF');
  return (
    <g opacity={tod === 'night' ? 0.6 : 0.85}>
      {Array.from({ length: n }, (_, i) => (
        <g key={i} className="scene-drift" style={{ animationDuration: `${speed + i * 23}s`, animationDelay: `-${(i * 0.37 % 1) * (speed + i * 23)}s` }}>
          <Cloud x={0} y={top + ((i * 71) % 220)} s={0.6 + ((i * 13) % 7) / 10} fill={color} />
        </g>
      ))}
    </g>
  );
};

export const Birds: React.FC<{ y: number; n?: number; color?: string }> = ({ y, n = 4, color = '#2B2B3A' }) => (
  <g className="scene-fly" style={{ animationDuration: '60s', animationDelay: '-18s' }}>
    {Array.from({ length: n }, (_, i) => (
      <path key={i} d={`M${i * 34},${y + (i % 2) * 14} q10,-10 20,0 q10,-10 20,0`} fill="none" stroke={color} strokeWidth={3} strokeLinecap="round" />
    ))}
  </g>
);

export const Water: React.FC<{ y: number; top: string; bottom: string; lines?: number }> = ({ y, top, bottom, lines = 9 }) => (
  <g>
    <defs>
      <linearGradient id={`water-${y}`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor={top} />
        <stop offset="1" stopColor={bottom} />
      </linearGradient>
    </defs>
    <rect x={0} y={y} width={W} height={H - y} fill={`url(#water-${y})`} />
    {Array.from({ length: lines }, (_, i) => (
      <line key={i} x1={(i * 197) % 1400 + 40} x2={(i * 197) % 1400 + 140 + (i % 3) * 40} y1={y + 24 + i * ((H - y - 40) / lines)} y2={y + 24 + i * ((H - y - 40) / lines)}
        stroke="#FFFFFF" strokeWidth={3} strokeLinecap="round" className="scene-shimmer" style={{ animationDelay: `-${i * 0.7}s` }} />
    ))}
  </g>
);

export const Mist: React.FC<{ y: number; opacity?: number }> = ({ y, opacity = 0.7 }) => (
  <g className="scene-mist" opacity={opacity}>
    <ellipse cx={400} cy={y} rx={520} ry={40} fill="#FFFFFF" opacity={0.55} />
    <ellipse cx={1150} cy={y + 30} rx={600} ry={46} fill="#FFFFFF" opacity={0.45} />
  </g>
);

export const Palm: React.FC<{ x: number; y: number; s?: number; c?: string }> = ({ x, y, s = 1, c = '#1F4D2B' }) => (
  <g transform={`translate(${x},${y}) scale(${s})`}>
    <path d="M0,0 C6,-70 2,-150 14,-230" stroke="#4A3423" strokeWidth={10} fill="none" />
    {/* The CSS animation sets `transform`, so the position lives on an outer group */}
    <g transform="translate(14,-230)">
      <g className="scene-sway" fill={c}>
        <path d="M0,0 C-40,-30 -90,-20 -120,10 C-80,-10 -40,-6 0,0Z" />
        <path d="M0,0 C40,-30 90,-20 120,10 C80,-10 40,-6 0,0Z" />
        <path d="M0,0 C-20,-50 -60,-70 -90,-60 C-50,-50 -24,-30 0,0Z" />
        <path d="M0,0 C20,-50 60,-70 90,-60 C50,-50 24,-30 0,0Z" />
        <path d="M0,0 C-6,-40 6,-80 10,-90 C14,-60 8,-30 0,0Z" />
      </g>
    </g>
  </g>
);

export const Pine: React.FC<{ x: number; y: number; s?: number; c?: string }> = ({ x, y, s = 1, c = '#1E4636' }) => (
  <g transform={`translate(${x},${y}) scale(${s})`} fill={c}>
    <rect x={-5} y={-20} width={10} height={20} fill="#3B2A1E" />
    <polygon points="0,-150 -34,-80 34,-80" />
    <polygon points="0,-115 -44,-40 44,-40" />
    <polygon points="0,-80 -54,-15 54,-15" />
  </g>
);

export const RoundTree: React.FC<{ x: number; y: number; s?: number; c?: string }> = ({ x, y, s = 1, c = '#2F5D34' }) => (
  <g transform={`translate(${x},${y}) scale(${s})`}>
    <rect x={-7} y={-60} width={14} height={60} fill="#4A3423" />
    <g className="scene-sway" fill={c}>
      <circle cx={0} cy={-95} r={52} />
      <circle cx={-40} cy={-70} r={36} />
      <circle cx={42} cy={-72} r={38} />
    </g>
  </g>
);

export const Hut: React.FC<{ x: number; y: number; s?: number; wall?: string; roof?: string }> = ({ x, y, s = 1, wall = '#C9A27A', roof = '#7A5530' }) => (
  <g transform={`translate(${x},${y}) scale(${s})`}>
    <rect x={-40} y={-50} width={80} height={50} fill={wall} />
    <polygon points="-56,-48 0,-92 56,-48" fill={roof} />
    <rect x={-10} y={-30} width={20} height={30} fill="#4A3423" />
  </g>
);

export const Boat: React.FC<{ x: number; y: number; s?: number; c?: string; sail?: string }> = ({ x, y, s = 1, c = '#5A3A22', sail }) => (
  <g transform={`translate(${x},${y}) scale(${s})`}>
    <g className="scene-bob">
      <path d="M-80,0 Q0,30 80,0 L64,-10 L-64,-10Z" fill={c} />
      {sail && <><line x1={0} y1={-10} x2={0} y2={-120} stroke="#3B2A1E" strokeWidth={4} /><path d="M2,-118 Q50,-70 4,-20Z" fill={sail} /></>}
      {!sail && <path d="M-40,-10 Q-20,-36 0,-36 Q20,-36 40,-10Z" fill="#8B6A43" />}
    </g>
  </g>
);

export const PrayerFlags: React.FC<{ x1: number; y1: number; x2: number; y2: number }> = ({ x1, y1, x2, y2 }) => {
  const colors = ['#2563EB', '#F8FAFC', '#DC2626', '#16A34A', '#EAB308'];
  const n = 14;
  return (
    <g>
      <path d={`M${x1},${y1} Q${(x1 + x2) / 2},${Math.max(y1, y2) + 50} ${x2},${y2}`} stroke="#5B4636" strokeWidth={2} fill="none" />
      {Array.from({ length: n }, (_, i) => {
        const t = (i + 0.5) / n;
        const px = (1 - t) ** 2 * x1 + 2 * (1 - t) * t * ((x1 + x2) / 2) + t * t * x2;
        const py = (1 - t) ** 2 * y1 + 2 * (1 - t) * t * (Math.max(y1, y2) + 50) + t * t * y2;
        return <rect key={i} x={px - 9} y={py} width={18} height={24} fill={colors[i % colors.length]} className="scene-flutter" style={{ animationDelay: `-${i * 0.3}s` }} />;
      })}
    </g>
  );
};

export const Waterfall: React.FC<{ x: number; top: number; bottom: number; w?: number }> = ({ x, top, bottom, w = 70 }) => (
  <g>
    <rect x={x - w / 2} y={top} width={w} height={bottom - top} fill="#DDEFF5" opacity={0.9} />
    {Array.from({ length: 6 }, (_, i) => (
      <line key={i} x1={x - w / 2 + 8 + i * ((w - 16) / 5)} x2={x - w / 2 + 8 + i * ((w - 16) / 5)} y1={top} y2={bottom}
        stroke="#FFFFFF" strokeWidth={4} strokeDasharray="18 22" className="scene-fall" style={{ animationDelay: `-${i * 0.2}s` }} />
    ))}
    <ellipse cx={x} cy={bottom} rx={w * 1.4} ry={18} fill="#FFFFFF" opacity={0.7} className="scene-mist" />
  </g>
);

/** Stepped temple tower (gopuram), tapering upward. */
export const Gopuram: React.FC<{ x: number; y: number; s?: number; c?: string }> = ({ x, y, s = 1, c = '#B7793E' }) => (
  <g transform={`translate(${x},${y}) scale(${s})`} fill={c}>
    {Array.from({ length: 7 }, (_, i) => {
      const w = 160 - i * 18, h = 34;
      return <rect key={i} x={-w / 2} y={-(i + 1) * h} width={w} height={h - 3} />;
    })}
    <path d="M-40,-238 Q0,-290 40,-238Z" />
    <rect x={-22} y={-60} width={44} height={60} fill="#3B2A1E" />
  </g>
);

/** North Indian temple spire (shikhara) with a flag. */
export const Shikhara: React.FC<{ x: number; y: number; s?: number; c?: string }> = ({ x, y, s = 1, c = '#C47A3A' }) => (
  <g transform={`translate(${x},${y}) scale(${s})`}>
    <rect x={-70} y={-70} width={140} height={70} fill={c} />
    <path d="M-55,-70 C-50,-170 -20,-230 0,-250 C20,-230 50,-170 55,-70Z" fill={c} />
    <line x1={0} y1={-250} x2={0} y2={-300} stroke="#5B3A1E" strokeWidth={3} />
    <path d="M0,-300 L36,-290 L0,-280Z" fill="#F97316" className="scene-flutter" />
  </g>
);

export const Stupa: React.FC<{ x: number; y: number; s?: number }> = ({ x, y, s = 1 }) => (
  <g transform={`translate(${x},${y}) scale(${s})`}>
    <rect x={-70} y={-24} width={140} height={24} fill="#E7E2D6" />
    <path d="M-60,-24 Q0,-120 60,-24Z" fill="#F4F1E8" />
    <rect x={-14} y={-130} width={28} height={30} fill="#D4A017" />
    <polygon points="0,-200 -12,-130 12,-130" fill="#D4A017" />
  </g>
);

export const Charminar: React.FC<{ x: number; y: number; s?: number; c?: string }> = ({ x, y, s = 1, c = '#C9A57B' }) => (
  <g transform={`translate(${x},${y}) scale(${s})`} fill={c}>
    <rect x={-110} y={-140} width={220} height={140} />
    <path d="M-60,0 L-60,-70 Q0,-130 60,-70 L60,0Z" fill="#7C5A3A" />
    {[-110, 110].map(mx => (
      <g key={mx}>
        <rect x={mx - 14} y={-280} width={28} height={280} />
        <ellipse cx={mx} cy={-282} rx={18} ry={22} />
        <rect x={mx - 2} y={-320} width={4} height={30} />
      </g>
    ))}
    <rect x={-110} y={-160} width={220} height={20} />
  </g>
);

export const PalaceDomes: React.FC<{ x: number; y: number; s?: number; c?: string }> = ({ x, y, s = 1, c = '#E2C9A0' }) => (
  <g transform={`translate(${x},${y}) scale(${s})`} fill={c}>
    <rect x={-220} y={-110} width={440} height={110} />
    {Array.from({ length: 7 }, (_, i) => <path key={i} d={`M${-200 + i * 66},0 L${-200 + i * 66},-60 Q${-167 + i * 66},-95 ${-134 + i * 66},-60 L${-134 + i * 66},0Z`} fill="#8C6A44" opacity={0.5} />)}
    <rect x={-40} y={-200} width={80} height={90} />
    <path d="M-50,-200 Q0,-290 50,-200Z" fill="#C79A53" />
    {[-190, 190].map(dx => (
      <g key={dx}>
        <rect x={dx - 22} y={-170} width={44} height={60} />
        <path d={`M${dx - 28},-170 Q${dx},-225 ${dx + 28},-170Z`} fill="#C79A53" />
      </g>
    ))}
  </g>
);

export const Fort: React.FC<{ x: number; y: number; s?: number; c?: string }> = ({ x, y, s = 1, c = '#6B5A48' }) => (
  <g transform={`translate(${x},${y}) scale(${s})`} fill={c}>
    <rect x={-200} y={-50} width={400} height={50} />
    {Array.from({ length: 11 }, (_, i) => <rect key={i} x={-200 + i * 38} y={-64} width={20} height={16} />)}
    {[-200, 0, 200].map(bx => <rect key={bx} x={bx - 26} y={-90} width={52} height={90} rx={6} />)}
  </g>
);

export const Bhunga: React.FC<{ x: number; y: number; s?: number }> = ({ x, y, s = 1 }) => (
  <g transform={`translate(${x},${y}) scale(${s})`}>
    <rect x={-46} y={-56} width={92} height={56} rx={10} fill="#F2E6D3" />
    <polygon points="-58,-52 0,-120 58,-52" fill="#9C7A4F" />
    <rect x={-12} y={-34} width={24} height={34} fill="#B91C1C" />
    <circle cx={-28} cy={-28} r={5} fill="#EAB308" /><circle cx={28} cy={-28} r={5} fill="#EAB308" />
  </g>
);

export const Camel: React.FC<{ x: number; y: number; s?: number; c?: string }> = ({ x, y, s = 1, c = '#7A5A3A' }) => (
  <g transform={`translate(${x},${y}) scale(${s})`} fill={c}>
    <path d="M-60,-60 Q-40,-110 -10,-70 Q10,-110 40,-66 L60,-66 L74,-100 L92,-100 L90,-86 L78,-60 L70,-40 L-60,-40Z" />
    {[-50, -30, 40, 58].map(lx => <rect key={lx} x={lx} y={-42} width={8} height={42} />)}
  </g>
);

export const Cottage: React.FC<{ x: number; y: number; s?: number }> = ({ x, y, s = 1 }) => (
  <g transform={`translate(${x},${y}) scale(${s})`}>
    <rect x={-80} y={-70} width={160} height={70} fill="#EDE3CF" />
    <polygon points="-96,-68 0,-140 96,-68" fill="#6B4E34" />
    <rect x={40} y={-150} width={18} height={40} fill="#7A4A32" />
    <rect x={-60} y={-50} width={30} height={26} fill="#9BB7D4" /><rect x={30} y={-50} width={30} height={26} fill="#9BB7D4" />
    <rect x={-12} y={-40} width={24} height={40} fill="#5B3A22" />
  </g>
);

export const Houseboat: React.FC<{ x: number; y: number; s?: number }> = ({ x, y, s = 1 }) => (
  <g transform={`translate(${x},${y}) scale(${s})`}>
    <g className="scene-bob">
      <path d="M-170,-6 Q-190,-30 -200,-40 Q0,20 200,-40 Q190,-30 170,-6Z" fill="#5A3A22" />
      <path d="M-120,-20 Q-110,-80 0,-86 Q110,-80 120,-20Z" fill="#C8A465" />
      <path d="M-100,-30 Q-90,-66 0,-70 Q90,-66 100,-30Z" fill="#8C6A3A" opacity={0.5} />
    </g>
  </g>
);

export const StiltHouse: React.FC<{ x: number; y: number; s?: number }> = ({ x, y, s = 1 }) => (
  <g transform={`translate(${x},${y}) scale(${s})`}>
    {[-40, -10, 20, 40].map(px => <rect key={px} x={px} y={-40} width={6} height={40} fill="#5B4636" />)}
    <rect x={-50} y={-90} width={100} height={52} fill="#D9C3A0" />
    <polygon points="-62,-88 0,-130 62,-88" fill="#8A6A44" />
  </g>
);

export const Morung: React.FC<{ x: number; y: number; s?: number }> = ({ x, y, s = 1 }) => (
  <g transform={`translate(${x},${y}) scale(${s})`}>
    <rect x={-80} y={-60} width={160} height={60} fill="#8A6A44" />
    <path d="M-100,-56 L-30,-150 L100,-56Z" fill="#B08B55" />
    <path d="M-34,-150 L-50,-176 M-26,-150 L-10,-176" stroke="#3B2A1E" strokeWidth={5} />
  </g>
);

export const Hornbill: React.FC<{ y: number }> = ({ y }) => (
  <g className="scene-fly" style={{ animationDuration: '45s', animationDelay: '-12s' }}>
    <g transform={`translate(0,${y})`}>
      <path d="M0,0 Q40,-40 90,-10 Q40,-20 0,0Z" fill="#1F2937" />
      <path d="M0,0 Q40,40 90,10 Q40,20 0,0Z" fill="#1F2937" />
      <ellipse cx={40} cy={0} rx={34} ry={12} fill="#111827" />
      <path d="M72,-4 L118,2 L72,8Z" fill="#F59E0B" />
      <path d="M8,0 L-30,-6 L-30,6Z" fill="#F8FAFC" />
    </g>
  </g>
);

export const Ghats: React.FC<{ x: number; y: number; w: number; c?: string }> = ({ x, y, w, c = '#C9A27A' }) => (
  <g>
    {Array.from({ length: 6 }, (_, i) => <rect key={i} x={x - i * 10} y={y + i * 16} width={w + i * 20} height={16} fill={c} opacity={1 - i * 0.07} />)}
  </g>
);

export const Diyas: React.FC<{ y: number; n?: number }> = ({ y, n = 9 }) => (
  <g>
    {Array.from({ length: n }, (_, i) => (
      <g key={i} transform={`translate(${120 + i * 160 + (i % 2) * 40},${y + (i % 3) * 30})`}>
        <path d="M-14,0 Q0,12 14,0Z" fill="#B45309" />
        <ellipse cx={0} cy={-8} rx={5} ry={10} fill="#FDBA4D" className="scene-flicker" style={{ animationDelay: `-${i * 0.3}s` }} />
      </g>
    ))}
  </g>
);

/** Curved rows across a hill (tea bushes, paddy terraces). */
export const Rows: React.FC<{ y: number; n: number; gap: number; c: string; opacity?: number }> = ({ y, n, gap, c, opacity = 0.5 }) => (
  <g stroke={c} strokeWidth={8} fill="none" strokeLinecap="round" opacity={opacity}>
    {Array.from({ length: n }, (_, i) => <path key={i} d={`M-40,${y + i * gap} Q800,${y + i * gap - 50} 1640,${y + i * gap}`} />)}
  </g>
);

export const Phumdis: React.FC<{ y: number }> = ({ y }) => (
  <g fill="#6E8F3A">
    {[[200, 0, 90], [520, 30, 60], [820, 10, 110], [1150, 40, 70], [1400, 5, 85]].map(([x, dy, r], i) => (
      <ellipse key={i} cx={x} cy={y + dy} rx={r} ry={r / 5} opacity={0.9} />
    ))}
  </g>
);

export const Snowpeaks: React.FC<{ base: number }> = ({ base }) => (
  <g>
    <polygon points={`200,${base} 560,${base - 330} 900,${base}`} fill="#8EA3BF" />
    <polygon points={`620,${base} 1020,${base - 430} 1420,${base}`} fill="#7C93B2" />
    <polygon points={`1100,${base} 1380,${base - 280} 1660,${base}`} fill="#93A8C3" />
    <polygon points={`560,${base - 330} 500,${base - 260} 540,${base - 270} 580,${base - 240} 620,${base - 270}`} fill="#F8FAFC" />
    <polygon points={`1020,${base - 430} 950,${base - 340} 990,${base - 355} 1030,${base - 320} 1080,${base - 350}`} fill="#F8FAFC" />
    <polygon points={`1380,${base - 280} 1335,${base - 225} 1370,${base - 232} 1410,${base - 215}`} fill="#F8FAFC" />
  </g>
);
