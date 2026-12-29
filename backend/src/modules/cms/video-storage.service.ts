import { createHash, createHmac, randomUUID } from 'crypto';
import { Injectable, ServiceUnavailableException, BadRequestException } from '@nestjs/common';

export const ALLOWED_VIDEO_MIMES = new Set(['video/mp4', 'video/webm', 'video/quicktime']);
export const ALLOWED_IMAGE_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp']);
export const ALLOWED_PDF_MIMES = new Set(['application/pdf']);

export const MAX_VIDEO_BYTES = 5 * 1024 * 1024 * 1024; // 5 GB
export const MAX_PDF_BYTES = 200 * 1024 * 1024; // 200 MB
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB

export type UploadPurpose = 'video' | 'thumbnail' | 'pdf' | 'book';

export function validateMediaUpload(input: {
  purpose: UploadPurpose;
  mimeType: string;
  fileSizeBytes: number;
}): { ok: boolean; error?: string } {
  const mime = (input.mimeType || '').toLowerCase().trim();
  const size = Number(input.fileSizeBytes || 0);
  if (!Number.isFinite(size) || size <= 0) {
    return { ok: false, error: 'File size must be greater than 0 bytes' };
  }
  if (input.purpose === 'video') {
    if (!ALLOWED_VIDEO_MIMES.has(mime)) {
      return { ok: false, error: 'Unsupported video type. Allowed: MP4, WebM, MOV.' };
    }
    if (size > MAX_VIDEO_BYTES) {
      return { ok: false, error: 'Video exceeds maximum allowed size of 5 GB.' };
    }
    return { ok: true };
  }
  if (input.purpose === 'thumbnail') {
    if (!ALLOWED_IMAGE_MIMES.has(mime)) {
      return { ok: false, error: 'Unsupported image type. Allowed: JPEG, PNG, WebP.' };
    }
    if (size > MAX_IMAGE_BYTES) {
      return { ok: false, error: 'Thumbnail exceeds maximum allowed size of 5 MB.' };
    }
    return { ok: true };
  }
  if (!ALLOWED_PDF_MIMES.has(mime)) {
    return { ok: false, error: 'Unsupported document type. Allowed: PDF only.' };
  }
  if (size > MAX_PDF_BYTES) {
    return { ok: false, error: 'PDF exceeds maximum allowed size of 200 MB.' };
  }
  return { ok: true };
}

export function validateExternalVideoUrl(rawUrl: string): {
  ok: boolean;
  embedType?: 'direct' | 'hls' | 'youtube' | 'vimeo';
  normalizedUrl?: string;
  error?: string;
} {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return { ok: false, error: 'Invalid URL format' };
  }
  if (parsed.protocol !== 'https:') {
    return { ok: false, error: 'External video URLs must use HTTPS' };
  }
  const host = parsed.hostname.toLowerCase();
  const pathname = parsed.pathname.toLowerCase();

  if (host.includes('youtube.com') || host === 'youtu.be') {
    let vid = '';
    if (host === 'youtu.be') vid = parsed.pathname.slice(1);
    else if (parsed.searchParams.get('v')) vid = parsed.searchParams.get('v')!;
    else if (pathname.startsWith('/embed/')) vid = pathname.replace('/embed/', '');
    if (!vid) return { ok: false, error: 'Could not parse YouTube video ID' };
    return {
      ok: true,
      embedType: 'youtube',
      normalizedUrl: `https://www.youtube-nocookie.com/embed/${encodeURIComponent(vid)}`,
    };
  }
  if (host.includes('vimeo.com')) {
    const id = parsed.pathname.split('/').filter(Boolean).pop();
    if (!id || !/^\d+$/.test(id)) return { ok: false, error: 'Invalid Vimeo URL' };
    return { ok: true, embedType: 'vimeo', normalizedUrl: `https://player.vimeo.com/video/${id}` };
  }
  if (pathname.endsWith('.m3u8')) {
    return { ok: true, embedType: 'hls', normalizedUrl: parsed.toString() };
  }
  if (pathname.endsWith('.mp4') || pathname.endsWith('.webm') || pathname.endsWith('.mov')) {
    return { ok: true, embedType: 'direct', normalizedUrl: parsed.toString() };
  }
  return {
    ok: false,
    error: 'Supported URLs: HTTPS .mp4, .webm, .m3u8 (HLS), YouTube, or Vimeo links.',
  };
}

