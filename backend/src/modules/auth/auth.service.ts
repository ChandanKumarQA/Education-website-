import { ConflictException, Injectable, UnauthorizedException } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { createHash, randomBytes } from 'crypto';
import { DbService } from '../../database/db.service';
import { signAccess } from '../../common/auth';
import { sendSms } from '../platform/sms';

const hash = (t: string) => createHash('sha256').update(t).digest('hex');

@Injectable()
export class AuthService {
  constructor(private db: DbService) {}

  private async issue(u: { id: string; role: any }) {
    const refresh = randomBytes(48).toString('hex');
    await this.db.query(`INSERT INTO refresh_tokens(user_id, token_hash, expires_at) VALUES($1,$2, now() + interval '30 days')`, [u.id, hash(refresh)]);
    return { accessToken: signAccess({ id: u.id, role: u.role }), refreshToken: refresh };
  }

  async register(d: { email: string; password: string; fullName: string; mobile?: string }) {
    const email = d.email.toLowerCase();
    if ((await this.db.query('SELECT 1 FROM users WHERE email=$1', [email])).length) throw new ConflictException('Email already registered');
    const pw = await bcrypt.hash(d.password, 12);
    const [u] = await this.db.query(
      `INSERT INTO users(email, mobile, password_hash, full_name, role) VALUES($1,$2,$3,$4,'student') RETURNING id, role, full_name, email`,
      [email, d.mobile ?? null, pw, d.fullName]);
    await this.db.query('INSERT INTO student_profiles(user_id) VALUES($1)', [u.id]);
    return { user: { id: u.id, fullName: u.full_name, email: u.email, role: u.role }, ...(await this.issue(u)) };
  }

  async login(emailIn: string, password: string) {
    const [u] = await this.db.query('SELECT * FROM users WHERE email=$1 AND is_active', [emailIn.toLowerCase()]);
    if (!u || !(await bcrypt.compare(password, u.password_hash))) throw new UnauthorizedException('Invalid credentials');
    return { user: { id: u.id, fullName: u.full_name, email: u.email, role: u.role }, ...(await this.issue(u)) };
  }

  async refresh(token: string) {
    const [r] = await this.db.query(
      `UPDATE refresh_tokens SET revoked=true WHERE token_hash=$1 AND NOT revoked AND expires_at > now() RETURNING user_id`, [hash(token)]);
    if (!r) throw new UnauthorizedException();
    const [u] = await this.db.query('SELECT id, role FROM users WHERE id=$1 AND is_active', [r.user_id]);
    if (!u) throw new UnauthorizedException();
    return this.issue(u);
  }

  async requestOtp(mobile: string) {
    const [recent] = await this.db.query(`SELECT count(*)::int AS n FROM otp_codes WHERE mobile=$1 AND created_at > now() - interval '10 minutes'`, [mobile]);
    if (recent.n >= 3) throw new UnauthorizedException('Too many OTP requests');
    const code = String(parseInt(randomBytes(4).toString('hex'), 16) % 1000000).padStart(6, '0');
    await this.db.query(`INSERT INTO otp_codes(mobile, code_hash, expires_at) VALUES($1,$2, now() + interval '5 minutes')`, [mobile, hash(code)]);
    await sendSms(mobile, code); return { sent: true };
  }
  async verifyOtp(mobile: string, code: string, fullName?: string) {
    const [o] = await this.db.query(`SELECT * FROM otp_codes WHERE mobile=$1 AND NOT used AND expires_at>now() ORDER BY created_at DESC LIMIT 1`, [mobile]);
    if (!o || o.attempts >= 5) throw new UnauthorizedException('Invalid OTP');
    if (o.code_hash !== hash(code)) { await this.db.query('UPDATE otp_codes SET attempts=attempts+1 WHERE id=$1', [o.id]); throw new UnauthorizedException('Invalid OTP'); }
    await this.db.query('UPDATE otp_codes SET used=true WHERE id=$1', [o.id]);
    let [u] = await this.db.query('SELECT id, role, full_name, email FROM users WHERE mobile=$1 AND is_active', [mobile]);
    if (!u) {
      [u] = await this.db.query(`INSERT INTO users(mobile, password_hash, full_name, role) VALUES($1,$2,$3,'student') RETURNING id, role, full_name, email`, [mobile, await bcrypt.hash(randomBytes(16).toString('hex'), 10), fullName || 'Student']);
      await this.db.query('INSERT INTO student_profiles(user_id) VALUES($1)', [u.id]);
    }
    return { user: { id: u.id, fullName: u.full_name, email: u.email, role: u.role }, ...(await this.issue(u)) };
  }
}
