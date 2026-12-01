import Link from 'next/link';
import { ArrowUpRight, Palette, Server } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api';

export default function SettingsPage() {
  return (
    <main className="mx-auto w-full max-w-[1400px] space-y-6 px-4 py-6 sm:px-6 lg:px-8">
      <div className="space-y-2">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">
          Preferences
        </p>
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Settings</h1>
        <p className="text-sm text-muted-foreground">
          Environment and workspace information.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader className="pb-4">
            <CardTitle className="flex items-center gap-2 text-base">
              <Server className="size-4 text-primary" /> API connection
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <p className="text-muted-foreground">Configured API base URL:</p>
            <code className="block break-all rounded-lg bg-secondary px-3 py-2 text-xs text-secondary-foreground">
              {API_URL}
            </code>
            <p className="text-xs text-muted-foreground">
              Set <code>NEXT_PUBLIC_API_URL</code> in <code>.env.local</code> to use a different backend.
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-4">
            <CardTitle className="flex items-center gap-2 text-base">
              <Palette className="size-4 text-primary" /> Appearance
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <p className="text-muted-foreground">
              The workspace uses the SpareLab green palette and glass surfaces, matching the
              storefront builder.
            </p>
            <Link
              href="/templates"
              className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
            >
              Open templates <ArrowUpRight className="size-3" />
            </Link>
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
