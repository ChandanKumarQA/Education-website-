import { Body, Controller, Delete, ForbiddenException, Get, NotFoundException, Param, Post, UseGuards } from '@nestjs/common';
import * as jwt from 'jsonwebtoken';
import { AuthGuard, AuthUser, CurrentUser, Roles } from '../../common/auth';
import { CourseAccessService } from '../../common/course-access.service';
import { DbService } from '../../database/db.service';

@Controller('live-classroom')
@UseGuards(AuthGuard)
export class LiveClassroomController {
  constructor(
    private db: DbService,
    private access: CourseAccessService,
  ) {}

  @Post(':id/join')
  async join(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    const rows = await this.db.query(
      `SELECT lc.id, lc.title, lc.room_name AS "roomName", lc.status, lc.teacher_id AS "teacherId",
              COALESCE(lc.course_id, b.course_id) AS "courseId", b.name AS "batchName"
       FROM live_classes lc
       JOIN batches b ON b.id = lc.batch_id
       WHERE lc.id = $1`,
      [id],
    );
    const lc = rows[0];
    if (!lc) throw new NotFoundException('Live class not found');

    const isHost = user.role === 'admin' || lc.teacherId === user.id;
    if (!isHost) {
      await this.access.checkLiveClassAccess(user.id, id);
      await this.db.query(
        `INSERT INTO attendance (live_class_id, student_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
        [id, user.id],
      );
    }

    await this.db.query(
      `INSERT INTO live_class_permissions (live_class_id, participant_id, can_publish_audio, can_publish_video, can_send_chat)
       VALUES ($1, $2, $3, $3, true)
       ON CONFLICT (live_class_id, participant_id) DO NOTHING`,
      [id, user.id, isHost],
    );

    const permRows = await this.db.query(
      `SELECT can_publish_audio AS "canPublishAudio", can_publish_video AS "canPublishVideo",
              can_send_chat AS "canSendChat", hand_raised AS "handRaised"
       FROM live_class_permissions WHERE live_class_id = $1 AND participant_id = $2`,
      [id, user.id],
    );

    const roomName = lc.roomName || `lms_room_${id.slice(0, 8)}`;
    const apiKey = process.env.LIVEKIT_API_KEY || 'devkey';
    const apiSecret = process.env.LIVEKIT_API_SECRET || 'devsecret';
    const livekitToken = jwt.sign(
      {
        iss: apiKey,
        sub: user.id,
        video: {
          room: roomName,
          roomJoin: true,
          canPublish: isHost || Boolean(permRows[0]?.canPublishAudio || permRows[0]?.canPublishVideo),
          canSubscribe: true,
          canPublishData: true,
        },
      },
      apiSecret,
      { expiresIn: '2h' },
    );

    return {
      liveClassId: lc.id,
      title: lc.title,
      batchName: lc.batchName,
      roomName,
      status: lc.status,
      isHost,
      livekitUrl: process.env.LIVEKIT_URL || 'wss://livekit.local',
      token: livekitToken,
      permissions: permRows[0],
    };
  }

  @Post(':id/start')
  @Roles('teacher', 'admin')
  async startClass(@Param('id') id: string) {
    await this.db.query(
      `UPDATE live_classes SET status = 'live', started_at = now(), updated_at = now() WHERE id = $1`,
      [id],
    );
    return { ok: true, status: 'live' };
  }

  @Post(':id/end')
  @Roles('teacher', 'admin')
  async endClass(@Param('id') id: string) {
    await this.db.query(
      `UPDATE live_classes SET status = 'completed', ended_at = now(), updated_at = now() WHERE id = $1`,
      [id],
    );
    return { ok: true, status: 'completed' };
  }

  @Get(':id/messages')
  async getMessages(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    if (user.role === 'student') {
      await this.access.checkLiveClassAccess(user.id, id);
    }
    return this.db.query(
      `SELECT m.id, m.message, m.message_type AS "messageType", m.is_pinned AS "isPinned",
              m.created_at AS "createdAt", u.id AS "senderId", u.full_name AS "senderName", u.role AS "senderRole"
       FROM live_class_messages m
       JOIN users u ON u.id = m.sender_id
       WHERE m.live_class_id = $1 AND m.deleted_at IS NULL
       ORDER BY m.created_at ASC
       LIMIT 200`,
      [id],
    );
  }

  @Post(':id/messages')
  async sendMessage(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: { message: string },
  ) {
    if (user.role === 'student') {
      await this.access.checkLiveClassAccess(user.id, id);
      const perm = await this.db.query(
        `SELECT can_send_chat FROM live_class_permissions WHERE live_class_id = $1 AND participant_id = $2`,
        [id, user.id],
      );
      if (perm[0] && perm[0].can_send_chat === false) {
        throw new ForbiddenException('Chat is disabled for you in this classroom');
      }
    }

    const rows = await this.db.query(
      `INSERT INTO live_class_messages (live_class_id, sender_id, message)
       VALUES ($1, $2, $3)
       RETURNING id, message, created_at AS "createdAt"`,
      [id, user.id, body.message.trim()],
    );
    return rows[0];
  }

  @Delete(':id/messages/:msgId')
  @Roles('teacher', 'admin')
  async deleteMessage(@Param('id') id: string, @Param('msgId') msgId: string) {
    await this.db.query(
      `UPDATE live_class_messages SET deleted_at = now() WHERE id = $1 AND live_class_id = $2`,
      [msgId, id],
    );
    return { ok: true };
  }

  @Post(':id/raise-hand')
  async raiseHand(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() body: { raised: boolean }) {
    await this.db.query(
      `UPDATE live_class_permissions SET hand_raised = $3 WHERE live_class_id = $1 AND participant_id = $2`,
      [id, user.id, Boolean(body.raised)],
    );
    return { ok: true, handRaised: Boolean(body.raised) };
  }

  @Post(':id/mute-all')
  @Roles('teacher', 'admin')
  async muteAll(@Param('id') id: string) {
    await this.db.query(
      `UPDATE live_class_permissions SET can_publish_audio = false WHERE live_class_id = $1`,
      [id],
    );
    return { ok: true };
  }
}
