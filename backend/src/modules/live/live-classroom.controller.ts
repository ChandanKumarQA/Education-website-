import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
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

  private isAdminRole(user: AuthUser): boolean {
    return user.role === 'admin' || user.role === 'super_admin';
  }

  private async getLiveClassOrThrow(id: string) {
    const [lc] = await this.db.query(
      `SELECT lc.id, lc.title, lc.description, lc.room_name AS "roomName", lc.status,
              lc.teacher_id AS "teacherId", lc.provider, lc.meeting_reference AS "meetingReference",
              lc.recording_url_key AS "recordingUrlKey", lc.starts_at AS "startsAt",
              lc.ends_at AS "endsAt", lc.access_type AS "accessType",
              COALESCE(lc.course_id, b.course_id) AS "courseId", b.name AS "batchName"
       FROM live_classes lc
       JOIN batches b ON b.id = lc.batch_id
       WHERE lc.id = $1`,
      [id],
    );
    if (!lc) throw new NotFoundException('Live class not found');
    return lc;
  }

  private assertHost(user: AuthUser, lc: any) {
    if (!this.isAdminRole(user) && lc.teacherId !== user.id) {
      throw new ForbiddenException('Only the assigned teacher or admin can perform this action.');
    }
  }

  @Post(':id/join')
  async join(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    const lc = await this.getLiveClassOrThrow(id);
    const isHost = this.isAdminRole(user) || lc.teacherId === user.id;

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
      description: lc.description,
      batchName: lc.batchName,
      provider: lc.provider,
      meetingReference: lc.meetingReference,
      recordingUrlKey: lc.status === 'completed' ? lc.recordingUrlKey : null,
      startsAt: lc.startsAt,
      endsAt: lc.endsAt,
      accessType: lc.accessType,
      roomName,
      status: lc.status,
      isHost,
      chatMode: 'teacher_only',
      livekitUrl: process.env.LIVEKIT_URL || 'wss://livekit.local',
      token: livekitToken,
      permissions: permRows[0],
    };
  }

  @Get(':id/status')
  async getStatus(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    const lc = await this.getLiveClassOrThrow(id);
    const isHost = this.isAdminRole(user) || lc.teacherId === user.id;
    if (!isHost) {
      await this.access.checkLiveClassAccess(user.id, id);
    }
    return {
      id: lc.id,
      status: lc.status,
      isHost,
      chatOpen: lc.status === 'live',
      chatMode: 'teacher_only',
    };
  }

  @Post(':id/start')
  @Roles('teacher', 'admin')
  async startClass(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    const lc = await this.getLiveClassOrThrow(id);
    this.assertHost(user, lc);
    await this.db.query(
      `UPDATE live_classes SET status = 'live', started_at = now(), updated_at = now() WHERE id = $1`,
      [id],
    );
    return { ok: true, status: 'live' };
  }

  @Post(':id/end')
  @Roles('teacher', 'admin')
  async endClass(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    const lc = await this.getLiveClassOrThrow(id);
    this.assertHost(user, lc);
    await this.db.query(
      `UPDATE live_classes SET status = 'completed', ended_at = now(), updated_at = now() WHERE id = $1`,
      [id],
    );
    return { ok: true, status: 'completed' };
  }

  /**
   * Teacher-only live chat:
   * - Active ONLY while live_classes.status === 'live' (returns [] otherwise).
   * - Host / Teacher / Admin sees ALL student messages.
   * - Students NEVER see other students' messages — only their own sent messages
   *   plus replies sent by the teacher/admin.
   */
  @Get(':id/messages')
  async getMessages(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    const lc = await this.getLiveClassOrThrow(id);
    const isHost = this.isAdminRole(user) || lc.teacherId === user.id;

    if (!isHost) {
      await this.access.checkLiveClassAccess(user.id, id);
    }

    // Live chat is only active & visible while the class is LIVE
    if (lc.status !== 'live') {
      return [];
    }

    if (isHost) {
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

    // Student view: own messages + teacher/admin replies ONLY (never other students' messages)
    return this.db.query(
      `SELECT m.id, m.message, m.message_type AS "messageType", m.is_pinned AS "isPinned",
              m.created_at AS "createdAt", u.id AS "senderId", u.full_name AS "senderName", u.role AS "senderRole"
       FROM live_class_messages m
       JOIN users u ON u.id = m.sender_id
       WHERE m.live_class_id = $1
         AND m.deleted_at IS NULL
         AND (m.sender_id = $2 OR u.role IN ('teacher', 'admin', 'super_admin'))
       ORDER BY m.created_at ASC
       LIMIT 200`,
      [id, user.id],
    );
  }

  @Post(':id/messages')
  async sendMessage(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: { message: string },
  ) {
    const text = String(body?.message || '').trim();
    if (!text) {
      throw new BadRequestException('Message cannot be empty.');
    }
    if (text.length > 1000) {
      throw new BadRequestException('Message must be 1000 characters or fewer.');
    }

    const lc = await this.getLiveClassOrThrow(id);
    const isHost = this.isAdminRole(user) || lc.teacherId === user.id;

    if (!isHost) {
      await this.access.checkLiveClassAccess(user.id, id);
      const perm = await this.db.query(
        `SELECT can_send_chat FROM live_class_permissions WHERE live_class_id = $1 AND participant_id = $2`,
        [id, user.id],
      );
      if (perm[0] && perm[0].can_send_chat === false) {
        throw new ForbiddenException('Chat is disabled for you in this classroom.');
      }
    }

    if (lc.status !== 'live') {
      throw new ForbiddenException(
        lc.status === 'scheduled'
          ? 'Live chat opens only after the teacher starts the live class.'
          : 'This live class has ended. Live chat is now closed.',
      );
    }

    const rows = await this.db.query(
      `INSERT INTO live_class_messages (live_class_id, sender_id, message)
       VALUES ($1, $2, $3)
       RETURNING id, message, created_at AS "createdAt"`,
      [id, user.id, text],
    );
    return rows[0];
  }

  @Delete(':id/messages/:msgId')
  @Roles('teacher', 'admin')
  async deleteMessage(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('msgId', ParseUUIDPipe) msgId: string,
  ) {
    const lc = await this.getLiveClassOrThrow(id);
    this.assertHost(user, lc);
    await this.db.query(
      `UPDATE live_class_messages SET deleted_at = now() WHERE id = $1 AND live_class_id = $2`,
      [msgId, id],
    );
    return { ok: true };
  }

  @Post(':id/raise-hand')
  async raiseHand(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: { raised: boolean },
  ) {
    await this.getLiveClassOrThrow(id);
    await this.db.query(
      `UPDATE live_class_permissions SET hand_raised = $3 WHERE live_class_id = $1 AND participant_id = $2`,
      [id, user.id, Boolean(body.raised)],
    );
    return { ok: true, handRaised: Boolean(body.raised) };
  }

  @Post(':id/mute-all')
  @Roles('teacher', 'admin')
  async muteAll(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    const lc = await this.getLiveClassOrThrow(id);
    this.assertHost(user, lc);
    await this.db.query(
      `UPDATE live_class_permissions SET can_publish_audio = false WHERE live_class_id = $1`,
      [id],
    );
    return { ok: true };
  }
}
