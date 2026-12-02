/**
 * AWS Signature V4 signing helpers.
 *
 * Implements the AWS Signature V4 algorithm using only Node.js built-in
 * `crypto` so the API does not require an external AWS SDK. Works with AWS S3
 * and any S3-compatible provider (MinIO, etc.) that accepts Signature V4.
 *
 * See: https://docs.aws.amazon.com/general/latest/gr/signature-version-4.html
 */

import crypto from 'crypto';

interface SignV4Config {
  accessKey: string;
  secretKey: string;
  region: string;
  service: string;
}

function hmac(key: Buffer | string, data: string): Buffer {
  return crypto.createHmac('sha256', key).update(data).digest();
}

function sha256(data: Buffer | string): Buffer {
  return crypto.createHash('sha256').update(data).digest();
}

function hex(data: Buffer): string {
  return data.toString('hex');
}

/** Derive the AWS Signature V4 signing key. */
function getSignatureKey(
  secretKey: string,
  dateStamp: string,
  region: string,
  service: string,
): Buffer {
  const kDate = hmac(`AWS4${secretKey}`, dateStamp);
  const kRegion = hmac(kDate, region);
  const kService = hmac(kRegion, service);
  return hmac(kService, 'aws4_request');
}

/**
 * Canonicalize headers for Signature V4: lowercase names, trim values,
 * sort by name, join with "\n", append signed header list.
 */
function canonicalHeaders(headers: Record<string, string>): string {
  const names = Object.keys(headers).sort((a, b) => a.toLowerCase().localeCompare(b.toLowerCase()));
  return names
    .map((name) => `${name.toLowerCase()}:${headers[name]}`)
    .join('\n');
}

function signedHeaders(headers: Record<string, string>): string {
  return Object.keys(headers)
    .map((name) => name.toLowerCase())
    .sort()
    .join(';');
}

/**
 * Build the canonical request string.
 */
function canonicalRequest(
  method: string,
  canonicalUri: string,
  canonicalQueryString: string,
  headers: Record<string, string>,
  payloadHash: string,
): string {
  return [
    method,
    canonicalUri,
    canonicalQueryString,
    canonicalHeaders(headers) + '\n',
    signedHeaders(headers),
    payloadHash,
  ].join('\n');
}

/**
 * Build the string to sign.
 */
function stringToSign(
  algorithm: string,
  amzDate: string,
  credentialScope: string,
  canonicalRequestHash: string,
): string {
  return [
    algorithm,
    amzDate,
    credentialScope,
    canonicalRequestHash,
  ].join('\n');
}

/**
 * Sign a string with the derived signing key.
 */
function signString(key: Buffer, stringToSign: string): string {
  return hex(hmac(key, stringToSign));
}

/**
 * Build an Authorization header for an S3-compatible request using Signature V4.
 */
export function signV4Request(
  config: SignV4Config,
  {
    method,
    uri,
    queryString = '',
    headers,
    body = '',
    date = new Date(),
  }: {
    method: string;
    uri: string;
    queryString?: string;
    headers: Record<string, string>;
    body?: string | Buffer;
    date?: Date;
  },
): Record<string, string> {
  const amzDate = date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
  const dateStamp = amzDate.slice(0, 8);
  const algorithm = 'AWS4-HMAC-SHA256';
  const credentialScope = `${dateStamp}/${config.region}/${config.service}/aws4_request`;

  const payloadBuffer = Buffer.isBuffer(body) ? body : Buffer.from(body || '');
  const payloadHash = hex(sha256(payloadBuffer));

  const signedHeadersMap: Record<string, string> = {
    'host': new URL(uri, 'http://localhost').host,
    ...headers,
  };

  // x-amz-content-sha256 and x-amz-date are required for signature calculation.
  signedHeadersMap['x-amz-content-sha256'] = payloadHash;
  signedHeadersMap['x-amz-date'] = amzDate;

  const canonicalReq = canonicalRequest(
    method,
    uri,
    queryString,
    signedHeadersMap,
    payloadHash,
  );

  const canonicalHash = hex(sha256(canonicalReq));
  const sts = stringToSign(algorithm, amzDate, credentialScope, canonicalHash);
  const signingKey = getSignatureKey(config.secretKey, dateStamp, config.region, config.service);
  const signature = signString(signingKey, sts);

  const signedHeaderList = signedHeaders(signedHeadersMap);
  const credential = `${config.accessKey}/${credentialScope}`;

  const authorization = `${algorithm} Credential=${credential}, SignedHeaders=${signedHeaderList}, Signature=${signature}`;

  return {
    ...signedHeadersMap,
    'Authorization': authorization,
  };
}
