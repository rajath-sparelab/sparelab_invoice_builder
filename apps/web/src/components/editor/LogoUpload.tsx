'use client';

import React, { useCallback, useRef, useState } from 'react';

const MAX_IMAGE_SIZE_BYTES = 2 * 1024 * 1024; // 2 MB
const ALLOWED_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp']);

interface LogoUploadProps {
  value: string;
  onChange: (value: string) => void;
}

/**
 * Logo upload field for the Fill Document form.
 *
 * Supports file selection, drag-and-drop, preview, replace, remove, and an
 * optional URL input. Uploaded images are converted to validated Base64 data
 * URLs using browser APIs only — no S3/MinIO/upload infrastructure.
 *
 * SSRF note: external http(s) URLs are accepted only as plain text input.
 * The server-side HTML renderer validates them before Puppeteer fetches
 * anything, so arbitrary internal addresses cannot be requested.
 */
export function LogoUpload({ value, onChange }: LogoUploadProps) {
  const [preview, setPreview] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const accepted = Array.from(ALLOWED_TYPES).join(',');

  const clearLogo = useCallback(() => {
    setPreview(null);
    setError(null);
    if (inputRef.current) inputRef.current.value = '';
    onChange('');
  }, [onChange]);

  const handleFile = useCallback(
    (file: File) => {
      setError(null);
      if (!ALLOWED_TYPES.has(file.type)) {
        setError('Unsupported image format. Use PNG, JPEG or WebP.');
        return;
      }
      if (file.size > MAX_IMAGE_SIZE_BYTES) {
        setError(`Image too large (${(file.size / 1024 / 1024).toFixed(1)} MB). Maximum 2 MB.`);
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = reader.result as string;
        setPreview(dataUrl);
        onChange(dataUrl);
      };
      reader.onerror = () => setError('Failed to read image file.');
      reader.readAsDataURL(file);
    },
    [onChange]
  );

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragging(false);
      const file = e.dataTransfer.files[0];
      if (file) handleFile(file);
    },
    [handleFile]
  );

  const handlePaste = useCallback(
    (e: React.ClipboardEvent) => {
      const file = e.clipboardData?.files?.[0];
      if (file) {
        e.preventDefault();
        handleFile(file);
      }
    },
    [handleFile]
  );

  const handleChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (file) handleFile(file);
    },
    [handleFile]
  );

  const setUrl = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      setError(null);
      setPreview(null);
      const v = e.target.value.trim();
      onChange(v || '');
    },
    [onChange]
  );

  return (
    <div
      className="rounded-lg border border-input bg-background p-3"
      onDragEnter={(e) => { e.preventDefault(); setIsDragging(true); }}
      onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
      onDragLeave={(e) => { e.preventDefault(); setIsDragging(false); }}
      onDrop={handleDrop}
      onPaste={handlePaste}
    >
      <div className="space-y-3">
        {/* Preview / remove */}
        {preview ? (
          <div className="flex items-center gap-3">
            <img
              src={preview}
              alt="Logo preview"
              className="h-16 w-auto rounded border border-muted/50 object-contain bg-white"
            />
            <button
              type="button"
              onClick={clearLogo}
              className="text-xs text-destructive underline"
            >
              Remove
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <span className="text-xs text-muted-foreground">No logo</span>
          </div>
        )}

        {/* File input */}
        <div className="flex items-center gap-2">
          <input
            ref={inputRef}
            type="file"
            accept={accepted}
            onChange={handleChange}
            className="sr-only"
          />
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            disabled={isDragging}
            className="h-8 px-2 text-xs rounded border border-input bg-background hover:bg-muted focus:outline-none focus:ring-1 focus:ring-ring"
          >
            Choose image
          </button>
          <span className="text-[10px] text-muted-foreground">
            {isDragging ? 'Drop image here…' : 'PNG • JPEG • WebP • ≤2 MB'}
          </span>
        </div>

        {/* URL input */}
        <div className="flex gap-2">
          <input
            type="text"
            placeholder="Or image URL"
            value={value}
            onChange={setUrl}
            className="flex-1 h-8 rounded-lg border border-input bg-background px-2 py-1 text-xs focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/50"
          />
        </div>

        {error && (
          <p className="text-xs text-destructive">{error}</p>
        )}
      </div>
    </div>
  );
}
