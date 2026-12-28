"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { StrikeTheRock } from "./StrikeTheRock";

/** "Start the practice": opens the same strike-the-rock pop-up as a checkpoint, which leads into the quiz. */
export function PracticeStart({
  quizId,
  title,
  passageRef,
}: {
  quizId: number;
  title: string;
  passageRef: string;
}) {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="btn-sea whitespace-nowrap px-5 py-2"
      >
        Start the practice
      </button>
      {/* Drawn at the top of the page, so the pop-up covers the header as a checkpoint's does. */}
      {mounted &&
        createPortal(
          <AnimatePresence>
            {open && (
              <motion.div
                className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setOpen(false)}
              >
                <motion.div
                  role="dialog"
                  aria-modal="true"
                  aria-label={title}
                  initial={{ y: 40, scale: 0.95 }}
                  animate={{ y: 0, scale: 1 }}
                  exit={{ y: 30, scale: 0.95 }}
                  onClick={(e) => e.stopPropagation()}
                  className="relative max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-3xl border-2 border-gold/50 bg-gradient-to-b from-stone-800 via-stone-900 to-stone-950 p-6 text-parchment shadow-2xl"
                >
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    aria-label="Close"
                    className="absolute right-4 top-3 text-2xl text-parchment/60 transition hover:text-parchment"
                  >
                    ×
                  </button>
                  <p className="text-center text-xs uppercase tracking-[0.3em] text-gold/80">
                    Practice · no marks
                  </p>
                  <h2 className="mt-1 text-center font-display text-2xl font-bold text-white">
                    {title}
                  </h2>
                  <p className="mb-4 text-center font-serif text-parchment/70">
                    {passageRef}
                  </p>
                  <StrikeTheRock quizId={quizId} />
                  <p className="mt-4 text-center text-xs text-parchment/50">
                    Your learning, then the crossword, open after you submit the
                    quiz.
                  </p>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body,
        )}
    </>
  );
}
