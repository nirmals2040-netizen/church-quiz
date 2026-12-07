'use client';

import { loginUser } from '@/lib/actions';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';

export default function LoginPage() {
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    
    const formData = new FormData(e.currentTarget);
    const result = await loginUser(formData);
    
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
      <div className="absolute top-20 left-1/2 -translate-x-1/2 w-60 h-60 bg-burning-orange/10 rounded-full blur-3xl" />
      
      <div className="card-dark w-full max-w-md relative z-10">
        <div className="text-center mb-8">
          <span className="text-5xl">🔥</span>
          <h1 className="text-3xl font-display font-bold text-gold-gradient mt-4">Welcome Back</h1>
          <p className="text-parchment/60 mt-2">Sign in to continue your journey</p>
        </div>

        {error && (
          <div className="bg-red-900/30 border border-red-500 text-red-300 px-4 py-3 rounded-lg mb-4">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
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
              className="w-full bg-stone-700 border border-stone-600 text-parchment rounded-lg px-4 py-3 focus:border-gold focus:ring-1 focus:ring-gold outline-none transition"
              placeholder="••••••••"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full btn-primary text-lg disabled:opacity-50"
          >
            {loading ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        <p className="text-center text-parchment/60 mt-6">
          Don&apos;t have an account?{' '}
          <Link href="/register" className="text-gold hover:text-gold-dark transition">
            Register here
          </Link>
        </p>
      </div>
    </main>
  );
}
