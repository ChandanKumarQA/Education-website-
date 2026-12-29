import {
  buildS3PresignedPutUrl,
  calcWatchProgress,
  MAX_VIDEO_BYTES,
  validateExternalVideoUrl,
  validateMediaUpload,
} from '../src/modules/cms/video-storage.service';
import { signPlayback, verifyPlayback } from '../src/modules/platform/video.signer';

describe('CMS video & media security validation', () => {
  it('validates allowed MIME types and file size limits', () => {
    expect(validateMediaUpload({ purpose: 'video', mimeType: 'video/mp4', fileSizeBytes: 1024 }).ok).toBe(true);
    expect(validateMediaUpload({ purpose: 'video', mimeType: 'application/x-msdownload', fileSizeBytes: 1024 }).ok).toBe(false);
    expect(validateMediaUpload({ purpose: 'video', mimeType: 'video/mp4', fileSizeBytes: MAX_VIDEO_BYTES + 1 }).ok).toBe(false);
    expect(validateMediaUpload({ purpose: 'thumbnail', mimeType: 'image/webp', fileSizeBytes: 50_000 }).ok).toBe(true);
    expect(validateMediaUpload({ purpose: 'thumbnail', mimeType: 'image/svg+xml', fileSizeBytes: 1000 }).ok).toBe(false);
    expect(validateMediaUpload({ purpose: 'pdf', mimeType: 'application/pdf', fileSizeBytes: 100_000 }).ok).toBe(true);
    expect(validateMediaUpload({ purpose: 'pdf', mimeType: 'video/mp4', fileSizeBytes: 100_000 }).ok).toBe(false);
  });

  it('validates HTTPS external video URLs and blocks unsafe schemes', () => {
    expect(validateExternalVideoUrl('javascript:alert(1)').ok).toBe(false);
    expect(validateExternalVideoUrl('http://cdn.example.com/v.mp4').ok).toBe(false);

    const yt = validateExternalVideoUrl('https://youtu.be/dQw4w9WgXcQ');
    expect(yt.ok).toBe(true);
    expect(yt.embedType).toBe('youtube');
    expect(yt.normalizedUrl).toContain('youtube-nocookie.com/embed/dQw4w9WgXcQ');

    const vm = validateExternalVideoUrl('https://vimeo.com/123456789');
    expect(vm.ok).toBe(true);
    expect(vm.embedType).toBe('vimeo');

    const hls = validateExternalVideoUrl('https://stream.preparena.in/lec1/master.m3u8');
    expect(hls.ok).toBe(true);
    expect(hls.embedType).toBe('hls');

    const mp4 = validateExternalVideoUrl('https://cdn.preparena.in/lec1.mp4');
    expect(mp4.ok).toBe(true);
    expect(mp4.embedType).toBe('direct');
  });

  it('marks lecture completed at >= 90% watched', () => {
    expect(calcWatchProgress(45, 100)).toEqual({ watchedPercent: 45, completed: false });
    expect(calcWatchProgress(90, 100)).toEqual({ watchedPercent: 90, completed: true });
    expect(calcWatchProgress(120, 100)).toEqual({ watchedPercent: 100, completed: true });
  });

  it('generates SigV4 presigned S3 PUT URL without external SDK', () => {
    const url = buildS3PresignedPutUrl({
      bucket: 'preparena-media',
      region: 'ap-south-1',
      accessKeyId: 'AKIAEXAMPLE',
      secretAccessKey: 'SECRETEXAMPLE',
      objectKey: 'videos/2026-12-29/test.mp4',
      expiresSec: 900,
      now: new Date('2026-12-29T12:00:00Z'),
    });
    expect(url).toContain('https://preparena-media.s3.ap-south-1.amazonaws.com/videos/2026-12-29/test.mp4?');
    expect(url).toContain('X-Amz-Algorithm=AWS4-HMAC-SHA256');
    expect(url).toContain('X-Amz-Signature=');
  });

  it('signs and verifies time-limited playback tokens', () => {
    process.env.VIDEO_SIGNING_SECRET = 'test-signing-secret-123';
    const signed = signPlayback('vid_abc', 'user_123456', 60);
    const parsed = new URL(signed.url);
    const sig = parsed.searchParams.get('sig')!;
    const exp = Number(parsed.searchParams.get('exp'));
    expect(verifyPlayback('vid_abc', 'user_123456', exp, sig)).toBe(true);
    expect(verifyPlayback('vid_other', 'user_123456', exp, sig)).toBe(false);
    expect(verifyPlayback('vid_abc', 'user_123456', Math.floor(Date.now() / 1000) - 10, sig)).toBe(false);
  });
});
