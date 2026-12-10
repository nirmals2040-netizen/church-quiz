'use client';

import { logoutUser } from '@/lib/actions';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { LogoutIcon } from './ui/icons';

export function LogoutButton() {
  const router = useRouter();
  const [leaving, setLeaving] = useState(false);

  const handleLogout = async () => {
    setLeaving(true);
    await logoutUser();
    router.push('/');
    router.refresh();
  };

  return (
    <button
      type="button"
      onClick={handleLogout}
      disabled={leaving}
      className="nav-pill border-red-400/40 bg-red-500/10 text-red-200 hover:bg-red-500/25 disabled:opacity-60"
    >
      <LogoutIcon /> {leaving ? 'Leaving…' : 'Logout'}
    </button>
  );
}
