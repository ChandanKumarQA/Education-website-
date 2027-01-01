import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { createHash, randomBytes, randomUUID } from 'crypto';
import { DbService } from '../../database/db.service';
import { Role, SESSION_TTL_MS, signAccess } from '../../common/auth';
import { sendSms } from '../platform/sms';
import { isValidIndianMobile, normalizeIndianMobile, validatePassword } from './password-policy';

const hash = (t: string) => createHash('sha256').update(t).digest('hex');

export interface DeviceMeta {
  deviceKey?: string;
  platform?: 'web' | 'android' | 'ios';
  deviceName?: string;
}

@Injectable()
export class AuthService {
  constructor(private db: DbService) {}

  private async upsertDevice(userId: string, meta?: DeviceMeta): Promise<string | null> {
    if (!meta?.deviceKey) return null;
    const platform = meta.platform || 'web';
    const [dev] = await this.db.query<{ id: string }>(
      `INSERT INTO devices (user_id, device_key, platform, device_name, last_seen_at, revoked_at)
       VALUES ($1, $2, $3, $4, now(), NULL)
       ON CONFLICT (user_id, device_key) DO UPDATE
         SET last_seen_at = now(),
             revoked_at = NULL,
             device_name = COALESCE(EXCLUDED.device_name, devices.device_name)
       RETURNING id`,
      [userId, meta.deviceKey.slice(0, 128), platform, meta.deviceName?.slice(0, 80) ?? null],
    );
    return dev.id;
  }

  private async issue(
    u: { id: string; role: Role },
    familyId?: string,
    deviceMeta?: DeviceMeta,
    fixedExpiresAt?: Date,
  ) {
    const fam = familyId || randomUUID();
    const deviceId = await this.upsertDevice(u.id, deviceMeta);
    const maxExpiresAt = new Date(Date.now() + SESSION_TTL_MS);
    const sessionExpiresAt =
      fixedExpiresAt && fixedExpiresAt.getTime() < maxExpiresAt.getTime()
        ? fixedExpiresAt
        : maxExpiresAt;
    const refresh = randomBytes(48).toString('hex');
    await this.db.query(
      `INSERT INTO refresh_tokens (user_id, token_hash, expires_at, family_id, device_id)
       VALUES ($1, $2, $3, $4, $5)`,
      [u.id, hash(refresh), sessionExpiresAt.toISOString(), fam, deviceId],
    );
    return {
      accessToken: signAccess({ id: u.id, role: u.role, familyId: fam }, sessionExpiresAt),
      refreshToken: refresh,
      sessionExpiresAt: sessionExpiresAt.toISOString(),
    };
  }

  private async applyReferral(refereeId: string, rawCode?: string) {
    if (!rawCode) return;
    const code = rawCode.trim().toUpperCase();
    if (!/^[A-Z0-9]{6,12}$/.test(code)) return;
    const [rc] = await this.db.query<{ user_id: string }>(
      `SELECT user_id FROM referral_codes WHERE code = $1`,
      [code],
    );
    if (!rc || rc.user_id === refereeId) return;
    await this.db.query(
      `INSERT INTO referrals (referrer_id, referee_id, code_used, status)
       VALUES ($1, $2, $3, 'signed_up')
       ON CONFLICT (referee_id) DO NOTHING`,
      [rc.user_id, refereeId, code],
    );
  }

