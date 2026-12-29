import { Injectable } from '@nestjs/common';
import { DbService } from '../database/db.service';
import { CacheService } from './cache.service';

@Injectable()
export class RbacService {
  constructor(private db: DbService, private cache: CacheService) {}

  async getUserPermissions(userId: string): Promise<string[]> {
    const key = `rbac:perms:${userId}`;
    const cached = this.cache.get<string[]>(key);
    if (cached) return cached;

    const rows = await this.db.query<{ key: string }>(
      `SELECT DISTINCT p.key
       FROM user_roles ur
       JOIN role_permissions rp ON rp.role_id = ur.role_id
       JOIN permissions p ON p.id = rp.permission_id
       WHERE ur.user_id = $1`,
      [userId],
    );
    const perms = rows.map((r) => r.key);
    this.cache.set(key, perms, 60_000);
    return perms;
  }

  async hasPermission(userId: string, role: string, required: string): Promise<boolean> {
    if (role === 'super_admin' || role === 'admin') return true;
    const perms = await this.getUserPermissions(userId);
    if (perms.includes('*') || perms.includes(required)) return true;
    const [resource] = required.split('.');
    return perms.includes(`${resource}.*`);
  }

  invalidateUser(userId: string): void {
    this.cache.del(`rbac:perms:${userId}`);
  }

  invalidateAll(): void {
    this.cache.invalidatePrefix('rbac:perms:');
  }
}
