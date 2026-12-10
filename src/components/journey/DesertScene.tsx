/*
 * The wilderness, drawn west to east: Egypt and the Nile, the Passover houses,
 * the parted Red Sea and Mount Sinai wrapped in smoke (Exodus 1-20).
 * Coordinates are in a 1600 x 900 view box shared with JourneyMap.
 */

export const VIEW_W = 1600;
export const VIEW_H = 900;

export const JOURNEY_PATH =
  'M 60 790 C 160 760 200 700 270 690 C 380 675 460 600 560 600 C 660 600 700 720 820 720 C 940 720 980 610 1110 610 C 1230 610 1300 540 1420 520';

export const CHECKPOINTS = [
  { x: 270, y: 690, place: 'The Burning Bush' },
  { x: 560, y: 600, place: 'The Nile of Egypt' },
  { x: 820, y: 720, place: 'Passover Night' },
  { x: 1110, y: 610, place: 'Through the Red Sea' },
  { x: 1420, y: 520, place: 'Mount Sinai' },
];

const FAR_HILLS =
  'M 0 470 L 80 448 L 160 462 L 240 440 L 330 458 L 420 446 L 520 466 L 640 450 L 760 470 L 880 452 L 1000 468 L 1100 455 L 1200 470 V 520 H 0 Z';
const SINAI =
  'M 1150 640 L 1196 548 L 1228 520 L 1262 462 L 1296 440 L 1324 392 L 1352 378 L 1384 318 L 1404 300 L 1428 252 L 1442 236 L 1458 248 L 1472 244 L 1496 286 L 1520 300 L 1548 344 L 1574 352 L 1600 384 V 640 Z';
const PYRAMIDS = [
  { l: 110, r: 330, apex: [220, 365], base: 488 },
  { l: 300, r: 440, apex: [370, 412], base: 490 },
  { l: 40, r: 130, apex: [85, 442], base: 490 },
];
const SEA = 'M 1010 500 L 1200 495 L 1300 900 L 900 900 Z';

// Deterministic star field so server and client render the same sky.
const STARS = (() => {
  const out: { x: number; y: number; r: number; d: number }[] = [];
  let seed = 7;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  while (out.length < 110) {
    const x = rand() * VIEW_W;
    const y = rand() * 430;
    if (x > 1240 && y > 210) continue; // behind Sinai
    out.push({ x, y, r: rand() < 0.12 ? 1.9 : 0.6 + rand() * 0.9, d: rand() * 4 });
  }
  return out;
})();

function Palm({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path d="M 0 0 Q -3 -22 4 -46" stroke="#6b4a2b" strokeWidth="3.4" fill="none" />
      <g fill="#3f6b35" className="palm-sway">
        <path d="M 4 -46 Q -14 -52 -26 -40 Q -12 -47 4 -44 Z" />
        <path d="M 4 -46 Q 22 -54 32 -40 Q 18 -47 4 -44 Z" />
        <path d="M 4 -46 Q -6 -62 -20 -62 Q -6 -55 4 -45 Z" />
        <path d="M 4 -46 Q 14 -64 28 -60 Q 14 -55 4 -45 Z" />
        <path d="M 4 -46 Q 4 -60 2 -68 Q 8 -58 5 -45 Z" />
      </g>
    </g>
  );
}

function MudHouse({ x, y, w = 56, h = 34, night }: { x: number; y: number; w?: number; h?: number; night: boolean }) {
  const doorX = x + w * 0.38;
  return (
    <g>
      <rect x={x} y={y - h} width={w} height={h} fill="#c39a68" />
      <rect x={x} y={y - h} width={w} height={4} fill="#a27b4c" />
      <rect x={x + w * 0.72} y={y - h} width={w * 0.28} height={h} fill="rgba(0,0,0,0.14)" />
      {/* Blood of the lamb on the two doorposts and the lintel (Exodus 12:7) */}
      <rect x={doorX - 3} y={y - 25} width={18} height={4} fill="#8f1414" />
      <rect x={doorX - 3} y={y - 25} width={3.4} height={25} fill="#8f1414" />
      <rect x={doorX + 11.6} y={y - 25} width={3.4} height={25} fill="#8f1414" />
      <rect x={doorX + 0.4} y={y - 21} width={11.2} height={21} fill={night ? '#f2a03a' : '#3b2614'} style={{ transition: 'fill 1.2s' }} />
      <rect x={x + w * 0.76} y={y - h + 10} width={7} height={6} fill={night ? '#ffbd57' : '#3b2614'} style={{ transition: 'fill 1.2s' }} />
    </g>
  );
}