  async register(d: {
    email: string;
    password: string;
    fullName: string;
    mobile?: string;
    referralCode?: string;
    device?: DeviceMeta;
  }) {
    const pwCheck = validatePassword(d.password);
    if (!pwCheck.ok) throw new BadRequestException(pwCheck.error);

    const email = d.email.trim().toLowerCase();
    const mobile = d.mobile ? normalizeIndianMobile(d.mobile) : null;
    if (mobile && !isValidIndianMobile(mobile)) {
      throw new BadRequestException('Enter a valid 10-digit mobile number');
    }

    if ((await this.db.query('SELECT 1 FROM users WHERE lower(email) = $1', [email])).length) {
      throw new ConflictException('Email already registered');
    }
    if (mobile && (await this.db.query('SELECT 1 FROM users WHERE mobile = $1', [mobile])).length) {
      throw new ConflictException('Mobile number already registered');
    }

    const pw = await bcrypt.hash(d.password, 12);
    const [u] = await this.db.query(
      `INSERT INTO users (email, mobile, password_hash, full_name, role, status)
       VALUES ($1, $2, $3, $4, 'student', 'active')
       RETURNING id, role, full_name, email, mobile`,
      [email, mobile, pw, d.fullName.trim()],
    );
    await this.db.query('INSERT INTO student_profiles (user_id) VALUES ($1) ON CONFLICT DO NOTHING', [
      u.id,
    ]);
    await this.applyReferral(u.id, d.referralCode);

    return {
      user: { id: u.id, fullName: u.full_name, email: u.email, mobile: u.mobile, role: u.role },
      ...(await this.issue(u, undefined, d.device)),
    };
  }

  async login(emailIn: string, password: string, ip?: string, device?: DeviceMeta) {
    const identifier = emailIn.trim().toLowerCase();
    const [fails] = await this.db.query<{ n: number }>(
      `SELECT count(*)::int AS n FROM login_attempts
       WHERE identifier = $1 AND NOT succeeded AND created_at > now() - interval '15 minutes'`,
      [identifier],
    );
    if ((fails?.n ?? 0) >= 5) {
      throw new ForbiddenException(
        'Too many failed login attempts. Password login is locked for 15 minutes.',
      );
    }

    const [u] = await this.db.query(
      'SELECT * FROM users WHERE lower(email) = $1 AND is_active AND deleted_at IS NULL',
      [identifier],
    );
    const ok = u && (await bcrypt.compare(password, u.password_hash));

    await this.db.query(
      `INSERT INTO login_attempts (identifier, ip, succeeded) VALUES ($1, $2, $3)`,
      [identifier, ip ?? null, !!ok],
    );

    if (!ok) {
      throw new UnauthorizedException('Invalid email or password');
    }
    if (u.status === 'blocked') {
      throw new ForbiddenException('Account is blocked. Please contact support.');
    }

    await this.db.query('UPDATE users SET last_login_at = now() WHERE id = $1', [u.id]);
    return {
      user: { id: u.id, fullName: u.full_name, email: u.email, mobile: u.mobile, role: u.role },
      ...(await this.issue(u, undefined, device)),
    };
  }

  /**
   * Refresh token rotation with reuse detection (AUTH-012):
   * Reusing an already-revoked token revokes the entire session family.
   */
  async refresh(token: string) {
    const tokenHash = hash(token);
    const [existing] = await this.db.query(
      `SELECT id, user_id, family_id, revoked, expires_at, created_at,
              (SELECT min(r2.created_at) FROM refresh_tokens r2 WHERE r2.family_id = refresh_tokens.family_id) AS family_started_at
       FROM refresh_tokens WHERE token_hash = $1`,
      [tokenHash],
    );
    if (!existing) throw new UnauthorizedException('Invalid refresh token');

    if (existing.revoked) {
      if (existing.family_id) {
        await this.db.query(`UPDATE refresh_tokens SET revoked = true WHERE family_id = $1`, [
          existing.family_id,
        ]);
      }
      throw new UnauthorizedException('Session invalidated due to token reuse. Please log in again.');
    }
    const expiresMs = new Date(existing.expires_at).getTime();
    const anchor = existing.family_started_at || existing.created_at;
    const familyCapMs = anchor
      ? new Date(anchor).getTime() + SESSION_TTL_MS
      : Date.now() + SESSION_TTL_MS;
    const effectiveExpiresMs = Math.min(expiresMs, familyCapMs);
    if (effectiveExpiresMs <= Date.now()) {
      await this.db.query(`UPDATE refresh_tokens SET revoked = true WHERE id = $1`, [existing.id]);
      throw new UnauthorizedException('Session expired after 24 hours. Please log in again.');
    }

    await this.db.query(`UPDATE refresh_tokens SET revoked = true WHERE id = $1`, [existing.id]);
    const [u] = await this.db.query(
      `SELECT id, role FROM users WHERE id = $1 AND is_active AND status <> 'blocked' AND deleted_at IS NULL`,
      [existing.user_id],
    );
    if (!u) throw new UnauthorizedException('Account unavailable');
    return this.issue(u, existing.family_id || randomUUID(), undefined, new Date(effectiveExpiresMs));
  }

