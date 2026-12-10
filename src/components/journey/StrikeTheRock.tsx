'use client';

import { AnimatePresence, motion } from 'framer-motion';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';

/*
 * "Strike the rock, and water will come out of it, that the people may drink." (Exodus 17:6)
 * Three strikes of the staff crack the rock, split it, and bring out the water that leads into the quiz.
 */

const HITS_NEEDED = 3;

const STAFF_CURSOR = `url("data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32"><path d="M4 30 L26 4 Q30 0 31 4 Q31 8 27 7" stroke="#5b3a1e" stroke-width="3" fill="none"/></svg>'
)}") 4 30, pointer`;

const ROCK =
  'M 70 300 C 48 250 62 186 104 146 C 132 118 160 96 206 92 C 252 88 292 108 318 140 C 346 176 360 222 350 266 C 346 292 330 306 306 310 L 92 312 C 82 310 74 306 70 300 Z';
// The line the rock finally splits along.
const SPLIT = [
  [206, 92], [214, 120], [200, 146], [216, 176], [198, 204], [212, 236], [196, 268], [208, 312],
];
const SPLIT_D = 'M ' + SPLIT.map(p => p.join(' ')).join(' L ');
const LEFT_HALF = `M 0 0 L ${SPLIT.map(p => p.join(' ')).join(' L ')} L 0 360 Z`;
const RIGHT_HALF = `M 400 0 L ${SPLIT.map(p => p.join(' ')).join(' L ')} L 400 360 Z`;

const CRACKS = [
  'M 236 150 L 222 172 L 230 190 L 214 206 M 222 172 L 246 184',
  'M 236 150 L 252 128 L 246 110 M 230 190 L 252 214 L 246 236 M 214 206 L 190 220 L 178 246',
  SPLIT_D,
];

function playCrack(final: boolean) {
  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new Ctx();
    const length = ctx.sampleRate * (final ? 0.9 : 0.35);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, final ? 2.2 : 4);
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = final ? 900 : 1600;
    const thud = ctx.createOscillator();
    thud.frequency.setValueAtTime(110, ctx.currentTime);
    thud.frequency.exponentialRampToValueAtTime(40, ctx.currentTime + 0.25);
    const thudGain = ctx.createGain();
    thudGain.gain.setValueAtTime(0.5, ctx.currentTime);
    thudGain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.3);
    src.connect(filter).connect(ctx.destination);
    thud.connect(thudGain).connect(ctx.destination);
    src.start();
    thud.start();
    thud.stop(ctx.currentTime + 0.3);
    setTimeout(() => ctx.close(), 1500);
  } catch {
    // Sound is a flourish; ignore browsers that block it.
  }
}

