import Link from 'next/link';
import { ThemeToggle } from '@/components/journey/ThemeToggle';

/** Desert backdrop shared by the sign-in and registration pages. Day sky in light mode, starry night in dark. */
export function AuthShell({ icon, title, subtitle, children }: { icon: React.ReactNode; title: string; subtitle: string; children: React.ReactNode }) {
  return (
    <main className="page relative flex min-h-screen items-center justify-center overflow-hidden p-4">
      <div className="pointer-events-none absolute inset-0" aria-hidden>
        <div className="absolute -top-24 left-1/2 h-72 w-72 -translate-x-1/2 rounded-full bg-amber-300/40 blur-3xl dark:bg-burning-orange/15" />
        <svg className="absolute bottom-0 left-0 w-full" viewBox="0 0 1440 220" preserveAspectRatio="none">
          <path d="M0 150 Q 240 90 480 140 T 960 120 T 1440 140 V220 H0Z" className="fill-[#e7c58c] dark:fill-[#1d2240]" />
          <path d="M0 185 Q 300 140 620 180 T 1440 170 V220 H0Z" className="fill-[#d9ad6b] dark:fill-[#141832]" />
        </svg>
      </div>
      <div className="absolute right-4 top-4 z-20">
        <ThemeToggle />
      </div>
      <div className="surface relative z-10 w-full max-w-md !p-8">
        <div className="mb-7 text-center">
          {typeof icon === 'string' ? <span className="text-5xl">{icon}</span> : icon}
          <h1 className="mt-3 font-display text-3xl font-bold text-gold-gradient">{title}</h1>
          <p className="ink-muted mt-2">{subtitle}</p>
        </div>
        {children}
      </div>
      <Link href="/" className="ink-soft absolute bottom-4 z-10 text-sm hover:underline">
        ← Back to the start
      </Link>
    </main>
  );
}

export function FormError({ error }: { error: string }) {
  if (!error) return null;
  return <div className="mb-4 rounded-xl border border-red-400 bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-950/40 dark:text-red-300">{error}</div>;
}