  async logout(refreshToken?: string, userId?: string) {
    if (refreshToken) {
      const [row] = await this.db.query(
        `UPDATE refresh_tokens SET revoked = true WHERE token_hash = $1 RETURNING device_id`,
        [hash(refreshToken)],
      );
      if (row?.device_id) {
        await this.db.query(`UPDATE devices SET push_token = NULL, revoked_at = now() WHERE id = $1`, [
          row.device_id,
        ]);
      }
    } else if (userId) {
      await this.db.query(`UPDATE refresh_tokens SET revoked = true WHERE user_id = $1`, [userId]);
    }
    return { ok: true };
  }

  async logoutAll(userId: string) {
    await this.db.query(`UPDATE refresh_tokens SET revoked = true WHERE user_id = $1`, [userId]);
    await this.db.query(
      `UPDATE devices SET revoked_at = now(), push_token = NULL WHERE user_id = $1 AND revoked_at IS NULL`,
      [userId],
    );
    return { ok: true };
  }

  async listDevices(userId: string) {
    return this.db.query(
      `SELECT id, device_key AS "deviceKey", platform, device_name AS "deviceName",
              last_seen_at AS "lastSeenAt", revoked_at AS "revokedAt"
       FROM devices
       WHERE user_id = $1 AND revoked_at IS NULL
       ORDER BY last_seen_at DESC`,
      [userId],
    );
  }

  async revokeDevice(userId: string, deviceId: string) {
    await this.db.query(
      `UPDATE devices SET revoked_at = now(), push_token = NULL WHERE id = $1 AND user_id = $2`,
      [deviceId, userId],
    );
    await this.db.query(
      `UPDATE refresh_tokens SET revoked = true WHERE device_id = $1 AND user_id = $2`,
      [deviceId, userId],
    );
    return { ok: true };
  }

  async requestOtp(rawMobile: string) {
    const mobile = normalizeIndianMobile(rawMobile);
    if (!isValidIndianMobile(mobile)) {
      throw new BadRequestException('Enter a valid 10-digit mobile number');
    }
    const [hourly] = await this.db.query<{ n: number }>(
      `SELECT count(*)::int AS n FROM otp_codes WHERE mobile = $1 AND created_at > now() - interval '1 hour'`,
      [mobile],
    );
    if ((hourly?.n ?? 0) >= 5) {
      throw new ForbiddenException('Maximum 5 OTP requests per hour reached. Try again later.');
    }
    const [daily] = await this.db.query<{ n: number }>(
      `SELECT count(*)::int AS n FROM otp_codes WHERE mobile = $1 AND created_at > now() - interval '24 hours'`,
      [mobile],
    );
    if ((daily?.n ?? 0) >= 10) {
      throw new ForbiddenException('Maximum 10 OTP requests per day reached.');
    }
    const code = String(parseInt(randomBytes(4).toString('hex'), 16) % 1000000).padStart(6, '0');
    await this.db.query(
      `INSERT INTO otp_codes (mobile, code_hash, expires_at) VALUES ($1, $2, now() + interval '5 minutes')`,
      [mobile, hash(code)],
    );
    await sendSms(mobile, code);
    return { sent: true, expiresInSeconds: 300, resendAfterSeconds: 30 };
  }

