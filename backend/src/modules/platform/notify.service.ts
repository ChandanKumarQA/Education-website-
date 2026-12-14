import { Injectable, Logger } from '@nestjs/common';
import * as jwt from 'jsonwebtoken';
import { DbService } from '../../database/db.service';

@Injectable()
export class NotifyService {
  private log = new Logger('Notify');
  private tok?: { v: string; exp: number };
  constructor(private db: DbService) {}

  private sa() { const j = process.env.FCM_SERVICE_ACCOUNT_JSON; return j ? JSON.parse(j) : null; }
  private async accessToken(sa: any) {
    if (this.tok && this.tok.exp > Date.now() + 60000) return this.tok.v;
    const now = Math.floor(Date.now() / 1000);
    const assertion = jwt.sign({ iss: sa.client_email, scope: 'https://www.googleapis.com/auth/firebase.messaging', aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600 }, sa.private_key, { algorithm: 'RS256' });
    const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion }) });
    const j: any = await r.json();
    this.tok = { v: j.access_token, exp: Date.now() + j.expires_in * 1000 };
    return this.tok.v;
  }

  /** Stores an in-app notification for each user and pushes via FCM when configured. */
  async send(userIds: string[], title: string, body: string) {
    if (!userIds.length) return;
    await this.db.query(`INSERT INTO notifications(user_id, title, body) SELECT unnest($1::uuid[]), $2, $3`, [userIds, title, body]);
    const sa = this.sa(); if (!sa) return;
    const rows = await this.db.query('SELECT fcm_token FROM users WHERE id = ANY($1::uuid[]) AND fcm_token IS NOT NULL', [userIds]);
    const at = await this.accessToken(sa);
    for (const r of rows) {
      const res = await fetch(`https://fcm.googleapis.com/v1/projects/${sa.project_id}/messages:send`, {
        method: 'POST', headers: { Authorization: `Bearer ${at}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: { token: r.fcm_token, notification: { title, body } } }) });
      if (!res.ok) this.log.warn(`FCM ${res.status}`);
    }
  }
  async toBatch(batchId: string, title: string, body: string) {
    const ids = (await this.db.query('SELECT student_id FROM batch_students WHERE batch_id=$1', [batchId])).map(r => r.student_id);
    return this.send(ids, title, body);
  }
  async toAllStudents(title: string, body: string) {
    const ids = (await this.db.query(`SELECT id FROM users WHERE role='student' AND is_active`)).map(r => r.id);
    return this.send(ids, title, body);
  }
}
