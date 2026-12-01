'use client';

import { HealthStatus } from '@/components/layout/HealthStatus';
import { DocumentOverview } from '@/components/layout/DocumentOverview';

export default function Dashboard() {
  return (
    <main className="mx-auto w-full max-w-[1400px] space-y-6 px-4 py-6 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
        <div className="min-w-0 flex-1 space-y-4">
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">
              Workspace
            </p>
            <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
              Document Builder
            </h1>
            <p className="max-w-2xl text-sm text-muted-foreground">
              Create, configure, and publish professional automotive documents from one place.
            </p>
          </div>
          <HealthStatus />
        </div>
        <DocumentOverview />
      </div>
    </main>
  );
}
