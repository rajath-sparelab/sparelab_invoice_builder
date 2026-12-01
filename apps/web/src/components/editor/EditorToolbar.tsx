'use client';

import {
  AlertCircle,
  CheckCircle2,
  Download,
  Eye,
  FileText,
  Redo,
  Save,
  SlidersHorizontal,
  Undo,
} from 'lucide-react';
import { Button } from '@/components/ui/button';

interface EditorToolbarProps {
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onSave: () => void;
  onPageSettings: () => void;
  onTogglePreview: () => void;
  previewEnabled: boolean;
  saving: boolean;
  saveStatus: 'idle' | 'saving' | 'saved' | 'error';
  saveError: string | null;
  onRetrySave: () => void;
  onDownloadPdf: () => void;
  downloadingPdf: boolean;
}

export function EditorToolbar({
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  onSave,
  onPageSettings,
  onTogglePreview,
  previewEnabled,
  saving,
  saveStatus,
  saveError,
  onRetrySave,
  onDownloadPdf,
  downloadingPdf,
}: EditorToolbarProps) {
  const statusIcon =
    saveStatus === 'saved' ? (
      <CheckCircle2 className="size-4 text-primary" />
    ) : saveStatus === 'error' ? (
      <AlertCircle className="size-4 text-destructive" />
    ) : (
      <FileText className="size-4 text-muted-foreground" />
    );

  const statusText =
    saveStatus === 'saving' || saving
      ? 'Saving…'
      : saveStatus === 'saved'
        ? 'Saved'
        : saveStatus === 'error'
          ? 'Save failed'
          : 'Unsaved changes';

  return (
    <div className="border-b bg-card/85 px-3 py-2 backdrop-blur-xl sm:px-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            size="sm"
            variant="outline"
            onClick={onUndo}
            disabled={!canUndo}
            aria-label="Undo"
          >
            <Undo className="size-3" />
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={onRedo}
            disabled={!canRedo}
            aria-label="Redo"
          >
            <Redo className="size-3" />
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={onPageSettings}
            aria-label="Page settings"
            title="Page settings"
          >
            <SlidersHorizontal className="size-3" />
          </Button>
          <Button
            size="sm"
            variant={previewEnabled ? 'default' : 'outline'}
            onClick={onTogglePreview}
            aria-pressed={previewEnabled}
          >
            <Eye className="size-3" />
            <span className="ml-1 text-xs">Preview</span>
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={onDownloadPdf}
            disabled={downloadingPdf}
          >
            <Download className="size-3" />
            <span className="ml-1 text-xs">
              {downloadingPdf ? 'Generating…' : 'Download PDF'}
            </span>
          </Button>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-2 rounded-lg border border-transparent bg-muted/60 px-3 py-1.5">
            {statusIcon}
            <span className="text-xs font-medium text-foreground">{statusText}</span>
          </div>
          <Button size="sm" onClick={onSave} disabled={saving}>
            <Save className="mr-1.5 size-3" />
            {saving ? 'Saving…' : 'Save'}
          </Button>
        </div>
      </div>

      {saveError && (
        <div className="mt-2 flex flex-wrap items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2">
          <AlertCircle className="size-3 shrink-0 text-destructive" />
          <span className="text-xs text-destructive">{saveError}</span>
          <Button
            size="sm"
            variant="ghost"
            onClick={onRetrySave}
            className="text-destructive hover:bg-destructive/10"
          >
            Retry
          </Button>
        </div>
      )}
    </div>
  );
}
