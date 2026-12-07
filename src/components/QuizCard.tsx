import Link from 'next/link';

interface QuizCardProps {
  id: number;
  title: string;
  passageRef: string;
  isUnlocked: boolean;
  isSubmitted: boolean;
  score?: number;
}

export function QuizCard({ id, title, passageRef, isUnlocked, isSubmitted, score }: QuizCardProps) {
  return (
    <div className={`card-parchment relative overflow-hidden transition-all duration-300 hover:shadow-2xl hover:-translate-y-1
      ${!isUnlocked ? 'opacity-60' : ''} ${isSubmitted ? 'ring-2 ring-gold' : ''}`}>
      
      {/* Decorative corner */}
      <div className="absolute top-0 right-0 w-20 h-20 bg-gradient-to-bl from-burning-orange/10 to-transparent" />
      
      {!isUnlocked && (
        <div className="absolute inset-0 flex items-center justify-center bg-stone-900/50 backdrop-blur-sm z-10">
          <div className="text-center">
            <span className="text-4xl">🔒</span>
            <p className="text-parchment mt-2 font-bold">Locked</p>
          </div>
        </div>
      )}

      <div className="relative z-0">
        <div className="flex items-start justify-between mb-3">
          <h3 className="text-xl font-display font-bold text-stone-800">{title}</h3>
          {isSubmitted && (
            <span className="bg-gold/20 text-gold-dark px-3 py-1 rounded-full text-sm font-bold">
              +{score} pts
            </span>
          )}
        </div>
        
        <p className="text-stone-600 mb-4">📖 {passageRef}</p>
        
        {isUnlocked && (
          <div className="flex gap-2 flex-wrap">
            <Link
              href={`/quiz/${id}`}
              className={`px-4 py-2 rounded-lg font-bold text-sm transition-all ${
                isSubmitted
                  ? 'bg-sea-blue/10 text-sea-blue border border-sea-blue hover:bg-sea-blue/20'
                  : 'btn-primary text-sm !px-4 !py-2'
              }`}
            >
              {isSubmitted ? 'Review' : 'Start Quiz'}
            </Link>
            <Link
              href={`/quiz/${id}/learnings`}
              className="px-4 py-2 rounded-lg font-bold text-sm bg-burning-orange/10 text-burning-orange border border-burning-orange hover:bg-burning-orange/20 transition-all"
            >
              ✉️ Learnings
            </Link>
            <Link
              href={`/quiz/${id}/crossword`}
              className="px-4 py-2 rounded-lg font-bold text-sm bg-purple-500/10 text-purple-700 border border-purple-500 hover:bg-purple-500/20 transition-all"
            >
              🧩 Crossword
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