export function StrikeTheRock({ quizId }: { quizId: number }) {
  const router = useRouter();
  const [hits, setHits] = useState(0);
  const [swing, setSwing] = useState(0);
  const rockRef = useRef<SVGGElement>(null);
  const staffRef = useRef<SVGGElement>(null);
  const split = hits >= HITS_NEEDED;
  const leaveTimer = useRef<ReturnType<typeof setTimeout>>();

  useEffect(() => () => clearTimeout(leaveTimer.current), []);
  useEffect(() => {
    router.prefetch(`/quiz/${quizId}`);
  }, [router, quizId]);

  const strike = () => {
    if (split) return;
    const next = hits + 1;
    setHits(next);
    setSwing(s => s + 1);
    playCrack(next >= HITS_NEEDED);
    // Web Animations keep these SVG transforms reliable across browsers.
    rockRef.current?.animate(
      [
        { transform: 'translate(0px, 0px) rotate(0deg)' },
        { transform: 'translate(-10px, 0px) rotate(-1.2deg)' },
        { transform: 'translate(9px, 0px) rotate(1deg)' },
        { transform: 'translate(-6px, 0px) rotate(-0.5deg)' },
        { transform: 'translate(0px, 0px) rotate(0deg)' },
      ],
      { duration: 450, easing: 'ease-out' }
    );
    staffRef.current?.animate(
      [{ transform: 'rotate(-55deg)' }, { transform: 'rotate(8deg)', offset: 0.4 }, { transform: 'rotate(-14deg)' }],
      { duration: 520, easing: 'ease-in' }
    );
    if (next >= HITS_NEEDED) {
      leaveTimer.current = setTimeout(() => router.push(`/quiz/${quizId}`), 3200);
    }
  };

  return (
    <div className="flex flex-col items-center">
      <p className="text-center font-serif text-sm italic text-parchment/70">
        &ldquo;Strike the rock, and water will come out of it.&rdquo; &mdash; Exodus 17:6
      </p>

      <button
        type="button"
        onClick={strike}
        disabled={split}
        aria-label={split ? 'The rock is split and water is flowing' : `Strike the rock (${HITS_NEEDED - hits} strikes left)`}
        style={{ cursor: split ? 'default' : STAFF_CURSOR }}
        className="relative mt-3 w-full max-w-[420px] select-none rounded-2xl outline-none focus-visible:ring-4 focus-visible:ring-gold/60"
      >
        <svg viewBox="0 0 400 360" className="w-full overflow-visible">
          <defs>
            <radialGradient id="rockFace" cx="0.38" cy="0.3" r="0.8">
              <stop offset="0" stopColor="#c9b395" />
              <stop offset="0.45" stopColor="#937a5c" />
              <stop offset="1" stopColor="#4d3d2c" />
            </radialGradient>
            <filter id="rockTexture" x="0" y="0" width="100%" height="100%">
              <feTurbulence type="fractalNoise" baseFrequency="0.045 0.09" numOctaves="4" seed="3" result="n" />
              <feDiffuseLighting in="n" lightingColor="#fff4e0" surfaceScale="2.4" result="lit">
                <feDistantLight azimuth="225" elevation="50" />
              </feDiffuseLighting>
              <feComposite in="lit" in2="SourceGraphic" operator="in" result="tex" />
              <feBlend in="SourceGraphic" in2="tex" mode="multiply" />
            </filter>
            <linearGradient id="waterFall" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#e9fbff" />
              <stop offset="0.4" stopColor="#7cc8e6" />
              <stop offset="1" stopColor="#2c86b8" />
            </linearGradient>
            <radialGradient id="impact">
              <stop offset="0" stopColor="#fffbe6" stopOpacity="0.95" />
              <stop offset="1" stopColor="#fffbe6" stopOpacity="0" />
            </radialGradient>
            <clipPath id="leftHalf"><path d={LEFT_HALF} /></clipPath>
            <clipPath id="rightHalf"><path d={RIGHT_HALF} /></clipPath>
          </defs>

          {/* Sand beneath, and the pool that forms */}
          <ellipse cx="200" cy="318" rx="190" ry="22" fill="#c99a5b" />
          <ellipse cx="200" cy="314" rx="150" ry="12" fill="rgba(60,35,15,0.35)" />
          <AnimatePresence>
            {split && (
              <motion.ellipse
                cx="200"
                cy="322"
                fill="#4fa6cf"
                initial={{ rx: 0, ry: 0, opacity: 0 }}
                animate={{ rx: 185, ry: 22, opacity: 0.9 }}
                transition={{ duration: 1.8, delay: 0.4, ease: 'easeOut' }}
              />
            )}
          </AnimatePresence>

          <g ref={rockRef} style={{ transformOrigin: '200px 312px' }}>
            {/* Water bursting from the cleft, drawn behind the two halves */}
            {split && (
              <g>
                <motion.rect
                  x="186"
                  width="30"
                  fill="url(#waterFall)"
                  initial={{ y: 312, height: 0 }}
                  animate={{ y: 96, height: 220 }}
                  transition={{ duration: 0.6, ease: 'easeOut' }}
                />
                {[
                  'M 204 120 C 150 80 90 120 60 300',
                  'M 204 120 C 260 70 330 120 345 300',
                  'M 204 140 C 170 120 130 180 120 310',
                  'M 204 140 C 240 120 280 180 290 310',
                ].map((d, i) => (
                  <motion.path
                    key={d}
                    d={d}
                    stroke="url(#waterFall)"
                    strokeWidth={i < 2 ? 12 : 9}
                    fill="none"
                    strokeLinecap="round"
                    className="water-stream"
                    initial={{ pathLength: 0, opacity: 0 }}
                    animate={{ pathLength: 1, opacity: 0.95 }}
                    transition={{ duration: 0.9, delay: 0.25 + i * 0.12, ease: 'easeOut' }}
                  />
                ))}
                {Array.from({ length: 18 }, (_, i) => (
                  <circle
                    key={i}
                    className="spray"
                    cx={200}
                    cy={110}
                    r={2 + (i % 3)}
                    fill="#d8f4ff"
                    style={{
                      ['--sx' as string]: `${Math.cos((i / 18) * Math.PI * 2 - Math.PI / 2) * (60 + (i % 4) * 25)}px`,
                      ['--sy' as string]: `${Math.sin((i / 18) * Math.PI * 2 - Math.PI / 2) * (50 + (i % 3) * 20) + 40}px`,
                      animationDelay: `${0.3 + (i % 6) * 0.12}s`,
                    }}
                  />
                ))}
              </g>
            )}

            {[{ clip: 'url(#leftHalf)', dx: -46, r: -9 }, { clip: 'url(#rightHalf)', dx: 46, r: 9 }].map(half => (
              <g
                key={half.clip}
                clipPath={half.clip}
                style={{
                  transformOrigin: '200px 312px',
                  transform: split ? `translate(${half.dx}px, 4px) rotate(${half.r}deg)` : 'translate(0px, 0px) rotate(0deg)',
                  transition: 'transform 0.9s cubic-bezier(0.2, 1.5, 0.4, 1)',
                }}
              >
                <path d={ROCK} fill="url(#rockFace)" filter="url(#rockTexture)" />
                <path d="M 96 236 C 150 224 250 232 344 222 M 84 270 C 160 262 260 270 340 258 M 120 170 C 170 162 250 170 320 156" stroke="rgba(50,30,15,0.25)" strokeWidth="2" fill="none" />
                <path d="M 104 146 C 132 118 160 96 206 92 C 252 88 292 108 318 140" stroke="rgba(255,245,225,0.45)" strokeWidth="3" fill="none" />
                {CRACKS.slice(0, Math.min(hits, HITS_NEEDED)).map((d, i) => (
                  <motion.path
                    key={i}
                    d={d}
                    stroke="#2a1a0e"
                    strokeWidth={i === 2 ? 4 : 2.6}
                    fill="none"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    initial={{ pathLength: 0 }}
                    animate={{ pathLength: 1 }}
                    transition={{ duration: 0.25 }}
                  />
                ))}
              </g>
            ))}
          </g>

          {/* Flash and dust at each strike */}
          <AnimatePresence>
            {swing > 0 && (
              <motion.g key={`impact-${swing}`} initial={{ opacity: 1 }} animate={{ opacity: 0 }} transition={{ duration: 0.7 }}>
                <circle cx="236" cy="150" r="60" fill="url(#impact)" />
                {Array.from({ length: 10 }, (_, i) => (
                  <circle
                    key={i}
                    className="dust"
                    cx={236}
                    cy={150}
                    r={2 + (i % 3)}
                    fill="#a88a64"
                    style={{
                      ['--sx' as string]: `${Math.cos(i * 0.9) * (40 + i * 6)}px`,
                      ['--sy' as string]: `${Math.sin(i * 0.9) * 30 - 20 + i * 4}px`,
                    }}
                  />
                ))}
              </motion.g>
            )}
          </AnimatePresence>

          {/* Moses' staff swinging down on the rock */}
          <g
            ref={staffRef}
            className={split ? 'staff-gone' : 'staff-ready'}
            style={{ transformOrigin: '380px 40px', transform: 'rotate(-55deg)' }}
          >
            <path d="M 236 152 L 372 40 Q 386 26 394 38 Q 398 48 388 50" stroke="#5b3a1e" strokeWidth="7" fill="none" strokeLinecap="round" />
            <path d="M 236 152 L 372 40" stroke="rgba(255,220,170,0.35)" strokeWidth="2" fill="none" />
          </g>
        </svg>
      </button>

      <AnimatePresence mode="wait">
        {!split ? (
          <motion.p
            key="prompt"
            exit={{ opacity: 0 }}
            className="mt-2 text-center font-display text-xl font-bold text-gold"
          >
            {hits === 0 ? 'Tap the rock to strike it with the staff' : `Strike again! ${HITS_NEEDED - hits} more`}
          </motion.p>
        ) : (
          <motion.div
            key="flow"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.8 }}
            className="mt-2 flex flex-col items-center gap-3"
          >
            <p className="text-center font-display text-2xl font-bold text-sky-200">Water flows from the rock!</p>
            <button type="button" onClick={() => router.push(`/quiz/${quizId}`)} className="btn-primary">
              <span className="relative z-10">Enter the quiz now</span>
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
