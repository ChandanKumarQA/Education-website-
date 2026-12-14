import { Global, Module } from '@nestjs/common';
import { NotifyService } from './notify.service';
import { ReminderJob } from './reminder.job';
@Global() @Module({ providers: [NotifyService, ReminderJob], exports: [NotifyService] })
export class PlatformModule {}
