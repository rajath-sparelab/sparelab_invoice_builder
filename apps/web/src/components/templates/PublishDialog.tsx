'use client';

import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { apiService } from '@/services/api';

interface PublishDialogProps {
  open: boolean;
  onClose: () => void;
  templateId: string;
  versionId: string;
  versionNumber: number;
  onSuccess: () => void;
}

export function PublishDialog({
  open,
  onClose,
  templateId,
  versionId,
  versionNumber,
  onSuccess,
}: PublishDialogProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !loading) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, loading, onClose]);

  const handlePublish = async () => {
    setLoading(true);
    setError(null);
    try {
      await apiService.publishVersion(templateId, versionId);
      onSuccess();
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to publish version. Please try again.',
      );
    } finally {
      setLoading(false);
    }
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm"
      onClick={() => {
        if (!loading) onClose();
      }}
    >
      <Card
        role="dialog"
        aria-modal="true"
        aria-labelledby="publish-dialog-title"
        className="w-full max-w-md bg-card shadow-xl"
        onClick={(event) => event.stopPropagation()}
      >
        <CardHeader>
          <CardTitle id="publish-dialog-title">Publish version v{versionNumber}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Publishing will make this version the current published version of the template.
            This action cannot be undone from this screen.
          </p>
          {error && (
            <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
              {error}
            </div>
          )}
          <div className="flex flex-col-reverse justify-end gap-2 sm:flex-row">
            <Button variant="outline" onClick={onClose} disabled={loading}>
              Cancel
            </Button>
            <Button onClick={handlePublish} disabled={loading}>
              {loading ? 'Publishing…' : 'Publish'}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