export function calcWatchProgress(positionSec: number, durationSec: number): {
  watchedPercent: number;
  completed: boolean;
} {
  const pos = Math.max(0, Math.round(positionSec || 0));
  const dur = Math.max(0, Math.round(durationSec || 0));
  if (dur <= 0) return { watchedPercent: 0, completed: false };
  const pct = Math.min(100, Math.round((pos / dur) * 10000) / 100);
  return { watchedPercent: pct, completed: pct >= 90 };
}

function sha256Hex(data: string): string {
  return createHash('sha256').update(data).digest('hex');
}
function hmac(key: Buffer | string, data: string): Buffer {
  return createHmac('sha256', key).update(data).digest();
}

/**
 * Generates an AWS S3 / Cloudflare R2 SigV4 presigned PUT URL (zero external SDK dependency).
 */
export function buildS3PresignedPutUrl(params: {
  bucket: string;
  region: string;
  endpoint?: string;
  accessKeyId: string;
  secretAccessKey: string;
  objectKey: string;
  expiresSec?: number;
  now?: Date;
}): string {
  const now = params.now ?? new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, '');
  const dateStamp = amzDate.slice(0, 8);
  const service = 's3';
  const region = params.region || 'ap-south-1';
  const expires = Math.min(3600, Math.max(60, params.expiresSec ?? 900));

  const baseHost = params.endpoint
    ? new URL(params.endpoint).host
    : `${params.bucket}.s3.${region}.amazonaws.com`;
  const canonicalUri = params.endpoint
    ? `/${params.bucket}/${params.objectKey.split('/').map(encodeURIComponent).join('/')}`
    : `/${params.objectKey.split('/').map(encodeURIComponent).join('/')}`;

  const credentialScope = `${dateStamp}/${region}/${service}/aws4_request`;
  const query = new URLSearchParams({
    'X-Amz-Algorithm': 'AWS4-HMAC-SHA256',
    'X-Amz-Credential': `${params.accessKeyId}/${credentialScope}`,
    'X-Amz-Date': amzDate,
    'X-Amz-Expires': String(expires),
    'X-Amz-SignedHeaders': 'host',
  });
  query.sort();
  const canonicalQuery = query.toString();
  const canonicalRequest = [
    'PUT',
    canonicalUri,
    canonicalQuery,
    `host:${baseHost}\n`,
    'host',
    'UNSIGNED-PAYLOAD',
  ].join('\n');

  const stringToSign = [
    'AWS4-HMAC-SHA256',
    amzDate,
    credentialScope,
    sha256Hex(canonicalRequest),
  ].join('\n');

  const kDate = hmac(`AWS4${params.secretAccessKey}`, dateStamp);
  const kRegion = hmac(kDate, region);
  const kService = hmac(kRegion, service);
  const kSigning = hmac(kService, 'aws4_request');
  const signature = createHmac('sha256', kSigning).update(stringToSign).digest('hex');

  const scheme = params.endpoint ? new URL(params.endpoint).protocol : 'https:';
  return `${scheme}//${baseHost}${canonicalUri}?${canonicalQuery}&X-Amz-Signature=${signature}`;
}

@Injectable()
export class VideoStorageService {
  getProviderStatus() {
    const cf = Boolean(process.env.CLOUDFLARE_ACCOUNT_ID && process.env.CLOUDFLARE_STREAM_API_TOKEN);
    const mux = Boolean(process.env.MUX_TOKEN_ID && process.env.MUX_TOKEN_SECRET);
    const s3 = Boolean(process.env.S3_BUCKET && process.env.S3_ACCESS_KEY_ID && process.env.S3_SECRET_ACCESS_KEY);
    return {
      cloudflare_stream: cf,
      mux,
      s3_hls: s3,
      activeProvider: cf ? 'cloudflare_stream' : mux ? 'mux' : s3 ? 's3_hls' : 'unconfigured',
    };
  }

