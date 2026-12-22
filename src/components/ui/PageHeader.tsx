import Link from 'next/link';
import type { SessionUser } from '@/lib/auth';
import { ThemeToggle } from '@/components/journey/ThemeToggle';
import { BackIcon } from './icons';

interface Props {
  title: string;
  subtitle?: string;
  backHref?: string;
  backLabel?: string;
  user?: SessionUser | null;
  children?: React.ReactNode;
}

/** The bar at the top of every inner page: back link, title, who is signed in, and the day/night switch. */
export function PageHeader({ title, subtitle, backHref = '/', backLabel = 'Journey map', user, children }: Props) {
  return (
    <header className="sticky top-0 z-40 border-b border-black/10 bg-gradient-to-r from-[#3b2614] via-[#4a3019] to-[#3b2614] text-parchment shadow-xl transition-colors duration-700 dark:border-orange-500/20 dark:from-[#070b1f] dark:via-[#121a3d] dark:to-[#070b1f]">
      <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3">
        <Link
          href={backHref}
          className="nav-pill border-white/20 bg-white/10 text-parchment hover:bg-white/20"
          aria-label={`Back to ${backLabel}`}
        >
          <BackIcon />
          <span className="hidden sm:inline">{backLabel}</span>
        </Link>
        <div className="min-w-0 flex-1">
          <h1 className="truncate font-display text-lg font-bold text-gold-gradient sm:text-2xl">{title}</h1>
          {subtitle && <p className="truncate text-xs italic text-parchment/60">{subtitle}</p>}
        </div>
        {children}
        {user && (
          <div className="hidden text-right leading-tight md:block">
            <p className="text-sm text-parchment/70">{user.name}</p>
            <p className="text-xs font-bold text-gold">{user.is_admin ? 'Admin' : user.team_name}</p>
          </div>
        )}
        <ThemeToggle />
      </div>
    </header>
  );
}
