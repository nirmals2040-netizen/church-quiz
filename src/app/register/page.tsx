'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { registerUser } from '@/lib/actions';
import { AuthShell, FormError } from '@/components/ui/AuthShell';

interface Team {
  id: number;
  name: string;
  color: string;
}

export default function RegisterPage() {
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [teams, setTeams] = useState<Team[]>([]);
  const [username, setUsername] = useState('');
  const [sent, setSent] = useState(false);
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
    const result: Awaited<ReturnType<typeof registerUser>> = await registerUser(new FormData(e.currentTarget)).catch(() => ({ error: 'Couldn’t reach the server just now. Please try again.' }));
    if (result.error) {
      setError(result.error);
      setLoading(false);
    } else if (result.pending) {
      setSent(true);
    } else {
      router.push('/');
      router.refresh();
    }
  };

  if (sent) {
    return (
      <AuthShell icon="⛺" title="Request sent" subtitle="Your tent is pitched at the edge of the camp">
        <div className="surface-inset p-5 text-center">
          <p className="ink">
            The admin has been told that <b>@{username}</b> wants to join. You can sign in as soon as your registration is approved.
          </p>
        </div>
        <Link href="/login" className="btn-secondary mt-6 w-full text-lg">
          Go to sign in
        </Link>
      </AuthShell>
    );
  }

  return (
    <AuthShell icon="⛺" title="Join the journey" subtitle="Register, then wait for the admin to let you in">
      <FormError error={error} />
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="label" htmlFor="name">Your name</label>
          <input id="name" name="name" required className="input" placeholder="Your full name" />
        </div>
        <div>
          <label className="label" htmlFor="username">Username</label>
          <input
            id="username"
            name="username"
            required
            value={username}
            onChange={e => setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_.]/g, ''))}
            maxLength={20}
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            className="input"
            placeholder="e.g. miriam_g"
          />
          <p className="ink-soft mt-1 text-xs">3–20 characters: lowercase letters, numbers, dots or underscores.</p>
        </div>
        <div>
          <label className="label" htmlFor="password">Password</label>
          <input id="password" type="password" name="password" required minLength={6} autoComplete="new-password" className="input" placeholder="At least 6 characters" />
        </div>
        <div>
          <p className="label">Choose your team</p>
          <div className="grid grid-cols-2 gap-2">
            {teams.map(team => (
              <label
                key={team.id}
                className="surface-inset flex cursor-pointer items-center gap-2 px-3 py-2 transition hover:-translate-y-0.5 has-[:checked]:ring-2 has-[:checked]:ring-gold-dark dark:has-[:checked]:ring-gold"
              >
                <input type="radio" name="teamId" value={team.id} required className="accent-gold-dark" />
                <span className="h-3 w-3 shrink-0 rounded-full" style={{ backgroundColor: team.color }} />
                <span className="ink text-sm">{team.name}</span>
              </label>
            ))}
          </div>
        </div>
        <button type="submit" disabled={loading} className="btn-secondary w-full text-lg">
          {loading ? 'Sending…' : 'Ask to join'}
        </button>
      </form>
      <p className="ink-muted mt-6 text-center">
        Already approved?{' '}
        <Link href="/login" className="font-bold text-gold-dark hover:underline dark:text-gold">
          Sign in
        </Link>
      </p>
    </AuthShell>
  );
}
