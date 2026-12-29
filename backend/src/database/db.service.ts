import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { Pool, PoolClient, QueryResultRow } from 'pg';
import { buildPoolConfig } from './pool-config';

@Injectable()
export class DbService implements OnModuleDestroy {
  readonly pool = new Pool(buildPoolConfig(20));

  async query<T extends QueryResultRow = any>(text: string, params: any[] = []): Promise<T[]> {
    return (await this.pool.query<T>(text, params)).rows;
  }

  async tx<T>(fn: (c: PoolClient) => Promise<T>): Promise<T> {
    const c = await this.pool.connect();
    try {
      await c.query('BEGIN');
      const r = await fn(c);
      await c.query('COMMIT');
      return r;
    } catch (e) {
      await c.query('ROLLBACK');
      throw e;
    } finally {
      c.release();
    }
  }

  onModuleDestroy() {
    return this.pool.end();
  }
}
