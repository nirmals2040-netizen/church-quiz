'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { loginUser } from '@/lib/actions';
import { AuthShell, FormError } from '@/components/ui/AuthShell';

export default function LoginPage() {
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    const result = await loginUser(new FormData(e.currentTarget));
    if (result.error) {
      setError(result.error);
      setLoading(false);
    } else {
      router.push('/');
      router.refresh();
    }
  };

  return (
    <AuthShell icon="🔥" title="Welcome back" subtitle="Sign in to continue your journey">
      <FormError error={error} />
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="label" htmlFor="username">Username</label>
          <input id="username" name="username" required autoComplete="username" autoCapitalize="none" spellCheck={false} className="input" placeholder="e.g. miriam_g" />
        </div>
        <div>
          <label className="label" htmlFor="password">Password</label>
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
