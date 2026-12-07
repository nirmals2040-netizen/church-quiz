'use client';

import { saveLearning } from '@/lib/actions';
import { useState } from 'react';
import { useRouter } from 'next/navigation';

interface Learning {
  id: number;
  content: string;
  user_name: string;
  created_at: string;
}

interface Props {
  quizId: number;
  hasSubmitted: boolean;
  learnings: Learning[];
}

export function LearningsClient({ quizId, hasSubmitted, learnings }: Props) {
  const [content, setContent] = useState('');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(hasSubmitted);
  const [error, setError] = useState('');
  const [openEnvelopes, setOpenEnvelopes] = useState<Set<number>>(new Set());
  const router = useRouter();

  const handleSubmit = async () => {
    if (!content.trim()) return;
    setSaving(true);
    setError('');
    
    const result = await saveLearning(quizId, content);
    
    if (result.error) {
      setError(result.error);
    } else {
      setSaved(true);
      setContent('');
      router.refresh();
    }
    setSaving(false);
  };

  const toggleEnvelope = (id: number) => {
    setOpenEnvelopes(prev => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  return (
    <div className="space-y-8">
      {/* Write your learning */}
      {!saved ? (
        <div className="card-parchment">
          <h2 className="text-xl font-display font-bold text-stone-800 mb-4 flex items-center gap-2">
            <span>📝</span> Write Your Learning
          </h2>
          {error && (
            <div className="bg-red-900/30 border border-red-500 text-red-300 px-4 py-3 rounded-lg mb-4">
              {error}
            </div>
          )}
          <textarea
            value={content}
            onChange={e => setContent(e.target.value)}
            className="w-full bg-white/70 border-2 border-desert/30 rounded-lg px-4 py-3 min-h-[150px] text-stone-700 font-serif text-lg leading-relaxed focus:border-burning-orange focus:ring-2 focus:ring-burning-orange/20 outline-none transition resize-y"
            placeholder="What did God teach you from this passage? Share your insights, questions, or reflections..."
          />
          <div className="flex justify-between items-center mt-4">
            <p className="text-stone-500 text-sm">{content.length} characters</p>
            <button
              onClick={handleSubmit}
              disabled={saving || !content.trim()}
              className="btn-primary disabled:opacity-50"
            >
              {saving ? 'Saving...' : '📬 Share with Team'}
            </button>
          </div>
        </div>
      ) : (
        <div className="card-parchment text-center py-6">
          <span className="text-4xl">✅</span>
          <p className="text-stone-700 font-bold mt-2">Your learning has been shared!</p>
          <p className="text-stone-500 text-sm">Your teammates can read it below.</p>
        </div>
      )}

      {/* Team Learnings as Envelopes */}
      <div>
        <h2 className="text-2xl font-display font-bold text-stone-800 mb-6 text-center">
          📬 Team Learnings ({learnings.length})
        </h2>
        
        {learnings.length === 0 ? (
          <div className="card-parchment text-center py-12">
            <span className="text-4xl">📭</span>
            <p className="text-stone-600 mt-4">No learnings shared yet. Be the first!</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {learnings.map((learning) => {
              const isOpen = openEnvelopes.has(learning.id);
              return (
                <div
                  key={learning.id}
                  className="envelope-container cursor-pointer"
                  onClick={() => toggleEnvelope(learning.id)}
                >
                  {/* Envelope */}
                  <div className={`relative transition-all duration-500 ${isOpen ? 'scale-105' : 'hover:scale-102'}`}>
                    {/* Envelope body */}
                    <div className="bg-gradient-to-br from-amber-100 to-amber-200 rounded-lg shadow-lg border-2 border-amber-300 overflow-hidden">
                      {/* Envelope flap */}
                      <div
                        className={`h-16 bg-gradient-to-b from-amber-300 to-amber-200 border-b-2 border-amber-300 transition-all duration-500 flex items-center justify-center
                          ${isOpen ? 'opacity-0 h-0' : ''}`}
                        style={{ transformOrigin: 'top', perspective: '1000px' }}
                      >
                        <span className="text-2xl">🔖</span>
                      </div>
                      
                      {/* Envelope content */}
                      <div className={`p-5 transition-all duration-500 ${isOpen ? 'min-h-[150px]' : 'min-h-[80px]'}`}>
                        <div className="flex items-center gap-2 mb-3">
                          <div className="w-8 h-8 bg-burning-orange rounded-full flex items-center justify-center text-white font-bold text-sm">
                            {learning.user_name.charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <p className="font-bold text-stone-800 text-sm">{learning.user_name}</p>
                            <p className="text-stone-500 text-xs">
                              {new Date(learning.created_at).toLocaleDateString()}
                            </p>
                          </div>
                        </div>
                        
                        {isOpen ? (
                          <p className="text-stone-700 font-serif leading-relaxed animate-[fadeIn_0.5s_ease-out]">
                            {learning.content}
                          </p>
                        ) : (
                          <p className="text-stone-500 italic text-sm">
                            ✉️ Click to open this letter...
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
