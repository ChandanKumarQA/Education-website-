import * as jwt from 'jsonwebtoken';

export interface LiveProvider {
  createRoom(name: string): Promise<void>;
  joinToken(room: string, userId: string, name: string, isTeacher: boolean): Promise<{ token: string; url: string }>;
  setStudentMic(room: string, userId: string, allowed: boolean): Promise<void>;
  endRoom(room: string): Promise<void>;
}

/** LiveKit: tokens signed locally; admin calls via Twirp HTTP API. */
export class LiveKitProvider implements LiveProvider {
  private key = process.env.LIVEKIT_API_KEY!; private secret = process.env.LIVEKIT_API_SECRET!;
  private host = process.env.LIVEKIT_URL!; // wss://xxx.livekit.cloud
  private http = () => this.host.replace('wss://', 'https://').replace('ws://', 'http://');
  private adminToken(room: string) {
    return jwt.sign({ video: { roomAdmin: true, room, roomCreate: true } }, this.secret, { issuer: this.key, expiresIn: '5m', algorithm: 'HS256' });
  }
  private async call(method: string, room: string, body: any) {
    const r = await fetch(`${this.http()}/twirp/livekit.RoomService/${method}`, { method: 'POST', headers: { Authorization: `Bearer ${this.adminToken(room)}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    if (!r.ok) throw new Error(`LiveKit ${method} ${r.status}`);
  }
  createRoom(name: string) { return this.call('CreateRoom', name, { name, empty_timeout: 600 }); }
  async joinToken(room: string, userId: string, name: string, isTeacher: boolean) {
    const video: any = { roomJoin: true, room, canSubscribe: true, canPublish: isTeacher, canPublishData: true };
    const token = jwt.sign({ video, name }, this.secret, { issuer: this.key, subject: userId, expiresIn: '4h', algorithm: 'HS256' });
    return { token, url: this.host };
  }
  setStudentMic(room: string, userId: string, allowed: boolean) {
    return this.call('UpdateParticipant', room, { room, identity: userId, permission: { can_subscribe: true, can_publish: allowed, can_publish_data: true } });
  }
  endRoom(room: string) { return this.call('DeleteRoom', room, { room }); }
}

/** Zoom / AWS IVS adapters implement the same interface; select with LIVE_PROVIDER. */
export class NotConfiguredProvider implements LiveProvider {
  constructor(private n: string) {}
  private f(): never { throw new Error(`${this.n} adapter not implemented; set LIVE_PROVIDER=livekit`); }
  createRoom() { return this.f(); } joinToken() { return this.f(); } setStudentMic() { return this.f(); } endRoom() { return this.f(); }
}
export function liveProvider(): LiveProvider {
  const p = process.env.LIVE_PROVIDER || 'livekit';
  return p === 'livekit' ? new LiveKitProvider() : new NotConfiguredProvider(p);
}