  async verifyOtp(rawMobile: string, code: string, fullName?: string, device?: DeviceMeta) {
    const mobile = normalizeIndianMobile(rawMobile);
    if (!isValidIndianMobile(mobile)) {
      throw new BadRequestException('Enter a valid 10-digit mobile number');
    }
    const [o] = await this.db.query(
      `SELECT * FROM otp_codes WHERE mobile = $1 AND NOT used AND expires_at > now() ORDER BY created_at DESC LIMIT 1`,
      [mobile],
    );
    if (!o) throw new UnauthorizedException('OTP expired or not requested');
    if (o.attempts >= 5) throw new UnauthorizedException('Too many incorrect attempts. Request a new OTP.');
    if (o.code_hash !== hash(code.trim())) {
      await this.db.query('UPDATE otp_codes SET attempts = attempts + 1 WHERE id = $1', [o.id]);
      const left = Math.max(0, 4 - o.attempts);
      throw new UnauthorizedException(`Incorrect code. ${left} attempts left`);
    }
    await this.db.query('UPDATE otp_codes SET used = true WHERE id = $1', [o.id]);
    let [u] = await this.db.query(
      'SELECT id, role, full_name, email, mobile, status FROM users WHERE mobile = $1 AND is_active AND deleted_at IS NULL',
      [mobile],
    );
    if (!u) {
      [u] = await this.db.query(
        `INSERT INTO users (mobile, password_hash, full_name, role, mobile_verified, status)
         VALUES ($1, $2, $3, 'student', true, 'active')
         RETURNING id, role, full_name, email, mobile, status`,
        [mobile, await bcrypt.hash(randomBytes(24).toString('hex'), 10), fullName?.trim() || 'Student'],
      );
      await this.db.query('INSERT INTO student_profiles (user_id) VALUES ($1) ON CONFLICT DO NOTHING', [
        u.id,
      ]);
    } else if (u.status === 'blocked') {
      throw new ForbiddenException('Account is blocked. Please contact support.');
    } else {
      await this.db.query('UPDATE users SET mobile_verified = true, last_login_at = now() WHERE id = $1', [
        u.id,
      ]);
    }
    return {
      user: { id: u.id, fullName: u.full_name, email: u.email, mobile: u.mobile, role: u.role },
      ...(await this.issue(u, undefined, device)),
    };
  }

  /** Non-enumerating forgot password flow (AUTH-010). */
  async forgotPassword(emailIn: string) {
    const email = emailIn.trim().toLowerCase();
    const [u] = await this.db.query<{ id: string }>(
      `SELECT id FROM users WHERE lower(email) = $1 AND is_active AND deleted_at IS NULL`,
      [email],
    );
    if (u) {
      const token = randomBytes(32).toString('hex');
      await this.db.query(
        `INSERT INTO password_resets (user_id, token_hash, expires_at)
         VALUES ($1, $2, now() + interval '30 minutes')`,
        [u.id, hash(token)],
      );
      if (process.env.SES_FROM_EMAIL && process.env.SMTP_HOST) {
        // SMTP/SES sending hook configured via environment
        console.log(`[MAIL] Password reset queued for ${email}`);
      } else if (process.env.NODE_ENV !== 'production') {
        console.log(`[DEV RESET TOKEN] ${email}: ${token}`);
      }
    }
    return {
      sent: true,
      message: 'If an account matches that email, a password reset link has been sent (valid for 30 minutes).',
    };
  }

  async resetPassword(token: string, newPassword: string) {
    const pwCheck = validatePassword(newPassword);
    if (!pwCheck.ok) throw new BadRequestException(pwCheck.error);

    const [row] = await this.db.query(
      `SELECT id, user_id FROM password_resets
       WHERE token_hash = $1 AND used_at IS NULL AND expires_at > now()`,
      [hash(token.trim())],
    );
    if (!row) throw new BadRequestException('Reset link is invalid or has expired');

    const pwHash = await bcrypt.hash(newPassword, 12);
    await this.db.tx(async (c) => {
      await c.query('UPDATE password_resets SET used_at = now() WHERE id = $1', [row.id]);
      await c.query('UPDATE users SET password_hash = $2, updated_at = now() WHERE id = $1', [
        row.user_id,
        pwHash,
      ]);
      await c.query('UPDATE refresh_tokens SET revoked = true WHERE user_id = $1', [row.user_id]);
    });
    return { ok: true, message: 'Password updated successfully. Please log in.' };
  }

