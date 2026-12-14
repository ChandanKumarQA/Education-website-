import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { DbService } from '../../database/db.service';
import { NotifyService } from './notify.service';

/** Single-instance scheduler; for multi-replica deployments move to BullMQ/Redis (one worker). Row-level claim makes it duplicate-safe. */
@Injectable()
export class ReminderJob implements OnModuleInit, OnModuleDestroy {
  private t?: NodeJS.Timeout;
  constructor(private db: DbService, private n: NotifyService) {}
  onModuleInit() { if (process.env.DISABLE_JOBS !== '1') this.t = setInterval(() => this.run().catch(() => {}), 60000); }
  onModuleDestroy() { clearInterval(this.t); }
  async run() {
    const due = await this.db.query(`UPDATE live_classes SET reminder_sent=true WHERE NOT reminder_sent AND starts_at BETWEEN now() AND now() + interval '15 minutes' RETURNING id, batch_id, title`);
    for (const c of due) await this.n.toBatch(c.batch_id, 'Live class starting soon', `${c.title} starts within 15 minutes`);
  }
}