function Tent({ x, y, s = 1, fill = '#7a5a3a' }: { x: number; y: number; s?: number; fill?: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path d="M -22 0 L 0 -24 L 26 0 Z" fill={fill} />
      <path d="M 0 -24 L 26 0 L 8 0 Z" fill="rgba(0,0,0,0.22)" />
      <path d="M -4 0 L 0 -12 L 4 0 Z" fill="#2b1c10" />
      <line x1="0" y1="-24" x2="0" y2="-29" stroke="#4a3320" strokeWidth="1.6" />
    </g>
  );
}

export function DesertDefs() {
  return (
    <defs>
      <linearGradient id="skyDay" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#4f9fd6" />
        <stop offset="0.55" stopColor="#a8d3ea" />
        <stop offset="0.9" stopColor="#f5e2b8" />
        <stop offset="1" stopColor="#f7d9a0" />
      </linearGradient>
      <linearGradient id="skyNight" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#03061a" />
        <stop offset="0.55" stopColor="#101a44" />
        <stop offset="0.92" stopColor="#3a2f5c" />
        <stop offset="1" stopColor="#5a3b52" />
      </linearGradient>
      <radialGradient id="sunGlow">
        <stop offset="0" stopColor="#fffbe6" />
        <stop offset="0.25" stopColor="#fff1b8" stopOpacity="0.95" />
        <stop offset="1" stopColor="#ffe08a" stopOpacity="0" />
      </radialGradient>
      <radialGradient id="moonGlow">
        <stop offset="0" stopColor="#f3f0ff" stopOpacity="0.55" />
        <stop offset="1" stopColor="#c9c6ff" stopOpacity="0" />
      </radialGradient>
      <linearGradient id="duneBack" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#ecc98f" />
        <stop offset="1" stopColor="#d9ae6d" />
      </linearGradient>
      <linearGradient id="duneMid" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#e7bd7b" />
        <stop offset="0.5" stopColor="#d6a560" />
        <stop offset="1" stopColor="#c48f4c" />
      </linearGradient>
      <linearGradient id="duneFront" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#dcab64" />
        <stop offset="1" stopColor="#b47b3d" />
      </linearGradient>
      <linearGradient id="sinaiRock" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#9b6847" />
        <stop offset="0.5" stopColor="#7c4f35" />
        <stop offset="1" stopColor="#5a3726" />
      </linearGradient>
      <linearGradient id="pyramidLit" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stopColor="#ecd09a" />
        <stop offset="1" stopColor="#d7b277" />
      </linearGradient>
      <linearGradient id="nile" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stopColor="#3f7fa6" />
        <stop offset="0.45" stopColor="#3f7fa6" />
        <stop offset="0.72" stopColor="#7d1f1a" />
        <stop offset="0.9" stopColor="#9b1d17" />
        <stop offset="1" stopColor="#9b1d17" stopOpacity="0" />
      </linearGradient>
      <linearGradient id="seaDeep" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#3a86a8" />
        <stop offset="0.5" stopColor="#1f5f86" />
        <stop offset="1" stopColor="#12405f" />
      </linearGradient>
      <linearGradient id="waterWall" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#bfeaf3" />
        <stop offset="0.35" stopColor="#4fa3c4" />
        <stop offset="1" stopColor="#1b5578" />
      </linearGradient>
      <radialGradient id="fireGroundGlow">
        <stop offset="0" stopColor="#ffb347" stopOpacity="0.55" />
        <stop offset="0.5" stopColor="#ff7a1a" stopOpacity="0.2" />
        <stop offset="1" stopColor="#ff7a1a" stopOpacity="0" />
      </radialGradient>
      <radialGradient id="fireAura">
        <stop offset="0" stopColor="#ffb347" stopOpacity="0.45" />
        <stop offset="1" stopColor="#ff5a00" stopOpacity="0" />
      </radialGradient>
      <linearGradient id="fireOuter" x1="0" y1="1" x2="0" y2="0">
        <stop offset="0" stopColor="#ff4b0f" />
        <stop offset="0.5" stopColor="#ff7b1c" />
        <stop offset="0.85" stopColor="#c2260c" stopOpacity="0.7" />
        <stop offset="1" stopColor="#7a1206" stopOpacity="0" />
      </linearGradient>
      <linearGradient id="fireMid" x1="0" y1="1" x2="0" y2="0">
        <stop offset="0" stopColor="#ffe28a" />
        <stop offset="0.6" stopColor="#ffab2e" />
        <stop offset="1" stopColor="#ff6a00" stopOpacity="0" />
      </linearGradient>
      <radialGradient id="bushFire">
        <stop offset="0" stopColor="#fff2b0" />
        <stop offset="0.5" stopColor="#ff9c2a" />
        <stop offset="1" stopColor="#ff4b0f" stopOpacity="0" />
      </radialGradient>
      <radialGradient id="stoneMarker" cx="0.35" cy="0.3">
        <stop offset="0" stopColor="#f3e3c2" />
        <stop offset="0.6" stopColor="#c9ab7c" />
        <stop offset="1" stopColor="#8c6c44" />
      </radialGradient>
      <radialGradient id="goldMarker" cx="0.35" cy="0.3">
        <stop offset="0" stopColor="#fff6c4" />
        <stop offset="0.55" stopColor="#f2c14e" />
        <stop offset="1" stopColor="#a8741a" />
      </radialGradient>
      <radialGradient id="sealedMarker" cx="0.35" cy="0.3">
        <stop offset="0" stopColor="#b9b4ab" />
        <stop offset="0.6" stopColor="#8a857c" />
        <stop offset="1" stopColor="#58544e" />
      </radialGradient>
      <pattern id="ripples" width="64" height="16" patternUnits="userSpaceOnUse">
        <path d="M 0 11 Q 16 4 32 11 T 64 11" stroke="rgba(120,78,30,0.16)" strokeWidth="1.3" fill="none" />
      </pattern>
      <filter id="grain" x="0" y="0" width="100%" height="100%">
        <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" stitchTiles="stitch" />
        <feColorMatrix type="matrix" values="0 0 0 0 0.35  0 0 0 0 0.22  0 0 0 0 0.08  0.9 0 0 0 -0.38" />
      </filter>
      <filter id="softBlur" x="-50%" y="-20%" width="200%" height="140%">
        <feGaussianBlur stdDeviation="3.5" />
      </filter>
      <filter id="cloudSoft" x="-60%" y="-30%" width="220%" height="160%">
        <feTurbulence type="fractalNoise" baseFrequency="0.03" numOctaves="3" seed="4" result="n" />
        <feDisplacementMap in="SourceGraphic" in2="n" scale="18" result="d" />
        <feGaussianBlur in="d" stdDeviation="4" />
      </filter>
      <filter id="haze" x="-20%" y="-20%" width="140%" height="140%">
        <feGaussianBlur stdDeviation="1.4" />
      </filter>
      <filter id="glow" x="-100%" y="-100%" width="300%" height="300%">
        <feGaussianBlur stdDeviation="6" result="b" />
        <feMerge>
          <feMergeNode in="b" />
          <feMergeNode in="SourceGraphic" />
        </feMerge>
      </filter>
      <clipPath id="seaClip">
        <path d={SEA} />
      </clipPath>
      <mask id="seaParting">
        <rect width={VIEW_W} height={VIEW_H} fill="white" />
        <path d={JOURNEY_PATH} stroke="black" strokeWidth="96" fill="none" strokeLinecap="round" />
      </mask>
      <clipPath id="landClip">
        <path d={FAR_HILLS} />
        <path d={SINAI} />
        {PYRAMIDS.map((p, i) => (
          <path key={i} d={`M ${p.l} ${p.base} L ${p.apex[0]} ${p.apex[1]} L ${p.r} ${p.base} Z`} />
        ))}
        <rect x="0" y="480" width={VIEW_W} height={VIEW_H - 480} />
      </clipPath>
    </defs>
  );
}

