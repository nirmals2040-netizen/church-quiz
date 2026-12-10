/**
 * The bush that burned but was not consumed (Exodus 3:2). A desert thorn bush, still green,
 * with tongues of flame rising through it, embers drifting up and a halo of holy light.
 */

/** A single tongue of flame: base centre x, base y, height, half-width and lean. */
function tongue(x: number, base: number, h: number, w: number, lean = 0) {
  const tip = x + lean;
  return [
    `M ${x - w} ${base}`,
    `C ${x - w * 1.05} ${base - h * 0.35}, ${tip - w * 0.55} ${base - h * 0.62}, ${tip - w * 0.1} ${base - h * 0.86}`,
    `Q ${tip} ${base - h * 1.02}, ${tip + w * 0.08} ${base - h}`,
    `C ${tip + w * 0.4} ${base - h * 0.7}, ${x + w * 1.05} ${base - h * 0.4}, ${x + w} ${base}`,
    // A rounded base, so the flame rises out of the bush rather than sitting on a line.
    `Q ${x} ${base + w * 0.9}, ${x - w} ${base}`,
    'Z',
  ].join(' ');
}

// Leaves fill a dome over the branches in an even spiral; positions are fixed so the server and
// browser agree.
const GOLDEN = Math.PI * (3 - Math.sqrt(5));
const LEAVES = Array.from({ length: 220 }, (_, i) => {
  const r = Math.sqrt((i + 0.5) / 220) * 64;
  const a = i * GOLDEN;
  return { i, x: 130 + Math.cos(a) * r * 1.38, y: 190 - Math.sin(a) * r, below: Math.sin(a) * r };
})
  .filter(p => p.below > -12)
  .map(({ i, x, y }) => ({
    x,
    y,
    rx: 6 + ((i * 7) % 4),
    ry: 3.2 + ((i * 5) % 3) * 0.6,
    rot: ((i * 47) % 180) - 90,
    shade: i % 3,
  }));

const BACK_FLAMES: [number, number, number, number, number, string][] = [
  // x, base, height, half-width, lean, animation class
  [78, 186, 92, 20, -8, 'bb-d1'],
  [104, 178, 132, 24, -4, 'bb-d2'],
  [130, 176, 158, 28, 3, 'bb-d3'],
  [158, 178, 126, 24, 6, 'bb-d4'],
  [184, 186, 88, 20, 9, 'bb-d2'],
];
const FRONT_FLAMES: [number, number, number, number, number, string][] = [
  [92, 176, 70, 12, -5, 'bb-d3'],
  [118, 168, 104, 14, -2, 'bb-d4'],
  [142, 168, 96, 14, 4, 'bb-d1'],
  [168, 176, 66, 12, 6, 'bb-d2'],
];
const CORE_FLAMES: [number, number, number, number, number, string][] = [
  [122, 166, 72, 8, -2, 'bb-d2'],
  [138, 166, 62, 7, 3, 'bb-d4'],
];

export function BurningBush({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 260 270" className={className} role="img" aria-label="The burning bush">
      <defs>
        <radialGradient id="bb-halo" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#fff4c2" stopOpacity="0.9" />
          <stop offset="40%" stopColor="#ffb347" stopOpacity="0.35" />
          <stop offset="100%" stopColor="#ff6b35" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="bb-outer" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0%" stopColor="#c62828" />
          <stop offset="45%" stopColor="#ff6b35" />
          <stop offset="100%" stopColor="#ffb347" stopOpacity="0.15" />
        </linearGradient>
        <linearGradient id="bb-mid" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0%" stopColor="#ff8c1a" />
          <stop offset="65%" stopColor="#ffc94d" />
          <stop offset="100%" stopColor="#fff1a8" stopOpacity="0.25" />
        </linearGradient>
        <linearGradient id="bb-core" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0%" stopColor="#fffbe8" />
          <stop offset="100%" stopColor="#ffe27a" stopOpacity="0.35" />
        </linearGradient>
        <filter id="bb-soft" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="5" />
        </filter>
      </defs>

      {/* Holy light behind the bush */}
      <circle cx="130" cy="140" r="122" fill="url(#bb-halo)" className="bb-halo" />

      {/* Ground, rocks and shadow */}
      <ellipse cx="130" cy="236" rx="96" ry="11" fill="#000" opacity="0.2" />
      <path d="M 44 238 Q 52 220 70 224 Q 80 216 92 228 L 96 238 Z" fill="#8a6a45" />
      <path d="M 170 238 Q 176 222 194 225 Q 208 222 216 238 Z" fill="#7a5c3b" />

      {/* Glow and flames behind the bush */}
      <g filter="url(#bb-soft)" opacity="0.75">
        {BACK_FLAMES.map(([x, b, h, w, l, c], i) => (
          <path key={`g${i}`} className={`bb-flame ${c}`} d={tongue(x, b, h * 1.05, w * 1.3, l)} fill="#ff7a1a" />
        ))}
      </g>
      {BACK_FLAMES.map(([x, b, h, w, l, c], i) => (
        <path key={`b${i}`} className={`bb-flame ${c}`} d={tongue(x, b, h, w, l)} fill="url(#bb-outer)" />
      ))}

      {/* Branches: the bush is not consumed */}
      <g stroke="#4a3220" strokeLinecap="round" fill="none">
        <path d="M 130 234 L 130 176" strokeWidth="9" />
        <path d="M 130 206 Q 104 196 84 172" strokeWidth="6" />
        <path d="M 130 200 Q 158 190 178 170" strokeWidth="6" />
        <path d="M 130 186 Q 112 164 104 136" strokeWidth="4.5" />
        <path d="M 130 182 Q 150 160 156 132" strokeWidth="4.5" />
        <path d="M 130 176 L 128 122" strokeWidth="4" />
        <path d="M 116 230 Q 106 222 100 214 M 144 230 Q 156 222 162 212" strokeWidth="5" />
        <path d="M 92 182 l -10 -4 M 168 180 l 10 -5 M 108 150 l -9 -2 M 152 148 l 9 -3" strokeWidth="2" />
      </g>

      {/* Leaves, still green in the fire */}
      <g>
        {LEAVES.map((l, i) => (
          <ellipse
            key={i}
            cx={l.x}
            cy={l.y}
            rx={l.rx}
            ry={l.ry}
            transform={`rotate(${l.rot} ${l.x} ${l.y})`}
            fill={l.shade === 0 ? '#3f7a32' : l.shade === 1 ? '#5a9a42' : '#7bb85a'}
            stroke="#2c5622"
            strokeWidth="0.6"
          />
        ))}
      </g>

      {/* Flames rising through the leaves */}
      {FRONT_FLAMES.map(([x, b, h, w, l, c], i) => (
        <path key={`f${i}`} className={`bb-flame ${c}`} d={tongue(x, b, h, w, l)} fill="url(#bb-mid)" opacity="0.92" />
      ))}
      {CORE_FLAMES.map(([x, b, h, w, l, c], i) => (
        <path key={`c${i}`} className={`bb-flame ${c}`} d={tongue(x, b, h, w, l)} fill="url(#bb-core)" />
      ))}

      {/* Rising embers */}
      {[[100, 96, 0], [130, 60, 0.6], [160, 90, 1.2], [116, 76, 1.8], [146, 52, 2.4], [86, 118, 3]].map(([x, y, d], i) => (
        <circle key={`e${i}`} className="bb-ember" cx={x} cy={y} r={i % 2 ? 2 : 2.8} fill={i % 3 ? '#ffd36b' : '#fff3c4'} style={{ animationDelay: `${d}s` }} />
      ))}
    </svg>
  );
}
