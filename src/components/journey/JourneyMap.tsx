'use client';

import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Caravan } from './Caravan';
import { CHECKPOINTS, DesertDefs, DesertScene, JOURNEY_PATH, VIEW_H, VIEW_W } from './DesertScene';
import { SealedTablets } from './SealedTablets';
import { StrikeTheRock } from './StrikeTheRock';
import { useTheme } from './useTheme';

export interface JourneyQuiz {
  id: number;
  title: string;
  passageRef: string;
  isUnlocked: boolean;
  isSubmitted: boolean;
  /** Present only when the admin has revealed marks for this quiz. */
  score?: number;
  marksUnlocked: boolean;
  hasCrossword: boolean;
  crosswordDone: boolean;
  learningDone: boolean;
}

type Status = 'done' | 'open' | 'sealed';

const SEGMENT_SECONDS = 2.6;
const CELEBRATE_MS = 5200;
const START_LENGTH = 70;
const STOP_BEFORE = 100;

const statusOf = (q: JourneyQuiz): Status => (q.isSubmitted ? 'done' : q.isUnlocked ? 'open' : 'sealed');

const shortTitle = (title: string) => (title.includes(':') ? title.split(':').slice(1).join(':').trim() : title);

/** Where the caravan rests: at the start (0) or just short of checkpoint n. */
function restLength(stage: number, cpLengths: number[]) {
  return stage === 0 ? START_LENGTH : cpLengths[stage - 1] - STOP_BEFORE;
}

