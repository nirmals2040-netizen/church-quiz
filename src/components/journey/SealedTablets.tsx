'use client';

import { motion } from 'framer-motion';

/*
 * A sealed checkpoint: the two tablets of the testimony, "tablets of stone,
 * written with the finger of God" (Exodus 31:18), bound shut until the elders open the way.
 */

const LEFT = ['א', 'ב', 'ג', 'ד', 'ה'];
const RIGHT = ['ו', 'ז', 'ח', 'ט', 'י'];

function Tablet({ x, letters }: { x: number; letters: string[] }) {
  return (
    <g transform={`translate(${x} 0)`}>
      <path d="M 0 250 L 0 70 A 70 70 0 0 1 140 70 L 140 250 Z" fill="url(#tabletStone)" filter="url(#tabletTexture)" />
      <path d="M 8 244 L 8 72 A 62 62 0 0 1 132 72 L 132 244 Z" fill="none" stroke="rgba(40,30,20,0.35)" strokeWidth="2" />
      <path d="M 0 250 L 0 70 A 70 70 0 0 1 30 12" stroke="rgba(255,255,255,0.35)" strokeWidth="3" fill="none" />
      {letters.map((l, i) => (
        <g key={l}>
          <text
            x="70"
            y={70 + i * 38}
            textAnchor="middle"
            fontSize="30"
            fontFamily="'Times New Roman', serif"
            fontWeight="700"
            fill="rgba(30,20,12,0.55)"
            dx="1.2"
            dy="1.2"
          >
            {l}
          </text>
          <text
            x="70"
            y={70 + i * 38}
            textAnchor="middle"
            fontSize="30"
            fontFamily="'Times New Roman', serif"
            fontWeight="700"
            className="tablet-letter"
            style={{ animationDelay: `${i * 0.3}s` }}
          >
            {l}
          </text>
        </g>
      ))}
    </g>
  );
}

export function SealedTablets({ placeName }: { placeName: string }) {
  return (
    <div className="flex flex-col items-center">
      <motion.div
        initial={{ y: -80, opacity: 0, rotate: -3 }}
        animate={{ y: 0, opacity: 1, rotate: 0 }}
        transition={{ type: 'spring', stiffness: 90, damping: 11 }}
        className="relative w-full max-w-[380px]"
      >
        <motion.div
          className="pointer-events-none absolute inset-0 rounded-full bg-gold/30 blur-3xl"
          animate={{ opacity: [0.3, 0.7, 0.3] }}
          transition={{ duration: 3, repeat: Infinity }}
        />
        <svg viewBox="0 0 340 300" className="relative w-full drop-shadow-[0_20px_25px_rgba(0,0,0,0.6)]">
          <defs>
            <linearGradient id="tabletStone" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#d6cfc2" />
              <stop offset="0.5" stopColor="#a8a093" />
              <stop offset="1" stopColor="#77705f" />
            </linearGradient>
            <filter id="tabletTexture" x="0" y="0" width="100%" height="100%">
              <feTurbulence type="fractalNoise" baseFrequency="0.06 0.12" numOctaves="4" seed="9" result="n" />
              <feDiffuseLighting in="n" lightingColor="#ffffff" surfaceScale="1.6" result="lit">
                <feDistantLight azimuth="235" elevation="55" />
              </feDiffuseLighting>
              <feComposite in="lit" in2="SourceGraphic" operator="in" result="tex" />
              <feBlend in="SourceGraphic" in2="tex" mode="multiply" />
            </filter>
            <radialGradient id="waxSeal" cx="0.4" cy="0.35">
              <stop offset="0" stopColor="#d64a3a" />
              <stop offset="0.7" stopColor="#8e1b14" />
              <stop offset="1" stopColor="#5e0f0b" />
            </radialGradient>
          </defs>
          <Tablet x={20} letters={LEFT} />
          <Tablet x={180} letters={RIGHT} />
          {/* Cord binding both tablets, closed with a wax seal */}
          <path d="M 10 232 C 100 244 240 244 330 232" stroke="#7a5a2e" strokeWidth="6" fill="none" />
          <path d="M 10 232 C 100 244 240 244 330 232" stroke="#c9a15a" strokeWidth="2" strokeDasharray="6 5" fill="none" />
          <motion.g
            initial={{ scale: 2.4, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ delay: 0.55, type: 'spring', stiffness: 260, damping: 13 }}
            style={{ transformOrigin: '170px 240px' }}
          >
            <g transform="translate(0 60)">
            <path
              d="M 170 148 C 186 146 200 156 202 170 C 206 186 196 206 178 210 C 160 214 140 204 138 186 C 136 166 150 150 170 148 Z"
              fill="url(#waxSeal)"
            />
            <circle cx="170" cy="180" r="20" fill="none" stroke="rgba(255,210,190,0.35)" strokeWidth="2" />
            <text x="170" y="191" textAnchor="middle" fontSize="30" fontFamily="'Times New Roman', serif" fontWeight="700" fill="#f6c9b8">
              י
            </text>
            </g>
          </motion.g>
        </svg>
      </motion.div>

      <h3 className="mt-4 text-center font-display text-3xl font-bold text-gold-gradient">This checkpoint is sealed</h3>
      <p className="mt-2 max-w-sm text-center font-serif text-parchment/80">
        {placeName} is still sealed. It will open when your leaders unseal this part of the journey.
      </p>
      <p className="mt-3 text-center font-serif text-sm italic text-parchment/50">
        &ldquo;Tablets of stone, written with the finger of God.&rdquo; &mdash; Exodus 31:18
      </p>
    </div>
  );
}
