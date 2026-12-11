'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { loginUser } from '@/lib/actions';
import { AuthShell, FormError } from '@/components/ui/AuthShell';
import { BurningBush } from '@/components/BurningBush';

export default function LoginPage() {
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    const result = await loginUser(new FormData(e.currentTarget)).catch(() => ({ error: 'Couldn’t reach the server just now. Please try again.' }));
    if (result.error) {
      setError(result.error);
      setLoading(false);
    } else {
      router.push('/');
      router.refresh();
    }
  };

  return (
    <AuthShell
      icon={<BurningBush className="mx-auto -mb-2 -mt-4 h-32 w-32 drop-shadow-[0_0_24px_rgba(255,140,40,0.4)]" />}
      title="Welcome back" subtitle="Sign in to continue your journey">
      <FormError error={error} />
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="label" htmlFor="username">Username</label>
          <input id="username" name="username" required autoComplete="username" autoCapitalize="none" spellCheck={false} className="input" placeholder="e.g. miriam_g" />
        </div>
        <div>
          <div className="flex items-baseline justify-between">
            <label className="label" htmlFor="password">Password</label>
            <Link href="/forgot-password" className="text-sm font-bold text-gold-dark hover:underline dark:text-gold">
              Forgot password?
            </Link>
          </div>
          <input id="password" type="password" name="password" required autoComplete="current-password" className="input" placeholder="••••••••" />
        </div>
        <button type="submit" disabled={loading} className="btn-primary w-full text-lg">
          {loading ? 'Signing in…' : 'Sign in'}
        </button>
      </form>
      <p className="ink-muted mt-6 text-center">
        New here?{' '}
        <Link href="/register" className="font-bold text-gold-dark hover:underline dark:text-gold">
          Ask to join
        </Link>
      </p>
    </AuthShell>
  );
}
