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

      {/* Team Learnings */}
      <div>
        <h2 className="text-2xl font-display font-bold text-stone-800 mb-6 text-center">
          📜 Team Learnings ({learnings.length})
        </h2>
        
        {learnings.length === 0 ? (
          <div className="card-parchment text-center py-12">
            <span className="text-4xl">📜</span>
            <p className="text-stone-600 mt-4">No learnings shared yet. Be the first!</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {learnings.map((learning) => (
              <article
                key={learning.id}
                className="relative overflow-hidden rounded-xl border-2 border-desert/50 bg-gradient-to-br from-amber-50 via-parchment to-amber-100 p-5 shadow-lg"
              >
                <div className="absolute top-0 right-0 w-20 h-20 bg-gold/10 rounded-full blur-2xl" />
                <div className="relative">
                  <div className="flex items-center gap-3 border-b border-desert/30 pb-3 mb-4">
                    <div className="w-9 h-9 rounded-full bg-burning-orange text-white flex items-center justify-center font-bold">
                      {learning.user_name.charAt(0).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <p className="font-bold text-stone-800 break-words">{learning.user_name}</p>
                      <p className="text-stone-500 text-xs">
                        {new Date(learning.created_at).toLocaleDateString()}
                      </p>
                    </div>
                  </div>
                  <p className="text-stone-700 font-serif text-lg leading-relaxed whitespace-pre-wrap break-words">
                    {learning.content}
                  </p>
                  <div className="mt-4 text-right text-desert/60 text-xl">❧</div>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