export function JourneyMap({ quizzes, userId }: { quizzes: JourneyQuiz[]; userId: number }) {
  const { isNight } = useTheme();
  const stops = quizzes.slice(0, CHECKPOINTS.length);
  // The caravan camps at the furthest checkpoint the person has completed.
  const reached = stops.reduce((acc, q, i) => (q.isSubmitted ? i + 1 : acc), 0);

  const pathRef = useRef<SVGPathElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const [geo, setGeo] = useState<{ total: number; cps: number[] } | null>(null);
  const [stage, setStage] = useState(reached);
  const [walk, setWalk] = useState<{ xs: number[]; ys: number[]; duration: number } | null>(null);
  const [celebrating, setCelebrating] = useState(false);
  const [selected, setSelected] = useState<number | null>(null);

  const storageKey = `exodus-journey-${userId}`;

  // Measure the road once, and find how far along it each checkpoint lies.
  useEffect(() => {
    const path = pathRef.current;
    if (!path) return;
    const total = path.getTotalLength();
    const samples = 1200;
    const cps = CHECKPOINTS.map(cp => {
      let best = 0;
      let bestDist = Infinity;
      for (let i = 0; i <= samples; i++) {
        const l = (i / samples) * total;
        const p = path.getPointAtLength(l);
        const d = (p.x - cp.x) ** 2 + (p.y - cp.y) ** 2;
        if (d < bestDist) {
          bestDist = d;
          best = l;
        }
      }
      return best;
    });
    setGeo({ total, cps });
  }, []);

  const pointAt = useCallback((length: number) => {
    const p = pathRef.current!.getPointAtLength(length);
    return { x: p.x, y: p.y };
  }, []);

  const scrollToX = useCallback((x: number, smooth: boolean) => {
    const el = scrollRef.current;
    if (!el || el.scrollWidth <= el.clientWidth) return;
    el.scrollTo({ left: (x / VIEW_W) * el.scrollWidth - el.clientWidth / 2, behavior: smooth ? 'smooth' : 'auto' });
  }, []);

  // When new progress is found since the last visit, march the people forward and celebrate.
  useEffect(() => {
    if (!geo) return;
    let previous: number | null = null;
    try {
      const raw = localStorage.getItem(storageKey);
      previous = raw === null ? null : Number(raw);
    } catch {
      previous = null;
    }
    const from = previous === null || Number.isNaN(previous) ? Math.max(0, reached - 1) : Math.min(previous, reached);
    const remember = () => {
      try {
        localStorage.setItem(storageKey, String(reached));
      } catch {
        // Without storage the march simply replays next time.
      }
    };

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (from >= reached || reduceMotion) {
      setStage(reached);
      remember();
      scrollToX(pointAt(restLength(reached, geo.cps)).x, false);
      return;
    }

    setStage(from);
    scrollToX(pointAt(restLength(from, geo.cps)).x, false);
    const startL = restLength(from, geo.cps);
    const endL = restLength(reached, geo.cps);
    const steps = 60 * (reached - from);
    const xs: number[] = [];
    const ys: number[] = [];
    for (let i = 0; i <= steps; i++) {
      const p = pointAt(startL + ((endL - startL) * i) / steps);
      xs.push(p.x);
      ys.push(p.y);
    }
    const timer = setTimeout(() => {
      setWalk({ xs, ys, duration: SEGMENT_SECONDS * (reached - from) });
      scrollToX(xs[xs.length - 1], true);
    }, 900);
    return () => clearTimeout(timer);
    // Runs once the road is measured; progress comes from the server for this visit.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [geo]);

  useEffect(() => {
    if (selected === null) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setSelected(null);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selected]);

  const onArrive = () => {
    if (!walk) return;
    setWalk(null);
    setStage(reached);
    setCelebrating(true);
    try {
      localStorage.setItem(storageKey, String(reached));
    } catch {
      // ignore
    }
    setTimeout(() => setCelebrating(false), CELEBRATE_MS);
  };

  const replay = () => {
    try {
      localStorage.setItem(storageKey, '0');
    } catch {
      // ignore
    }
    window.location.reload();
  };

  // March the caravan along the road. The position is written straight into the SVG transform
  // attribute each frame: CSS transforms on SVG groups are not applied reliably in every browser
  // (Safari left the people and the pillar floating in the sky).
  const caravanRef = useRef<SVGGElement>(null);
  const onArriveRef = useRef(onArrive);
  onArriveRef.current = onArrive;
  useEffect(() => {
    const g = caravanRef.current;
    if (!walk || !g) return;
    const last = walk.xs.length - 1;
    const start = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / (walk.duration * 1000));
      const f = t * last;
      const i = Math.floor(f);
      const k = f - i;
      const j = Math.min(last, i + 1);
      const x = walk.xs[i] + (walk.xs[j] - walk.xs[i]) * k;
      const y = walk.ys[i] + (walk.ys[j] - walk.ys[i]) * k;
      g.setAttribute('transform', `translate(${x} ${y})`);
      if (t < 1) frame = requestAnimationFrame(tick);
      else onArriveRef.current();
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [walk]);

  const caravanPos = useMemo(() => {
    if (!geo || !pathRef.current) return null;
    return pointAt(restLength(stage, geo.cps));
  }, [geo, stage, pointAt]);

  const traveled = geo ? (walk ? restLength(reached, geo.cps) : restLength(stage, geo.cps)) : 0;
  const mode = walk ? 'walk' : celebrating ? 'celebrate' : 'idle';
  const selectedQuiz = selected === null ? null : stops[selected];

  return (
    <MotionConfig reducedMotion="user">
      <section className="relative">
        {/* Celebration banner */}
        <AnimatePresence>
          {celebrating && (
            <motion.div
              key="banner"
              initial={{ y: -40, opacity: 0, scale: 0.9 }}
              animate={{ y: 0, opacity: 1, scale: 1 }}
              exit={{ y: -30, opacity: 0 }}
              className="pointer-events-none absolute inset-x-0 top-4 z-20 mx-auto w-[min(92vw,560px)] rounded-2xl border-2 border-gold/70 bg-stone-900/85 px-6 py-4 text-center shadow-2xl backdrop-blur"
            >
              <p className="font-display text-2xl font-bold text-gold-gradient sm:text-3xl">
                {CHECKPOINTS[reached - 1]?.place} reached!
              </p>
              <p className="mt-1 font-serif text-sm italic text-parchment/80">
                &ldquo;Sing to the LORD, for he has triumphed gloriously.&rdquo; &mdash; Exodus 15:21
              </p>
            </motion.div>
          )}
        </AnimatePresence>

        <div ref={scrollRef} className="journey-scroll overflow-x-auto overflow-y-hidden">
          <div className="relative min-w-[980px]">
            <svg
              viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
              className="block h-auto w-full"
              role="img"
              aria-label={`Desert map of the journey through Exodus. ${reached} of ${stops.length} checkpoints completed.`}
            >
              <DesertDefs />
              <DesertScene isNight={isNight} />
              <path ref={pathRef} d={JOURNEY_PATH} fill="none" stroke="none" />

              {/* The road already walked, glowing gold */}
              {geo && (
                <path
                  d={JOURNEY_PATH}
                  fill="none"
                  stroke={isNight ? '#ffb347' : '#f2c14e'}
                  strokeWidth="7"
                  strokeLinecap="round"
                  strokeDasharray={`${traveled} ${geo.total + 100}`}
                  filter="url(#glow)"
                  style={{ transition: `stroke-dasharray ${walk ? walk.duration : 0}s linear` }}
                  opacity="0.85"
                />
              )}

              {/* The people of Israel, led by Moses */}
              {caravanPos && (
                <g
                  ref={caravanRef}
                  transform={walk ? `translate(${walk.xs[0]} ${walk.ys[0]})` : `translate(${caravanPos.x} ${caravanPos.y})`}
                >
                  <g transform="scale(1.55)">
                    <Caravan mode={mode} isNight={isNight} />
                  </g>
                  {celebrating && (
                    <g>
                      {Array.from({ length: 28 }, (_, i) => {
                        const a = (i / 28) * Math.PI * 2;
                        const r = 70 + (i % 4) * 22;
                        return (
                          <circle
                            key={i}
                            className="spark"
                            cx={0}
                            cy={-60}
                            r={2 + (i % 3)}
                            fill={i % 3 === 0 ? '#fff3b0' : i % 3 === 1 ? '#f2c14e' : '#ff9c2a'}
                            style={{
                              ['--tx' as string]: `${Math.cos(a) * r}px`,
                              ['--ty' as string]: `${Math.sin(a) * r * 0.7}px`,
                              animationDelay: `${(i % 7) * 0.12}s`,
                            }}
                          />
                        );
                      })}
                    </g>
                  )}
                </g>
              )}

              {/* Checkpoints */}
              {stops.map((quiz, i) => {
                const cp = CHECKPOINTS[i];
                const status = statusOf(quiz);
                const ring = status === 'done' ? '#f2c14e' : status === 'open' ? '#ff7a1a' : '#5c5850';
                return (
                  <g
                    key={quiz.id}
                    transform={`translate(${cp.x} ${cp.y})`}
                    role="button"
                    tabIndex={0}
                    aria-label={`Checkpoint ${i + 1}: ${shortTitle(quiz.title)}, ${quiz.passageRef}. ${
                      status === 'done' ? 'Completed' : status === 'open' ? 'Open' : 'Sealed'
                    }.`}
                    className="checkpoint cursor-pointer outline-none"
                    onClick={() => setSelected(i)}
                    onKeyDown={e => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setSelected(i);
                      }
                    }}
                  >
                    <ellipse cx="0" cy="26" rx="34" ry="8" fill="rgba(40,20,5,0.35)" />
                    {status === 'open' && <circle r="38" fill="none" stroke="#ff7a1a" strokeWidth="4" className="cp-pulse" />}
                    {status === 'done' && <circle r="40" fill="#f2c14e" opacity="0.35" filter="url(#glow)" className="cp-glow" />}
                    <g className="cp-stone">
                      <circle
                        r="30"
                        fill={status === 'done' ? 'url(#goldMarker)' : status === 'open' ? 'url(#stoneMarker)' : 'url(#sealedMarker)'}
                        stroke={ring}
                        strokeWidth="5"
                      />
                      {status === 'done' && (
                        <path d="M -12 1 L -3 10 L 14 -10" stroke="#5a3a0a" strokeWidth="5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
                      )}
                      {status === 'open' && (
                        <text y="10" textAnchor="middle" fontSize="30" fontWeight="700" fontFamily="Palatino, 'Book Antiqua', serif" fill="#5a3416">
                          {i + 1}
                        </text>
                      )}
                      {status === 'sealed' && (
                        <g fill="#d9d3c7" stroke="#3a3630" strokeWidth="1.2">
                          <path d="M -15 12 L -15 -6 A 7 7 0 0 1 -1 -6 L -1 12 Z" />
                          <path d="M 1 12 L 1 -6 A 7 7 0 0 1 15 -6 L 15 12 Z" />
                          <line x1="-18" y1="3" x2="18" y2="3" stroke="#8e1b14" strokeWidth="2.4" />
                        </g>
                      )}
                    </g>
                    <g transform="translate(0 46)">
                      <rect x="-112" y="0" width="224" height="46" rx="10" fill={isNight ? 'rgba(12,16,40,0.82)' : 'rgba(255,248,232,0.9)'} stroke={ring} strokeWidth="2" style={{ transition: 'fill 1.2s' }} />
                      <text y="19" textAnchor="middle" fontSize="15" fontWeight="700" fontFamily="Palatino, 'Book Antiqua', serif" fill={isNight ? '#f5e6c8' : '#3b2614'}>
                        {shortTitle(quiz.title).length > 30 ? `${shortTitle(quiz.title).slice(0, 29)}…` : shortTitle(quiz.title)}
                      </text>
                      <text y="37" textAnchor="middle" fontSize="12.5" fontFamily="Georgia, serif" fill={isNight ? '#e0b971' : '#8b5a1c'}>
                        {quiz.passageRef}
                        {status === 'done' && quiz.score !== undefined ? ` · ${quiz.score} marks` : ''}
                      </text>
                    </g>
                  </g>
                );
              })}
            </svg>
          </div>
        </div>

        {/* Journey log: the same checkpoints as a list, easy to use on small screens */}
        <div className="mx-auto max-w-6xl px-4 py-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-2xl font-bold text-stone-800 transition-colors dark:text-parchment">
              The Journey Log
            </h2>
            <button
              type="button"
              onClick={replay}
              className="rounded-full border border-desert-dark/40 px-4 py-1.5 text-sm text-desert-dark transition hover:bg-desert-dark/10 dark:border-gold/40 dark:text-gold dark:hover:bg-gold/10"
            >
              Replay the journey
            </button>
          </div>
          <ol className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {stops.map((quiz, i) => {
              const status = statusOf(quiz);
              return (
                <li key={quiz.id}>
                  <button
                    type="button"
                    onClick={() => setSelected(i)}
                    className={`h-full w-full rounded-xl border-2 p-3 text-left transition hover:-translate-y-0.5 hover:shadow-lg
                      ${status === 'done' ? 'border-gold/70 bg-amber-50 dark:bg-amber-950/40' : ''}
                      ${status === 'open' ? 'border-burning-orange/70 bg-orange-50 dark:bg-orange-950/30' : ''}
                      ${status === 'sealed' ? 'border-stone-400 bg-stone-100 dark:border-stone-600 dark:bg-stone-900/60' : ''}`}
                  >
                    <p className="text-xs uppercase tracking-widest text-stone-500 dark:text-stone-400">
                      Checkpoint {i + 1} · {status === 'done' ? 'Completed' : status === 'open' ? 'Open' : 'Sealed'}
                    </p>
                    <p className="mt-1 font-display font-bold text-stone-800 dark:text-parchment">{shortTitle(quiz.title)}</p>
                    <p className="text-sm text-stone-600 dark:text-stone-300">
                      {quiz.passageRef}
                      {status === 'done' && quiz.score !== undefined ? ` · ${quiz.score} marks` : ''}
                    </p>
                  </button>
                </li>
              );
            })}
          </ol>
        </div>

        {/* Checkpoint dialog */}
        <AnimatePresence>
          {selectedQuiz && selected !== null && (
            <motion.div
              className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSelected(null)}
            >
              <motion.div
                role="dialog"
                aria-modal="true"
                aria-label={`Checkpoint ${selected + 1}: ${shortTitle(selectedQuiz.title)}`}
                initial={{ y: 40, scale: 0.95 }}
                animate={{ y: 0, scale: 1 }}
                exit={{ y: 30, scale: 0.95 }}
                onClick={e => e.stopPropagation()}
                className="relative max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-3xl border-2 border-gold/50 bg-gradient-to-b from-stone-800 via-stone-900 to-stone-950 p-6 text-parchment shadow-2xl"
              >
                <button
                  type="button"
                  onClick={() => setSelected(null)}
                  aria-label="Close"
                  className="absolute right-4 top-3 text-2xl text-parchment/60 transition hover:text-parchment"
                >
                  ×
                </button>
                <p className="text-center text-xs uppercase tracking-[0.3em] text-gold/80">
                  Checkpoint {selected + 1} · {CHECKPOINTS[selected].place}
                </p>
                <h2 className="mt-1 text-center font-display text-2xl font-bold text-white">{shortTitle(selectedQuiz.title)}</h2>
                <p className="mb-4 text-center font-serif text-parchment/70">{selectedQuiz.passageRef}</p>

                <CheckpointBody quiz={selectedQuiz} placeName={CHECKPOINTS[selected].place} />
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </section>
    </MotionConfig>
  );
}

function StepLink({ href, done, locked, label, hint, tone }: { href: string; done: boolean; locked: boolean; label: string; hint: string; tone: 'fire' | 'sea' }) {
  if (locked) {
    return (
      <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-left opacity-70">
        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-sm">🔒</span>
        <span>
          <span className="block font-bold text-parchment/80">{label}</span>
          <span className="block text-xs text-parchment/50">{hint}</span>
        </span>
      </div>
    );
  }
  return (
    <Link
      href={href}
      className={`group flex items-center gap-3 rounded-2xl border px-4 py-3 text-left transition-all duration-300 hover:-translate-y-0.5 hover:shadow-lg active:scale-[0.98] ${
        tone === 'fire' ? 'border-burning-orange/60 bg-burning-orange/10 hover:bg-burning-orange/20' : 'border-sea-light/60 bg-sea-blue/10 hover:bg-sea-blue/20'
      }`}
    >
      <span className={`flex h-8 w-8 items-center justify-center rounded-full text-sm font-bold ${done ? 'bg-green-500 text-white' : tone === 'fire' ? 'bg-burning-orange text-white' : 'bg-sea-light text-white'}`}>
        {done ? '✓' : '→'}
      </span>
      <span className="flex-1">
        <span className="block font-bold text-parchment">{label}</span>
        <span className="block text-xs text-parchment/60">{hint}</span>
      </span>
      <span className="text-parchment/50 transition-transform duration-300 group-hover:translate-x-1">›</span>
    </Link>
  );
}

function CheckpointBody({ quiz, placeName }: { quiz: JourneyQuiz; placeName: string }) {
  const status = statusOf(quiz);

  if (status === 'sealed') return <SealedTablets placeName={placeName} />;

  if (status === 'open') {
    return (
      <div>
        <StrikeTheRock quizId={quiz.id} />
        <p className="mt-4 text-center text-xs text-parchment/50">
          The crossword and your learning open after you submit the quiz.
        </p>
      </div>
    );
  }

  // Quiz done: next the crossword, then the learning shared with the team.
  const learningOpen = !quiz.hasCrossword || quiz.crosswordDone;
  return (
    <div className="flex flex-col items-center text-center">
      <motion.div
        initial={{ scale: 0.6, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 160, damping: 12 }}
        className="relative flex h-28 w-28 items-center justify-center rounded-full bg-gradient-to-b from-yellow-200 via-gold to-gold-dark shadow-[0_0_50px_rgba(242,193,78,0.55)]"
      >
        {quiz.score !== undefined ? (
          <div>
            <p className="font-display text-4xl font-bold text-stone-900">{quiz.score}</p>
            <p className="text-xs font-bold uppercase tracking-widest text-stone-800/80">marks</p>
          </div>
        ) : (
          <div className="px-3">
            <p className="text-3xl">📜</p>
            <p className="text-[10px] font-bold uppercase leading-tight tracking-widest text-stone-800/80">marks sealed</p>
          </div>
        )}
      </motion.div>
      <p className="mt-4 font-serif text-parchment/80">
        Your people have camped at {placeName}.{' '}
        {quiz.score === undefined && 'Your marks will be revealed when the admin unseals them.'}
      </p>
      <p className="mt-2 font-serif text-sm italic text-parchment/50">
        &ldquo;The LORD is my strength and my song.&rdquo; &mdash; Exodus 15:2
      </p>
      <div className="mt-5 grid w-full gap-2">
        {quiz.hasCrossword && (
          <StepLink
            href={`/quiz/${quiz.id}/crossword`}
            done={quiz.crosswordDone}
            locked={false}
            label="Crossword"
            hint={quiz.crosswordDone ? 'Submitted' : 'Next step: solve the crossword'}
            tone="sea"
          />
        )}
        <StepLink
          href={`/quiz/${quiz.id}/learnings`}
          done={quiz.learningDone}
          locked={!learningOpen}
          label="Share your learning"
          hint={!learningOpen ? 'Opens after you submit the crossword' : quiz.learningDone ? 'Shared with your team' : 'Write what God taught you, for your team'}
          tone="fire"
        />
        <Link href={`/quiz/${quiz.id}`} className="mt-1 text-sm text-parchment/60 underline-offset-4 transition hover:text-parchment hover:underline">
          Look back at your answers
        </Link>
      </div>
    </div>
  );
}
