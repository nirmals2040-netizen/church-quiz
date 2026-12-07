'use client';

import { registerUser } from '@/lib/actions';
import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';

interface Team {
  id: number;
  name: string;
  color: string;
}

export default function RegisterPage() {
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [teams, setTeams] = useState<Team[]>([]);
  const router = useRouter();

  useEffect(() => {
    fetch('/api/teams')
      .then(r => r.json())
      .then(data => setTeams(data.teams || []))
      .catch(() => {});
  }, []);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    
    const formData = new FormData(e.currentTarget);
    const result = await registerUser(formData);
    
    if (result.error) {
      setError(result.error);
      setLoading(false);
    } else {
      router.push('/');
      router.refresh();
    }
  };

  return (
    <main className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-b from-stone-900 via-stone-800 to-stone-900">
      <div className="absolute top-20 left-1/2 -translate-x-1/2 w-60 h-60 bg-sea-blue/10 rounded-full blur-3xl" />
      
      <div className="card-dark w-full max-w-md relative z-10">
        <div className="text-center mb-8">
          <span className="text-5xl">⛺</span>
          <h1 className="text-3xl font-display font-bold text-gold-gradient mt-4">Join the Journey</h1>
          <p className="text-parchment/60 mt-2">Register to begin your Exodus quiz</p>
        </div>

        {error && (
          <div className="bg-red-900/30 border border-red-500 text-red-300 px-4 py-3 rounded-lg mb-4">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-parchment/80 text-sm font-bold mb-1">Your Name</label>
            <input
              type="text"
              name="name"
              required
              className="w-full bg-stone-700 border border-stone-600 text-parchment rounded-lg px-4 py-3 focus:border-gold focus:ring-1 focus:ring-gold outline-none transition"
              placeholder="Your full name"
            />
          </div>
          <div>
            <label className="block text-parchment/80 text-sm font-bold mb-1">Email</label>
            <input
              type="email"
              name="email"
              required
              className="w-full bg-stone-700 border border-stone-600 text-parchment rounded-lg px-4 py-3 focus:border-gold focus:ring-1 focus:ring-gold outline-none transition"
              placeholder="your@email.com"
            />
          </div>
          <div>
            <label className="block text-parchment/80 text-sm font-bold mb-1">Password</label>
            <input
              type="password"
              name="password"
              required
              minLength={6}
              className="w-full bg-stone-700 border border-stone-600 text-parchment rounded-lg px-4 py-3 focus:border-gold focus:ring-1 focus:ring-gold outline-none transition"
              placeholder="At least 6 characters"
            />
          </div>
          <div>
            <label className="block text-parchment/80 text-sm font-bold mb-1">Choose Your Team</label>
            <div className="grid grid-cols-2 gap-2">
              {teams.map(team => (
                <label
                  key={team.id}
                  className="flex items-center gap-2 bg-stone-700 border border-stone-600 rounded-lg px-3 py-2 cursor-pointer hover:border-gold transition has-[:checked]:border-gold has-[:checked]:bg-stone-600"
                >
                  <input
                    type="radio"
                    name="teamId"
                    value={team.id}
                    required
                    className="accent-gold"
                  />
                  <span
                    className="w-3 h-3 rounded-full"
                    style={{ backgroundColor: team.color }}
                  />
                  <span className="text-parchment text-sm">{team.name}</span>
                </label>
              ))}
            </div>
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full btn-secondary text-lg disabled:opacity-50"
          >
            {loading ? 'Registering...' : 'Register'}
          </button>
        </form>

        <p className="text-center text-parchment/60 mt-6">
          Already have an account?{' '}
          <Link href="/login" className="text-gold hover:text-gold-dark transition">
            Sign in
          </Link>
        </p>
      </div>
    </main>
  );
}
