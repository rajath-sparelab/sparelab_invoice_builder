'use client';

import Link from 'next/link';
import { ArrowUpRight, FileText } from 'lucide-react';
import type { Template } from '@/services/api';
import { Card, CardContent } from '@/components/ui/card';
import { StatusBadge } from './StatusBadge';
import { DOCUMENT_TYPES } from '@/lib/template-config';

interface TemplateCardProps {
  template: Template;
}

function documentTypeLabel(value: string): string {
  const match = DOCUMENT_TYPES.find((t) => t.value === value);
  return match ? match.label : value;
}

export function TemplateCard({ template }: TemplateCardProps) {
  const updatedAt = new Date(template.updatedAt).toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

  return (
    <Card className="flex h-full min-w-0 flex-col overflow-hidden border-border/70 bg-card/90 shadow-sm transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md">
      <CardContent className="flex h-full min-w-0 flex-col gap-3 p-5">
        <div className="flex min-w-0 items-start justify-between gap-3">
          <div className="min-w-0">
            <Link
              href={`/templates/${template.id}`}
              className="line-clamp-1 text-base font-semibold leading-snug text-foreground hover:text-primary hover:underline"
            >
              {template.name}
            </Link>
            <p className="mt-1 line-clamp-2 break-words text-xs text-muted-foreground">
              {template.description ?? 'No description'}
            </p>
          </div>
          <StatusBadge status={template.status} className="shrink-0" />
        </div>

        <div className="mt-auto flex flex-wrap items-center gap-x-3 gap-y-1 border-t pt-3 text-xs text-muted-foreground">
          <span className="inline-flex min-w-0 items-center gap-1.5">
            <FileText className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">{documentTypeLabel(template.documentType)}</span>
          </span>
          <span className="shrink-0 rounded bg-muted px-1.5 py-0.5 font-medium">
            v{template.currentVersion?.versionNumber ?? '—'}
          </span>
          <span className="ml-auto shrink-0 tabular-nums">{updatedAt}</span>
        </div>

        <div className="flex justify-end">
          <Link
            href={`/templates/${template.id}`}
            className="inline-flex h-8 items-center gap-1.5 rounded-md bg-primary/10 px-3 text-xs font-medium text-primary transition-colors hover:bg-primary/20"
          >
            Open template
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}
