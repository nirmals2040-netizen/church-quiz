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
    <div className={`card-parchment-scroll relative overflow-hidden transition-all duration-500 hover:shadow-3xl hover:-translate-y-2 hover:rotate-1
      ${!isUnlocked ? 'opacity-60 grayscale' : ''} ${isSubmitted ? 'ring-4 ring-gold ring-opacity-50' : ''}`}>
      
      {/* Decorative corner with fire glow */}
      <div className="absolute top-0 right-0 w-32 h-32 bg-gradient-to-bl from-burning-orange/20 via-burning-red/10 to-transparent animate-pulse" />
      
      {/* Sand particles effect */}
      <div className="absolute top-0 left-0 w-full h-full overflow-hidden pointer-events-none">
        <div className="absolute w-1 h-1 bg-desert/30 rounded-full top-10 left-20 animate-float" />
        <div className="absolute w-1 h-1 bg-desert/30 rounded-full top-32 left-40 animate-float" style={{ animationDelay: '1s' }} />
        <div className="absolute w-1 h-1 bg-desert/30 rounded-full top-20 left-60 animate-float" style={{ animationDelay: '2s' }} />
      </div>
      
      {!isUnlocked && (
        <div className="absolute inset-0 flex items-center justify-center bg-stone-900/60 backdrop-blur-sm z-10">
          <div className="text-center">
            <span className="text-5xl mb-2 block">🔒</span>
            <p className="text-parchment mt-2 font-bold text-lg">Sealed Scroll</p>
            <p className="text-parchment/60 text-sm">Complete previous quest to unlock</p>
          </div>
        </div>
      )}

      <div className="relative z-0 pt-4 pb-4">
        {/* Scroll header with wax seal effect */}
        <div className="flex items-start justify-between mb-4">
          <div className="flex-1">
            <div className="flex items-center gap-2 mb-1">
              <span className="text-2xl">📜</span>
              <h3 className="text-xl font-display font-bold text-stone-800">{title}</h3>
            </div>
            <p className="text-stone-600 text-sm italic ml-9">📖 {passageRef}</p>
          </div>
          {isSubmitted && (
            <span className="bg-gradient-to-r from-gold to-gold-dark text-stone-800 px-4 py-2 rounded-full text-sm font-bold shadow-lg animate-pulse">
              🔥 +{score} pts
            </span>
          )}
        </div>
        
        {/* Decorative divider */}
        <div className="flex items-center gap-2 my-4">
          <div className="flex-1 h-px bg-gradient-to-r from-transparent via-desert to-transparent" />
          <span className="text-desert">✦</span>
          <div className="flex-1 h-px bg-gradient-to-r from-transparent via-desert to-transparent" />
        </div>
        
        {isUnlocked && (
          <div className="flex gap-2 flex-wrap">
            <Link
              href={`/quiz/${id}`}
              className={`px-4 py-2 rounded-lg font-bold text-sm transition-all transform hover:scale-105 ${
                isSubmitted
                  ? 'bg-sea-blue/10 text-sea-blue border-2 border-sea-blue hover:bg-sea-blue/20 hover:shadow-lg'
                  : 'btn-primary text-sm !px-4 !py-2'
              }`}
            >
              {isSubmitted ? '📖 Review Scroll' : '🔥 Begin Quest'}
            </Link>
            <Link
              href={`/quiz/${id}/learnings`}
              className="px-4 py-2 rounded-lg font-bold text-sm bg-burning-orange/10 text-burning-orange border-2 border-burning-orange hover:bg-burning-orange/20 transition-all transform hover:scale-105 hover:shadow-lg"
            >
              ✉️ Team Wisdom
            </Link>
            <Link
              href={`/quiz/${id}/crossword`}
              className="px-4 py-2 rounded-lg font-bold text-sm bg-purple-500/10 text-purple-700 border-2 border-purple-500 hover:bg-purple-500/20 transition-all transform hover:scale-105 hover:shadow-lg"
            >
              🧩 Sacred Puzzle
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}

