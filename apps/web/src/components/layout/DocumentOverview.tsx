'use client';

import { useEffect, useState } from 'react';
import { FileText, Plus, Users, Clock } from 'lucide-react';
import { cn } from '@/lib/utils';
import { apiService } from '@/services/api';

export function DocumentOverview() {
  const [counts, setCounts] = useState({
    documents: '—',
    templates: '—',
  });

  useEffect(() => {
    let mounted = true;

    Promise.all([
      apiService.getDocuments({ limit: 1 }).catch(() => null),
      apiService.getTemplates({ limit: 1 }).catch(() => null),
    ]).then(([documents, templates]) => {
      if (!mounted) return;
      setCounts({
        documents: documents ? String(documents.meta.total) : '—',
        templates: templates ? String(templates.meta.total) : '—',
      });
    });

    return () => {
      mounted = false;
    };
  }, []);

  const stats = [
    { label: 'Total Documents', value: counts.documents, icon: FileText, color: 'text-primary' },
    { label: 'Pending Review', value: '—', icon: Clock, color: 'text-muted-foreground' },
    { label: 'Templates', value: counts.templates, icon: Plus, color: 'text-muted-foreground' },
    { label: 'Collaborators', value: '—', icon: Users, color: 'text-muted-foreground' },
  ];

  return (
    <aside className="w-full shrink-0 space-y-6 lg:w-64">
      <div className="space-y-3">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
          Overview
        </h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
          {stats.map((stat) => (
            <div key={stat.label} className="rounded-lg border border-border bg-card p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-medium text-muted-foreground">{stat.label}</p>
                  <p className="text-xl font-bold text-foreground">{stat.value}</p>
                </div>
                <div className="rounded-lg bg-secondary p-2">
                  <stat.icon className={cn('size-5', stat.color)} />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </aside>
  );
}
