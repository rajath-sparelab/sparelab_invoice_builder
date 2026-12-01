'use client';

import React from 'react';
import type { DocumentData, TemplateConfiguration } from '@sparelab/contracts';
import { DocumentRenderer } from './DocumentRenderer';

/**
 * Representative sample document data used by the live preview so the preview
 * always renders something meaningful without needing a backend round-trip.
 */
const SAMPLE_DATA: DocumentData = {
  documentNumber: 'INV-2026-001',
  documentDate: '26 Nov 2026',
  title: 'Tax Invoice',
  seller: {
    name: 'SpareLab Supplies',
    address: '123 Industrial Area, Mumbai, MH 400001',
    gstin: '27AABCU9603R1ZM',
  },
  customer: {
    name: 'Acme Traders',
    address: '456 Market Street, Bengaluru, KA 560001',
    gstin: '29ABCDE1234F1Z5',
  },
  items: [
    { item: 'Widget A', quantity: 2, unitPrice: 750, taxableAmount: 1500, totalAmount: 1500 },
    { item: 'Widget B', quantity: 1, unitPrice: 2500, taxableAmount: 2500, totalAmount: 2500 },
    { item: 'Widget C', quantity: 3, unitPrice: 400, taxableAmount: 1200, totalAmount: 1200 },
  ],
  subtotal: 5200,
  tax: 936,
  total: 6136,
  page: 1,
  showHeader: true,
  showLogo: true,
};

interface LivePreviewProps {
  config: TemplateConfiguration | null;
}

interface BoundaryProps {
  children: React.ReactNode;
  resetKey: unknown;
}

interface BoundaryState {
  error: string | null;
}

class PreviewErrorBoundary extends React.Component<BoundaryProps, BoundaryState> {
  state: BoundaryState = { error: null };

  static getDerivedStateFromError(error: unknown): BoundaryState {
    return {
      error: error instanceof Error ? error.message : 'Failed to render preview.',
    };
  }

  componentDidUpdate(prevProps: BoundaryProps) {
    if (prevProps.resetKey !== this.props.resetKey && this.state.error) {
      this.setState({ error: null });
    }
  }

  render() {
    if (this.state.error) {
      return (
        <div className="mx-auto max-w-sm rounded-xl border border-destructive/30 bg-destructive/10 p-6 text-center">
          <p className="text-sm text-destructive">{this.state.error}</p>
          <button
            type="button"
            onClick={() => this.setState({ error: null })}
            className="mt-3 text-xs font-medium text-primary underline underline-offset-4"
          >
            Try again
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}

export function LivePreview({ config }: LivePreviewProps) {
  return (
    <section className="flex min-w-0 flex-1 flex-col bg-muted/30">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b bg-card/85 px-4 py-2 backdrop-blur-xl">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Live preview
        </h2>
        <span className="rounded-md bg-primary/10 px-1.5 py-0.5 text-[10px] font-medium text-primary">
          Sample data
        </span>
      </div>

      <div className="flex-1 overflow-auto p-4">
        {config ? (
          <PreviewErrorBoundary resetKey={config}>
            <DocumentRenderer config={config} data={SAMPLE_DATA} />
          </PreviewErrorBoundary>
        ) : (
          <div className="mx-auto max-w-sm rounded-xl border bg-card p-8 text-center text-sm text-muted-foreground">
            Select a template to see its live preview.
          </div>
        )}
      </div>
    </section>
  );
}
