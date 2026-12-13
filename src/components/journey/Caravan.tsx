'use client';

/*
 * The people of Israel on the move, led by Moses, with the pillar of cloud by day
 * and the pillar of fire by night going before them (Exodus 13:21-22).
 * Every figure is drawn with its feet at (0, 0) and faces right, the direction of travel.
 */

type Mode = 'idle' | 'walk' | 'celebrate';

interface PersonProps {
  x: number;
  y?: number;
  scale?: number;
  robe: string;
  cloth: string;
  skin?: string;
  delay?: number;
  carry?: 'bundle' | 'jar' | 'tambourine' | 'none';
  child?: boolean;
}

const SKIN = ['#a8714a', '#8d5a3a', '#b98157', '#7a4a2e'];

function Person({ x, y = 0, scale = 1, robe, cloth, skin = SKIN[0], delay = 0, carry = 'none', child }: PersonProps) {
  const s = child ? scale * 0.72 : scale;
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`} style={{ ['--d' as string]: `${delay}s` }}>
      <ellipse cx="0" cy="1" rx="11" ry="2.6" fill="rgba(60,35,10,0.28)" />
      <g className="fig-body">
        <line className="fig-leg fig-leg-a" x1="-2.5" y1="-15" x2="-3" y2="0" stroke={skin} strokeWidth="3.4" strokeLinecap="round" />
        <line className="fig-leg fig-leg-b" x1="2.5" y1="-15" x2="3" y2="0" stroke={skin} strokeWidth="3.4" strokeLinecap="round" />
        {/* Robe with a sash and fold shading */}
        <path d="M -9.5 -13 L -6.2 -38 Q 0 -42.5 6.2 -38 L 10 -13 Q 0 -10 -9.5 -13 Z" fill={robe} />
        <path d="M 1 -39 L 4 -12.5 Q 7.5 -12.6 10 -13 L 6.2 -38 Z" fill="rgba(0,0,0,0.18)" />
        <path d="M -7.4 -27 Q 0 -25 7.6 -27.5" stroke="rgba(255,240,200,0.55)" strokeWidth="1.6" fill="none" />
        {/* Arms: hanging while walking, raised in praise when celebrating */}
        <line className="fig-arm-down" x1="4.5" y1="-35" x2="8" y2="-22" stroke={robe} strokeWidth="3.6" strokeLinecap="round" />
        <g className="fig-arms-up">
          <line x1="-4.5" y1="-36" x2="-10" y2="-52" stroke={robe} strokeWidth="3.4" strokeLinecap="round" />
          <line x1="4.5" y1="-36" x2="10" y2="-52" stroke={robe} strokeWidth="3.4" strokeLinecap="round" />
          <circle cx="-10.3" cy="-53" r="1.9" fill={skin} />
          <circle cx="10.3" cy="-53" r="1.9" fill={skin} />
          {carry === 'tambourine' && (
            <g transform="translate(11 -55)">
              <circle r="5.5" fill="#d9b26a" stroke="#7a5320" strokeWidth="1.6" />
              <circle r="1.1" cx="-3.6" cy="-3" fill="#f4e2a1" />
              <circle r="1.1" cx="3.8" cy="-2.6" fill="#f4e2a1" />
              <circle r="1.1" cx="0" cy="4.6" fill="#f4e2a1" />
            </g>
          )}
        </g>
        {/* Head and head-covering, hanging down the back */}
        <circle cx="0.8" cy="-45" r="5.8" fill={skin} />
        <path d="M -6.6 -44 Q -6 -53.6 0.8 -53.2 Q 7 -52.8 6.8 -46.5 L 3.2 -47.4 Q 0 -49.5 -3.4 -46.6 L -8 -35 L -6.2 -38.2 Z" fill={cloth} />
        <path d="M -6.4 -48 Q 0 -51.5 6.6 -48.4" stroke="rgba(0,0,0,0.25)" strokeWidth="1" fill="none" />
        {carry === 'bundle' && (
          <g>
            <ellipse cx="-9" cy="-36" rx="6.5" ry="7.5" fill="#b08455" />
            <path d="M -14 -40 Q -9 -33 -3.6 -40" stroke="#6e4d2a" strokeWidth="1.2" fill="none" />
          </g>
        )}
        {carry === 'jar' && (
          <g transform="translate(0 -56)">
            <path d="M -4.5 0 Q -6 -6 -3 -9 L 3 -9 Q 6 -6 4.5 0 Z" fill="#b5653a" />
            <rect x="-2.4" y="-11" width="4.8" height="2.4" rx="1" fill="#8e4a28" />
          </g>
        )}
      </g>
    </g>
  );
}

function Moses({ x }: { x: number }) {
  const skin = '#9c6844';
  return (
    <g transform={`translate(${x} 0) scale(1.28)`} style={{ ['--d' as string]: '0s' }}>
      <ellipse cx="0" cy="1" rx="13" ry="3" fill="rgba(60,35,10,0.32)" />
      <g className="fig-body">
        <line className="fig-leg fig-leg-a" x1="-2.5" y1="-15" x2="-3" y2="0" stroke={skin} strokeWidth="3.4" strokeLinecap="round" />
        <line className="fig-leg fig-leg-b" x1="2.5" y1="-15" x2="3" y2="0" stroke={skin} strokeWidth="3.4" strokeLinecap="round" />
        {/* Outer mantle over a pale tunic */}
        <path d="M -10.5 -12.5 L -6.8 -39 Q 0 -43.5 6.8 -39 L 10.6 -12.5 Q 0 -9.5 -10.5 -12.5 Z" fill="#e9dcc0" />
        <path d="M -10.5 -12.5 L -6.8 -39 Q -2 -42 1 -41 L -2 -11 Q -7 -11 -10.5 -12.5 Z" fill="#7b2d26" />
        <path d="M -3 -41 L -5.6 -11.4" stroke="#5a1f1a" strokeWidth="1" />
        <path d="M -7 -26.5 Q 1 -24.5 8 -27" stroke="#b8862f" strokeWidth="1.8" fill="none" />
        {/* Staff arm: forward while walking, the staff lifted high in celebration (Exodus 14:16) */}
        <g className="moses-staff-walk">
          <line x1="4.5" y1="-35" x2="11" y2="-27" stroke="#e9dcc0" strokeWidth="3.6" strokeLinecap="round" />
          <path d="M 12 6 L 15.5 -62 Q 16 -70 21 -68.5 Q 24.5 -66.5 22 -62.5" stroke="#5b3a1e" strokeWidth="2.4" fill="none" strokeLinecap="round" />
        </g>
        <g className="moses-staff-raise">
          <line x1="4.5" y1="-36" x2="10.5" y2="-55" stroke="#e9dcc0" strokeWidth="3.6" strokeLinecap="round" />
          <line x1="-4.5" y1="-36" x2="-11" y2="-52" stroke="#7b2d26" strokeWidth="3.6" strokeLinecap="round" />
          <path d="M 6 -20 L 14 -88 Q 15 -96 20 -94.5 Q 23.5 -92.5 21 -88.5" stroke="#5b3a1e" strokeWidth="2.4" fill="none" strokeLinecap="round" />
          <circle cx="10.8" cy="-56" r="2" fill={skin} />
        </g>
        <circle cx="0.8" cy="-46" r="6" fill={skin} />
        {/* White beard of an eighty-year-old (Exodus 7:7) */}
        <path d="M 1.5 -45 Q 8.6 -44 6.8 -36.5 Q 3.6 -33 -1 -38 Q -1.2 -42 1.5 -45 Z" fill="#f2efe6" />
        <path d="M -7 -45 Q -6.4 -55 0.8 -54.6 Q 7.4 -54.2 7 -47.5 L 3.4 -48.6 Q 0 -51 -3.6 -47.6 L -8.6 -34 L -6.4 -38.6 Z" fill="#efe6cf" />
        <path d="M -6.8 -49.4 Q 0 -53 6.8 -49.8" stroke="#9a7a3a" strokeWidth="1.4" fill="none" />
      </g>
    </g>
  );
}

function Sheep({ x, y = 0, delay = 0 }: { x: number; y?: number; delay?: number }) {
  return (
    <g transform={`translate(${x} ${y})`} style={{ ['--d' as string]: `${delay}s` }}>
      <ellipse cx="0" cy="1" rx="10" ry="2.2" fill="rgba(60,35,10,0.25)" />
      <g className="fig-body">
        <line className="fig-leg fig-leg-a" x1="-5" y1="-6" x2="-5.5" y2="0" stroke="#3d2b1f" strokeWidth="1.8" />
        <line className="fig-leg fig-leg-b" x1="5" y1="-6" x2="5.5" y2="0" stroke="#3d2b1f" strokeWidth="1.8" />
        <g fill="#f1ead8">
          <circle cx="-5" cy="-10" r="5" />
          <circle cx="0" cy="-12" r="5.6" />
          <circle cx="5" cy="-10" r="5" />
          <circle cx="0" cy="-8" r="5" />
        </g>
        <ellipse cx="10.5" cy="-12" rx="3.4" ry="2.6" fill="#3d2b1f" />
        <ellipse cx="9" cy="-14.2" rx="1.6" ry="0.8" fill="#3d2b1f" />
      </g>
    </g>
  );
}

/** The rolling column shared by both pillars: puffs rising and widening into a canopy at the top. */
const PUFFS = Array.from({ length: 22 }, (_, i) => ({
  i,
  cx: Math.sin(i * 1.3) * 12,
  cy: -66 - i * 15,
  r: 30 + Math.sin(i * 2.3) * 6 + (i > 17 ? (i - 17) * 9 : 0),
}));
const CANOPY = [
  { cx: -46, cy: -392, rx: 86, ry: 34 },
  { cx: 40, cy: -402, rx: 80, ry: 32 },
  { cx: 0, cy: -376, rx: 70, ry: 28 },
];

/** Pillar of cloud: a column of rolling cloud that spreads into a canopy (Psalm 105:39). */
export function PillarOfCloud() {
  return (
    <g className="pillar-cloud">
      <g filter="url(#cloudSoft)">
        <ellipse cx="0" cy="-60" rx="80" ry="18" fill="rgba(255,255,255,0.45)" />
        {PUFFS.map(({ i, cx, cy, r }) => (
          <circle
            key={i}
            className="cloud-puff"
            cx={cx}
            cy={cy}
            r={r}
            fill={i % 3 === 0 ? '#f6f8fb' : i % 3 === 1 ? '#ffffff' : '#e3e9f0'}
            style={{ animationDelay: `${-i * 0.45}s` }}
          />
        ))}
        {CANOPY.map((e, i) => (
          <ellipse key={i} {...e} fill={['#f4f7fb', '#ffffff', '#e6ecf2'][i]} />
        ))}
      </g>
      {/* Sunlit edge and soft shadow side for volume */}
      <ellipse cx="-14" cy="-230" rx="22" ry="160" fill="rgba(255,255,255,0.35)" filter="url(#cloudSoft)" />
      <ellipse cx="22" cy="-230" rx="18" ry="160" fill="rgba(150,165,185,0.22)" filter="url(#cloudSoft)" />
    </g>
  );
}

/**
 * Pillar of fire: the same rolling column as the pillar of cloud, burning by night (Exodus 13:21).
 * Red-orange outside, yellow within and a white-hot core, with a glow on the ground around it.
 */
export function PillarOfFire() {
  return (
    <g className="pillar-cloud">
      <ellipse cx="0" cy="-10" rx="340" ry="110" fill="url(#fireGroundGlow)" />
      <ellipse cx="0" cy="-240" rx="170" ry="280" fill="url(#fireAura)" />
      <g filter="url(#cloudSoft)">
        <ellipse cx="0" cy="-60" rx="80" ry="18" fill="rgba(255,140,40,0.5)" />
        {PUFFS.map(({ i, cx, cy, r }) => (
          <circle
            key={i}
            className="cloud-puff"
            cx={cx}
            cy={cy}
            r={r}
            fill={i % 3 === 0 ? '#ff6a1a' : i % 3 === 1 ? '#ff8a24' : '#e8480f'}
            style={{ animationDelay: `${-i * 0.45}s` }}
          />
        ))}
        {CANOPY.map((e, i) => (
          <ellipse key={i} {...e} fill={['#ff7a1f', '#ff9430', '#f05a14'][i]} />
        ))}
      </g>
      <g className="fire-flicker" filter="url(#cloudSoft)">
        {PUFFS.map(({ i, cx, cy, r }) => (
          <circle key={i} cx={cx * 0.8} cy={cy} r={r * 0.62} fill={i % 2 ? '#ffb347' : '#ffc857'} />
        ))}
        {CANOPY.map((e, i) => (
          <ellipse key={i} cx={e.cx * 0.8} cy={e.cy + 6} rx={e.rx * 0.6} ry={e.ry * 0.6} fill="#ffc857" />
        ))}
        {PUFFS.filter(p => p.i < 20).map(({ i, cx, cy, r }) => (
          <circle key={i} cx={cx * 0.6} cy={cy} r={r * 0.28} fill="#fff1b8" />
        ))}
      </g>
      {Array.from({ length: 10 }, (_, i) => (
        <circle
          key={i}
          className="ember"
          cx={((i * 37) % 90) - 45}
          cy={-90 - ((i * 53) % 300)}
          r={1.6 + (i % 3) * 0.6}
          fill="#ffe08a"
          style={{ animationDelay: `${-i * 0.37}s` }}
        />
      ))}
    </g>
  );
}

export function Caravan({ mode, isNight }: { mode: Mode; isNight: boolean }) {
  return (
    <g className={`caravan caravan-${mode}`}>
      <g style={{ opacity: isNight ? 0 : 1, transition: 'opacity 1.2s ease' }}>
        <g transform="translate(26 -40) scale(0.72)">
          <PillarOfCloud />
        </g>
      </g>
      <g style={{ opacity: isNight ? 1 : 0, transition: 'opacity 1.2s ease' }}>
        <g transform="translate(26 -36) scale(0.72)">
          <PillarOfFire />
        </g>
      </g>

      {/* Back row (further away, slightly smaller) */}
      <g transform="translate(0 -10) scale(0.9)">
        <Person x={-60} robe="#6f5a3e" cloth="#d8c6a0" skin={SKIN[1]} delay={0.15} carry="bundle" />
        <Sheep x={-30} delay={0.3} />
        <Person x={-4} robe="#3f5a6b" cloth="#c9b48a" skin={SKIN[2]} delay={0.4} carry="jar" />
        <Person x={22} robe="#8a3b2e" cloth="#efe0bd" skin={SKIN[3]} delay={0.05} carry="tambourine" />
        <Person x={46} robe="#5b6b3a" cloth="#d3c19a" skin={SKIN[0]} delay={0.25} />
      </g>

      {/* Front row */}
      <Sheep x={-78} y={4} delay={0.1} />
      <Person x={-52} y={4} robe="#9a7b4f" cloth="#e8dcc0" skin={SKIN[2]} delay={0.35} carry="bundle" />
      <Person x={-30} y={5} robe="#5e4a6e" cloth="#ddd0b2" skin={SKIN[0]} delay={0.2} child />
      <Person x={-14} y={4} robe="#b06a3a" cloth="#f1e6cc" skin={SKIN[1]} delay={0.45} />
      <Person x={10} y={5} robe="#40604e" cloth="#d9c8a2" skin={SKIN[3]} delay={0.1} />
      <Moses x={44} />
    </g>
  );
}
