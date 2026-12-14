import { createHmac } from 'crypto';

/** Short-lived signed playback URL on the CDN/stream host; never expose storage URLs. */
export function signPlayback(videoId: string, userId: string, ttlSec = 600) {
  const exp = Math.floor(Date.now() / 1000) + ttlSec;
  const sig = createHmac('sha256', process.env.VIDEO_SIGNING_SECRET!).update(`${videoId}.${userId}.${exp}`).digest('hex');
  const base = process.env.VIDEO_CDN_BASE || 'https://cdn.example.com/video';
  return { url: `${base}/${videoId}/manifest.m3u8?uid=${userId}&exp=${exp}&sig=${sig}`, expiresAt: exp, watermark: userId.slice(0, 8) };
}
export function verifyPlayback(videoId: string, userId: string, exp: number, sig: string) {
  if (exp < Date.now() / 1000) return false;
  return createHmac('sha256', process.env.VIDEO_SIGNING_SECRET!).update(`${videoId}.${userId}.${exp}`).digest('hex') === sig;
}
