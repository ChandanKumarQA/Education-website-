import {
  CanActivate,
  createParamDecorator,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  SetMetadata,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import * as jwt from 'jsonwebtoken';

export type Role =
  | 'student'
  | 'teacher'
  | 'admin'
  | 'super_admin'
  | 'content_manager'
  | 'question_reviewer'
  | 'support';

export interface AuthUser {
  id: string;
  role: Role;
  familyId?: string;
}

export const Roles = (...roles: Role[]) => SetMetadata('roles', roles);
export const RequirePermissions = (...permissions: string[]) =>
  SetMetadata('permissions', permissions);

export const CurrentUser = createParamDecorator((_: unknown, ctx: ExecutionContext): AuthUser =>
  ctx.switchToHttp().getRequest().user,
);

export function getJwtSecret(): string {
  const s = process.env.JWT_SECRET;
  if (!s || (process.env.NODE_ENV === 'production' && s.length < 32)) {
    throw new Error('JWT_SECRET must be set (and >=32 chars in production)');
  }
  return s;
}

export const SESSION_TTL_HOURS = 24;
export const SESSION_TTL_MS = SESSION_TTL_HOURS * 60 * 60 * 1000;

export function parseDurationToSeconds(raw: string | undefined, fallbackSec: number): number {
  const s = String(raw || '').trim();
  if (!s) return fallbackSec;
  if (/^\d+$/.test(s)) return Math.max(1, Number(s));
  const m = s.match(/^(\d+)\s*([smhd])$/i);
  if (!m) return fallbackSec;
  const n = Number(m[1]);
  const unit = m[2].toLowerCase();
  const mult = unit === 's' ? 1 : unit === 'm' ? 60 : unit === 'h' ? 3600 : 86400;
  return Math.max(1, n * mult);
}

export function signAccess(u: AuthUser, sessionExpiresAt?: Date): string {
  const defaultSec = parseDurationToSeconds(process.env.JWT_EXPIRES || '15m', 15 * 60);
  let expiresInSec = Math.min(defaultSec, SESSION_TTL_HOURS * 3600);
  if (sessionExpiresAt) {
    const remainingSec = Math.floor((sessionExpiresAt.getTime() - Date.now()) / 1000);
    expiresInSec = Math.max(1, Math.min(expiresInSec, remainingSec));
  }
  return jwt.sign(
    { id: u.id, role: u.role, ...(u.familyId ? { familyId: u.familyId } : {}) },
    getJwtSecret(),
    { expiresIn: expiresInSec },
  );
}

/** Authenticates (JWT) and authorizes (roles). Apply with @UseGuards(AuthGuard). */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(private reflector: Reflector) {}
  canActivate(ctx: ExecutionContext) {
    const req = ctx.switchToHttp().getRequest();
    const h: string = req.headers.authorization || '';
    if (!h.startsWith('Bearer ')) throw new UnauthorizedException('Authentication required');
    try {
      const p = jwt.verify(h.slice(7), getJwtSecret()) as AuthUser;
      req.user = { id: p.id, role: p.role, familyId: p.familyId };
    } catch {
      throw new UnauthorizedException('Invalid or expired session token');
    }
    const roles =
      this.reflector.get<Role[]>('roles', ctx.getHandler()) ||
      this.reflector.get<Role[]>('roles', ctx.getClass());
    if (roles?.length) {
      const isSuperAdmin = req.user.role === 'super_admin';
      const allowed = roles.includes(req.user.role) || (isSuperAdmin && roles.includes('admin'));
      if (!allowed) throw new ForbiddenException('Insufficient role permissions');
    }
    return true;
  }
}

/** Attaches req.user when a valid Bearer token is present; allows guests otherwise. */
@Injectable()
export class OptionalAuthGuard implements CanActivate {
  canActivate(ctx: ExecutionContext) {
    const req = ctx.switchToHttp().getRequest();
    const h: string = req.headers.authorization || '';
    if (h.startsWith('Bearer ')) {
      try {
        const p = jwt.verify(h.slice(7), getJwtSecret()) as AuthUser;
        req.user = { id: p.id, role: p.role, familyId: p.familyId };
      } catch {
        // treat expired/invalid token as guest on optional routes
      }
    }
    return true;
  }
}
