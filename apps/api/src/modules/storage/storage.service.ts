/**
 * S3-compatible object storage service.
 *
 * Provides a provider-agnostic abstraction over S3-compatible storage (AWS S3,
 * MinIO, etc.) using only Node.js built-in `fetch` and `crypto` (AWS Signature
 * V4 signing). No external AWS SDK is required.
 *
 * Business document logic never touches storage details directly; it uses this
 * service through the `StoragePort` interface.
 *
 * Security:
 * - Signed URLs are short-lived and configurable.
 * - Storage credentials never leave the backend.
 * - Objects are never made publicly accessible.
 */

import { signV4Request } from './sign-v4';
import crypto from 'crypto';

export interface StorageConfig {
  endpoint: string;
  region: string;
  bucket: string;
  accessKey: string;
  secretKey: string;
  pathStyle?: boolean; // true for MinIO / S3-compatible without virtual-hosted
  signedUrlExpirationSeconds?: number;
  service?: string; // default 's3'
}

export interface StorageObjectInfo {
  key: string;
  size: number;
  lastModified: Date;
  etag?: string;
}

export interface UploadResult {
  key: string;
  bucket: string;
  size: number;
  sha256Checksum: string;
  mimeType: string;
}

class StorageService {
  private readonly config: Required<StorageConfig>;
  private readonly baseUrl: string;

