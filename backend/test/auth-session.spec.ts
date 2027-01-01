import * as jwt from 'jsonwebtoken';
import { UnauthorizedException } from '@nestjs/common';
import {
  SESSION_TTL_HOURS,
  SESSION_TTL_MS,
  parseDurationToSeconds,
  signAccess,
} from '../src/common/auth';
import { AuthService } from '../src/modules/auth/auth.service';

describe('24-hour auto-logout session expiry', () => {
  const prevSecret = process.env.JWT_SECRET;
  const prevExpires = process.env.JWT_EXPIRES;

  beforeAll(() => {
    process.env.JWT_SECRET = 'test-secret-key-at-least-32-chars-long';
    process.env.JWT_EXPIRES = '15m';
  });

  afterAll(() => {
    process.env.JWT_SECRET = prevSecret;
    process.env.JWT_EXPIRES = prevExpires;
  });

  it('defines a 24-hour session lifetime and parses duration strings', () => {
    expect(SESSION_TTL_HOURS).toBe(24);
    expect(SESSION_TTL_MS).toBe(86_400_000);
    expect(parseDurationToSeconds('15m', 60)).toBe(900);
    expect(parseDurationToSeconds('24h', 60)).toBe(86_400);
    expect(parseDurationToSeconds('1d', 60)).toBe(86_400);
    expect(parseDurationToSeconds('bad', 60)).toBe(60);
  });

  it('caps access JWT expiry to the remaining 24-hour session deadline', () => {
    const soon = new Date(Date.now() + 90 * 1000);
    const token = signAccess({ id: 'u1', role: 'student' }, soon);
    const decoded = jwt.decode(token) as { exp: number; iat: number };
    expect(decoded.exp - decoded.iat).toBeLessThanOrEqual(90);
    expect(decoded.exp - decoded.iat).toBeGreaterThanOrEqual(85);
  });

  it('preserves original 24-hour expires_at across refresh rotations instead of extending', async () => {
    const inserted: any[] = [];
    const familyStarted = new Date(Date.now() - 20 * 3600_000);
    const originalExpires = new Date(familyStarted.getTime() + SESSION_TTL_MS);

    const mockDb = {
      query: jest.fn(async (sql: string, params: any[] = []) => {
        if (sql.includes('SELECT id, user_id, family_id')) {
          return [
            {
              id: 'rt1',
              user_id: 'u1',
              family_id: 'fam1',
              revoked: false,
              expires_at: originalExpires.toISOString(),
              family_started_at: familyStarted.toISOString(),
            },
          ];
        }
        if (sql.includes('SELECT id, role FROM users')) {
          return [{ id: 'u1', role: 'student' }];
        }
        if (sql.includes('INSERT INTO refresh_tokens')) {
          inserted.push(params);
          return [];
        }
        return [];
      }),
    };

    const svc = new AuthService(mockDb as any);
    const res = await svc.refresh('old-refresh-token');

    expect(res.sessionExpiresAt).toBe(originalExpires.toISOString());
    expect(inserted[0][2]).toBe(originalExpires.toISOString());
  });

  it('rejects refresh when a legacy 30-day session has exceeded 24 hours since login', async () => {
    const familyStarted = new Date(Date.now() - 25 * 3600_000);
    const legacyExpires = new Date(Date.now() + 29 * 86_400_000);

    const mockDb = {
      query: jest.fn(async (sql: string) => {
        if (sql.includes('SELECT id, user_id, family_id')) {
          return [
            {
              id: 'rt-legacy',
              user_id: 'u1',
              family_id: 'fam-legacy',
              revoked: false,
              expires_at: legacyExpires.toISOString(),
              family_started_at: familyStarted.toISOString(),
            },
          ];
        }
        return [];
      }),
    };

    const svc = new AuthService(mockDb as any);
    await expect(svc.refresh('legacy-token')).rejects.toThrow(UnauthorizedException);
  });
});
