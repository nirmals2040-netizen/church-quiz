'use client';

import Link from 'next/link';
import { useState } from 'react';
import { requestPasswordReset } from '@/lib/actions';
import { AuthShell, FormError } from '@/components/ui/AuthShell';

export default function ForgotPasswordPage() {
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [sentFor, setSentFor] = useState('');

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    const form = new FormData(e.currentTarget);
    const result = await requestPasswordReset(form).catch(() => ({ error: 'Couldn’t reach the server just now. Please try again.' }));
    setLoading(false);
    if (result.error) setError(result.error);
    else setSentFor(String(form.get('username') || '').trim());
  };

  if (sentFor) {
    return (
      <AuthShell icon="🕊️" title="Message sent" subtitle="Your request is on its way to the admin">
        <div className="surface-inset p-5 text-center">
          <p className="ink">
            If <b>{sentFor}</b> is a member, the admin has been asked to set a new password for you. They will tell you the new password; then sign in with it.
          </p>
        </div>
        <Link href="/login" className="btn-secondary mt-6 w-full text-lg">
          Back to sign in
        </Link>
      </AuthShell>
    );
  }

  return (
    <AuthShell icon="🗝️" title="Forgot password?" subtitle="The admin will set a new one for you">
      <FormError error={error} />
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="label" htmlFor="username">Your username</label>
          <input id="username" name="username" required autoComplete="username" autoCapitalize="none" spellCheck={false} className="input" placeholder="e.g. miriam_g" />
          <p className="ink-soft mt-1 text-xs">You can also type the email you first signed up with.</p>
        </div>
        <button type="submit" disabled={loading} className="btn-primary w-full text-lg">
          {loading ? 'Sending…' : 'Ask the admin for a new password'}
        </button>
      </form>
      <p className="ink-muted mt-6 text-center">
        Remembered it?{' '}
        <Link href="/login" className="font-bold text-gold-dark hover:underline dark:text-gold">
          Sign in
        </Link>
      </p>
    </AuthShell>
  );
}
