import { CanActivate, createParamDecorator, ExecutionContext, ForbiddenException, Injectable, SetMetadata, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import * as jwt from 'jsonwebtoken';

export type Role = 'student' | 'teacher' | 'admin';
export interface AuthUser { id: string; role: Role }

export const Roles = (...roles: Role[]) => SetMetadata('roles', roles);
export const CurrentUser = createParamDecorator((_: unknown, ctx: ExecutionContext): AuthUser =>
  ctx.switchToHttp().getRequest().user);

export function signAccess(u: AuthUser) {
  return jwt.sign(u, process.env.JWT_SECRET!, { expiresIn: (process.env.JWT_EXPIRES || '15m') as any });
}

/** Authenticates (JWT) and authorizes (roles). Apply with @UseGuards(AuthGuard). */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(private reflector: Reflector) {}
  canActivate(ctx: ExecutionContext) {
    const req = ctx.switchToHttp().getRequest();
    const h: string = req.headers.authorization || '';
    if (!h.startsWith('Bearer ')) throw new UnauthorizedException();
    try {
      const p = jwt.verify(h.slice(7), process.env.JWT_SECRET!) as AuthUser;
      req.user = { id: p.id, role: p.role };
    } catch { throw new UnauthorizedException(); }
    const roles = this.reflector.get<Role[]>('roles', ctx.getHandler()) || this.reflector.get<Role[]>('roles', ctx.getClass());
    if (roles?.length && !roles.includes(req.user.role)) throw new ForbiddenException();
    return true;
  }
}
