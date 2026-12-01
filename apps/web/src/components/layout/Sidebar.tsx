'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { FileText, Home, LayoutTemplate, Settings } from 'lucide-react';
import { cn } from '@/lib/utils';

const NAV_ITEMS = [
  { href: '/', label: 'Home', icon: Home },
  { href: '/documents', label: 'Documents', icon: FileText },
  { href: '/templates', label: 'Templates', icon: LayoutTemplate },
  { href: '/settings', label: 'Settings', icon: Settings },
];

export function Sidebar() {
  const pathname = usePathname();

  const isActive = (href: string) =>
    href === '/' ? pathname === '/' : pathname.startsWith(href);

  return (
    <aside className="sticky top-0 hidden h-screen w-20 shrink-0 flex-col items-center border-r border-white/70 bg-white/85 py-5 shadow-[6px_0_24px_rgba(55,75,40,0.05)] backdrop-blur-xl md:flex">
      <Link
        href="/"
        aria-label="SpareLab home"
        className="mb-8 flex size-11 items-center justify-center rounded-xl bg-primary text-lg font-bold text-primary-foreground shadow-sm"
      >
        S
      </Link>

      <nav aria-label="Main navigation" className="flex w-full flex-col items-center gap-2">
        {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
          const active = isActive(href);
          return (
            <Link
              key={href}
              href={href}
              aria-label={label}
              aria-current={active ? 'page' : undefined}
              title={label}
              className={cn(
                'relative flex size-11 items-center justify-center rounded-xl transition-colors',
                active
                  ? 'bg-secondary text-primary shadow-sm'
                  : 'text-muted-foreground hover:bg-secondary/70 hover:text-foreground',
              )}
            >
              {active && (
                <span className="absolute -left-px top-1/2 h-8 w-1 -translate-y-1/2 rounded-r-full bg-primary" />
              )}
              <Icon className="size-5" aria-hidden="true" />
            </Link>
          );
        })}
      </nav>

      <div className="mt-auto rounded-full bg-secondary px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-secondary-foreground">
        SL
      </div>
    </aside>
  );
}