  constructor(config: StorageConfig) {
    this.config = {
      pathStyle: true,
      signedUrlExpirationSeconds: 900, // 15 minutes default
      service: 's3',
      ...config,
    };

    // Normalize endpoint: strip trailing slash and protocol for host assembly.
    const endpoint = this.config.endpoint.replace(/\/+$/, '');
    const hasProtocol = /^https?:\/\//i.test(endpoint);
    const host = hasProtocol ? endpoint.replace(/^https?:\/\//i, '') : endpoint;
    const protocol = hasProtocol ? endpoint.match(/^([a-z]+):\/\//i)![1] : 'https';
    this.baseUrl = `${protocol}://${host}`;
  }

  /* ------------------------------------------------------------------ */
  // Helpers
  /* ------------------------------------------------------------------ */

  private objectUrl(key: string): string {
    // S3 path-style: {endpoint}/{bucket}/{key}
    // Virtual-hosted-style: {bucket}.{endpoint}/{key}
    if (this.config.pathStyle) {
      return `${this.baseUrl}/${encodeURIComponent(this.config.bucket)}/${encodeURIComponent(key)}`;
    }
    const [protocol, host] = this.baseUrl.split('://');
    return `${protocol}://${this.config.bucket}.${host}/${encodeURIComponent(key)}`;
  }

  private sha256Hex(data: Buffer): string {
    return crypto.createHash('sha256').update(data).digest('hex');
  }

  private md5Hex(data: Buffer): string {
    return crypto.createHash('md5').update(data).digest('hex');
  }

  /* ------------------------------------------------------------------ */
  // Public API
  /* ------------------------------------------------------------------ */

  /**
   * Upload a PDF (or any object) to object storage.
   *
   * Returns the object key, bucket, size, SHA-256 checksum and MIME type.
   */
  async uploadObject({
    key,
    body,
    mimeType = 'application/pdf',
  }: {
    key: string;
    body: Buffer | string;
    mimeType?: string;
  }): Promise<UploadResult> {
    const buffer = Buffer.isBuffer(body) ? body : Buffer.from(body);
    const url = this.objectUrl(key);

    const headers: Record<string, string> = {
      'Content-Type': mimeType,
      'Content-Length': String(buffer.length),
      'x-amz-acl': 'private',
    };

    const signed = signV4Request(this.config, {
      method: 'PUT',
      uri: url,
      headers,
      body: buffer,
    });

    const res = await fetch(url, {
      method: 'PUT',
      headers: signed,
      body: buffer as unknown as BodyInit,
    });

    if (!res.ok) {
      const text = await res.text().catch(() => '');
      throw new Error(
        `Failed to upload object "${key}": ${res.status} ${res.statusText}${text ? `: ${text}` : ''}`,
      );
    }

    return {
      key,
      bucket: this.config.bucket,
      size: buffer.length,
      sha256Checksum: this.sha256Hex(buffer),
      mimeType,
    };
  }

  /**
   * Get object metadata (HEAD request).
   */
  async headObject(key: string): Promise<StorageObjectInfo | null> {
    const url = this.objectUrl(key);
    const headers: Record<string, string> = {};

    const signed = signV4Request(this.config, {
      method: 'HEAD',
      uri: url,
      headers,
    });

    const res = await fetch(url, {
      method: 'HEAD',
      headers: signed,
    });

    if (res.status === 404) return null;
    if (!res.ok) {
      const text = await res.text().catch(() => '');
      throw new Error(
        `HEAD object "${key}" failed: ${res.status} ${res.statusText}${text ? `: ${text}` : ''}`,
      );
    }

    return {
      key,
      size: Number(res.headers.get('content-length') ?? 0),
      lastModified: res.headers.get('last-modified')
        ? new Date(res.headers.get('last-modified')!)
        : new Date(),
      etag: res.headers.get('etag') ?? undefined,
    };
  }

  /**
   * Check whether an object exists.
   */
  async objectExists(key: string): Promise<boolean> {
    const info = await this.headObject(key);
    return info !== null;
  }

  /**
   * Generate a short-lived presigned GET URL for downloading an object.
   *
   * The URL is a temporary bearer credential — callers must not log it.
   */
  async getPresignedUrl({
    key,
    filename,
    expirationSeconds,
  }: {
    key: string;
    filename?: string;
    expirationSeconds?: number;
  }): Promise<{ url: string; expiresIn: number }> {
    const expiresIn = expirationSeconds ?? this.config.signedUrlExpirationSeconds;
    const now = new Date();
    const expiration = new Date(now.getTime() + expiresIn * 1000);
    const amzDate = expiration.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');

    const url = this.objectUrl(key);

    // Build query parameters including the X-Amz signature V4 query params.
    const queryParams = new URLSearchParams();
    queryParams.set('X-Amz-Algorithm', 'AWS4-HMAC-SHA256');
    queryParams.set('X-Amz-Credential', `${this.config.accessKey}/${this.credentialScope(expiration)}`);
    queryParams.set('X-Amz-Date', amzDate);
    queryParams.set('X-Amz-Expires', String(expiresIn));
    queryParams.set('X-Amz-SignedHeaders', 'host');

    if (filename) {
      queryParams.set('response-content-disposition', `attachment; filename="${filename}"`);
    }

    const signedUrl = `${url}?${queryParams.toString()}`;

    // Sign the URL (query-string form of Signature V4).
    const signed = signV4Request(this.config, {
      method: 'GET',
      uri: signedUrl,
      headers: { host: new URL(url).host },
      body: '',
      date: expiration,
    });

    // Extract the Authorization header and convert to query parameters.
    const auth = signed['Authorization'];
    // Parse: AWS4-HMAC-SHA256 Credential=..., SignedHeaders=..., Signature=...
    const signatureMatch = auth.match(/Signature=([^,]+)/);
    const signedHeadersMatch = auth.match(/SignedHeaders=([^,]+)/);

    const finalParams = new URLSearchParams(queryParams.toString());
    if (signatureMatch) finalParams.set('X-Amz-Signature', signatureMatch[1]);
    if (signedHeadersMatch) finalParams.set('X-Amz-SignedHeaders', signedHeadersMatch[1]);

    const finalUrl = `${url}?${finalParams.toString()}`;

    return { url: finalUrl, expiresIn };
  }

  /**
   * Delete an object from storage.
   */
  async deleteObject(key: string): Promise<void> {
    const url = this.objectUrl(key);
    const headers: Record<string, string> = {};

    const signed = signV4Request(this.config, {
      method: 'DELETE',
      uri: url,
      headers,
    });

    const res = await fetch(url, {
      method: 'DELETE',
      headers: signed,
    });

    if (!res.ok && res.status !== 404) {
      const text = await res.text().catch(() => '');
      throw new Error(
        `Failed to delete object "${key}": ${res.status} ${res.statusText}${text ? `: ${text}` : ''}`,
      );
    }
  }

  /* ------------------------------------------------------------------ */
  // Private helpers
  /* ------------------------------------------------------------------ */

  private credentialScope(date: Date): string {
    const dateStamp = date.toISOString().slice(0, 10).replace(/-/g, '');
    return `${dateStamp}/${this.config.region}/${this.config.service}/aws4_request`;
  }
}

export { StorageService };
