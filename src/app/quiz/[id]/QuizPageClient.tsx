'use client';

import { submitQuiz } from '@/lib/actions';
import { useState } from 'react';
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
}

export function QuizPageClient({ quizId, questions, alreadySubmitted, previousAnswers, previousScore, correctAnswers }: Props) {
  const [answers, setAnswers] = useState<Record<number, number[]>>(previousAnswers || {});
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(alreadySubmitted);
  const [score, setScore] = useState<number | null>(previousScore);
  const [error, setError] = useState('');
  const router = useRouter();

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

  const handleSubmit = async () => {
    setSubmitting(true);
    setError('');
    
    const result = await submitQuiz(quizId, answers);
    
    if (result.error) {
      setError(result.error);
      setSubmitting(false);
    } else {
      setSubmitted(true);
      setScore(result.score!);
      setSubmitting(false);
      router.refresh();
    }
  };

  const isOptionCorrect = (questionId: number, optionIndex: number) => {
    if (!submitted) return null;
    const correct = correctAnswers[questionId] || [];
    return correct.includes(optionIndex);
  };

  const isOptionSelectedByUser = (questionId: number, optionIndex: number) => {
    const userAnswers = answers[questionId] || [];
    return userAnswers.includes(optionIndex);
  };

  return (
    <div className="mt-6 space-y-6">
      {!submitted && (
        <div className="sticky top-0 z-50 bg-stone-800 text-parchment rounded-lg px-4 py-3 shadow-lg flex items-center justify-between">
          <span className="font-bold">📊 Answered: {calculateLiveScore()} / {questions.length}</span>
          <span className="text-sm text-parchment/60">+4 correct | −2 wrong</span>
        </div>
      )}

      {error && (
        <div className="bg-red-900/30 border border-red-500 text-red-300 px-4 py-3 rounded-lg">
          {error}
        </div>
      )}

      {questions.map((q, qIndex) => (
        <div key={q.id} className="card-parchment">
          <div className="flex items-start gap-3 mb-4">
            <span className="bg-burning-orange text-white w-8 h-8 rounded-full flex items-center justify-center font-bold text-sm flex-shrink-0">
              {qIndex + 1}
            </span>
            <h3 className="text-lg font-bold text-stone-800">{q.question_text}</h3>
          </div>

          <div className="space-y-2 ml-11">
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
                    {submitted && isCorrect === true && <span className="ml-auto text-green-600">✓ Correct</span>}
                    {submitted && isSelected && isCorrect === false && <span className="ml-auto text-red-600">✗ Wrong</span>}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      ))}

      {!submitted && (
        <div className="text-center py-8">
          <button
            onClick={handleSubmit}
            disabled={submitting || Object.keys(answers).length === 0}
            className="btn-primary text-xl px-12 disabled:opacity-50"
          >
            {submitting ? 'Submitting...' : '🏁 Submit Quiz'}
          </button>
          <p className="text-stone-500 text-sm mt-2">You can only submit once!</p>
        </div>
      )}

      {submitted && score !== null && (
        <div className="card-dark text-center">
          <span className="text-5xl">{score >= 20 ? '🏆' : score >= 10 ? '⭐' : '📖'}</span>
          <h2 className="text-2xl font-display font-bold text-gold-gradient mt-4">Quiz Complete!</h2>
          <p className="text-4xl font-bold text-gold mt-2">{score} points</p>
          <div className="mt-6 flex gap-4 justify-center">
            <a href={`/quiz/${quizId}/learnings`} className="btn-secondary">
              ✉️ Share Learnings
            </a>
            <a href={`/quiz/${quizId}/crossword`} className="btn-primary">
              🧩 Try Crossword
            </a>
          </div>
        </div>
      )}
    </div>
  );
}