  async initVideoUpload(input: {
    title: string;
    filename: string;
    mimeType: string;
    fileSizeBytes: number;
  }) {
    const check = validateMediaUpload({
      purpose: 'video',
      mimeType: input.mimeType,
      fileSizeBytes: input.fileSizeBytes,
    });
    if (!check.ok) throw new BadRequestException(check.error);

    const status = this.getProviderStatus();
    if (status.cloudflare_stream) {
      const accountId = process.env.CLOUDFLARE_ACCOUNT_ID!;
      const token = process.env.CLOUDFLARE_STREAM_API_TOKEN!;
      const res = await fetch(`https://api.cloudflare.com/client/v4/accounts/${accountId}/stream/direct_upload`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          maxDurationSeconds: 14400,
          meta: { name: input.title },
          requireSignedURLs: true,
        }),
      });
      if (!res.ok) throw new ServiceUnavailableException('Cloudflare Stream direct upload request failed');
      const json = (await res.json()) as any;
      return {
        provider: 'cloudflare_stream' as const,
        providerAssetId: json.result.uid as string,
        storageKey: `cf_stream/${json.result.uid}`,
        uploadUrl: json.result.uploadURL as string,
        method: 'POST' as const,
      };
    }

    if (status.mux) {
      const auth = Buffer.from(`${process.env.MUX_TOKEN_ID}:${process.env.MUX_TOKEN_SECRET}`).toString('base64');
      const res = await fetch('https://api.mux.com/video/v1/uploads', {
        method: 'POST',
        headers: { Authorization: `Basic ${auth}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          cors_origin: process.env.CORS_ORIGINS || '*',
          new_asset_settings: { playback_policy: ['signed'] },
        }),
      });
      if (!res.ok) throw new ServiceUnavailableException('Mux direct upload request failed');
      const json = (await res.json()) as any;
      return {
        provider: 'mux' as const,
        providerAssetId: json.data.id as string,
        storageKey: `mux/${json.data.id}`,
        uploadUrl: json.data.url as string,
        method: 'PUT' as const,
      };
    }

    if (status.s3_hls) {
      const ext = input.filename.split('.').pop()?.replace(/[^a-zA-Z0-9]/g, '') || 'mp4';
      const objectKey = `videos/${new Date().toISOString().slice(0, 10)}/${randomUUID()}.${ext}`;
      const uploadUrl = buildS3PresignedPutUrl({
        bucket: process.env.S3_BUCKET!,
        region: process.env.S3_REGION || 'ap-south-1',
        endpoint: process.env.S3_ENDPOINT || undefined,
        accessKeyId: process.env.S3_ACCESS_KEY_ID!,
        secretAccessKey: process.env.S3_SECRET_ACCESS_KEY!,
        objectKey,
        expiresSec: 1800,
      });
      return {
        provider: 's3_hls' as const,
        providerAssetId: objectKey,
        storageKey: objectKey,
        uploadUrl,
        method: 'PUT' as const,
      };
    }

    throw new ServiceUnavailableException({
      code: 'CLOUD_VIDEO_NOT_CONFIGURED',
      message:
        'Cloud video storage is not configured. Add Cloudflare Stream (CLOUDFLARE_ACCOUNT_ID + CLOUDFLARE_STREAM_API_TOKEN), Mux (MUX_TOKEN_ID + MUX_TOKEN_SECRET), or S3/R2 (S3_BUCKET + S3_ACCESS_KEY_ID + S3_SECRET_ACCESS_KEY) to backend/.env — or paste an external HTTPS MP4/HLS/YouTube/Vimeo URL.',
    });
  }

  initMediaUpload(input: {
    purpose: 'thumbnail' | 'pdf' | 'book';
    filename: string;
    mimeType: string;
    fileSizeBytes: number;
  }) {
    const check = validateMediaUpload(input);
    if (!check.ok) throw new BadRequestException(check.error);

    if (!(process.env.S3_BUCKET && process.env.S3_ACCESS_KEY_ID && process.env.S3_SECRET_ACCESS_KEY)) {
      throw new ServiceUnavailableException({
        code: 'OBJECT_STORAGE_NOT_CONFIGURED',
        message:
          'Object storage is not configured. Set S3_BUCKET, S3_REGION, S3_ACCESS_KEY_ID, and S3_SECRET_ACCESS_KEY in backend/.env to enable direct signed uploads.',
      });
    }
    const ext = input.filename.split('.').pop()?.replace(/[^a-zA-Z0-9]/g, '') || 'bin';
    const objectKey = `${input.purpose}s/${new Date().toISOString().slice(0, 10)}/${randomUUID()}.${ext}`;
    const uploadUrl = buildS3PresignedPutUrl({
      bucket: process.env.S3_BUCKET!,
      region: process.env.S3_REGION || 'ap-south-1',
      endpoint: process.env.S3_ENDPOINT || undefined,
      accessKeyId: process.env.S3_ACCESS_KEY_ID!,
      secretAccessKey: process.env.S3_SECRET_ACCESS_KEY!,
      objectKey,
      expiresSec: 900,
    });
    const cdn = process.env.VIDEO_CDN_BASE || `https://${process.env.S3_BUCKET}.s3.${process.env.S3_REGION || 'ap-south-1'}.amazonaws.com`;
    return {
      objectKey,
      uploadUrl,
      publicUrl: `${cdn.replace(/\/$/, '')}/${objectKey}`,
      method: 'PUT' as const,
    };
  }
}
