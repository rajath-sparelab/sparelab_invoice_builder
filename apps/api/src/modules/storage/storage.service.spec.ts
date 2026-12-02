/**
 * Unit tests for the S3-compatible storage service.
 *
 * These tests mock `fetch` so they do not require a live S3/MinIO instance.
 * They verify Signature V4 signing headers are applied and responses are parsed.
 */

import { StorageService } from './storage.service';

const CONFIG = {
  endpoint: 'http://localhost:9000',
  region: 'us-east-1',
  bucket: 'test-bucket',
  accessKey: 'test-access-key',
  secretKey: 'test-secret-key',
  pathStyle: true,
};

function mockFetch(response: Response) {
  (globalThis as any).fetch = jest.fn().mockResolvedValue(response);
}

function makeOkResponse(init: ResponseInit = {}): Response {
  return new Response(null, {
    status: 200,
    statusText: 'OK',
    headers: { 'content-length': '123', ...init.headers },
    ...init,
  });
}

function makeErrorResponse(status: number, text: string): Response {
  return new Response(text, { status, statusText: text });
}

describe('StorageService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('uploads an object with Signature V4 headers', async () => {
    const body = Buffer.from('fake pdf content');
    mockFetch(makeOkResponse());

    const service = new StorageService(CONFIG);
    const result = await service.uploadObject({
      key: 'documents/TAX_INVOICE/26-27/doc-1/1/document.pdf',
      body,
      mimeType: 'application/pdf',
    });

    expect(fetch).toHaveBeenCalledTimes(1);
    const call = (fetch as jest.Mock).mock.calls[0];
    const url = call[0] as string;
    const init = call[1] as RequestInit;

    expect(url).toContain('/test-bucket/');
    expect(url).toContain('documents%2FTAX_INVOICE%2F26-27%2Fdoc-1%2F1%2Fdocument.pdf');
    expect(init.method).toBe('PUT');
    const headers = init.headers as Record<string, string>;
    expect(headers).toHaveProperty('Authorization');
    expect(headers['Authorization']).toContain('AWS4-HMAC-SHA256');
    expect(headers).toHaveProperty('x-amz-date');
    expect(headers).toHaveProperty('x-amz-content-sha256');
    expect(result.key).toBe('documents/TAX_INVOICE/26-27/doc-1/1/document.pdf');
    expect(result.size).toBe(body.length);
    expect(result.sha256Checksum).toBeDefined();
  });

  it('returns null for HEAD on a missing object', async () => {
    mockFetch(makeErrorResponse(404, 'Not Found'));

    const service = new StorageService(CONFIG);
    const info = await service.headObject('missing/key.pdf');

    expect(info).toBeNull();
  });

  it('generates a presigned GET URL with expiration', async () => {
    mockFetch(makeOkResponse());

    const service = new StorageService(CONFIG);
    const { url, expiresIn } = await service.getPresignedUrl({
      key: 'documents/TAX_INVOICE/26-27/doc-1/1/document.pdf',
      filename: 'invoice.pdf',
      expirationSeconds: 300,
    });

    expect(url).toContain('X-Amz-Algorithm=AWS4-HMAC-SHA256');
    expect(url).toContain('X-Amz-Signature=');
    expect(url).toContain('X-Amz-Expires=300');
    expect(url).toContain('response-content-disposition=attachment%3B+filename%3D%22invoice.pdf%22');
    expect(expiresIn).toBe(300);
  });

  it('throws on non-404 HEAD failures', async () => {
    mockFetch(makeErrorResponse(500, 'Internal Server Error'));

    const service = new StorageService(CONFIG);
    await expect(service.headObject('key.pdf')).rejects.toThrow();
  });

  it('deletes an object successfully', async () => {
    mockFetch(makeOkResponse());

    const service = new StorageService(CONFIG);
    await expect(service.deleteObject('key.pdf')).resolves.toBeUndefined();
    expect(fetch).toHaveBeenCalledTimes(1);
    const call = (fetch as jest.Mock).mock.calls[0];
    const init = call[1] as RequestInit;
    expect(init.method).toBe('DELETE');
  });

  it('uses virtual-hosted-style URL when pathStyle is false', async () => {
    mockFetch(makeOkResponse());

    const service = new StorageService({ ...CONFIG, pathStyle: false });
    await service.uploadObject({
      key: 'key.pdf',
      body: Buffer.from('x'),
    });

    const call = (fetch as jest.Mock).mock.calls[0];
    const url = call[0] as string;
    expect(url).toContain('test-bucket.');
    expect(url).not.toContain('/test-bucket/');
  });
});
