import type { ReactNode } from 'react';
import { Link, useLocation } from 'wouter';
import { CalendarDays } from 'lucide-react';
import { BrandMark } from './brand';
import { scenarioDate } from '@/lib/data';
import { cn } from '@/lib/utils';

const tabs = [{ href: '/', label: 'Overview' }, { href: '/components', label: 'Component Library' }];

export function WorkshopShell({ children }: { children: ReactNode }) {
  const [loc] = useLocation();
  return (
    <div className="min-h-[100dvh] bg-background">
      <header className="sticky top-0 z-30 border-b bg-background/85 backdrop-blur">
        <div className="mx-auto max-w-7xl px-5 h-16 flex items-center justify-between gap-4">
          <Link href="/" data-testid="link-home"><BrandMark /></Link>
          <nav className="flex items-center gap-1 rounded-full border bg-card p-1 shadow-sm">
            {tabs.map((t) => {
              const active = t.href === '/' ? loc === '/' : loc.startsWith(t.href);
              return (
                <Link key={t.href} href={t.href} data-testid={`tab-${t.label.toLowerCase().replace(/\s/g, '-')}`}
                  className={cn('px-4 py-1.5 rounded-full text-sm font-semibold transition-colors', active ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground hover:bg-secondary')}>
                  {t.label}
                </Link>
              );
            })}
          </nav>
          <div className="hidden md:inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
            <CalendarDays className="h-3.5 w-3.5 text-primary/70" />
            <span>As of:</span>
            <span className="text-foreground font-semibold">{scenarioDate}</span>
          </div>
        </div>
      </header>
      <main>{children}</main>
    </div>
  );
}