export function DesertScene({ isNight }: { isNight: boolean }) {
  const fade = (visible: boolean) => ({ opacity: visible ? 1 : 0, transition: 'opacity 1.4s ease' });

  return (
    <g>
      {/* Sky */}
      <rect width={VIEW_W} height="520" fill="url(#skyDay)" />
      <rect width={VIEW_W} height="520" fill="url(#skyNight)" style={fade(isNight)} />

      {/* Distant hills and Egypt's pyramids */}
      <path d={FAR_HILLS} fill="#c8a582" opacity="0.75" filter="url(#haze)" />
      {PYRAMIDS.map((p, i) => (
        <g key={i} filter="url(#haze)">
          <path d={`M ${p.l} ${p.base} L ${p.apex[0]} ${p.apex[1]} L ${p.apex[0] + (p.r - p.apex[0]) * 0.35} ${p.base} Z`} fill="url(#pyramidLit)" />
          <path d={`M ${p.apex[0] + (p.r - p.apex[0]) * 0.35} ${p.base} L ${p.apex[0]} ${p.apex[1]} L ${p.r} ${p.base} Z`} fill="#b48c58" />
        </g>
      ))}

      {/* Mount Sinai */}
      <path d={SINAI} fill="url(#sinaiRock)" />
      <path d="M 1442 236 L 1430 300 L 1446 360 L 1428 430 M 1388 305 L 1372 380 L 1390 450 M 1512 300 L 1500 370 L 1522 440" stroke="rgba(40,20,10,0.35)" strokeWidth="2" fill="none" />
      <path d="M 1442 236 L 1458 248 L 1472 244 L 1496 286 L 1520 300 L 1548 344 L 1574 352 L 1600 384 V 640 H 1480 L 1470 520 L 1452 400 Z" fill="rgba(0,0,0,0.2)" />
      <path d="M 1262 462 L 1296 440 L 1324 392 L 1300 470 L 1240 560 Z M 1384 318 L 1404 300 L 1396 360 L 1360 430 Z" fill="rgba(255,225,190,0.12)" />

      {/* Back dunes and the Nile, turning to blood towards the plagues */}
      <rect x="0" y="480" width={VIEW_W} height={VIEW_H - 480} fill="#e6c48a" />
      <path d="M 0 520 C 200 480 350 540 560 505 C 760 470 900 540 1100 510 C 1250 488 1330 530 1600 500 V 900 H 0 Z" fill="url(#duneBack)" />
      <path d="M 0 494 C 200 487 400 507 720 500 L 720 514 C 400 522 200 504 0 512 Z" fill="url(#nile)" />
      <path d="M 0 497 C 200 490 400 510 700 503" stroke="rgba(255,255,255,0.35)" strokeWidth="1.2" fill="none" className="nile-shimmer" />
      <Palm x={40} y={496} s={0.8} />
      <Palm x={150} y={492} s={0.95} />
      <Palm x={420} y={500} s={0.75} />
      <Palm x={600} y={503} s={0.9} />

      {/* Mid and front dunes with wind ripples */}
      <path d="M 0 600 C 250 560 420 640 700 600 C 950 565 1100 650 1400 610 C 1500 597 1560 600 1600 605 V 900 H 0 Z" fill="url(#duneMid)" />
      <path d="M 0 600 C 250 560 420 640 700 600 C 950 565 1100 650 1400 610 C 1500 597 1560 600 1600 605 V 900 H 0 Z" fill="url(#ripples)" />
      <path d="M 0 600 C 250 560 420 640 700 600 C 950 565 1100 650 1400 610 C 1500 597 1560 600 1600 605" stroke="rgba(255,240,205,0.6)" strokeWidth="2" fill="none" />
      <path d="M 0 770 C 300 730 520 830 800 800 C 1060 772 1250 850 1600 810 V 900 H 0 Z" fill="url(#duneFront)" />
      <path d="M 0 770 C 300 730 520 830 800 800 C 1060 772 1250 850 1600 810 V 900 H 0 Z" fill="url(#ripples)" />
      <path d="M 0 770 C 300 730 520 830 800 800 C 1060 772 1250 850 1600 810" stroke="rgba(255,236,196,0.55)" strokeWidth="2" fill="none" />

      {/* The Red Sea, parted with a wall of water on each side (Exodus 14:22) */}
      <g>
        <path d={SEA} fill="url(#seaDeep)" mask="url(#seaParting)" />
        <g clipPath="url(#seaClip)">
          <path d={JOURNEY_PATH} stroke="#b89463" strokeWidth="96" fill="none" strokeLinecap="round" />
          <path d={JOURNEY_PATH} stroke="rgba(90,70,45,0.25)" strokeWidth="70" fill="none" filter="url(#softBlur)" />
          <path d={JOURNEY_PATH} transform="translate(0 -36)" stroke="url(#waterWall)" strokeWidth="26" fill="none" />
          <path d={JOURNEY_PATH} transform="translate(0 -49)" stroke="#e8fbff" strokeWidth="4" fill="none" className="foam" />
          <path d={JOURNEY_PATH} transform="translate(0 48)" stroke="#e8fbff" strokeWidth="5" fill="none" className="foam" />
          <g className="sea-waves" stroke="rgba(220,245,255,0.4)" strokeWidth="1.6" fill="none">
            <path d="M 980 530 q 20 -6 40 0 t 40 0 t 40 0 t 40 0 t 40 0" />
            <path d="M 940 760 q 25 -8 50 0 t 50 0 t 50 0 t 50 0 t 50 0 t 50 0" />
            <path d="M 920 840 q 25 -8 50 0 t 50 0 t 50 0 t 50 0 t 50 0 t 50 0 t 50 0" />
          </g>
        </g>
      </g>

      {/* The road through the wilderness */}
      <path d={JOURNEY_PATH} stroke="rgba(250,232,190,0.75)" strokeWidth="22" fill="none" strokeLinecap="round" />
      <path d={JOURNEY_PATH} stroke="rgba(130,90,45,0.45)" strokeWidth="3.5" strokeDasharray="3 13" fill="none" strokeLinecap="round" />

      {/* Rameses, where the journey begins (Exodus 12:37) */}
      <g transform="translate(40 800)">
        <rect x="-26" y="-40" width="36" height="40" fill="#c7a06d" />
        <rect x="12" y="-28" width="30" height="28" fill="#b38b58" />
        <rect x="-26" y="-40" width="36" height="4" fill="#9c7744" />
      </g>

      {/* The burning bush that was not consumed (Exodus 3:2) */}
      <g transform="translate(338 654)">
        <circle r="34" fill="url(#bushFire)" opacity="0.6" className="bush-glow" />
        <g fill="#3c5a2a">
          <circle cx="-10" cy="4" r="10" />
          <circle cx="8" cy="3" r="11" />
          <circle cx="0" cy="-6" r="11" />
        </g>
        <g className="bush-flames">
          <path d="M -12 -2 Q -18 -20 -8 -30 Q -8 -18 -2 -14 Q -4 -26 4 -36 Q 6 -22 12 -18 Q 16 -26 14 -34 Q 24 -18 14 -2 Z" fill="#ff7a1a" />
          <path d="M -6 -4 Q -10 -16 -3 -22 Q -2 -14 2 -12 Q 2 -20 6 -26 Q 10 -14 8 -4 Z" fill="#ffd166" />
        </g>
      </g>

      {/* Passover houses, a lamb before the door */}
      <MudHouse x={722} y={660} night={isNight} />
      <MudHouse x={786} y={668} w={46} h={28} night={isNight} />
      <g transform="translate(860 672)">
        <ellipse cx="0" cy="-6" rx="8" ry="5" fill="#f4efe2" />
        <circle cx="8" cy="-9" r="3.4" fill="#f4efe2" />
        <line x1="-4" y1="-2" x2="-4" y2="2" stroke="#5b4a3a" strokeWidth="1.4" />
        <line x1="4" y1="-2" x2="4" y2="2" stroke="#5b4a3a" strokeWidth="1.4" />
      </g>

      {/* Manna on the ground in the morning (Exodus 16:14) */}
      <g fill="#fbf7ea" style={fade(!isNight)}>
        {[[1270, 660], [1284, 672], [1300, 655], [1318, 668], [1336, 650], [1292, 688], [1350, 676], [1262, 680], [1326, 690]].map(([x, y], i) => (
          <circle key={i} cx={x} cy={y} r="2" />
        ))}
      </g>

      {/* The camp before the mountain (Exodus 19:2) */}
      <Tent x={1470} y={612} s={0.9} />
      <Tent x={1520} y={626} fill="#8a6440" />
      <Tent x={1572} y={612} s={0.85} fill="#6c4d30" />
      <Tent x={1300} y={720} s={0.8} fill="#8a6440" />

      {/* Smoke on the mountain like the smoke of a furnace (Exodus 19:18) */}
      <g className="sinai-smoke" filter="url(#softBlur)">
        <circle cx="1450" cy="220" r="34" fill="#6d6a66" opacity="0.85" />
        <circle cx="1418" cy="190" r="40" fill="#7d7975" opacity="0.8" />
        <circle cx="1480" cy="180" r="44" fill="#5f5c59" opacity="0.8" />
        <circle cx="1446" cy="150" r="52" fill="#8a8682" opacity="0.7" />
        <circle cx="1500" cy="130" r="40" fill="#6d6a66" opacity="0.6" />
      </g>
      <circle cx="1446" cy="238" r="26" fill="#ff7a1a" filter="url(#softBlur)" style={{ opacity: isNight ? 0.75 : 0, transition: 'opacity 1.4s' }} />
      <polyline className="lightning" points="1468,120 1452,170 1470,172 1448,230" stroke="#fff6b0" strokeWidth="3" fill="none" filter="url(#glow)" />
      <polyline className="lightning lightning-late" points="1416,140 1430,180 1414,184 1428,232" stroke="#fff6b0" strokeWidth="2.4" fill="none" filter="url(#glow)" />

      {/* Sand grain over the land */}
      <rect width={VIEW_W} height={VIEW_H} filter="url(#grain)" clipPath="url(#landClip)" opacity="0.35" />

      {/* Night falls over the land; the sky has its own night colours */}
      <rect width={VIEW_W} height={VIEW_H} fill="#0a1433" clipPath="url(#landClip)" style={{ opacity: isNight ? 0.62 : 0, transition: 'opacity 1.4s ease' }} />

      {/* Sun and quail by day */}
      <g style={fade(!isNight)}>
        <circle cx="1100" cy="140" r="120" fill="url(#sunGlow)" />
        <circle cx="1100" cy="140" r="38" fill="#fffbe9" />
        <g className="quail" stroke="#4a3a2a" strokeWidth="2" fill="none" strokeLinecap="round">
          <path d="M 860 250 q 7 -7 14 0 q 7 -7 14 0" />
          <path d="M 900 228 q 6 -6 12 0 q 6 -6 12 0" />
          <path d="M 830 220 q 5 -5 10 0 q 5 -5 10 0" />
        </g>
      </g>

      {/* Moon and stars by night */}
      <g style={fade(isNight)}>
        {STARS.map((s, i) => (
          <circle key={i} cx={s.x} cy={s.y} r={s.r} fill="#fff" className="star" style={{ animationDelay: `${s.d}s` }} />
        ))}
        <circle cx="300" cy="115" r="90" fill="url(#moonGlow)" />
        <path d="M 318 82 A 36 36 0 1 0 318 148 A 28 28 0 1 1 318 82 Z" fill="#f4f1e4" />
      </g>
    </g>
  );
}
