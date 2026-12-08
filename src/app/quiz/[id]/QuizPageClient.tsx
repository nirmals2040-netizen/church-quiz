'use client';

import { submitQuiz } from '@/lib/actions';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';

interface Question {
  id: number;
  question_text: string;
  options: string[];
  sort_order: number;
}

interface Props {
  quizId: number;
  questions: Question[];
  alreadySubmitted: boolean;
  previousAnswers: Record<number, number[]> | null;
  previousScore: number | null;
  correctAnswers: Record<number, number[]>;
  deadlineMs: number | null;
  answersUnlocked: boolean;
}

export function QuizPageClient({ quizId, questions, alreadySubmitted, previousAnswers, previousScore, correctAnswers, deadlineMs, answersUnlocked }: Props) {
  const [answers, setAnswers] = useState<Record<number, number[]>>(previousAnswers || {});
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(alreadySubmitted);
  const [score, setScore] = useState<number | null>(previousScore);
  const [error, setError] = useState('');
  const [timeLeft, setTimeLeft] = useState(300);
  const [answerKeyVisible, setAnswerKeyVisible] = useState(false);
  const autoSubmitStarted = useRef(false);
  const router = useRouter();
  const hasTenQuestions = questions.length === 10;

  const toggleOption = (questionId: number, optionIndex: number) => {
    if (submitted) return;
    
    setAnswers(prev => {
      const current = prev[questionId] || [];
      if (current.includes(optionIndex)) {
        return { ...prev, [questionId]: current.filter(i => i !== optionIndex) };
      }
      return { ...prev, [questionId]: [...current, optionIndex] };
    });
  };

  // Live score tally
  const calculateLiveScore = () => {
    let s = 0;
    for (const q of questions) {
      const userAnswers = answers[q.id] || [];
      if (userAnswers.length > 0) {
        // We can't show exact score without correct answers, so show answered count
        s += 1; // just count answered
      }
    }
    return s;
  };

  const handleSubmit = useCallback(async (timedOut = false) => {
    if (submitting || submitted) return;
    setSubmitting(true);
    setError('');

    const result = await submitQuiz(quizId, answers, timedOut);

    if (result.error) {
      setError(result.error);
      setSubmitting(false);
    } else {
      setSubmitted(true);
      setScore(result.score!);
      setSubmitting(false);
    }
  }, [answers, quizId, submitted, submitting]);

  const isOptionCorrect = (questionId: number, optionIndex: number) => {
    if (!submitted || !answersUnlocked || !answerKeyVisible) return null;
    const correct = correctAnswers[questionId] || [];
    return correct.includes(optionIndex);
  };

  const isOptionSelectedByUser = (questionId: number, optionIndex: number) => {
    const userAnswers = answers[questionId] || [];
    return userAnswers.includes(optionIndex);
  };

  useEffect(() => {
    if (submitted || !hasTenQuestions || !deadlineMs) return;

    const deadline = deadlineMs;

    const updateTimer = () => {
      const remaining = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setTimeLeft(remaining);

      if (remaining === 0 && !autoSubmitStarted.current) {
        autoSubmitStarted.current = true;
        handleSubmit(true);
      }
    };

    updateTimer();
    const timer = window.setInterval(updateTimer, 1000);
    return () => window.clearInterval(timer);
  }, [quizId, submitted, hasTenQuestions, handleSubmit, deadlineMs]);

  return (
    <div className="mt-6 space-y-6">
      {!submitted && (
        <div className="sticky top-0 z-50 bg-stone-800 text-parchment rounded-lg px-3 sm:px-4 py-3 shadow-lg flex flex-wrap items-center justify-between gap-2">
          <span className="font-bold">📊 Answered: {calculateLiveScore()} / {questions.length}</span>
          {hasTenQuestions && (
            <span className={`font-bold tabular-nums ${timeLeft <= 60 ? 'text-red-300 animate-pulse' : 'text-gold'}`}>
              ⏱️ {String(Math.floor(timeLeft / 60)).padStart(2, '0')}:{String(timeLeft % 60).padStart(2, '0')}
            </span>
          )}
          <span className="text-sm text-parchment/60">+4 correct | −2 wrong</span>
        </div>
      )}

      {error && (
        <div className="bg-red-900/30 border border-red-500 text-red-300 px-4 py-3 rounded-lg">
          {error}
        </div>
      )}

      {questions.map((q, qIndex) => (
        <div key={q.id} className="card-parchment relative overflow-hidden transform transition-all duration-300 hover:shadow-2xl hover:-translate-y-1">
          {/* Decorative fire glow */}
          <div className="absolute top-0 right-0 w-24 h-24 bg-burning-orange/10 rounded-full blur-2xl" />
          
          <div className="relative z-10 flex items-start gap-4 mb-4">
            <div className="relative flex-shrink-0">
              <span className="bg-gradient-to-br from-burning-orange to-burning-red text-white w-10 h-10 rounded-full flex items-center justify-center font-bold text-sm shadow-lg">
                {qIndex + 1}
              </span>
              <div className="absolute -top-1 -right-1 w-3 h-3 bg-gold rounded-full animate-ping opacity-75" />
            </div>
            <h3 className="text-lg font-bold text-stone-800 pt-1">{q.question_text}</h3>
          </div>

          <div className="space-y-2 sm:ml-11">
            {q.options.map((option, oIndex) => {
              const isSelected = isOptionSelectedByUser(q.id, oIndex);
              const isCorrect = isOptionCorrect(q.id, oIndex);
              
              let optionClass = 'border-stone-300 hover:border-burning-orange hover:bg-burning-orange/5';
              if (isSelected && !submitted) {
                optionClass = 'border-burning-orange bg-burning-orange/10 ring-2 ring-burning-orange/30';
              }
              if (submitted) {
                if (isCorrect === true) {
                  optionClass = 'border-green-500 bg-green-50';
                } else if (isSelected && isCorrect === false) {
                  optionClass = 'border-red-500 bg-red-50';
                } else {
                  optionClass = 'border-stone-200 opacity-60';
                }
              }

              return (
                <button
                  key={oIndex}
                  onClick={() => toggleOption(q.id, oIndex)}
                  disabled={submitted}
                  className={`w-full text-left px-4 py-3 rounded-lg border-2 transition-all duration-200 ${optionClass}`}
                >
                  <div className="flex items-center gap-3">
                    <span className={`w-6 h-6 rounded border-2 flex items-center justify-center text-xs font-bold flex-shrink-0
                      ${isSelected ? 'bg-burning-orange border-burning-orange text-white' : 'border-stone-400'}`}>
                      {isSelected ? '✓' : String.fromCharCode(65 + oIndex)}
                    </span>
                    <span className="text-stone-700">{option}</span>
              {submitted && isCorrect === true && (
                <span className="ml-auto fire-correct">
                  <span className="text-2xl">🔥</span>
                  <span>Correct!</span>
                </span>
              )}
              {submitted && isSelected && isCorrect === false && (
                <span className="ml-auto text-red-600 flex items-center gap-2">
                  <span className="text-xl">💨</span>
                  <span>Wrong</span>
                </span>
              )}                  </div>
                </button>
              );
            })}
          </div>
        </div>
      ))}

      {!submitted && (
        <div className="text-center py-12 relative">
          {/* Decorative fire effects */}
          <div className="absolute top-0 left-1/4 w-20 h-20 bg-burning-orange/10 rounded-full blur-2xl animate-pulse" />
          <div className="absolute top-0 right-1/4 w-16 h-16 bg-burning-red/10 rounded-full blur-2xl animate-pulse" style={{ animationDelay: '1s' }} />
          
          <button
            onClick={() => handleSubmit(false)}
            disabled={submitting || Object.keys(answers).length === 0}
            className="btn-primary w-full sm:w-auto text-lg sm:text-2xl px-6 sm:px-16 py-4 sm:py-5 disabled:opacity-50 transform hover:scale-105 transition-all relative overflow-hidden group"
          >
            <span className="relative z-10 flex items-center gap-3">
              {submitting ? (
                <>
                  <span className="animate-spin">⚡</span>
                  <span>Sealing Your Answer...</span>
                </>
              ) : (
                <>
                  <span className="text-3xl group-hover:animate-bounce">🔥</span>
                  <span>Seal Your Quest</span>
                  <span className="text-3xl group-hover:animate-bounce" style={{ animationDelay: '0.2s' }}>🔥</span>
                </>
              )}
            </span>
          </button>
          <p className="text-stone-600 text-sm mt-4 italic">⚠️ This seal cannot be broken - submit only once!</p>
        </div>
      )}

      {submitted && (
        <div className="card-dark text-center relative overflow-hidden">
          {/* Animated background effects */}
          <div className="absolute inset-0 bg-gradient-to-br from-gold/5 via-transparent to-gold/5" />
          <div className="absolute top-0 left-0 w-full h-full">
            <div className="absolute top-10 left-10 w-2 h-2 bg-gold rounded-full animate-ping" />
            <div className="absolute top-20 right-20 w-1.5 h-1.5 bg-gold rounded-full animate-ping" style={{ animationDelay: '1s' }} />
            <div className="absolute bottom-16 left-1/4 w-1 h-1 bg-gold rounded-full animate-ping" style={{ animationDelay: '2s' }} />
          </div>
          
          <div className="relative z-10">
            <div className="relative inline-block">
              <span className="text-7xl animate-bounce" style={{ animationDuration: '2s' }}>
                {score !== null && score >= 20 ? '🏆' : score !== null && score >= 10 ? '⭐' : '📖'}
              </span>
              <div className="absolute -top-2 -right-2 text-3xl animate-spin" style={{ animationDuration: '3s' }}>✨</div>
            </div>
            
            <div className="mt-8 flex gap-4 justify-center flex-wrap">
              <a href={`/quiz/${quizId}/learnings`} className="btn-secondary transform hover:scale-110 transition-all">
                <span className="flex items-center gap-2">
                  <span className="text-xl">✉️</span>
                  <span>Share Team Wisdom</span>
                </span>
              </a>
              <a href={`/quiz/${quizId}/crossword`} className="btn-primary transform hover:scale-110 transition-all">
                <span className="flex items-center gap-2">
                  <span className="text-xl">🧩</span>
                  <span>Solve Sacred Puzzle</span>
                </span>
              </a>
            </div>

            {answersUnlocked ? (
              <div className="my-6">
                {!answerKeyVisible ? (
                  <button
                    type="button"
                    onClick={() => setAnswerKeyVisible(true)}
                    className="btn-primary"
                  >
                    📜 View Answer Key
                  </button>
                ) : (
                  <div>
                    <p className="text-5xl font-bold text-gold animate-pulse">🔥 {score} pts</p>
                    <p className="mt-2 text-parchment/70">Answer key revealed</p>
                  </div>
                )}
              </div>
            ) : (
              <div className="my-6 rounded-lg border border-gold/30 bg-stone-700/50 px-4 py-5">
                <p className="font-bold text-gold">Score and answer key are locked</p>
                <p className="mt-1 text-sm text-parchment/60">The admin will reveal results when it is time.</p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

