'use client';

import { logoutUser } from '@/lib/actions';
import { useRouter } from 'next/navigation';

export function LogoutButton() {
  const router = useRouter();
  
  const handleLogout = async () => {
    await logoutUser();
    router.push('/');
    router.refresh();
  };

  return (
    <button
      onClick={handleLogout}
      className="bg-red-600/20 border border-red-500 rounded-lg px-4 py-2 text-red-300 hover:bg-red-600/30 transition"
    >
      Logout
    </button>
  );
}