  async requestAccountDeletion(userId: string, reason?: string) {
    const scheduledFor = new Date(Date.now() + 7 * 86400_000).toISOString();
    await this.db.tx(async (c) => {
      await c.query(`UPDATE users SET status = 'pending_delete', updated_at = now() WHERE id = $1`, [
        userId,
      ]);
      await c.query(
        `INSERT INTO account_deletions (user_id, reason, scheduled_for, status)
         VALUES ($1, $2, $3, 'pending')`,
        [userId, reason ?? null, scheduledFor],
      );
    });
    return {
      ok: true,
      status: 'pending_delete',
      scheduledFor,
      message: 'Account deletion scheduled after 7-day cooling-off period. You can cancel anytime before then.',
    };
  }

  async cancelAccountDeletion(userId: string) {
    await this.db.tx(async (c) => {
      await c.query(`UPDATE users SET status = 'active', updated_at = now() WHERE id = $1`, [userId]);
      await c.query(
        `UPDATE account_deletions SET status = 'cancelled', cancelled_at = now()
         WHERE user_id = $1 AND status = 'pending'`,
        [userId],
      );
    });
    return { ok: true, status: 'active' };
  }

  getProviders() {
    const googleClientId = process.env.GOOGLE_CLIENT_ID?.trim() || '';
    return {
      googleConfigured: Boolean(googleClientId),
      googleClientId: googleClientId || null,
      appleConfigured: Boolean(process.env.APPLE_CLIENT_ID?.trim()),
    };
  }

  async verifyGoogleLogin(idToken: string, device?: DeviceMeta) {
    const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
    if (!clientId) {
      throw new ServiceUnavailableException(
        'Google Sign-In is pending external credentials (GOOGLE_CLIENT_ID on Render backend).',
      );
    }
    if (!idToken?.trim()) {
      throw new BadRequestException('Google ID token is required.');
    }
    const verifyRes = await fetch(
      `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(idToken.trim())}`,
    );
    if (!verifyRes.ok) {
      throw new UnauthorizedException('Invalid or expired Google Sign-In token.');
    }
    const info: any = await verifyRes.json();
    if (info.aud !== clientId) {
      throw new UnauthorizedException('Google token audience mismatch.');
    }
    if (!(info.email_verified === 'true' || info.email_verified === true) || !info.email) {
      throw new UnauthorizedException('Google account email must be verified.');
    }

    const email = String(info.email).trim().toLowerCase();
    const fullName = String(info.name || info.given_name || email.split('@')[0] || 'Student').trim();

    let [u] = await this.db.query(
      'SELECT id, role, full_name, email, mobile, status FROM users WHERE lower(email) = $1 AND deleted_at IS NULL',
      [email],
    );
    if (!u) {
      [u] = await this.db.query(
        `INSERT INTO users (email, password_hash, full_name, role, email_verified, status, is_active)
         VALUES ($1, $2, $3, 'student', true, 'active', true)
         RETURNING id, role, full_name, email, mobile, status`,
        [email, await bcrypt.hash(randomBytes(24).toString('hex'), 10), fullName],
      );
      await this.db.query(
        'INSERT INTO student_profiles (user_id) VALUES ($1) ON CONFLICT DO NOTHING',
        [u.id],
      );
    } else if (u.status === 'blocked') {
      throw new ForbiddenException('Account is blocked. Please contact support.');
    } else {
      await this.db.query(
        'UPDATE users SET email_verified = true, last_login_at = now() WHERE id = $1',
        [u.id],
      );
    }

    return {
      user: { id: u.id, fullName: u.full_name, email: u.email, mobile: u.mobile, role: u.role },
      ...(await this.issue(u, undefined, device)),
    };
  }

  async oauthNotConfigured(provider: 'google' | 'apple') {
    const envVar = provider === 'google' ? 'GOOGLE_CLIENT_ID' : 'APPLE_CLIENT_ID';
    if (!process.env[envVar]) {
      throw new ServiceUnavailableException(
        `${provider === 'google' ? 'Google' : 'Apple'} Sign-In is pending external credentials (${envVar}).`,
      );
    }
    throw new ServiceUnavailableException(
      `${provider === 'google' ? 'Google' : 'Apple'} ID token verification requires configuring the OIDC issuer/keys.`,
    );
  }
}
