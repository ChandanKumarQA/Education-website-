import { Injectable } from '@nestjs/common';
import { PoolClient } from 'pg';
import { DbService } from '../database/db.service';
import { CacheService } from './cache.service';

export interface ActiveEntitlement {
  key: string;
  scope: { type: 'all' | 'exam' | 'category'; ids?: string[] };
  startsAt: string;
  endsAt: string;
  sourceType: string;
}

@Injectable()
export class EntitlementService {
  constructor(private db: DbService, private cache: CacheService) {}

  async getActiveEntitlements(userId: string): Promise<ActiveEntitlement[]> {
    const cacheKey = `ent:${userId}`;
    const cached = this.cache.get<ActiveEntitlement[]>(cacheKey);
    if (cached) return cached;

    const rows = await this.db.query<ActiveEntitlement>(
      `SELECT key, scope, starts_at AS "startsAt", ends_at AS "endsAt", source_type AS "sourceType"
       FROM entitlements
       WHERE user_id = $1
         AND revoked_at IS NULL
         AND starts_at <= now()
         AND ends_at > now()
       ORDER BY ends_at DESC`,
      [userId],
    );
    this.cache.set(cacheKey, rows, 60_000);
    return rows;
  }

  async hasEntitlement(userId: string, key: string, examId?: string): Promise<boolean> {
    const list = await this.getActiveEntitlements(userId);
    return list.some((e) => {
      if (e.key !== key && e.key !== '*') return false;
      if (!e.scope || e.scope.type === 'all') return true;
      if (!examId) return true;
      return Array.isArray(e.scope.ids) && e.scope.ids.includes(examId);
    });
  }

  async hasActivePass(userId: string): Promise<boolean> {
    const list = await this.getActiveEntitlements(userId);
    return list.length > 0;
  }

  async grantEntitlements(
    client: PoolClient,
    params: {
      userId: string;
      keys: string[];
      scope: Record<string, any>;
      startsAt: Date;
      endsAt: Date;
      sourceType: string;
      sourceId: string;
    },
  ): Promise<void> {
    for (const key of params.keys) {
      await client.query(
        `INSERT INTO entitlements (user_id, key, scope, starts_at, ends_at, source_type, source_id)
         VALUES ($1, $2, $3::jsonb, $4, $5, $6, $7)`,
        [
          params.userId,
          key,
          JSON.stringify(params.scope || { type: 'all' }),
          params.startsAt.toISOString(),
          params.endsAt.toISOString(),
          params.sourceType,
          params.sourceId,
        ],
      );
    }
    this.invalidate(params.userId);
  }

  async revokeBySource(client: PoolClient, userId: string, sourceType: string, sourceId: string): Promise<void> {
    await client.query(
      `UPDATE entitlements SET revoked_at = now()
       WHERE user_id = $1 AND source_type = $2 AND source_id = $3 AND revoked_at IS NULL`,
      [userId, sourceType, sourceId],
    );
    this.invalidate(userId);
  }

  invalidate(userId: string): void {
    this.cache.del(`ent:${userId}`);
  }
}
