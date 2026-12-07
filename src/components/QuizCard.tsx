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
    <div className={`relative overflow-hidden transition-all duration-500 hover:shadow-3xl hover:-translate-y-2 hover:rotate-1
      ${!isUnlocked ? 'transform' : ''} ${isSubmitted ? 'ring-4 ring-gold ring-opacity-50' : ''}
      ${isUnlocked ? 'card-parchment-scroll' : 'bg-gradient-to-br from-stone-700 via-stone-800 to-stone-900 border-4 border-stone-600 rounded-xl shadow-2xl p-6'}`}>
      
      {/* Decorative corner with fire glow */}
      {isUnlocked && (
        <div className="absolute top-0 right-0 w-32 h-32 bg-gradient-to-bl from-burning-orange/20 via-burning-red/10 to-transparent animate-pulse" />
      )}
      
      {/* Sand particles effect */}
      {isUnlocked && (
        <div className="absolute top-0 left-0 w-full h-full overflow-hidden pointer-events-none">
          <div className="absolute w-1 h-1 bg-desert/30 rounded-full top-10 left-20 animate-float" />
          <div className="absolute w-1 h-1 bg-desert/30 rounded-full top-32 left-40 animate-float" style={{ animationDelay: '1s' }} />
          <div className="absolute w-1 h-1 bg-desert/30 rounded-full top-20 left-60 animate-float" style={{ animationDelay: '2s' }} />
        </div>
      )}
      
      {!isUnlocked && (
        <>
          {/* Dark stone texture overlay */}
          <div className="absolute inset-0 bg-gradient-to-br from-stone-900/90 via-stone-800/80 to-stone-900/90" />
          
          {/* Chains effect */}
          <div className="absolute inset-0 pointer-events-none overflow-hidden">
            <div className="absolute top-4 left-4 text-4xl opacity-30 animate-pulse">⛓️</div>
            <div className="absolute top-4 right-4 text-4xl opacity-30 animate-pulse" style={{ animationDelay: '1s' }}>⛓️</div>
            <div className="absolute bottom-4 left-4 text-4xl opacity-30 animate-pulse" style={{ animationDelay: '0.5s' }}>⛓️</div>
            <div className="absolute bottom-4 right-4 text-4xl opacity-30 animate-pulse" style={{ animationDelay: '1.5s' }}>⛓️</div>
          </div>
          
          {/* Mysterious glow */}
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-40 h-40 bg-purple-900/20 rounded-full blur-3xl animate-pulse" />
          
          {/* Content overlay */}
          <div className="relative z-10 flex items-center justify-center min-h-[200px]">
            <div className="text-center">
              <div className="relative inline-block mb-4">
                <span className="text-6xl block animate-bounce" style={{ animationDuration: '3s' }}>🔒</span>
                <div className="absolute -top-2 -right-2 text-2xl animate-ping">✨</div>
              </div>
              <h3 className="text-2xl font-display font-bold text-stone-300 mb-2">Sealed Scroll</h3>
              <div className="flex items-center gap-2 my-3">
                <div className="h-px w-12 bg-gradient-to-r from-transparent to-stone-500" />
                <span className="text-stone-500 text-xl">⚔️</span>
                <div className="h-px w-12 bg-gradient-to-l from-transparent to-stone-500" />
              </div>
              <p className="text-stone-400 text-sm italic">Complete the previous quest</p>
              <p className="text-stone-500 text-xs mt-1">to break the seal</p>
            </div>
          </div>
        </>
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


